/**
 * POST /api/ai/mock-items — one batch of original listening/reading questions for a Pro learner's full mock test.
 * Body: { exam, skill, level, seed, accent? }. Pro is enforced by the `mock` quota (0 for everyone else, 16 batches a day).
 * Only questions that pass QA come back; the client tops up from the item bank when a batch fails.
 */
import { AiUnavailable, generate } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { AI_BATCH, cleanBatch, MOCK_SCHEMA, mockPrompt, type ExamId } from "@/lib/mock/full";
import type { ListenAccent, McqSkill } from "@/lib/types";

const ACCENTS: ListenAccent[] = ["qc", "acadian", "on", "west_africa", "fr_eu"];

export async function POST(req: Request) {
  const body = await readJson<{ exam?: string; skill?: string; level?: number; seed?: number; accent?: string }>(req, 2_000);
  const exam = body?.exam === "TCF_CANADA" ? "TCF_CANADA" : body?.exam === "TEF_CANADA" ? "TEF_CANADA" : null;
  const skill: McqSkill | null = body?.skill === "listening" || body?.skill === "reading" ? body.skill : null;
  const level = typeof body?.level === "number" && Number.isFinite(body.level) ? Math.max(1, Math.min(12, Math.round(body.level * 2) / 2)) : null;
  if (!exam || !skill || level == null) return json({ error: "validation" }, 400);
  const g = await guard(req, "mock");
  if (g instanceof Response) return g.status === 429 ? json({ error: "pro_or_limit" }, 429) : g;

  const seed = Math.abs(Math.floor(Number(body?.seed) || 0)) % 10_000;
  const accent = ACCENTS.includes(body?.accent as ListenAccent) ? (body!.accent as ListenAccent) : ACCENTS[seed % ACCENTS.length];
  const { system, user } = mockPrompt({ exam: exam as ExamId, skill, level, count: AI_BATCH, seed });
  try {
    const r = await generate<unknown>({ system, user, schema: MOCK_SCHEMA, temperature: 0.8, maxTokens: level >= 9 ? 14000 : 10000, budgetMs: 50_000, timeoutMs: 40_000, models: ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"] });
    const out = cleanBatch(r.data, { skill, level, uid: () => crypto.randomUUID(), accent });
    if (!out.items.length) return json({ error: "ai_failed" }, 502);
    return json({ ...out, model: r.model });
  } catch (e) {
    return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
  }
}
