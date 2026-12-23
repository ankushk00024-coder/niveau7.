/** POST /api/ai/speaking — AI grader + coach for a finished speaking session, from its transcript. */
import { AiUnavailable, generate, type Schema } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { AI_ERROR_TYPES } from "@/lib/ai/writing";
import { SPEAKING_BLUEPRINTS, scenarioById } from "@/lib/speaking/content";

type Body = { scenario_id?: string; turns?: { speaker: string; text: string }[]; l1?: string | null; target?: number; typed?: boolean };
const L1_NAME: Record<string, string> = { hi: "Hindi", pa: "Punjabi (Gurmukhi script)", ur: "Urdu", tl: "Tagalog", zh: "Simplified Chinese", ar: "Arabic", fa: "Persian", es: "Spanish", pt: "Portuguese" };

const FIX: Schema = { type: "OBJECT", properties: { title_en: { type: "STRING" }, title_fr: { type: "STRING" }, why_en: { type: "STRING" }, why_fr: { type: "STRING" }, example_before: { type: "STRING" }, example_after: { type: "STRING" } }, required: ["title_en", "title_fr", "why_en", "why_fr", "example_before", "example_after"] };
const SCHEMA: Schema = {
  type: "OBJECT",
  properties: {
    criteria: { type: "OBJECT", properties: { task: { type: "NUMBER" }, coherence: { type: "NUMBER" }, lexicon: { type: "NUMBER" }, grammar: { type: "NUMBER" } }, required: ["task", "coherence", "lexicon", "grammar"] },
    confidence: { type: "NUMBER" },
    errors: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { turn: { type: "INTEGER" }, type: { type: "STRING", enum: [...AI_ERROR_TYPES] }, quote: { type: "STRING" }, correction: { type: "STRING" }, explanation_en: { type: "STRING" }, explanation_fr: { type: "STRING" }, severity: { type: "INTEGER" } },
        required: ["turn", "type", "quote", "correction", "explanation_en", "explanation_fr", "severity"],
      },
    },
    strength_en: { type: "STRING" },
    strength_fr: { type: "STRING" },
    top_fix: FIX,
    say_it_better: { type: "OBJECT", nullable: true, properties: { turn: { type: "INTEGER" }, original: { type: "STRING" }, better: { type: "STRING" } }, required: ["turn", "original", "better"] },
    summary_en: { type: "STRING" },
    summary_fr: { type: "STRING" },
    summary_l1: { type: "STRING", nullable: true },
  },
  required: ["criteria", "confidence", "errors", "strength_en", "strength_fr", "top_fix", "summary_en", "summary_fr"],
};

export async function POST(req: Request) {
  const g = await guard(req, "speaking");
  if (g instanceof Response) return g;
  const b = await readJson<Body>(req, 30_000);
  const sc = b?.scenario_id ? scenarioById(b.scenario_id) : undefined;
  const bp = SPEAKING_BLUEPRINTS.find((x) => x.id === sc?.blueprint_id);
  const turns = (Array.isArray(b?.turns) ? b!.turns : []).slice(0, 40).map((t) => ({ speaker: t.speaker === "learner" ? "learner" : "examiner", text: String(t.text ?? "").slice(0, 1200) }));
  if (!sc || !bp || !turns.some((t) => t.speaker === "learner")) return json({ error: "validation" }, 400);
  const l1 = typeof b?.l1 === "string" && L1_NAME[b.l1] ? L1_NAME[b.l1] : null;
  let n = 0;
  const transcript = turns.map((t) => (t.speaker === "learner" ? `[Candidat · tour ${++n}] ${t.text}` : `[Examinateur] ${t.text}`)).join("\n");
  const system = `You are a certified ${bp.exam === "TCF_CANADA" ? "TCF Canada" : "TEF Canada"} speaking examiner and a kind, concise coach for adult immigrants to Canada.
Task: ${bp.name} — ${bp.short_en}. ${bp.instructions_en}
Situation: ${sc.task_fr}
You only have the TRANSCRIPT${b?.typed ? " (the candidate typed instead of speaking)" : " (speech-to-text, so ignore punctuation and small recognition slips)"}. Do not judge pronunciation or fluency — they are measured elsewhere.
Score on the NCLC scale (1–12, one decimal): task (did they do what the task asks, interact, ask/answer, argue), coherence, lexicon, grammar. NCLC 4 = short simple answers with frequent errors; 7 = develops ideas clearly with good control; 9 = precise, nuanced, complex forms. Very short participation must score low. Never inflate. Score each criterion on its own evidence: easy, natural-sounding French must not raise grammar, lexicon or task (the overall level is anchored to the weakest of those three, so be exact there).
errors: the most important (max 8). "turn" = the candidate turn number; "quote" copied exactly from that turn; pick the closest type, OTHER if none fits.
say_it_better: take the candidate's weakest sentence and give a natural, exam-level version (same idea, one or two sentences).
summary_en / summary_fr: 2 short warm sentences, no level number. summary_l1: ${l1 ? `the same in ${l1}` : "null"}. Explanations under 25 words.`;
  try {
    const r = await generate<Record<string, unknown>>({ system, user: transcript, schema: SCHEMA, temperature: 0.2, maxTokens: 5000 });
    return json({ ...r.data, model: r.model, ms: r.ms });
  } catch (e) {
    return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
  }
}
