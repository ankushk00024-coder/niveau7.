/**
 * Soya AI on the server: one function that turns (system prompt + learner context + conversation) into an answer with
 * the Model Gateway. Used by the chat route and by the staff self-test. Server only (reads GEMINI_* env through gemini.ts).
 */
import { DEFAULT_MODELS, generate } from "@/lib/ai/gemini";
import { cleanReply, learnerBlock, SOYA_SYSTEM, type SoyaContext, type SoyaPrefs, type SoyaTurn } from "./prompt";

export function soyaEnabled() {
  return (process.env.SOYA_AI_ENABLED ?? "true").toLowerCase() !== "false";
}

/** Optional extra cap on questions per learner per day (on top of the plan quota). */
export function soyaDailyCap(): number | null {
  const n = Number(process.env.SOYA_MAX_DAILY_MESSAGES);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function models() {
  const pinned = process.env.GEMINI_MODEL?.trim();
  return pinned ? [pinned, ...DEFAULT_MODELS.filter((m) => m !== pinned)] : DEFAULT_MODELS;
}

export async function soyaAnswer(turns: SoyaTurn[], ctx: SoyaContext, prefs: SoyaPrefs) {
  const r = await generate<string>({
    system: SOYA_SYSTEM + learnerBlock(ctx, prefs),
    user: "",
    turns,
    temperature: 0.6,
    maxTokens: 2200,
    budgetMs: 45_000,
    timeoutMs: 30_000,
    models: models(),
  });
  const text = cleanReply(typeof r.data === "string" ? r.data : String(r.data ?? ""));
  if (!text) throw new Error("EMPTY");
  return { text, model: r.model };
}
