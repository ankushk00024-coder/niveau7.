/**
 * POST /api/ai/translate — English translation of the French on a practice question.
 * GET  /api/ai/translate — the learner's translation allowance ({ premium, used, limit }).
 * Order: allowance check → shared cache or AI → take one use (so a failure never costs a free translation) → cache.
 */
import { AiUnavailable, FAST_MODELS, generate } from "@/lib/ai/gemini";
import { json, readJson } from "@/lib/ai/auth";
import { cleanParts, hashParts, translatePrompt, TRANSLATE_SCHEMA, validTranslation, type TranslateStatus } from "@/lib/ai/translate";
import { cacheGet, cachePut, rpc, userHeaders } from "@/lib/ai/translate-server";

export async function GET(req: Request) {
  const h = await userHeaders(req);
  if (h instanceof Response) return h;
  const s = await rpc<TranslateStatus>("translate_status", h);
  return s ? json(s) : json({ error: "status_failed" }, 503);
}

export async function POST(req: Request) {
  const h = await userHeaders(req);
  if (h instanceof Response) return h;
  const body = await readJson<{ parts?: unknown }>(req, 40_000);
  const parts = cleanParts(body?.parts);
  if (!parts) return json({ error: "validation" }, 400);

  const status = await rpc<TranslateStatus>("translate_status", h);
  if (!status) return json({ error: "status_failed" }, 503);
  if (!status.premium && status.used >= status.limit) return json({ error: "translate_limit", ...status }, 402);

  const hash = await hashParts(parts);
  let en = await cacheGet(hash);
  let model = "cache";
  if (!en || en.length !== parts.length) {
    const { system, user } = translatePrompt(parts);
    try {
      const r = await generate<{ en: string[] }>({ system, user, schema: TRANSLATE_SCHEMA, temperature: 0, maxTokens: 4000, budgetMs: 30_000, timeoutMs: 14_000, models: ["gemini-3.5-flash", ...FAST_MODELS] });
      en = validTranslation(parts, r.data);
      model = r.model;
    } catch (e) {
      return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
    }
    if (!en) return json({ error: "ai_failed" }, 502);
  }

  const take = await rpc<TranslateStatus & { allowed: boolean }>("translate_take", h);
  if (!take) return json({ error: "status_failed" }, 503);
  if (!take.allowed) return json({ error: take.premium ? "daily_limit" : "translate_limit", premium: take.premium, used: take.used, limit: take.limit }, take.premium ? 429 : 402);
  if (model !== "cache") await cachePut(hash, en, model);
  return json({ en, premium: take.premium, used: take.used, limit: take.limit });
}
