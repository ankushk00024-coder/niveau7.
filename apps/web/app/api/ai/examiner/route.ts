/**
 * POST /api/ai/examiner — phrases the examiner's next line. The exam engine (lib/speaking/examiner.ts) still decides
 * the move (which fact to reveal, which objection, when to end); the model makes it sound like a real person reacting
 * to what the candidate just said. Short timeout: the client falls back to the engine's own line.
 */
import { AiUnavailable, FAST_MODELS, generate, type Schema } from "@/lib/ai/gemini";
import { guard, json, readJson } from "@/lib/ai/auth";
import { ALL_PERSONAS, SPEAKING_BLUEPRINTS, scenarioById } from "@/lib/speaking/content";
import { cleanExaminerLine, examinerLineOk } from "@/lib/ai/examiner-guard";

type Body = { scenario_id?: string; blueprint_id?: string; persona_id?: string; pressure?: number; history?: { speaker: string; text: string }[]; planned_reply_fr?: string; should_end?: boolean };

const SCHEMA: Schema = { type: "OBJECT", properties: { reply_fr: { type: "STRING" } }, required: ["reply_fr"] };
const TONE = ["very gentle and encouraging", "friendly", "neutral and professional", "brisk", "demanding and sceptical"];

export async function POST(req: Request) {
  const g = await guard(req, "examiner");
  if (g instanceof Response) return g;
  const b = await readJson<Body>(req, 12_000);
  const sc = b?.scenario_id ? scenarioById(b.scenario_id) : undefined;
  const bp = SPEAKING_BLUEPRINTS.find((x) => x.id === (b?.blueprint_id ?? sc?.blueprint_id));
  const planned = typeof b?.planned_reply_fr === "string" ? b.planned_reply_fr.slice(0, 600) : "";
  if (!b || !sc || !bp || !planned) return json({ error: "validation" }, 400);
  const persona = ALL_PERSONAS.find((p) => p.id === (b.persona_id ?? sc.persona_id)) ?? ALL_PERSONAS[0];
  const pressure = Math.min(5, Math.max(1, Math.round(Number(b.pressure) || 3)));
  const history = (Array.isArray(b.history) ? b.history : []).slice(-8).map((t) => `${t.speaker === "learner" ? "Candidat" : "Examinateur"}: ${String(t.text ?? "").slice(0, 500)}`).join("\n");
  const system = `Tu joues ${persona.name}, ${persona.role_fr}, dans l’épreuve d’expression orale « ${bp.name} » (${bp.short_fr}). Tempérament : ${persona.temperament}. Ton : ${TONE[pressure - 1]}.
Situation donnée au candidat : ${sc.task_fr}
Le moteur d’examen a déjà choisi ton prochain coup : « ${planned} »
Règles :
- Commence TOUJOURS par une courte réaction (3 à 10 mots) à ce que le candidat vient de dire, en reprenant un de ses mots ou une de ses idées (ex. « Rencontrer des gens, d’accord… »).
- Puis fais ton coup avec tes propres mots : même intention et même contenu (même information, même objection, même question, même clôture). N’invente aucun fait, ne répète pas mot pour mot.
- Uniquement en français, phrases naturelles à l’oral, 45 mots maximum. Pas d’anglais, pas de traduction, pas de correction, pas de note ni de conseil.
${b.should_end ? "- C’est la fin de l’épreuve : conclus poliment." : ""}`;
  try {
    const r = await generate<{ reply_fr: string }>({ system, user: `Conversation jusqu’ici :\n${history || "(début)"}\n\nTa réplique :`, schema: SCHEMA, temperature: 0.5, maxTokens: 300, budgetMs: 9000, timeoutMs: 8000, models: FAST_MODELS });
    // only what the examiner says out loud: no labels, stage directions, English or pieces of these instructions
    const reply = cleanExaminerLine(String(r.data.reply_fr ?? ""), persona.name);
    const check = examinerLineOk(reply);
    if (!check.ok) {
      console.warn(JSON.stringify({ scope: "examiner", msg: "line_rejected", why: check.reason, model: r.model }));
      return json({ error: "rejected" }, 422);
    }
    return json({ reply_fr: reply, model: r.model, ms: r.ms });
  } catch (e) {
    return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
  }
}
