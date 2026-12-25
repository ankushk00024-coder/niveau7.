/**
 * POST /api/ai/examiner { scenario_id, asked, history, correct? } — what did the learner's last answer mean? Returns an ExaminerInsight
 * (wants / mood / thin / covered / choice / slots / answer_fr). The exam engine (lib/speaking/examiner.ts) uses it to choose
 * the examiner's next prepared line; on any failure the client carries on with the engine's own rules.
 */
import { AiUnavailable } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { listenToLearner } from "@/lib/ai/examiner-server";
import { scenarioById } from "@/lib/speaking/content";

type Body = { scenario_id?: unknown; asked?: unknown; history?: unknown; correct?: unknown };

export async function POST(req: Request) {
  const g = await guard(req, "examiner");
  if (g instanceof Response) return g;
  const b = await readJson<Body>(req, 16_000);
  const sc = typeof b?.scenario_id === "string" ? scenarioById(b.scenario_id) : undefined;
  const history = (Array.isArray(b?.history) ? b.history : []).filter((h): h is { speaker: string; text: string } => Boolean(h) && typeof h.speaker === "string" && typeof h.text === "string").slice(-6);
  if (!sc || history.at(-1)?.speaker !== "learner") return json({ error: "validation" }, 400);
  const asked = (Array.isArray(b?.asked) ? b.asked : []).filter((a): a is string => typeof a === "string").slice(0, 60);
  try {
    const insight = await listenToLearner(sc, asked, history, b?.correct === true);
    return insight ? json(insight) : json({ error: "rejected" }, 422);
  } catch (e) {
    return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
  }
}
