/** POST /api/ai/writing — AI grader + coach for one writing task (signed-in learners, daily quota). */
import { AiUnavailable, generate } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { WRITING_SCHEMA, writingPrompt } from "@/lib/ai/writing-prompt";
import type { AiWriting } from "@/lib/ai/writing";
import { DIAGNOSTIC_ITEM, SEED_ITEMS, WRITING_BLUEPRINTS, withItemLimits } from "@/lib/writing/content";
import { STORY_WRITING_ITEMS } from "@/lib/story/season1";

type Body = { blueprint_id?: string; item_id?: string; prompt_fr?: string; required_elements?: string[]; text?: string; l1?: string | null; target?: number };

export async function POST(req: Request) {
  const g = await guard(req, "writing");
  if (g instanceof Response) return g;
  const b = await readJson<Body>(req);
  const text = typeof b?.text === "string" ? b.text.trim() : "";
  const bp = WRITING_BLUEPRINTS.find((x) => x.id === b?.blueprint_id);
  if (!b || !bp || text.length < 10 || text.length > 6000) return json({ error: "validation" }, 400);
  const item = [...SEED_ITEMS, DIAGNOSTIC_ITEM, ...STORY_WRITING_ITEMS].find((i) => i.id === b.item_id);
  const prompt_fr = item?.content.prompt_fr ?? (typeof b.prompt_fr === "string" ? b.prompt_fr.slice(0, 800) : "");
  const required = item?.content.required_elements ?? (Array.isArray(b.required_elements) ? b.required_elements.filter((x) => typeof x === "string").slice(0, 6).map((x) => x.slice(0, 160)) : []);
  const l1 = typeof b.l1 === "string" && /^[a-z]{2,5}$/.test(b.l1) ? b.l1 : null;
  const target = typeof b.target === "number" && b.target >= 4 && b.target <= 12 ? b.target : 7;
  const { system, user } = writingPrompt({
    exam: bp.exam === "TCF_CANADA" ? "TCF_CANADA" : "TEF_CANADA",
    task_name: `${bp.name} — ${bp.short_en}`,
    instructions_en: bp.instructions_en,
    prompt_fr,
    lead_fr: item?.content.lead_fr,
    required_elements: required,
    min_words: withItemLimits(bp, item).min_words,
    max_words: withItemLimits(bp, item).max_words,
    text,
    l1,
    target,
  });
  try {
    const r = await generate<Omit<AiWriting, "model">>({ system, user, schema: WRITING_SCHEMA, temperature: 0.2, maxTokens: 6000 });
    return json({ ...r.data, model: r.model, ms: r.ms, tokens: r.tokens } satisfies AiWriting & { ms: number; tokens: number | null });
  } catch (e) {
    if (e instanceof AiUnavailable) return json({ error: "ai_unavailable", attempts: e.attempts }, 503);
    return json({ error: "ai_failed" }, 502);
  }
}
