/**
 * PREVIEW SPEAKING SCORER — score_speaking stand-in: signals + transcript → 3 graders → judge →
 * calibrator v0 → coach (with timestamps for tap-to-replay). Deterministic and labelled
 * simulated in the UI. TODO(M4 backend): Grader Panel on the speaking rubric via the gateway.
 */
import { anchoredOverall } from "./overall";
import type { Drill, GraderVote, SpeakingMoment, SpeakingResult, SpeakingScenario, SpeakingSession } from "@/lib/types";
import { applyFixes, ERROR_META, findErrors } from "@/lib/writing/scorer";
import { argumentQuality, isPolite, isQuestion, norm } from "./examiner";
import { estimateTimings, speechSignals, tokens } from "@/lib/ml/speech";

export const SPEAKING_MODEL_VERSION = "preview-speaking-v0";

const SPEAK_META: Record<string, { en: string; fr: string; why_en: string; why_fr: string; drill_en: string; drill_fr: string; micro: string }> = {
  FILLED_PAUSES: { micro: "SPK_FLUENCY", en: "Swap “euh” for a thinking phrase", fr: "Remplacer « euh » par une formule", why_en: "Filled pauses make you sound unsure. “Alors, voyons…” or “C’est une bonne question…” buy time and sound fluent.", why_fr: "Les « euh » donnent une impression d’hésitation. « Alors, voyons… » ou « C’est une bonne question… » font gagner du temps avec aisance.", drill_en: "Answer 5 quick questions starting with a thinking phrase.", drill_fr: "Répondez à 5 questions en commençant par une formule de réflexion." },
  SHORT_ANSWERS: { micro: "SPK_RANGE", en: "Develop each answer", fr: "Développer chaque réponse", why_en: "Short answers leave the examiner nothing to score. Aim for: answer → reason → example.", why_fr: "Des réponses courtes ne donnent rien à évaluer. Visez : réponse → raison → exemple.", drill_en: "Give 3 answers of 3 sentences each: answer, reason, example.", drill_fr: "Donnez 3 réponses de 3 phrases : réponse, raison, exemple." },
  QUESTION_FORMS: { micro: "SPK_QUESTIONS", en: "Vary your question forms", fr: "Varier la forme des questions", why_en: "TEF Section A rewards clear, polite and varied questions: est-ce que, inversion, pourriez-vous…", why_fr: "La section A récompense des questions claires, polies et variées : est-ce que, inversion, pourriez-vous…", drill_en: "Ask the same 4 questions in 3 different forms each.", drill_fr: "Posez 4 questions sous 3 formes différentes chacune." },
  LEXICAL_RANGE: { micro: "SPK_RANGE", en: "Swap one plain word per answer", fr: "Remplacer un mot simple par réponse", why_en: "Your answers are clear; precise words (“économiser”, “un inconvénient”, “s’épanouir”) are what lift you past 7.", why_fr: "Vos réponses sont claires ; des mots précis (« économiser », « un inconvénient », « s’épanouir ») vous feront dépasser le 7.", drill_en: "Rephrase 5 answers replacing bon / chose / faire with precise words.", drill_fr: "Reformulez 5 réponses en remplaçant bon / chose / faire par des mots précis." },
  COMPLEX_FORMS: { micro: "SPK_TENSES", en: "Add one complex form per answer", fr: "Ajouter une structure complexe par réponse", why_en: "Examiners look for range: a subjunctive (“il faut que…”), a conditional (“si j’avais…, je…”) or a relative (“ce dont…”).", why_fr: "Les examinateurs cherchent de la variété : un subjonctif (« il faut que… »), un conditionnel (« si j’avais…, je… ») ou un relatif (« ce dont… »).", drill_en: "Answer 4 questions, each with a subjunctive or a conditional.", drill_fr: "Répondez à 4 questions, chacune avec un subjonctif ou un conditionnel." },
  PACE: { micro: "SPK_FLUENCY", en: "Keep a steady pace", fr: "Garder un débit régulier", why_en: "Aim for a natural 110–160 words a minute: not rushed, without long silences.", why_fr: "Visez un débit naturel de 110 à 160 mots par minute : sans précipitation, sans longs silences.", drill_en: "Record a 60-second answer twice; the second time, cut the long pauses.", drill_fr: "Enregistrez deux fois une réponse de 60 secondes ; la seconde fois, réduisez les longues pauses." },
  NO_EXAMPLES: { micro: "SPK_ARGUMENT", en: "Back every argument with an example", fr: "Appuyer chaque argument sur un exemple", why_en: "Objections only fall to concrete arguments. Add “par exemple…” after each claim.", why_fr: "Les objections ne tombent que devant du concret. Ajoutez « par exemple… » après chaque idée.", drill_en: "Answer 3 objections with claim → example → conclusion.", drill_fr: "Répondez à 3 objections : idée → exemple → conclusion." },
};
const EXAMPLES: Record<string, [string, string]> = {
  FILLED_PAUSES: ["Euh… je pense que… euh… c’est bien.", "Alors, voyons… je pense que c’est une bonne idée."],
  SHORT_ANSWERS: ["Oui, j’aime ça.", "Oui, j’aime beaucoup ça, parce que ça me détend. Par exemple, le dimanche…"],
  QUESTION_FORMS: ["Le prix ? Le quartier ? La date ?", "Pourriez-vous me dire le prix ? Où se trouve l’appartement ? Est-ce qu’il est libre en février ?"],
  NO_EXAMPLES: ["C’est bien parce que c’est bien.", "C’est utile, parce que ça fait gagner du temps : par exemple, je…"],
  LEXICAL_RANGE: ["C’est une bonne chose pour faire des économies.", "C’est un excellent moyen d’économiser."],
  COMPLEX_FORMS: ["Les entreprises doivent faire des réunions.", "Il faudrait que les entreprises organisent des réunions."],
  PACE: ["(longue pause)… je pense… (longue pause)… que oui.", "Je pense que oui, et voici pourquoi : …"],
  CONNECTOR_REPETITION: ["C’est cher et c’est loin et c’est long.", "C’est cher ; de plus, c’est loin. Par conséquent, c’est long."],
};
const META = (t: string) => SPEAK_META[t] ?? ERROR_META[t];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
const clamp = (v: number, lo = 3, hi = 10) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export function scoreSpeaking(session: SpeakingSession, scenario: SpeakingScenario, l1: string | null): SpeakingResult {
  const learner = session.turns.filter((t) => t.speaker === "learner" && t.text.trim());
  const timed = learner.map((t) => ({ words: t.words.length ? t.words : estimateTimings(t.text, t.ended_ms - t.started_ms), duration_ms: t.ended_ms - t.started_ms }));
  const estimated = learner.some((t) => t.input === "typed" || !t.words.length);
  const sig = speechSignals(timed, estimated);
  const transcript = learner.map((t) => t.text).join(" ");
  const wc = sig.learner_words;
  const avgWords = learner.length ? wc / learner.length : 0;

  // errors with turn positions
  const errs = learner.flatMap((t) => findErrors(t.text).map((e) => ({ ...e, turn: t })));
  const quality: number[] = learner.map((t) => argumentQuality(t.text));
  const avgQ = quality.length ? quality.reduce((a, b) => a + b, 0) / quality.length : 0;

  // ── task & interaction per blueprint ──
  let task = 5;
  const bp = session.blueprint_id;
  const extra: string[] = [];
  if (bp === "TEF_EO_A" || bp === "TCF_EO_T2") {
    const slots = (scenario.info ?? []).length || 1;
    const revealed = session.state.asked.filter((a) => !a.includes(":")).length;
    const questions = learner.filter((t) => isQuestion(t.text)).length;
    const polite = learner.filter((t) => isPolite(t.text)).length;
    const forms = new Set(learner.map((t) => (/est-ce/.test(norm(t.text)) ? "estce" : /\b\w+-(vous|tu|il)\b/.test(norm(t.text)) ? "inv" : /(pourriez|pouvez|j'aimerais|je voudrais)/.test(norm(t.text)) ? "polite" : "plain"))).size;
    task = 4 + (revealed / slots) * 4 + Math.min(1, polite / Math.max(1, questions)) * 0.8 + (forms - 1) * 0.3;
    if (forms <= 1 && questions >= 3) extra.push("QUESTION_FORMS");
  } else if (bp === "TEF_EO_B") {
    const objs = (scenario.objections ?? []).length || 1;
    task = 4 + (session.state.conceded / objs) * 4 + (avgQ >= 2.5 ? 1 : avgQ >= 2 ? 0.5 : 0);
    if (!learner.some((t) => /par exemple|comme |l'annee|hier|\d/.test(norm(t.text)))) extra.push("NO_EXAMPLES");
  } else {
    task = 4 + Math.min(1, avgWords / 30) * 3.5 + avgQ * 0.5;
  }
  if (avgWords < 10) extra.push("SHORT_ANSWERS");
  if (sig.filled_pauses >= 3 && sig.filled_pauses / Math.max(wc, 1) > 0.03) extra.push("FILLED_PAUSES");

  const coherence = 4.2 + avgQ * 1.1 + (avgWords >= 20 ? 0.5 : 0);
  const lexicon = 4.4 + (sig.type_token_ratio - 0.45) * 7 + sig.advanced_vocab_share * 5;
  const weighted = errs.reduce((s, e) => s + (e.severity === 3 ? 1 : e.severity === 2 ? 0.6 : 0.3), 0);
  const grammar = 9.2 - (weighted / Math.max(wc, 40)) * 100 * 1.1;
  // fluency: ideal 110–170 wpm, few filled pauses, few long pauses, long runs
  const rateScore = sig.speech_rate_wpm === 0 ? 4 : sig.speech_rate_wpm < 70 ? 4.5 : sig.speech_rate_wpm < 100 ? 6 : sig.speech_rate_wpm <= 175 ? 7.8 : 6.8;
  const fluency = rateScore - (sig.filled_pauses / Math.max(wc, 1)) * 40 - sig.long_pause_ratio * 2 + Math.min(1, sig.mean_length_of_run / 12) * (estimated ? 0.3 : 1.2) - (avgWords < 10 ? 1 : 0);

  const gCap = clamp(grammar) + 1.5;
  const raw: Record<string, number> = { task: clamp(task), coherence: clamp(Math.min(coherence, gCap)), lexicon: clamp(Math.min(lexicon, gCap)), grammar: clamp(grammar), fluency: clamp(fluency) };
  if (wc < 25) for (const k in raw) raw[k] = Math.min(raw[k], 4.5);

  // ── grader panel / judge / calibrator v0 (same rules as writing) ──
  const offsets = [0, 0.15 + hash(transcript + "#2") * 0.55, -(0.1 + hash(transcript + "#3") * 0.5)];
  const providers = ["anthropic", "provider-b", "provider-c"];
  const votes: GraderVote[] = offsets.map((off, i) => {
    const criteria = Object.fromEntries(Object.entries(raw).map(([k, v], j) => [k, r1(clamp(v + off + (hash(transcript + k + i) - 0.5) * 0.3 * (j % 2 ? 1 : -1), 1, 12))]));
    const overall = anchoredOverall(criteria).overall;
    return { grader: `g${i + 1}`, provider: providers[i], overall, criteria, confidence: r1(0.6 + hash(transcript) * 0.3) };
  });
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[1];
  const criteria = Object.keys(raw).map((key) => ({ key, nclc: r1(median(votes.map((v) => v.criteria[key]))) }));
  const anchored = anchoredOverall(criteria);
  const overall = anchored.overall; // anchored to the weakest of grammar / vocabulary / task, +1 at most
  const disagreement = r1(Math.max(...votes.map((v) => v.overall)) - Math.min(...votes.map((v) => v.overall)));
  const half = 0.5 + disagreement / 2;
  const uncertain = disagreement > 1.0;

  // ── coach ──
  const counts = new Map<string, number>();
  for (const e of errs) counts.set(e.type, (counts.get(e.type) ?? 0) + e.severity);
  for (const x of extra) counts.set(x, (counts.get(x) ?? 0) + 2.5);
  // no errors found → coach the weakest criterion instead
  const weakest = Object.entries(raw).sort((a, b) => a[1] - b[1])[0][0];
  const fallback =
    weakest === "task"
      ? bp === "TEF_EO_A" || bp === "TCF_EO_T2"
        ? "QUESTION_FORMS"
        : bp === "TEF_EO_B"
          ? "NO_EXAMPLES"
          : "SHORT_ANSWERS"
      : weakest === "coherence"
        ? "CONNECTOR_REPETITION"
        : weakest === "lexicon"
          ? "LEXICAL_RANGE"
          : weakest === "grammar"
            ? "COMPLEX_FORMS"
            : sig.filled_pauses > 0
              ? "FILLED_PAUSES"
              : "PACE";
  const fixType = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
  const meta = META(fixType);
  const ex = errs.find((e) => e.type === fixType);

  // moments (≤ 3): two errors + one strength, timestamped inside the learner's own recording
  const timeOf = (turnText: string, charPos: number, turnDur: number, words: { start_ms: number }[]) => {
    const wi = tokens(turnText.slice(0, charPos)).length;
    if (words[wi]) return words[wi].start_ms;
    const total = tokens(turnText).length || 1;
    return Math.round((wi / total) * turnDur);
  };
  const moments: SpeakingMoment[] = [];
  for (const e of [...errs].sort((a, b) => b.severity - a.severity).slice(0, 2)) {
    const dur = e.turn.ended_ms - e.turn.started_ms;
    const start = timeOf(e.turn.text, e.start, dur, e.turn.words);
    moments.push({ turn_idx: e.turn.idx, start_ms: start, end_ms: start + 1800, excerpt: e.excerpt, type: "error", note_en: META(e.type).en, note_fr: META(e.type).fr, correction: e.correction });
  }
  const strengthRe = /(cependant|par contre|en revanche|par exemple|d'ailleurs|d’ailleurs|par conséquent|bien que|il faut que [^.?!]{0,20}(soit|aille|puisse|fasse))/i;
  const strongTurn = learner.find((t) => strengthRe.test(t.text));
  if (strongTurn) {
    const m = strengthRe.exec(strongTurn.text)!;
    const dur = strongTurn.ended_ms - strongTurn.started_ms;
    const start = timeOf(strongTurn.text, m.index, dur, strongTurn.words);
    moments.push({ turn_idx: strongTurn.idx, start_ms: start, end_ms: start + 1800, excerpt: m[0], type: "strength", note_en: "Strong linking — this is what a 7+ sounds like.", note_fr: "Bel enchaînement — c’est ce qu’on attend au niveau 7+." });
  }
  moments.sort((a, b) => a.turn_idx - b.turn_idx || a.start_ms - b.start_ms);

  // "Say it better": the learner turn with the most errors (else the longest), minimally improved
  const target = [...learner].sort((a, b) => findErrors(b.text).length - findErrors(a.text).length || b.text.length - a.text.length)[0];
  let say_it_better: SpeakingResult["say_it_better"] = null;
  if (target) {
    let better = applyFixes(target.text, findErrors(target.text));
    if (better === target.text) better = better.replace(/\bmais\b/i, "cependant").replace(/^(oui|non)\b[,.]?\s*/i, (m) => `${m.trim().replace(/[,.]$/, "")}, tout à fait. `);
    if (better !== target.text) say_it_better = { turn_idx: target.idx, original: target.text, better };
  }

  const strength =
    session.state.conceded >= 2
      ? { en: `you won over ${session.state.conceded} objections with real arguments`, fr: `vous avez fait tomber ${session.state.conceded} objections avec de vrais arguments` }
      : strongTurn
        ? { en: "you linked your ideas clearly when it mattered", fr: "vous avez bien relié vos idées au bon moment" }
        : sig.speech_rate_wpm >= 100 && !estimated
          ? { en: "you kept a natural speaking pace", fr: "vous avez gardé un rythme naturel" }
          : { en: "you kept the conversation going to the end", fr: "vous avez tenu la conversation jusqu’au bout" };

  const top = Math.min(clamp(overall + half, 1, 12), anchored.ceiling); // the range never goes past the ceiling
  const lvl = uncertain ? `${r1(overall - half)}–${r1(top)}` : overall.toFixed(1);
  const drills: Drill[] = [...new Set([fixType, ...counts.keys()])].slice(0, 3).map((t, i) => ({ micro_skill_id: META(t).micro, type: i === 0 ? "rewrite" : i === 1 ? "fill" : "build", prompt_en: META(t).drill_en, prompt_fr: META(t).drill_fr }));

  return {
    overall,
    ci_low: r1(clamp(overall - half, 1, 12)),
    ci_high: r1(top),
    uncertain,
    disagreement,
    criteria,
    grader_votes: votes,
    model_version: SPEAKING_MODEL_VERSION,
    errors: errs.map(({ turn: _t, ...e }) => e),
    feedback: {
      summary_en: `Your best moment: ${strength.en}. Estimated speaking level ${lvl}. One fix will move you most: ${meta.en.toLowerCase()}.`,
      summary_fr: `Votre meilleur moment : ${strength.fr}. Niveau oral estimé ${lvl}. La correction qui vous fera le plus progresser : ${meta.fr.toLowerCase()}.`,
      summary_l1: null,
      l1,
      strength,
      top_fix: {
        title_en: meta.en,
        title_fr: meta.fr,
        why_en: meta.why_en,
        why_fr: meta.why_fr,
        example_before: ex ? ex.excerpt : (EXAMPLES[fixType] ?? EXAMPLES.NO_EXAMPLES)[0],
        example_after: ex ? ex.correction : (EXAMPLES[fixType] ?? EXAMPLES.NO_EXAMPLES)[1],
      },
      highlights: [],
      rewrite_text: say_it_better?.better ?? "",
      drills,
    },
    signals: sig,
    moments,
    say_it_better,
  };
}
