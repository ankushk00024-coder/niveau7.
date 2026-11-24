/**
 * PRD M4 signal layer: fluency and lexical metrics from STT word timings. Pure functions.
 * Pronunciation scores (from the pronunciation API) join as a separate signal in the backend;
 * they are never the sole basis of a score.
 */
import type { SpeechSignals } from "@/lib/types";

export type Word = { w: string; start_ms: number; end_ms: number };
export type TimedTurn = { words: Word[]; duration_ms: number };

export const PAUSE_MS = 250; // a silent gap counts as a pause above this
export const LONG_PAUSE_MS = 1000;
export const FILLED = new Set(["euh", "heu", "euhm", "hum", "hmm", "ben", "bah", "hein", "beh", "bon ben"]);

/** ~200 most frequent French words + function words. Words outside it with ≥ 5 letters count as "advanced". */
const COMMON = new Set(
  (
    "le la les un une des de du d l et à a au aux en dans sur sous pour par avec sans ce cet cette ces je j tu il elle on nous vous ils elles me m te t se s lui leur y ne n pas plus que qu qui quoi dont où est sont être avoir ai as avons avez ont été fait faire dit dire aller vais va allons allez vont venir peut peux pouvoir veux veut vouloir sais savoir doit devoir mon ma mes ton ta tes son sa ses notre nos votre vos leurs tout tous toute toutes très bien beaucoup peu trop aussi encore déjà toujours jamais rien quand comme mais ou donc car si oui non merci bonjour alors après avant ici là cela ça c ceci celui celle chose temps jour jours année ans fois homme femme gens monde vie maison travail ville pays enfant enfants ami amis famille petit grand bon bonne nouveau nouvelle autre autres même premier dernière dernier chaque quelque quelques personne heure heures moment parce pourquoi comment combien quel quelle quels quelles avoir était étais avait avais suis es sommes êtes c'est j'ai il y a voilà puis enfin moi toi eux"
  ).split(/\s+/),
);

export function tokens(text: string) {
  return (text.toLowerCase().match(/[\p{L}]+(?:['’-][\p{L}]+)*/gu) ?? []) as string[];
}

/** Spread words evenly over a turn when the STT gave no word timestamps (or input was typed). */
export function estimateTimings(text: string, durationMs: number): Word[] {
  const ws = tokens(text);
  if (!ws.length) return [];
  const per = durationMs / ws.length;
  return ws.map((w, i) => ({ w, start_ms: Math.round(i * per), end_ms: Math.round(i * per + per * 0.85) }));
}

/** Typed answers: assume an unhurried 125 wpm so the rest of the pipeline has timings. */
export function typedDurationMs(text: string) {
  return Math.max(1500, Math.round((tokens(text).length / 125) * 60000));
}

export function speechSignals(turns: TimedTurn[], estimated: boolean): SpeechSignals {
  let words = 0;
  let speakMs = 0;
  let pauseMs = 0;
  const pauses: number[] = [];
  const runs: number[] = [];
  let filled = 0;
  const all: string[] = [];
  for (const t of turns) {
    if (!t.words.length) continue;
    words += t.words.length;
    speakMs += Math.max(t.duration_ms, t.words[t.words.length - 1].end_ms);
    let run = 1;
    for (let i = 0; i < t.words.length; i++) {
      const w = t.words[i].w.toLowerCase();
      all.push(w);
      if (FILLED.has(w)) filled++;
      if (i > 0) {
        const gap = t.words[i].start_ms - t.words[i - 1].end_ms;
        if (gap > PAUSE_MS) {
          pauses.push(gap);
          pauseMs += gap;
          runs.push(run);
          run = 1;
        } else run++;
      }
    }
    runs.push(run);
  }
  const content = all.filter((w) => !FILLED.has(w));
  const sample = content.slice(0, 150);
  const ttr = sample.length ? new Set(sample).size / sample.length : 0;
  const advanced = content.length ? content.filter((w) => w.length >= 5 && !COMMON.has(w.replace(/^[a-z]['’]/, ""))).length / content.length : 0;
  const minutes = speakMs / 60000;
  const artMinutes = Math.max(0.0001, (speakMs - pauseMs) / 60000);
  const r = (v: number, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
  return {
    speech_rate_wpm: minutes ? r(words / minutes) : 0,
    articulation_rate_wpm: words ? r(words / artMinutes) : 0,
    pause_count: pauses.length,
    pause_mean_ms: pauses.length ? Math.round(pauses.reduce((a, b) => a + b, 0) / pauses.length) : 0,
    long_pause_ratio: pauses.length ? r(pauses.filter((p) => p > LONG_PAUSE_MS).length / pauses.length, 2) : 0,
    filled_pauses: filled,
    mean_length_of_run: runs.length ? r(runs.reduce((a, b) => a + b, 0) / runs.length) : 0,
    type_token_ratio: r(ttr, 2),
    advanced_vocab_share: r(advanced, 2),
    learner_words: words,
    learner_seconds: Math.round(speakMs / 1000),
    estimated,
  };
}
