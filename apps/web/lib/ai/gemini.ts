/**
 * Model Gateway (server only) — Gemini via the REST API, Web-standard fetch (Cloudflare-compatible).
 * Never import this from client code: it reads GEMINI_API_KEY.
 *
 * Free-tier keys see frequent 503 "high demand" / 429 on the bigger models, so every call walks a fallback chain
 * (GEMINI_MODELS, comma-separated) and skips to the next model on 429/503/404/timeouts.
 */
export const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"];
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}
export function modelChain() {
  const env = process.env.GEMINI_MODELS?.split(",").map((s) => s.trim()).filter(Boolean);
  return env?.length ? env : DEFAULT_MODELS;
}

export type Schema = { type: "OBJECT" | "ARRAY" | "STRING" | "NUMBER" | "INTEGER" | "BOOLEAN"; properties?: Record<string, Schema>; items?: Schema; required?: string[]; enum?: string[]; nullable?: boolean; description?: string };

export interface GenerateOpts {
  system: string;
  user: string;
  schema?: Schema;
  temperature?: number;
  maxTokens?: number;
  /** total time budget across the chain */
  budgetMs?: number;
  /** per-model timeout */
  timeoutMs?: number;
  /** extra parts sent before the user text (e.g. inline audio for transcription) */
  parts?: { inlineData: { mimeType: string; data: string } }[];
  /** a whole conversation (oldest first, ending with the user); when set, `user` is ignored */
  turns?: { role: "user" | "assistant"; content: string }[];
  /** override the model chain (e.g. fast models for live conversation) */
  models?: string[];
  /** "minimal" = answer straight away (someone is waiting); omitted = the model's own default */
  thinking?: "minimal" | "low";
}
/** Low-latency chain for live conversation turns. */
export const FAST_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"];

/** Models that just failed (busy / quota / hung) are skipped for a few minutes on this server instance. */
const cooldown = new Map<string, number>();
const COOLDOWN_MS = 4 * 60_000;
export function __resetCooldown() {
  cooldown.clear();
}

export class AiUnavailable extends Error {
  constructor(public attempts: { model: string; status: number | string }[]) {
    super("AI_UNAVAILABLE");
  }
}

/** Returns parsed JSON (when a schema is given) or text, plus the model that answered. */
export async function generate<T = unknown>(o: GenerateOpts): Promise<{ data: T; model: string; ms: number; tokens: number | null }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable([{ model: "-", status: "not_configured" }]);
  const started = Date.now();
  const budget = o.budgetMs ?? 55_000;
  const attempts: { model: string; status: number | string }[] = [];
  const all = o.models?.length ? o.models : modelChain();
  const live = all.filter((m) => (cooldown.get(m) ?? 0) < Date.now());
  const chain = live.length ? live : all;
  for (const [idx, model] of chain.entries()) {
    const left = budget - (Date.now() - started);
    if (left < 3000) break;
    const isLast = idx === chain.length - 1;
    const ctl = new AbortController();
    // busy front-runners get a short leash so a hung model doesn't eat the whole budget
    const timer = setTimeout(() => ctl.abort(), Math.min(isLast ? (o.timeoutMs ?? 45_000) : 14_000, left));
    try {
      const res = await fetch(`${BASE}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        signal: ctl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: o.system }] },
          contents: o.turns?.length
            ? o.turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] }))
            : [{ role: "user", parts: [...(o.parts ?? []), { text: o.user }] }],
          generationConfig: {
            temperature: o.temperature ?? 0.2,
            maxOutputTokens: o.maxTokens ?? 4096,
            ...(o.thinking ? { thinkingConfig: { thinkingLevel: o.thinking } } : {}),
            ...(o.schema ? { responseMimeType: "application/json", responseSchema: o.schema } : {}),
          },
        }),
      });
      if (!res.ok) {
        attempts.push({ model, status: res.status });
        if (res.status === 429 || res.status === 503 || res.status === 404) cooldown.set(model, Date.now() + COOLDOWN_MS);
        // auth / bad request won't get better on another model
        if (res.status === 400 || res.status === 401 || res.status === 403) break;
        continue;
      }
      const body = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]; usageMetadata?: { totalTokenCount?: number } };
      const parts = body.candidates?.[0]?.content?.parts ?? [];
      const text = parts.filter((p) => !p.thought && typeof p.text === "string").map((p) => p.text).join("");
      if (!text) {
        attempts.push({ model, status: `empty:${body.candidates?.[0]?.finishReason ?? "?"}` });
        continue;
      }
      let data: unknown = text;
      if (o.schema) {
        try {
          data = JSON.parse(text);
        } catch {
          attempts.push({ model, status: "bad_json" });
          continue;
        }
      }
      return { data: data as T, model, ms: Date.now() - started, tokens: body.usageMetadata?.totalTokenCount ?? null };
    } catch (e) {
      const timeout = e instanceof Error && e.name === "AbortError";
      attempts.push({ model, status: timeout ? "timeout" : "network" });
      if (timeout) cooldown.set(model, Date.now() + COOLDOWN_MS);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiUnavailable(attempts);
}

/**
 * For someone who is waiting: the first model alone, and if it hasn't answered after `afterMs` (or failed) the others start
 * too; the first answer wins. A slow or busy model then costs a moment, never its whole timeout.
 */
export async function generateSoon<T = unknown>(o: GenerateOpts & { models: string[] }, afterMs = 1500) {
  const [first, ...rest] = o.models;
  const a = generate<T>({ ...o, models: [first] });
  if (!rest.length) return a;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = await Promise.race([a.then(() => false, () => true), new Promise<true>((r) => (timer = setTimeout(() => r(true), afterMs)))]);
  clearTimeout(timer);
  if (!late) return a;
  return Promise.any([a, generate<T>({ ...o, models: rest })]).catch((e: AggregateError) => {
    throw e.errors?.[0] ?? e;
  });
}
