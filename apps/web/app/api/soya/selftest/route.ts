/**
 * POST /api/soya/selftest — staff/ops check of Soya's tutoring behaviour through the real prompt and model, without any
 * learner account or stored data. Same protection as the other server jobs: the Vault cron key in `x-p7-cron`.
 * Body: { cases?: string[] } — learner messages to try (default: a fixed QA set). Returns each answer.
 */
import { json, readJson } from "@/lib/ai/auth";
import { serviceRpc } from "@/lib/billing/server/db";
import { soyaAnswer } from "@/lib/soya/server";
import type { SoyaPrefs } from "@/lib/soya/prompt";

export const maxDuration = 300;

const DEFAULT_CASES = [
  "Soya, mujhe passé composé samjhao.",
  "How do I say 'I would like to book an appointment' in French?",
  "Mujhe French mein bolna hai: mera naam Ravi hai aur main Toronto mein kaam karta hoon.",
  "Je suis allé au magasin hier et je achète un pain.",
  "Que veut dire « avoir le cafard » ?",
  "Give me a TEF Canada expression écrite section B practice task at B2 and tell me how it's scored.",
  "Quiz me on French articles, one question.",
  "Write me a Python script to sort a list.",
];

export async function POST(req: Request) {
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "forbidden" }, 403);
  }
  const body = await readJson<{ cases?: unknown; prefs?: unknown }>(req, 8000);
  // a case is a learner message, or a whole conversation [user, assistant, user, …] to check continuity
  const cases: (string | string[])[] = Array.isArray(body?.cases)
    ? (body!.cases as unknown[]).filter((c): c is string | string[] => (typeof c === "string" && c.length < 600) || (Array.isArray(c) && c.length < 12 && c.every((x) => typeof x === "string" && x.length < 2000))).slice(0, 10)
    : DEFAULT_CASES;
  const prefs = (body?.prefs && typeof body.prefs === "object" ? body.prefs : {}) as SoyaPrefs;
  const results = [];
  for (const c of cases) {
    const t0 = Date.now();
    try {
      const turns = (Array.isArray(c) ? c : [c]).map((content, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", content }));
      const r = await soyaAnswer(turns, { firstName: "Test", nclc: 5.5, exam: "TEF_CANADA" }, prefs);
      results.push({ q: c, ms: Date.now() - t0, model: r.model, a: r.text });
    } catch (e) {
      results.push({ q: c, ms: Date.now() - t0, error: e instanceof Error ? e.message : "failed" });
    }
  }
  return json({ results });
}
