/**
 * Adaptive MCQ sets (PRD M6): pick the next item with information closest to the current θ within
 * the target skill/accent; 10-item practice sets; exam-timing mode. Pure functions so they are tested.
 */
import type { ListenAccent, McqItem, McqQType, McqResponse, McqResult, McqSkill, Stimulus } from "@/lib/types";
import { bFromLevel, eap, nclcFromTheta, nclcSdFromSe, selectNext } from "@/lib/ml/irt";
import { wordCount } from "./bank";

export const PRACTICE_SIZE = 10;
export const DIAGNOSTIC_SIZE = 8;
export const MOCK_MCQ_SIZE = 12;
/** Gap Radar AC: per-skill SD ≤ 0.8. After 8 items, keep going (max +2) only while SD is above it. */
export const DIAGNOSTIC_MAX_SD = 0.8;
export const DIAGNOSTIC_MAX_EXTRA = 2;
export function diagnosticShouldExtend(se: number, answered: number, size: number) {
  return answered >= size && size < DIAGNOSTIC_SIZE + DIAGNOSTIC_MAX_EXTRA && nclcSdFromSe(se) > DIAGNOSTIC_MAX_SD;
}

export function itemB(i: Pick<McqItem, "irt_b" | "level_target">) {
  return i.irt_b ?? bFromLevel(i.level_target);
}

export function candidatesFor(bank: McqItem[], stimuli: Map<string, Stimulus>, skill: McqSkill, accent: ListenAccent | "mix" | null) {
  return bank.filter((i) => {
    if (i.skill !== skill || i.status !== "live") return false;
    if (skill !== "listening" || !accent || accent === "mix") return true;
    return stimuli.get(i.stimulus_id)?.accent === accent;
  });
}

/**
 * Next item by maximum information at θ. Penalties keep sets varied: items already answered in this
 * set are excluded; items seen in earlier sets cost 0.08; a different passage costs a little (0.01)
 * so reading sets tend to finish a passage’s questions before moving on.
 */
/**
 * Next question, one text at a time: while the current text (or recording) still has unanswered questions, they come
 * next, in the text's own order — the passage never changes mid-way. Then a new text is chosen adaptively (its average
 * difficulty closest to θ), preferring texts whose questions fit in the questions left in the set.
 */
export function pickNext(args: { theta: number; pool: McqItem[]; answered: string[]; seenBefore: Record<string, number>; lastStimulus: string | null; remaining?: number }): McqItem | null {
  const done = new Set(args.answered);
  const open = args.pool.filter((i) => !done.has(i.id));
  if (args.lastStimulus) {
    const same = open.find((i) => i.stimulus_id === args.lastStimulus);
    if (same) return same;
  }
  const byStim = new Map<string, McqItem[]>();
  for (const i of open) byStim.set(i.stimulus_id, [...(byStim.get(i.stimulus_id) ?? []), i]);
  const cand = [...byStim.entries()].map(([sid, xs]) => ({
    id: sid,
    b: xs.reduce((a, i) => a + itemB(i), 0) / xs.length,
    penalty:
      Math.min(0.2, 0.08 * Math.max(...xs.map((i) => args.seenBefore[i.id] ?? 0))) +
      (args.remaining != null && xs.length > args.remaining ? 0.05 * (xs.length - args.remaining) : 0),
    first: xs[0],
  }));
  return selectNext(args.theta, cand)?.first ?? null;
}

/** Fixed sections (mocks): keep each text's questions together, texts easiest first. */
export function groupByStimulus(items: McqItem[]): McqItem[] {
  const by = new Map<string, McqItem[]>();
  for (const i of items) by.set(i.stimulus_id, [...(by.get(i.stimulus_id) ?? []), i]);
  const avg = (xs: McqItem[]) => xs.reduce((a, i) => a + itemB(i), 0) / xs.length;
  return [...by.values()].sort((a, b) => avg(a) - avg(b)).flat();
}

export function estimate(responses: McqResponse[], bank: Map<string, McqItem>, priorTheta: number) {
  const rs = responses.map((r) => ({ b: itemB(bank.get(r.item_id)!), correct: r.correct }));
  return eap(rs, priorTheta, 1);
}

const TIPS: Record<McqQType, { en: string; fr: string }> = {
  gist: { en: "Main idea: read the title and the first and last sentences before the details — the gist usually lives there.", fr: "Idée générale : lisez le titre, la première et la dernière phrase avant les détails — l’essentiel s’y trouve souvent." },
  detail: { en: "Details: underline the key word in the question, then scan for it (or a synonym) instead of rereading everything.", fr: "Détails : repérez le mot clé de la question, puis cherchez-le (ou un synonyme) sans tout relire." },
  numbers: { en: "Numbers & dates: write them down as you hear or read them — distractors often use a number that is also mentioned.", fr: "Nombres et dates : notez-les au fur et à mesure — les pièges reprennent souvent un autre nombre cité." },
  inference: { en: "Inference: the answer is rarely a word-for-word quote. Look for connectors like « pourtant », « mais », « donc » — they carry the hidden meaning.", fr: "Inférence : la réponse est rarement une citation exacte. Repérez « pourtant », « mais », « donc » — ils portent le sens caché." },
  attitude: { en: "Attitude: listen for tone words (« malheureusement », « honnêtement ») and conditions (« tant que ») — they reveal what the speaker feels.", fr: "Attitude : écoutez les mots de ton (« malheureusement », « honnêtement ») et les conditions (« tant que »)." },
  vocab: { en: "Words in context: replace the expression with each option in the sentence — the one that keeps the meaning wins.", fr: "Mots en contexte : remplacez l’expression par chaque option dans la phrase — celle qui garde le sens est la bonne." },
  reference: { en: "Reference words: « il », « elle », « eux », « cela » point back — look at the previous sentence for a noun of the same gender and number.", fr: "Mots de référence : « il », « elle », « eux », « cela » renvoient en arrière — cherchez un nom de même genre et nombre juste avant." },
  instructions: { en: "Instructions: focus on verbs of action (« faites », « dirigez-vous ») — that’s where the task is.", fr: "Consignes : concentrez-vous sur les verbes d’action (« faites », « dirigez-vous »)." },
  argument: { en: "Argument: find the author’s claim first, then ask “what evidence?” — opinion pieces often concede before they argue.", fr: "Argumentation : trouvez d’abord la thèse, puis la preuve — les textes d’opinion concèdent souvent avant d’argumenter." },
};

/** Coach strategy tips (templated preview of the Coach agent): weakest question types first. */
export function coachTips(byQ: McqResult["by_qtype"], skill: McqSkill, avgMs: number, timed: boolean) {
  const weak = (Object.entries(byQ) as [McqQType, { correct: number; total: number }][])
    .filter(([, v]) => v.total > 0 && v.correct < v.total)
    .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)
    .slice(0, 2)
    .map(([k]) => TIPS[k]);
  if (skill === "reading" && avgMs > 75000)
    weak.push({ en: timed ? "Time: you averaged over 75 s a question. Skim the questions first, then read with a purpose." : "Time: over 75 s a question. In the exam, skim the questions first, then read with a purpose.", fr: "Temps : plus de 75 s par question. Survolez d’abord les questions, puis lisez avec un objectif." });
  if (!weak.length) weak.push({ en: "Clean set. Next time try exam mode — one listen only, or a timer for reading.", fr: "Série sans faute. Essayez le mode examen : une seule écoute, ou un minuteur pour la lecture." });
  return weak.slice(0, 3);
}

export function scoreSet(args: { skill: McqSkill; responses: McqResponse[]; bank: Map<string, McqItem>; stimuli: Map<string, Stimulus>; priorTheta: number; timed: boolean }): McqResult {
  const { theta, se } = estimate(args.responses, args.bank, args.priorTheta);
  const by: McqResult["by_qtype"] = {};
  for (const r of args.responses) {
    const it = args.bank.get(r.item_id)!;
    const e = (by[it.qtype] ??= { correct: 0, total: 0 });
    e.total += 1;
    if (r.correct) e.correct += 1;
  }
  const total = args.responses.length;
  const correct = args.responses.filter((r) => r.correct).length;
  const avg = total ? Math.round(args.responses.reduce((s, r) => s + r.ms, 0) / total) : 0;
  // reading speed: words of each passage ÷ time spent on its questions
  let wpm: number | null = null;
  if (args.skill === "reading" && total) {
    const perStim = new Map<string, number>();
    for (const r of args.responses) {
      const sid = args.bank.get(r.item_id)!.stimulus_id;
      perStim.set(sid, (perStim.get(sid) ?? 0) + r.ms);
    }
    let words = 0;
    let ms = 0;
    for (const [sid, t] of perStim) {
      words += wordCount(args.stimuli.get(sid)?.text ?? "");
      ms += t;
    }
    wpm = ms > 0 ? Math.round(words / (ms / 60000)) : null;
  }
  return {
    nclc: Math.round(nclcFromTheta(theta) * 10) / 10,
    nclc_sd: Math.round(nclcSdFromSe(se) * 100) / 100,
    theta,
    se,
    correct,
    total,
    avg_ms: avg,
    wpm,
    by_qtype: by,
    tips: coachTips(by, args.skill, avg, args.timed),
  };
}

/** Exam-timing: reading ≈ 90 s a question (TEF/TCF pace), listening is paced by the clips. */
export function timeLimitFor(skill: McqSkill, size: number, mode: "practice" | "exam") {
  if (mode !== "exam") return null;
  return skill === "reading" ? Math.round(size * 90) : Math.round(size * 75);
}
