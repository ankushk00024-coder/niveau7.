/**
 * PREVIEW EXAMINER (A2 stand-in). Deterministic, rule-based behaviour per blueprint so the
 * Examiner Twin can be built and tested before the Model Gateway exists. Same output contract
 * as the PRD agent: { reply_fr (≤ 60 words), voice_style, should_end, internal_note }.
 * TODO(M4 backend): replace with packages/agents/examiner (LLM, streaming) behind the same API.
 */
import type { ExaminerState, Persona, SpeakingMode, SpeakingScenario, VoiceStyle } from "@/lib/types";

export interface ExaminerTurn {
  reply_fr: string;
  voice_style: VoiceStyle;
  should_end: boolean;
  internal_note: string;
  state: ExaminerState;
}

export interface ExaminerInput {
  scenario: SpeakingScenario;
  blueprintId: string;
  persona: Persona;
  pressure: number; // 1–5
  mode: SpeakingMode;
  state: ExaminerState;
  learnerText: string;
  timeRemainingSec: number | null; // null = no timer (Confidence Mode)
}

export const MAX_REPLY_WORDS = 60;

export function initialState(): ExaminerState {
  return { asked: [], objection_idx: 0, conceded: 0, turns: 0, notes: [], ended: false };
}

export function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "'");
}

/** Whole-word (or whole-phrase) match on normalised text — "ou" must not match inside "coute". */
export function hasWord(text: string, kw: string) {
  const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`).test(text);
}

const QUESTION_STARTS = ["est-ce", "est ce", "quel", "quelle", "quels", "quelles", "combien", "ou ", "quand", "comment", "pourquoi", "pourriez", "pouvez", "puis-je", "avez-vous", "as-tu", "y a-t-il", "y a t il", "c'est combien", "est-il", "est-elle", "je voudrais savoir", "j'aimerais savoir", "qu'est-ce"];
export function isQuestion(text: string) {
  const t = norm(text).trim();
  return t.includes("?") || QUESTION_STARTS.some((q) => t.startsWith(q) || t.includes(` ${q}`)) || /\b\w+-(vous|tu|il|elle|on)\b/.test(t);
}
export function isPolite(text: string) {
  const t = norm(text);
  return /(s'il vous plait|pourriez|pourrais|j'aimerais|je voudrais|est-ce que vous|merci|excusez|bonjour)/.test(t);
}

const REASON_MARKERS = ["parce que", "car ", "par exemple", "d'ailleurs", "en plus", "de plus", "puisque", "grace a", "ce qui", "donc", "en effet", "imagine", "imaginez", "par contre", "au contraire", "c'est pour ca", "pour cette raison", "en fait", "selon moi", "a mon avis", "je te promets", "je vous assure", "l'avantage", "surtout", "en revanche", "cependant", "pourtant"];
/** 0 = no real answer, 1 = weak (opinion only), 2 = argument, 3 = argument + example/concession. */
export function argumentQuality(text: string) {
  const t = norm(text);
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words < 5) return 0;
  const markers = REASON_MARKERS.filter((m) => t.includes(m)).length;
  const example = /(par exemple|comme |l'annee derniere|hier|la semaine|mon ami|ma soeur|mon frere|moi-meme|des chiffres|\d)/.test(t);
  const concession = /(c'est vrai que|je comprends|tu as raison|vous avez raison|d'accord, mais|certes)/.test(t);
  if (markers === 0) return words >= 6 ? 1 : 0; // an opinion without a reason
  if (markers >= 1 && words >= 12) return example || concession ? 3 : 2;
  return 1;
}

function pick<T>(arr: T[], i: number) {
  return arr[((i % arr.length) + arr.length) % arr.length];
}

/** Trim to ≤ MAX_REPLY_WORDS, ending on a sentence boundary when possible. */
export function cap(text: string) {
  const words = text.split(/\s+/);
  if (words.length <= MAX_REPLY_WORDS) return text;
  const cut = words.slice(0, MAX_REPLY_WORDS).join(" ");
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("?"), cut.lastIndexOf("!"));
  return end > 20 ? cut.slice(0, end + 1) : `${cut}…`;
}

function styleFor(persona: Persona, pressure: number, mode: SpeakingMode): VoiceStyle {
  if (mode === "confidence" || pressure <= 2) return "warm";
  if (pressure >= 4 || persona.temperament === "brisk") return "brisk";
  return persona.temperament === "warm" ? "warm" : "neutral";
}

const WARM_ACK = ["Très bien.", "Merci, c’est clair.", "D’accord, je vois.", "Parfait.", "C’est intéressant."];
const NEUTRAL_ACK = ["D’accord.", "Je vois.", "Bien.", "Hmm."];

export function openingTurn(scenario: SpeakingScenario, persona: Persona, pressure: number, mode: SpeakingMode): ExaminerTurn {
  const warm = mode === "confidence" || pressure <= 2;
  const reply = warm ? `${scenario.opening_fr} Prenez votre temps, il n’y a pas de piège.` : scenario.opening_fr;
  return { reply_fr: cap(reply), voice_style: styleFor(persona, pressure, mode), should_end: false, internal_note: `open:${scenario.blueprint_id}`, state: initialState() };
}

export function examinerReply(input: ExaminerInput): ExaminerTurn {
  const { scenario, persona, pressure, mode, learnerText, timeRemainingSec } = input;
  const state: ExaminerState = { ...input.state, asked: [...input.state.asked], notes: [...input.state.notes], turns: input.state.turns + 1 };
  const style = styleFor(persona, pressure, mode);
  const warm = style === "warm";
  const tutoie = scenario.blueprint_id === "TEF_EO_B" || scenario.blueprint_id === "TCF_EO_T2";
  const done = (reply: string, note: string): ExaminerTurn => ({ reply_fr: cap(reply), voice_style: style, should_end: true, internal_note: note, state: { ...state, ended: true } });
  const say = (reply: string, note: string): ExaminerTurn => ({ reply_fr: cap(reply), voice_style: style, should_end: false, internal_note: note, state });

  // Time is up → close cleanly (PRD: session ends cleanly on time)
  if (timeRemainingSec != null && timeRemainingSec <= 12) {
    return done(tutoie ? "On doit s’arrêter là. Merci, c’était une bonne discussion !" : "Nous allons nous arrêter ici. Merci beaucoup, c’est terminé.", "time_up");
  }
  const words = learnerText.trim().split(/\s+/).filter(Boolean).length;
  const interrupt = pressure >= 4 && mode !== "confidence" && words > 80 ? (tutoie ? "Attends, attends — " : "Pardon de vous interrompre — ") : "";

  switch (scenario.blueprint_id) {
    case "TEF_EO_A":
    case "TCF_EO_T2": {
      const info = scenario.info ?? [];
      const t = norm(learnerText);
      const matches = info.filter((s) => s.keywords.some((k) => hasWord(t, norm(k))));
      const fresh = matches.filter((m) => !state.asked.includes(m.slot)).slice(0, 2);
      if (fresh.length) {
        fresh.forEach((m) => state.asked.push(m.slot));
        const polite = isPolite(learnerText);
        const praise = polite && warm && state.turns % 3 === 1 ? "Bonne question. " : "";
        const brisk = pressure >= 4 && state.turns % 3 === 0 ? (tutoie ? " Autre chose ?" : " Autre chose ? Je n’ai pas beaucoup de temps.") : "";
        const remaining = info.length - state.asked.length;
        if (remaining === 0) return say(`${interrupt}${praise}${fresh.map((m) => m.answer_fr).join(" ")} Je crois que je vous ai tout dit. Vous avez d’autres questions ?`.replace("vous ai", tutoie ? "t’ai" : "vous ai").replace("Vous avez", tutoie ? "Tu as" : "Vous avez"), `revealed:${fresh.map((f) => f.slot).join(",")};all_revealed`);
        return say(`${interrupt}${praise}${fresh.map((m) => m.answer_fr).join(" ")}${brisk}`, `revealed:${fresh.map((f) => f.slot).join(",")};polite:${polite}`);
      }
      if (matches.length) return say(`Comme je ${tutoie ? "te" : "vous"} l’ai dit, ${matches[0].answer_fr.charAt(0).toLowerCase()}${matches[0].answer_fr.slice(1)}`, `repeat:${matches[0].slot}`);
      if (state.asked.length === info.length && state.asked.length > 0) return done(tutoie ? "Bon, je pense que tu sais tout ! Bon voyage, et raconte-moi au retour." : "Très bien, je pense que vous avez toutes les informations. Merci de votre appel, au revoir !", "complete");
      if (!isQuestion(learnerText))
        return say(pressure >= 4 ? (tutoie ? "Oui… et ta question ?" : "Oui… et votre question, c’est quoi ?") : warm ? (tutoie ? "Prends ton temps. Qu’est-ce que tu veux savoir ?" : "Prenez votre temps. Qu’est-ce que vous voulez savoir ?") : tutoie ? "Qu’est-ce que tu veux savoir exactement ?" : "Que souhaitez-vous savoir exactement ?", "not_a_question");
      return say(pressure >= 4 ? "Je ne suis pas sûr de comprendre la question." : tutoie ? "Hmm, ça je ne sais pas trop. Autre chose ?" : "Hmm, je n’ai pas cette information. Autre chose ?", "unknown_slot");
    }

    case "TEF_EO_B": {
      const obj = scenario.objections ?? [];
      const q = argumentQuality(learnerText);
      const idx = state.objection_idx;
      const tries = state.asked.filter((a) => a === `try:${idx}`).length;
      // The bar rises with pressure: 1–2 accept a weak argument, 3 needs a real one, 4–5 need an example
      const needed = mode === "confidence" || pressure <= 2 ? 1 : pressure === 3 ? 2 : 3;
      const ok = q >= needed || (q >= needed - 1 && tries >= (pressure >= 4 ? 2 : 1));
      if (ok) {
        state.conceded++;
        state.objection_idx = idx + 1;
        const concede = pick(q >= 3 ? ["Bon, là, tu marques un point.", "Ah oui, je n’y avais pas pensé.", "D’accord, c’est un bon argument."] : ["Mouais, admettons.", "Bon, si tu le dis.", "D’accord, peut-être."], state.turns);
        if (state.objection_idx >= obj.length) {
          const convinced = pressure >= 5 ? state.conceded >= obj.length : true;
          return done(`${interrupt}${concede} ${convinced ? "Bon, d’accord, tu m’as convaincu. On essaie ensemble !" : "Je vais quand même y réfléchir…"}`, `final:conceded=${state.conceded}/${obj.length}`);
        }
        return say(`${interrupt}${concede} ${obj[state.objection_idx]}`, `concede:${idx};q=${q}`);
      }
      state.asked.push(`try:${idx}`);
      if (q === 0) return say(`${interrupt}${warm ? "Je ne suis pas sûr de comprendre. " : "Tu ne réponds pas vraiment à ma question. "}${obj[idx]}`, `no_answer:${idx}`);
      const push =
        pressure >= 4
          ? pick(["Non, ça ne me convainc pas du tout. Donne-moi un exemple concret.", "C’est un peu facile, ça. Tu as des preuves ?", "Je ne suis vraiment pas convaincu. Pourquoi ce serait vrai ?"], state.turns)
          : warm
            ? pick(["Hmm, peux-tu m’expliquer un peu plus ?", "Ah oui ? Pourquoi tu dis ça ?"], state.turns)
            : pick(["Mouais, pas très convaincant…", "C’est tout ? Il me faut un meilleur argument.", "Hmm, je ne sais pas…"], state.turns);
      return say(`${interrupt}${push}`, `push:${idx};q=${q};needed=${needed}`);
    }

    case "TCF_EO_T1": {
      const qs = scenario.questions ?? [];
      const i = state.objection_idx;
      const followed = state.asked.includes(`follow:${i}`);
      if (words < 12 && !followed) {
        state.asked.push(`follow:${i}`);
        return say(warm ? "Pouvez-vous m’en dire un peu plus ? Prenez votre temps." : "Pouvez-vous développer un peu ?", `follow_up:${i}`);
      }
      state.objection_idx = i + 1;
      if (i >= qs.length) return done("Très bien, merci. Nous allons passer à la suite.", "interview_complete");
      const ack = pick(warm ? WARM_ACK : NEUTRAL_ACK, state.turns);
      return say(`${ack} ${qs[i]}`, `question:${i}`);
    }

    case "TCF_EO_T3": {
      const probes = scenario.objections ?? [];
      const i = state.objection_idx;
      const q = argumentQuality(learnerText);
      if (q === 0 && !state.asked.includes(`dev:${i}`)) {
        state.asked.push(`dev:${i}`);
        return say(warm ? "Prenez votre temps. Pouvez-vous développer votre idée ?" : "Développez un peu, s’il vous plaît.", `develop:${i}`);
      }
      state.objection_idx = i + 1;
      if (i >= probes.length) return done("Merci, vous avez bien défendu votre point de vue. C’est terminé.", "probes_complete");
      const ack = pick(warm ? WARM_ACK : NEUTRAL_ACK, state.turns);
      return say(`${interrupt}${pressure >= 4 && i >= 2 ? "" : `${ack} `}${probes[i]}`, `probe:${i};q=${q}`);
    }
  }
  return say("D’accord. Continuez.", "fallback");
}

// ── fixed sentences the examiner can say (recorded ahead of time so the voice starts at once) ──────────────────
/** Splits an examiner line into sentences; each is one shared recording, played one after another. */
export function examinerSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?…])\s+(?=[^\s])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Sentences any scenario can use (acknowledgements, follow-ups, pushbacks, closings). */
export const EXAMINER_STOCK: string[] = [
  ...WARM_ACK,
  ...NEUTRAL_ACK,
  "On doit s’arrêter là. Merci, c’était une bonne discussion !",
  "Nous allons nous arrêter ici. Merci beaucoup, c’est terminé.",
  "Bonne question.",
  "Autre chose ?",
  "Autre chose ? Je n’ai pas beaucoup de temps.",
  "Je crois que je vous ai tout dit. Vous avez d’autres questions ?",
  "Je crois que je t’ai tout dit. Tu as d’autres questions ?",
  "Bon, je pense que tu sais tout ! Bon voyage, et raconte-moi au retour.",
  "Très bien, je pense que vous avez toutes les informations. Merci de votre appel, au revoir !",
  "Oui… et ta question ?",
  "Oui… et votre question, c’est quoi ?",
  "Prends ton temps. Qu’est-ce que tu veux savoir ?",
  "Prenez votre temps. Qu’est-ce que vous voulez savoir ?",
  "Qu’est-ce que tu veux savoir exactement ?",
  "Que souhaitez-vous savoir exactement ?",
  "Je ne suis pas sûr de comprendre la question.",
  "Hmm, ça je ne sais pas trop. Autre chose ?",
  "Hmm, je n’ai pas cette information. Autre chose ?",
  "Bon, là, tu marques un point.",
  "Ah oui, je n’y avais pas pensé.",
  "D’accord, c’est un bon argument.",
  "Mouais, admettons.",
  "Bon, si tu le dis.",
  "D’accord, peut-être.",
  "Bon, d’accord, tu m’as convaincu. On essaie ensemble !",
  "Je vais quand même y réfléchir…",
  "Je ne suis pas sûr de comprendre.",
  "Tu ne réponds pas vraiment à ma question.",
  "Non, ça ne me convainc pas du tout. Donne-moi un exemple concret.",
  "C’est un peu facile, ça. Tu as des preuves ?",
  "Je ne suis vraiment pas convaincu. Pourquoi ce serait vrai ?",
  "Hmm, peux-tu m’expliquer un peu plus ?",
  "Ah oui ? Pourquoi tu dis ça ?",
  "Mouais, pas très convaincant…",
  "C’est tout ? Il me faut un meilleur argument.",
  "Hmm, je ne sais pas…",
  "Pouvez-vous m’en dire un peu plus ? Prenez votre temps.",
  "Pouvez-vous développer un peu ?",
  "Très bien, merci. Nous allons passer à la suite.",
  "Prenez votre temps. Pouvez-vous développer votre idée ?",
  "Développez un peu, s’il vous plaît.",
  "Merci, vous avez bien défendu votre point de vue. C’est terminé.",
  "D’accord. Continuez.",
  "Prenez votre temps, il n’y a pas de piège.",
].flatMap(examinerSentences);

/** The sentences one scenario can say: its opening, questions, objections and answers, plus the stock. */
export function scenarioSentences(scenario: SpeakingScenario): string[] {
  const own = [scenario.opening_fr, ...(scenario.questions ?? []), ...(scenario.objections ?? []), ...(scenario.info ?? []).map((i) => i.answer_fr)];
  return [...new Set([...own.flatMap((t) => examinerSentences(cap(t))), ...EXAMINER_STOCK])];
}
