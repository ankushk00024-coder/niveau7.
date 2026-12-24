/** Runs the examiner's "listening" step on the fast models (server only). Shared by the learner route and the self-test. */
import { FAST_MODELS, generate } from "./gemini";
import { cleanInsight, insightPrompt, insightSchema } from "./examiner-insight";
import type { ExaminerInsight, SpeakingScenario } from "@/lib/types";

export async function listenToLearner(sc: SpeakingScenario, asked: string[], history: { speaker: string; text: string }[], correct = false): Promise<ExaminerInsight | null> {
  const p = insightPrompt(sc, asked, history, correct);
  const r = await generate({ system: p.system, user: p.user, schema: insightSchema(sc, correct), temperature: 0.3, thinking: "minimal", maxTokens: correct ? 700 : 300, budgetMs: 4500, timeoutMs: 3500, models: FAST_MODELS });
  return cleanInsight(r.data, sc);
}
