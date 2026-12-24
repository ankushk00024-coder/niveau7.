/**
 * The speaking examiner. It chooses among prepared, pre-recorded lines, so the voice is instant and human; the AI only
 * tells it what the learner meant (`insight`: mood, what was already answered, which fact was asked, a live answer to an
 * unexpected question). Without an insight the rules decide alone. No line is ever said twice unless the learner asks.
 */
import { ASK, CLOSE, FRIEND, OPENING_WARM, OPENING_WARM_TU, PLAIN, REACT, THINKING, THINKING_TU } from "./examiner-lines";
import type { ExaminerInsight, ExaminerState, LostKind, Persona, SpeakingMode, SpeakingScenario, VoiceStyle } from "@/lib/types";

export interface ExaminerTurn {
  reply_fr: string;
  voice_style: VoiceStyle;
  should_end: boolean;
  internal_note: string;
  state: ExaminerState;
}

const ENGLISH = new Set("the and is are am was were you your my me he she they we it this that these those what which who where when why how please hey hello hi thanks thank yes good something nothing want would like can could have has had do does did not don't i'm it's to for with of from about because but very really speak english french know think go going get make time day".split(" "));
const FRENCH = new Set("le la les un une des du de et est es suis sont je j tu il elle on nous vous ils elles que qui ou mais pour dans avec sur pas ne ce c cette mon ma mes ton ta tes son sa ses votre vos au aux en y a ai as avez ont oui non bonjour merci quel quelle combien comment quand pourquoi parce aime voudrais tres bien d l s n qu m t".split(" "));
/** Clearly answered in English — so the examiner reacts even when the AI is late or off. Needs several plain signs. */
export function looksEnglish(text: string) {
  const w = norm(text).split(/[^a-z']+/).filter(Boolean);
  const en = w.filter((x) => ENGLISH.has(x)).length;
  const fr = w.flatMap((x) => (ENGLISH.has(x) ? [] : x.split("'"))).filter((x) => FRENCH.has(x)).length;
  return en >= 2 && en >= w.length * 0.4 && fr * 2 < en;
}
/** Why the examiner can't follow this answer (null = they can). */
export function lostIn(text: string, ai: ExaminerInsight | null): LostKind | null {
  if (looksEnglish(text)) return "not_french";
  return ai && (ai.wants === "unclear" || ai.wants === "off_topic" || ai.wants === "not_french") ? ai.wants : null;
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
  /** what the AI understood (null = not available in time: the rules decide alone) */
  insight?: ExaminerInsight | null;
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

/** Whole-word (or whole-phrase) match on normalised text — "ou" must not match inside "coute" — in the singular or plural ("jour" finds "jours"). */
export function hasWord(text: string, kw: string) {
  const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${esc}[sx]?([^a-z0-9]|$)`).test(text);
}

const QUESTION_STARTS = ["est-ce", "est ce", "quel", "quelle", "quels", "quelles", "combien", "ou ", "quand", "comment", "pourquoi", "pourriez", "pouvez", "puis-je", "avez-vous", "as-tu", "y a-t-il", "y a t il", "c'est combien", "est-il", "est-elle", "je voudrais savoir", "j'aimerais savoir", "qu'est-ce"];
export function isQuestion(text: string) {
  const t = norm(text).trim();
  return t.includes("?") || QUESTION_STARTS.some((q) => t.startsWith(q) || t.includes(` ${q}`)) || /\b\w+-(vous|tu|il|elle|on)\b/.test(t);
}
/** Everyday words for a fact, tried only when the scenario's own words find nothing ("Quels sont les horaires ?"). */
const TIMES = ["horaire", "heure", "quand", "jour", "ouvert", "ouvre", "ferme", "commence", "finit"];
const PLACES = ["ou est", "ou se", "ou c'est", "c'est ou", "adresse", "situe", "endroit", "lieu", "quartier"];
const COMMON: Record<string, string[]> = {
  ...Object.fromEntries(["hours", "time", "days", "schedule"].map((s) => [s, TIMES])),
  ...Object.fromEntries(["price", "cost"].map((s) => [s, ["prix", "combien", "tarif", "cout", "coute", "cher", "payer", "gratuit", "frais"]])),
  ...Object.fromEntries(["place", "location"].map((s) => [s, PLACES])),
  register: ["inscrire", "inscription", "inscris", "reserver", "reservation"],
  bring: ["apporter", "amener", "materiel", "besoin"],
  parking: ["stationnement", "stationner", "garer", "parking", "voiture"],
};
export function factsAsked<T extends { slot: string; keywords: string[] }>(info: T[], text: string): T[] {
  const t = norm(text);
  const own = info.filter((s) => s.keywords.some((k) => hasWord(t, norm(k))));
  if (own.length) return own;
  const plain = t.replace(/combien d(e |')/g, ""); // "combien de temps" is not about the price
  // at the daycare "place" means a free spot, not an address
  return info.filter((s) => (s.slot !== "place" || s.keywords.includes("où")) && COMMON[s.slot]?.some((k) => hasWord(plain, k)));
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

const reg = (sc: SpeakingScenario): "tu" | "vous" => (sc.tutoie || sc.blueprint_id === "TEF_EO_B" ? "tu" : "vous");

/** A line from the bank that this examiner hasn't said yet; when all were said, "" (or the one said longest ago if `required`). */
export function pickFresh(bank: readonly string[], state: ExaminerState, seed: number, required = false): string {
  const said = state.said ?? [];
  const at = (line: string) => Math.max(...examinerSentences(line).map((x) => said.lastIndexOf(x)));
  const left = bank.filter((l) => at(l) < 0);
  if (left.length) return left[Math.abs(seed) % left.length];
  return required ? [...bank].sort((x, y) => at(x) - at(y))[0] : "";
}

/** The lines of a bank that don't start with the same word as the line said right after ("D’accord… D’accord, mais…"). */
export function notEchoing(bank: readonly string[], next: string): readonly string[] {
  const first = (l: string) => norm(l).split(/[^a-z0-9']+/).filter(Boolean)[0] ?? "";
  const left = bank.filter((l) => first(l) !== first(next));
  return left.length ? left : bank;
}

const REPEAT = /(repet|redire|redites|redis|reformul|plus lentement|pas (bien |tout )?(compris|entendu|saisi)|(^| )pardon ?\?|comprends pas)/;
/** "Pouvez-vous répéter ?" — short requests only, so a long answer containing "je n'ai pas compris…" isn't one. */
export function isRepeatRequest(text: string) {
  return text.trim().split(/\s+/).length <= 12 && REPEAT.test(norm(text));
}
const BYE = /(au revoir|bonne journee|bonne soiree|a bientot|c'est tout\b|plus de question|(pas|aucune) (d')?autres? question)/;
function isGoodbye(text: string) {
  return BYE.test(norm(text)) && !text.includes("?");
}
/** Fewer words than this is a thin answer — a beginner's short sentence is a full answer at their level. */
export function thinBelow(level: number) {
  return level <= 2.5 ? 2 : level <= 3.5 ? 4 : level <= 5 ? 7 : 12;
}

export function openingTurn(scenario: SpeakingScenario, persona: Persona, pressure: number, mode: SpeakingMode): ExaminerTurn {
  const warm = mode === "confidence" || pressure <= 2;
  const reply = cap(warm ? `${scenario.opening_fr} ${reg(scenario) === "tu" ? OPENING_WARM_TU : OPENING_WARM}` : scenario.opening_fr);
  return { reply_fr: reply, voice_style: styleFor(persona, pressure, mode), should_end: false, internal_note: `open:${scenario.blueprint_id}`, state: { ...initialState(), said: examinerSentences(reply), last: scenario.opening_fr } };
}

export function examinerReply(input: ExaminerInput): ExaminerTurn {
  const { scenario, persona, pressure, mode, learnerText, timeRemainingSec } = input;
  const ai = input.insight ?? null;
  const state: ExaminerState = { ...input.state, asked: [...input.state.asked], notes: [...input.state.notes], said: [...(input.state.said ?? [])], turns: input.state.turns + 1 };
  const style = styleFor(persona, pressure, mode);
  const warm = style === "warm";
  const r = reg(scenario);
  const seed = state.turns * 7 + learnerText.length;
  const make = (reply: string, note: string, end: boolean): ExaminerTurn => {
    const line = cap(reply.replace(/\s+/g, " ").trim());
    state.said = [...(state.said ?? []), ...examinerSentences(line)];
    return { reply_fr: line, voice_style: style, should_end: end, internal_note: note, state: end ? { ...state, ended: true } : state };
  };
  const done = (reply: string, note: string) => make(reply, note, true);
  const say = (reply: string, note: string) => make(reply, note, false);
  /** say it and remember it as the thing to repeat on request */
  const ask = (before: string, line: string, note: string) => {
    state.last = line;
    return say(`${before} ${line}`, note);
  };
  const fresh = (bank: readonly string[], required = false) => pickFresh(bank, state, seed, required);

  // Time is up → close cleanly (PRD: session ends cleanly on time)
  if (timeRemainingSec != null && timeRemainingSec <= 12) return done(ASK.timeUp[r][0], "time_up");
  const words = learnerText.trim().split(/\s+/).filter(Boolean).length;
  const interrupt = pressure >= 4 && mode !== "confidence" && words > 80 ? fresh(ASK.interrupt[r]) : "";
  const wantsRepeat = isRepeatRequest(learnerText) || (ai?.wants === "repeat" && words <= 15);

  // An answer a person couldn't follow is never passed over: say so, at most twice about the same thing, then move on
  const lost = wantsRepeat ? null : lostIn(learnerText, ai);
  const infoTask = scenario.blueprint_id === "TEF_EO_A" || scenario.blueprint_id === "TCF_EO_T2";
  if (lost && (lost === "not_french" || words >= 3) && !(infoTask && lost === "off_topic")) {
    const at = `lost:${infoTask ? state.asked.filter((a) => !a.includes(":")).length : scenario.blueprint_id === "TEF_EO_B" ? state.objection_idx : state.asked.filter((a) => a.startsWith("q:")).length}`;
    const times = state.asked.filter((a) => a === at).length;
    if (times < 2) {
      state.asked.push(at);
      if (lost === "not_french") return say(fresh(ASK.notFrench[r], true), `not_french:${times}`);
      if (lost === "off_topic" && !times && state.last) return ask(fresh(ASK.offTopic[r], true), state.last, "off_topic");
      const line = fresh(scenario.blueprint_id === "TEF_EO_B" ? FRIEND.offTopicWarm : ASK.unclear[r]);
      if (line) return say(line, `${lost}:${times}`);
    }
  }

  switch (scenario.blueprint_id) {
    case "TEF_EO_A":
    case "TCF_EO_T2": {
      const info = scenario.info ?? [];
      const byWord = factsAsked(info, learnerText);
      // what the AI understood wins over keywords (it knows "ça revient à combien ?" is about the price)
      const understood = ai ? info.filter((s) => ai.slots.includes(s.slot)) : byWord;
      // "C'est combien déjà ?" asks for one fact again, not for the last sentence again
      const again = ai?.wants === "repeat" && !isRepeatRequest(learnerText) ? byWord.filter((s) => state.asked.includes(s.slot)) : [];
      const matches = understood.length ? understood : again;
      const news = matches.filter((m) => !state.asked.includes(m.slot)).slice(0, 2);
      const closing = scenario.closing_fr ?? CLOSE.info[r][0];
      if (news.length) {
        news.forEach((m) => state.asked.push(m.slot));
        const praise = isPolite(learnerText) && warm && state.turns % 3 === 1 ? fresh(["Bonne question."]) : "";
        const answer = news.map((m) => m.answer_fr).join(" ");
        const all = info.every((x) => state.asked.includes(x.slot));
        const tail = all ? fresh(ASK.allTold[r]) : pressure >= 4 && state.turns % 3 === 0 ? fresh(["Autre chose ?"]) : "";
        state.last = answer;
        return say(`${interrupt} ${praise} ${answer} ${tail}`, `revealed:${news.map((f) => f.slot).join(",")}${all ? ";all_revealed" : ""}`);
      }
      if (wantsRepeat && !matches.length && state.last) return ask(fresh(ASK.repeat[r], true), state.last, "repeat_request");
      if (matches.length) {
        state.last = matches[0].answer_fr;
        return say(`${fresh(ASK.already[r], true)} ${matches[0].answer_fr}`, `repeat:${matches[0].slot}`);
      }
      if (state.asked.length > 0 && (isGoodbye(learnerText) || ai?.wants === "bye")) return done(scenario.closing_fr ?? ASK.bye[r][0], "goodbye");
      // a real question the prepared facts don't cover: the AI answers it in character
      if (ai?.answer_fr) {
        state.last = ai.answer_fr;
        return say(`${fresh(r === "tu" ? THINKING_TU : THINKING)} ${ai.answer_fr}`, "answered_live");
      }
      if (info.length > 0 && info.every((x) => state.asked.includes(x.slot))) return done(closing, "complete");
      if (ai ? ai.wants !== "unclear" && !isQuestion(learnerText) : !isQuestion(learnerText)) return say(fresh(ASK.question[r], true), "not_a_question");
      if (ai?.wants === "unclear") return say(fresh(ASK.unclear[r], true), "unclear");
      return say(fresh(ASK.unknown[r], true), "unknown_slot");
    }

    case "TEF_EO_B": {
      const obj = scenario.objections ?? [];
      const q = argumentQuality(learnerText);
      // 0 = the opening line (already an objection), 1 = the first prepared one…
      const idx = state.objection_idx;
      const next = () => obj[state.objection_idx - 1];
      if (wantsRepeat && state.last) return ask(fresh(ASK.repeat.tu, true), state.last, "repeat_request");
      const tries = state.asked.filter((a) => a === `try:${idx}`).length;
      // The bar rises with pressure: 1–2 accept a weak argument, 3 needs a real one, 4–5 need an example
      const needed = mode === "confidence" || pressure <= 2 ? 1 : pressure === 3 ? 2 : 3;
      const ok = q >= needed || (q >= needed - 1 && tries >= (pressure >= 4 ? 2 : 1));
      const giveUp = !ok && tries >= 2; // never circle on one objection: change the subject, without conceding
      if (ok || giveUp) {
        if (ok) state.conceded++;
        state.objection_idx = idx + 1;
        // a friend who listens doesn't say "c'est cher" just after hearing "c'est gratuit" (at most 2, so the debate stays a debate)
        while (state.objection_idx < obj.length && ai?.covered.includes(state.objection_idx - 1) && state.asked.filter((a) => a.startsWith("skip:")).length < 2) {
          state.asked.push(`skip:${state.objection_idx}`);
          state.conceded++;
          state.objection_idx++;
        }
        const concede = fresh(notEchoing(giveUp ? FRIEND.pass : q >= 3 ? FRIEND.strong : FRIEND.weak, next() ?? FRIEND.won));
        if (state.objection_idx > obj.length) {
          const convinced = pressure >= 5 ? state.conceded > obj.length : state.conceded * 2 > obj.length;
          return done(`${interrupt} ${concede} ${convinced ? FRIEND.won : FRIEND.maybe}`, `final:conceded=${state.conceded}/${obj.length + 1}`);
        }
        return ask(`${interrupt} ${concede}`, next(), `${ok ? "concede" : "pass"}:${idx};q=${q}`);
      }
      state.asked.push(`try:${idx}`);
      if (q === 0) return say(`${interrupt} ${fresh(warm ? FRIEND.offTopicWarm : FRIEND.offTopic, true)}`, `no_answer:${idx}`);
      return say(`${interrupt} ${fresh(pressure >= 4 ? FRIEND.hard : warm ? FRIEND.soft : FRIEND.mid, true)}`, `push:${idx};q=${q};needed=${needed}`);
    }

    case "TCF_EO_T1":
    case "TCF_EO_T3": {
      const opinion = scenario.blueprint_id === "TCF_EO_T3";
      const lines = (opinion ? scenario.objections : scenario.questions) ?? [];
      const asked = lines.map((_, k) => k).filter((k) => state.asked.includes(`q:${k}`));
      const step = asked.length; // 0 = the learner just answered the opening line
      const current = step ? Number([...state.asked].reverse().find((a) => a.startsWith("q:"))!.slice(2)) : -1;
      if (wantsRepeat && state.last) return ask(fresh(ASK.repeat[r], true), state.last, "repeat_request");
      // a warm, fitting reaction — the mood comes from what the learner really said
      const mood = ai?.mood ?? "neutral";
      const empty = words < 6 || /(sais pas|aucune idee)/.test(norm(learnerText).slice(0, 40));
      const reactTo = (next: string) => (empty && mood === "neutral" ? fresh(notEchoing(PLAIN, next)) : fresh(notEchoing(opinion && (mood === "neutral" || mood === "positive") ? REACT.debate : REACT[mood], next)) || fresh(notEchoing(REACT.neutral, next)));
      const left = lines.map((_, k) => k).filter((k) => !asked.includes(k));
      // don't ask what was already answered (but never cut the interview shorter than three questions)
      const open = left.filter((k) => !ai?.covered.includes(k));
      const pool = open.length || step >= 3 ? open : left.slice(-1);
      const skipped = left.filter((k) => !pool.includes(k));

      // a thin answer gets one follow-up about that very topic — once per question, never the same words twice
      const thin = ai ? ai.thin || ai.wants === "unclear" || words < Math.min(4, thinBelow(scenario.level_target)) : opinion && scenario.level_target >= 5 ? argumentQuality(learnerText) === 0 : words < thinBelow(scenario.level_target);
      const follows = state.asked.filter((a) => a.startsWith("follow:")).length;
      if (thin && !state.asked.includes(`follow:${step}`) && follows < (opinion ? 2 : 3)) {
        const tailored = !opinion ? scenario.follow?.[current + 1] : undefined;
        const line = (tailored && pickFresh([tailored], state, 0)) || fresh(ASK.more[r]);
        if (line) {
          state.asked.push(`follow:${step}`);
          return ask(words >= 3 ? reactTo(line) : "", line, `follow_up:${step}`);
        }
      }
      const close = (opinion ? CLOSE.opinion : CLOSE.interview)[r][0];
      if (!pool.length) return done(`${reactTo(close)} ${close}`, opinion ? "probes_complete" : "interview_complete");
      const k = opinion && ai?.choice != null && pool.includes(ai.choice) ? ai.choice : pool[0];
      skipped.forEach((x) => state.asked.push(`q:${x}`));
      state.asked.push(`q:${k}`);
      state.objection_idx = step + 1;
      return ask(`${interrupt} ${interrupt ? "" : reactTo(lines[k])}`, lines[k], `${opinion ? "probe" : "question"}:${k}`);
    }
  }
  return say(fresh(REACT.neutral, true), "fallback");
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

const uniq = (lines: readonly string[]) => [...new Set(lines.flatMap((l) => examinerSentences(l)))];

/** Shared sentences one scenario may need (reactions, follow-ups, closings) — only those of its task and register. */
export function stockFor(scenario: SpeakingScenario): string[] {
  const r = reg(scenario);
  const base = [r === "tu" ? OPENING_WARM_TU : OPENING_WARM, ...ASK.repeat[r], ...ASK.timeUp[r], ...ASK.interrupt[r], ...ASK.notFrench[r], ...ASK.offTopic[r]];
  switch (scenario.blueprint_id) {
    case "TCF_EO_T1":
      return uniq([...REACT.neutral, ...REACT.positive, ...REACT.empathy, ...REACT.surprise, ...ASK.more[r], ...ASK.unclear[r], ...CLOSE.interview[r], ...base]);
    case "TCF_EO_T3":
      return uniq([...REACT.debate, ...REACT.neutral, ...REACT.positive, ...REACT.empathy, ...REACT.surprise, ...ASK.more[r], ...ASK.unclear[r], ...CLOSE.opinion[r], ...base]);
    case "TEF_EO_B":
      return uniq([...FRIEND.strong, ...FRIEND.weak, ...FRIEND.pass, ...FRIEND.offTopicWarm, ...FRIEND.offTopic, ...FRIEND.hard, ...FRIEND.soft, ...FRIEND.mid, FRIEND.won, FRIEND.maybe, ...base]);
    default:
      return uniq([...(r === "tu" ? THINKING_TU : THINKING), ...ASK.question[r], ...ASK.unknown[r], ...ASK.unclear[r], ...ASK.already[r], ...ASK.allTold[r], ...ASK.bye[r], "Bonne question.", "Autre chose ?", ...CLOSE.info[r], ...base]);
  }
}

/** The scenario's own sentences: opening, questions, follow-ups, objections, answers, closing. */
export function ownSentences(sc: SpeakingScenario): string[] {
  return uniq([sc.opening_fr, ...(sc.questions ?? []), ...(sc.objections ?? []), ...(sc.info ?? []).map((i) => i.answer_fr), ...(sc.follow ?? []), ...(sc.closing_fr ? [sc.closing_fr] : [])]);
}
/** Every sentence a session on this scenario can say (live answers excepted). */
export function scenarioSentences(scenario: SpeakingScenario): string[] {
  return [...new Set([...ownSentences(scenario), ...stockFor(scenario)])];
}
