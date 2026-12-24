/**
 * What was said, word by word, against the sentence that was asked for (pure, tested). `heard` is a transcript made without
 * seeing the sentence. Spelling that sounds the same is never a mistake: a transcript may write « parler » for « parlé ».
 */
import { digitsToWords } from "@/lib/course/engine";

export type HeardWord = { text: string; ok: boolean };
export type Heard = {
  /** the learner's own words; ok = belongs to the sentence (or is only a hesitation or a repeated word) */
  words: HeardWord[];
  /** for each word of the sentence: was it said? */
  said: boolean[];
};

/** lower-case, no accents or punctuation: "s'il" → "sil" */
export const fold = (w: string) => w.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const FILLERS = new Set(["euh", "heu", "hum", "hmm", "mmm", "ah", "oh", "ben", "bah"]);
const SAME: Record<string, string> = { est: "e", et: "e", ai: "e", es: "e", a: "a", as: "a", ont: "on", sont: "son", ces: "se", ses: "se", cest: "se", sest: "se", sais: "se", sait: "se", ce: "ce", se: "ce", ou: "ou", mais: "me", mes: "me", met: "me", mets: "me" };
/** a rough key for how a French word sounds: silent endings go, é/er/ez/ée are one sound */
function sound(f: string) {
  if (SAME[f]) return SAME[f];
  if (f.length < 4) return f;
  return f.replace(/(er|ez|ees|ee|es)$/, "e").replace(/(eaux|eau|aux|au)$/, "o").replace(/[stxdp]$/, "");
}

/** the same word, or one letter apart when long enough (accented speech is often written slightly differently) */
export function sameWord(a: string, b: string) {
  if (a === b || sound(a) === sound(b)) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) (i++, j++);
    else {
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else (i++, j++);
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export const targetWords = (s: string) => s.split(/\s+/).filter((w) => fold(w));

/** Best alignment, in order. One word may be written as two on either side ("vingt-trois" / "vingt trois"). */
export function compareHeard(sentence: string, heard: string): Heard {
  const target = targetWords(sentence).map(fold);
  const shown = targetWords(digitsToWords(heard));
  const h = shown.map(fold);
  const n = target.length, m = h.length;
  const best = Array.from({ length: n + 3 }, () => new Array<number>(m + 3).fill(0));
  // [target words used, heard words used, sentence words found]
  const moves = (i: number, j: number): [number, number, number][] => {
    const out: [number, number, number][] = [];
    if (i < n && j < m && sameWord(target[i], h[j])) out.push([1, 1, 1]);
    if (i < n && j + 1 < m && h[j] + h[j + 1] === target[i]) out.push([1, 2, 1]);
    if (i + 1 < n && j < m && target[i] + target[i + 1] === h[j]) out.push([2, 1, 2]);
    if (j < m) out.push([0, 1, 0]);
    if (i < n) out.push([1, 0, 0]);
    return out;
  };
  for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) for (const [a, b, g] of moves(i, j)) best[i][j] = Math.max(best[i][j], g + best[i + a][j + b]);
  const said = new Array<boolean>(n).fill(false);
  const ok = new Array<boolean>(m).fill(false);
  for (let i = 0, j = 0; i < n || j < m; ) {
    const [a, b, g] = moves(i, j).find(([a, b, g]) => g + best[i + a][j + b] === best[i][j])!;
    if (g) {
      for (let k = 0; k < a; k++) said[i + k] = true;
      for (let k = 0; k < b; k++) ok[j + k] = true;
    }
    i += a;
    j += b;
  }
  // "euh", or starting a word again, is not a mistake
  h.forEach((w, j) => {
    if (!ok[j] && (FILLERS.has(w) || (ok[j + 1] && w === h[j + 1]) || (ok[j - 1] && w === h[j - 1]))) ok[j] = true;
  });
  return { words: shown.map((text, j) => ({ text, ok: ok[j] })), said };
}

/** The same words, whatever the capitals, punctuation and accents. */
export const sameWords = (a: string, b: string) => targetWords(a).map(fold).join("") === targetWords(b).map(fold).join("");
