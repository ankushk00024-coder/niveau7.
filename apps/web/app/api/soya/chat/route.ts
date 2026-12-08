/**
 * POST /api/soya/chat — one turn with Soya AI, the French tutor.
 * Body: { conversationId?, text, regenerate?, context? }. Signed-in learners only; daily quota `soya`
 * (25 free / 150 paid / 500 staff, plus optional SOYA_MAX_DAILY_MESSAGES). The question and the answer are stored in the
 * learner's own conversation (RLS). The API key never leaves the server. Web-standard only.
 */
import { AiUnavailable } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { userRpc } from "@/lib/billing/server/db";
import { readPrefs, toTurns, validateRequest } from "@/lib/soya/prompt";
import { soyaAnswer, soyaDailyCap, soyaEnabled } from "@/lib/soya/server";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!soyaEnabled()) return json({ error: "soya_disabled" }, 503);
  if (!process.env.GEMINI_API_KEY) return json({ error: "ai_not_configured" }, 503);
  const body = validateRequest(await readJson<unknown>(req, 12_000));
  if (!body) return json({ error: "validation" }, 400);
  const g = await guard(req, "soya");
  if (g instanceof Response) return g;
  const token = (req.headers.get("authorization") ?? "").slice(7).trim();

  let prep: { conversation_id: string; history: unknown; prefs: unknown; today: number };
  try {
    prep = await userRpc(token, "soya_prepare", { p_conversation: body.conversationId, p_text: body.regenerate ? null : body.text, p_regenerate: body.regenerate });
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return json({ error: /not_found/.test(m) ? "not_found" : /validation/.test(m) ? "validation" : /blocked/.test(m) ? "blocked" : "store_failed" }, /not_found/.test(m) ? 404 : /validation/.test(m) ? 400 : 503);
  }
  const cap = soyaDailyCap();
  if (cap && !body.regenerate && Number(prep.today) > cap) return json({ error: "daily_limit", conversationId: prep.conversation_id }, 429);

  const turns = toTurns(prep.history);
  if (!turns.length) return json({ error: "validation" }, 400);
  try {
    const out = await soyaAnswer(turns, body.context, readPrefs(prep.prefs));
    const id = await userRpc<number>(token, "soya_reply", { p_conversation: prep.conversation_id, p_text: out.text });
    return json({ conversationId: prep.conversation_id, reply: out.text, messageId: id });
  } catch (e) {
    // the question is saved: the learner can tap "Try again" (regenerate) once the AI is free
    return json({ error: e instanceof AiUnavailable ? "ai_busy" : "ai_failed", conversationId: prep.conversation_id }, 503);
  }
}
