/**
 * Turns a lesson into a sequence of exercises, Duolingo-style: meet a word, recognise it, hear it, build sentences with it,
 * type it, say it. Pure and seeded, so a lesson is reproducible and testable. Answer checking forgives accent slips and
 * small typos (the learner is told), but not a different word.
 */
import { ALL_LESSONS, UNITS, lessonById, type Item, type Lesson, type Sentence } from "./content";

export type Exercise =
  | { kind: "intro"; key: string; item: Item; lessonKind: Lesson["kind"] }
  | { kind: "choose"; key: string; prompt: string; promptLang: "fr" | "en"; audio?: string; options: string[]; answer: string; emoji?: string; question?: "gender" | "name" }
  | { kind: "picture"; key: string; audio: string; word: string; showWord: boolean; answer: string; options: { id: string; emoji: string; label: string }[] }
  | { kind: "listen"; key: string; audio: string; options: string[]; answer: string }
  | { kind: "match"; key: string; pairs: [string, string][] }
  | { kind: "build"; key: string; en: string; answer: string; tiles: string[] }
  | { kind: "type"; key: string; audio: string; answer: string; en: string }
  | { kind: "speak"; key: string; fr: string; en: string };

/** small deterministic RNG (mulberry32) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function shuffle<T>(arr: T[], r: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pick<T>(arr: T[], n: number, r: () => number) {
  return shuffle(arr, r).slice(0, n);
}

/** What the speaker reads aloud for an item (letter names, numbers…). */
export const audioOf = (i: Item) => i.audio ?? i.fr;

/** Meanings that count as the same answer in English ("salut" is both "hi" and "hello"). */
const SAME: Record<string, string> = { hi: "hello", sorry: "excuse me", pardon: "excuse me" };
const meanings = (en: string) =>
  en.split("/").map((x) => {
    const k = norm(x).replace(/^(the|an?) /, "");
    return SAME[k] ?? k;
  });
/** Would both be a fair answer to the same question? Works on English meanings and on the course's French words. */
export function sameMeaning(a: string, b: string) {
  const of = (x: string) => new Set([x, ...ALL_LESSONS.flatMap((l) => l.items).filter((i) => i.fr === x).map((i) => i.en)].flatMap(meanings));
  const A = of(a);
  return [...of(b)].some((m) => A.has(m));
}

/** 4 options containing the answer, distractors drawn from `pool` (never duplicates; with `fair`, never a second right answer). */
function options(answer: string, pool: string[], r: () => number, n = 4, fair = false) {
  const others: string[] = [];
  for (const o of shuffle([...new Set(pool.filter((p) => norm(p) !== norm(answer)))], r)) {
    if (others.length === n - 1) break;
    if (!fair || !sameMeaning(o, answer)) others.push(o);
  }
  return shuffle([answer, ...others], r);
}

/** Split a French sentence into word tiles (punctuation dropped, elisions like J’ai kept whole). */
export function tilesOf(fr: string) {
  return fr
    .replace(/[.!?,;:«»"]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function buildLesson(lesson: Lesson, seed = hashSeed(lesson.id)): Exercise[] {
  const r = rng(seed);
  const unit = UNITS.find((u) => u.lessons.includes(lesson))!;
  // distractors come from word lessons only (never letters or digits), widened to the whole course if the unit has too few
  const wordItems = (ls: Lesson[]) => ls.filter((l) => !l.kind || l.kind === "words").flatMap((l) => l.items);
  const inUnit = wordItems(unit.lessons);
  const unitItems = inUnit.length >= 8 ? inUnit : [...inUnit, ...wordItems(ALL_LESSONS).filter((x) => !inUnit.includes(x))];
  const ex: Exercise[] = [];
  let k = 0;
  const key = (s: string) => `${lesson.id}:${s}:${k++}`;
  const items = lesson.items;

  if (lesson.kind === "letters" || lesson.kind === "numbers") {
    const isNum = lesson.kind === "numbers";
    for (const it of items) ex.push({ kind: "intro", key: key("intro"), item: it, lessonKind: lesson.kind });
    // hear it → pick it
    for (const it of shuffle(items, r)) {
      ex.push({ kind: "listen", key: key("listen"), audio: audioOf(it), answer: isNum ? it.en : it.fr, options: options(isNum ? it.en : it.fr, items.map((x) => (isNum ? x.en : x.fr)), r) });
    }
    // read the word → pick the number (numbers only)
    if (isNum) for (const it of pick(items, Math.min(5, items.length), r)) ex.push({ kind: "choose", key: key("choose"), prompt: it.fr, promptLang: "fr", audio: it.fr, answer: it.en, options: options(it.en, items.map((x) => x.en), r) });
    // match pairs
    for (let i = 0; i < items.length; i += 5) {
      const group = items.slice(i, i + 5);
      if (group.length >= 3) ex.push({ kind: "match", key: key("match"), pairs: group.map((it) => (isNum ? [it.fr, it.en] : [it.fr, it.say ?? it.fr]) as [string, string]) });
    }
    if (isNum) for (const it of pick(items, 3, r)) ex.push({ kind: "type", key: key("type"), audio: it.fr, answer: it.fr, en: it.en });
    return ex;
  }

  // words / phrases: meet each word, then recognise it straight away
  const pool = unitItems.map((x) => x.en);
  for (const it of items) {
    ex.push({ kind: "intro", key: key("intro"), item: it, lessonKind: lesson.kind });
    ex.push({ kind: "choose", key: key("choose"), prompt: it.fr, promptLang: "fr", audio: it.fr, emoji: it.emoji, answer: it.en, options: options(it.en, pool, r, 4, true) });
  }
  // English → French
  for (const it of pick(items, Math.min(3, items.length), r)) ex.push({ kind: "choose", key: key("choose-fr"), prompt: it.en, promptLang: "en", emoji: it.emoji, answer: it.fr, options: options(it.fr, unitItems.map((x) => x.fr), r, 4, true) });
  // hear it → pick it
  for (const it of pick(items, Math.min(3, items.length), r)) ex.push({ kind: "listen", key: key("listen"), audio: it.fr, answer: it.fr, options: options(it.fr, unitItems.map((x) => x.fr), r) });
  // match pairs
  ex.push({ kind: "match", key: key("match"), pairs: pick(items, Math.min(5, items.length), r).map((it) => [it.fr, it.en]) });
  // build sentences from tiles
  const sentences: Sentence[] = lesson.sentences ?? [];
  const otherWords = [...new Set([...unitItems.map((x) => x.fr), ...UNITS.flatMap((u) => u.lessons.flatMap((l) => (l.sentences ?? []).map((s) => s.fr)))].flatMap(tilesOf))];
  for (const s of sentences) {
    const tiles = tilesOf(s.fr);
    const extra = pick(otherWords.filter((w) => !tiles.some((t) => norm(t) === norm(w))), Math.min(3, Math.max(2, 6 - tiles.length)), r);
    ex.push({ kind: "build", key: key("build"), en: s.en, answer: s.fr, tiles: shuffle([...tiles, ...extra], r) });
  }
  // type what you hear (short ones)
  const typeable = [...items.filter((i) => i.fr.length <= 14), ...sentences.filter((s) => s.fr.length <= 26)];
  for (const t of pick(typeable, Math.min(2, typeable.length), r)) ex.push({ kind: "type", key: key("type"), audio: t.fr.replace(/\s*[.!?]$/, ""), answer: t.fr, en: t.en });
  // say it
  for (const s of pick(sentences.length ? sentences : items.map((i) => ({ fr: i.fr, en: i.en })), Math.min(2, Math.max(1, sentences.length)), r)) ex.push({ kind: "speak", key: key("speak"), fr: s.fr, en: s.en });
  // review: two quick questions from the previous lesson
  const idx = ALL_LESSONS.indexOf(lesson);
  const prev = idx > 0 ? ALL_LESSONS[idx - 1] : null;
  if (prev && prev.kind !== "letters") {
    for (const it of pick(prev.items, 2, r)) ex.push({ kind: "choose", key: key("review"), prompt: it.fr, promptLang: "fr", audio: audioOf(it), answer: it.en, options: options(it.en, prev.items.map((x) => x.en), r, 4, true) });
  }
  return ex;
}

/** Final checkpoint: 20 questions from the whole course. */
export function buildCheckpoint(seed = hashSeed("final")): Exercise[] {
  const r = rng(seed);
  const words = ALL_LESSONS.filter((l) => !l.kind).flatMap((l) => l.items);
  const nums = ALL_LESSONS.filter((l) => l.kind === "numbers").flatMap((l) => l.items);
  const sentences = ALL_LESSONS.flatMap((l) => l.sentences ?? []);
  const ex: Exercise[] = [];
  let k = 0;
  const key = (s: string) => `final:${s}:${k++}`;
  for (const it of pick(words, 7, r)) ex.push({ kind: "choose", key: key("choose"), prompt: it.fr, promptLang: "fr", audio: it.fr, emoji: it.emoji, answer: it.en, options: options(it.en, words.map((x) => x.en), r, 4, true) });
  for (const it of pick(words, 4, r)) ex.push({ kind: "listen", key: key("listen"), audio: it.fr, answer: it.fr, options: options(it.fr, words.map((x) => x.fr), r) });
  for (const it of pick(nums, 3, r)) ex.push({ kind: "listen", key: key("num"), audio: it.fr, answer: it.en, options: options(it.en, nums.map((x) => x.en), r) });
  const allWords = [...new Set(sentences.flatMap((s) => tilesOf(s.fr)))];
  for (const s of pick(sentences, 5, r)) {
    const tiles = tilesOf(s.fr);
    ex.push({ kind: "build", key: key("build"), en: s.en, answer: s.fr, tiles: shuffle([...tiles, ...pick(allWords.filter((w) => !tiles.includes(w)), 3, r)], r) });
  }
  const typed = pick(sentences.filter((s) => s.fr.length <= 24), 1, r)[0];
  ex.push({ kind: "type", key: key("type"), audio: typed.fr.replace(/\s*[.!?]$/, ""), answer: typed.fr, en: typed.en });
  return shuffle(ex, r);
}

export const CHECKPOINT_PASS = 0.8;

// ── answer checking ──────────────────────────────────────────────────────────

/** Lowercase, straight apostrophes, no punctuation, single spaces. */
export function norm(s: string) {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .replace(/[.!?,;:«»"]/g, " ")
    .replace(/\s*'\s*/g, "'")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function stripAccents(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe");
}
function edits(a: string, b: string) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const UNITS_FR = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const TENS_FR: Record<number, string> = { 2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante" };
/** 0–100 in French words (anything else stays as digits). */
export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 100) return String(n);
  if (n <= 16) return UNITS_FR[n];
  if (n < 20) return `dix-${UNITS_FR[n - 10]}`;
  if (n === 100) return "cent";
  if (n >= 80) return n === 80 ? "quatre-vingts" : `quatre-vingt-${numberWords(n - 80)}`;
  const tens = Math.min(6, Math.floor(n / 10));
  const rest = n - tens * 10;
  return !rest ? TENS_FR[tens] : rest === 1 || rest === 11 ? `${TENS_FR[tens]} et ${numberWords(rest)}` : `${TENS_FR[tens]}-${numberWords(rest)}`;
}
const ORDINALS_FR = ["", "premier", "deuxième", "troisième", "quatrième", "cinquième", "sixième", "septième", "huitième", "neuvième", "dixième"];
/** Speech recognisers write "10 $", "8 h", "20 ans", "2e étage": back to words before comparing. */
export function digitsToWords(s: string) {
  return s
    .replace(/(?<!\d)1(?:re|ère)(?!\p{L})/gu, "première")
    .replace(/(?<!\d)(10|[1-9])(?:er|ᵉʳ|e|ᵉ|è|ème|eme)(?!\p{L})/gu, (_, d) => ORDINALS_FR[Number(d)])
    .replace(/\$\s*(\d+)/g, "$1 dollars")
    .replace(/(\d+)\s*(?:\$|CAD\b)/g, "$1 dollars")
    .replace(/(\d+)\s*h(?:\s*00)?(?![\p{L}\d])/gu, "$1 heures")
    .replace(/\d+/g, (d) => numberWords(Number(d)));
}

export type Verdict = "correct" | "accent" | "typo" | "digits" | "wrong";

/** Typed answers: exact → correct; only accents differ → accent; one small slip in a long answer → typo; else wrong. */
export function checkTyped(given: string, answer: string): Verdict {
  const g = norm(given);
  const a = norm(answer);
  if (!g) return "wrong";
  if (g === a) return "correct";
  if (stripAccents(g) === stripAccents(a)) return "accent";
  // "20" for « vingt »: understood, shown in words
  if (/\d/.test(g) && stripAccents(norm(digitsToWords(given))) === stripAccents(a)) return "digits";
  const d = edits(stripAccents(g), stripAccents(a));
  if (a.length >= 6 && d <= 1) return "typo";
  return "wrong";
}

/** Built sentences: the tiles in order must match (punctuation and case don’t matter). */
export function checkBuilt(tiles: string[], answer: string) {
  return norm(tiles.join(" ")) === norm(answer);
}

/** Spoken answers: share of the expected words heard (recogniser output is often missing accents/apostrophes). */
export function spokenScore(heard: string, expected: string) {
  const w = (s: string) => stripAccents(norm(digitsToWords(s))).replace(/'/g, " ").split(" ").filter(Boolean);
  const exp = w(expected);
  const got = new Set(w(heard));
  if (!exp.length) return 0;
  return exp.filter((x) => got.has(x)).length / exp.length;
}
export const SPEAK_PASS = 0.6;

// ── progress ────────────────────────────────────────────────────────────────

export type CourseProgress = { done: Record<string, { xp: number; accuracy: number; at: string }>; checkpoint: { passed: boolean; score: number; at: string } | null };

export const XP_PER_LESSON = 10;
/** 10 XP per lesson, +5 for a perfect lesson. */
export function xpFor(accuracy: number) {
  return XP_PER_LESSON + (accuracy >= 1 ? 5 : 0);
}

/** First lesson not done yet (or null when every lesson is done). Lessons unlock in order. */
export function nextLessonId(p: CourseProgress) {
  return ALL_LESSONS.find((l) => !p.done[l.id])?.id ?? null;
}
export function lessonState(p: CourseProgress, id: string): "done" | "current" | "locked" {
  if (p.done[id]) return "done";
  return nextLessonId(p) === id ? "current" : "locked";
}
export function courseComplete(p: CourseProgress) {
  return ALL_LESSONS.every((l) => p.done[l.id]) && !!p.checkpoint?.passed;
}
export function unitProgress(p: CourseProgress, n: number) {
  const u = UNITS.find((x) => x.n === n)!;
  const done = u.lessons.filter((l) => p.done[l.id]).length;
  return { done, total: u.lessons.length };
}
export { lessonById };
