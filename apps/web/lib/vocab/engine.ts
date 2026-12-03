/**
 * Vocabulary sessions (pure, tested). Three ways in:
 *  - learn:    up to NEW_PER_SESSION new words of a deck — meet each word (picture + sound + example), then play with it;
 *  - practice: words of a deck already met (or the deck's first words), mixed games;
 *  - review:   words due by spaced repetition (FSRS), across all decks.
 * Games: tap the picture you hear, picture ↔ word pairs, what does it mean, un or une, type what you hear.
 * After a session every word is graded once: right first time everywhere → "good", otherwise "again".
 */
import { hashSeed, rng, type Exercise } from "@/lib/course/engine";
import { newCard, review, type StoredCard } from "@/lib/ml/fsrs";
import { ALL_WORDS, DECKS, type Deck, type VocabLevel, type VocabWord } from "./content";

export type VocabCards = Record<string, StoredCard>;
export type VocabMode = "learn" | "practice" | "review";
export const NEW_PER_SESSION = 6;
export const PRACTICE_SIZE = 8;
export const REVIEW_SIZE = 12;
/** a word is "strong" once its next review is at least this many days away */
export const STRONG_DAYS = 7;

const ARTICLE = /^(le |la |les |l’|l')/i;
/** "le pain" → "pain", "l’eau" → "eau" */
export const bare = (fr: string) => fr.replace(ARTICLE, "");
export const isNoun = (x: VocabWord) => x.gender === "m" || x.gender === "f";
/** "un" / "une" for a singular noun */
export const indefinite = (x: VocabWord) => (x.gender === "f" ? "une" : "un");

export type WordStatus = "new" | "learning" | "due" | "strong";
export function wordStatus(card: StoredCard | undefined, now = new Date()): WordStatus {
  if (!card) return "new";
  if (new Date(card.due).getTime() <= now.getTime()) return "due";
  return card.scheduled_days >= STRONG_DAYS ? "strong" : "learning";
}

export function deckStats(deck: Deck, cards: VocabCards, now = new Date()) {
  let learned = 0;
  let strong = 0;
  let due = 0;
  for (const x of deck.words) {
    const s = wordStatus(cards[x.id], now);
    if (s !== "new") learned++;
    if (s === "strong") strong++;
    if (s === "due") due++;
  }
  return { total: deck.words.length, learned, strong, due };
}

export function totals(cards: VocabCards, now = new Date()) {
  const ids = Object.keys(cards).filter((id) => ALL_WORDS.some((x) => x.id === id));
  return {
    learned: ids.length,
    strong: ids.filter((id) => wordStatus(cards[id], now) === "strong").length,
    due: ids.filter((id) => wordStatus(cards[id], now) === "due").length,
  };
}

/** Words due for review, most overdue first. */
export function dueWords(cards: VocabCards, now = new Date(), limit = REVIEW_SIZE): VocabWord[] {
  return ALL_WORDS.filter((x) => cards[x.id] && new Date(cards[x.id].due).getTime() <= now.getTime())
    .sort((a, b) => new Date(cards[a.id].due).getTime() - new Date(cards[b.id].due).getTime())
    .slice(0, limit);
}

/** The deck's next new words, in deck order. */
export function nextNew(deck: Deck, cards: VocabCards, n = NEW_PER_SESSION) {
  return deck.words.filter((x) => !cards[x.id]).slice(0, n);
}

/** Decks ordered for a learner: their level first, then easier, then harder. */
export function decksForLevel(level: number | null): Deck[] {
  const want: VocabLevel = level == null || level < 3.5 ? "A1" : level < 5 ? "A2" : "B1";
  const rank = (l: VocabLevel) => (l === want ? 0 : (l === "A1" ? 1 : l === "A2" ? 2 : 3) + (l > want ? 3 : 0));
  return [...DECKS].sort((a, b) => rank(a.level) - rank(b.level));
}

/** A word for today (same all day, changes at midnight), from the learner's level or below. */
export function wordOfDay(date: string, level: number | null): VocabWord {
  const max: VocabLevel = level == null || level < 3.5 ? "A1" : level < 5 ? "A2" : "B1";
  const pool = DECKS.filter((d) => d.level <= max).flatMap((d) => d.words.filter((x) => x.emoji));
  return pool[hashSeed(`wotd:${date}`) % pool.length];
}

/** Shuffled copy for a seed (same seed → same order). */
export function shuffled<T>(a: T[], seed: number) {
  return shuffle(a, rng(seed));
}
function shuffle<T>(a: T[], r: () => number) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
function others(pool: VocabWord[], not: VocabWord, n: number, r: () => number, same?: (x: VocabWord) => boolean) {
  const cand = shuffle(pool.filter((x) => x.id !== not.id && x.emoji !== not.emoji && x.en !== not.en && x.fr !== not.fr && (!same || same(x))), r);
  // never two options with the same picture, meaning or word
  const out: VocabWord[] = [];
  for (const x of cand) {
    if (out.some((o) => o.emoji === x.emoji || o.en === x.en || o.fr === x.fr)) continue;
    out.push(x);
    if (out.length === n) break;
  }
  return out;
}

/** Item shape the lesson player's intro card shows (picture, word, meaning, example as the tip). */
function introItem(x: VocabWord) {
  return { fr: x.fr, en: x.en, emoji: x.emoji, tip: `${x.ex.fr} (${x.ex.en})` };
}

/** One game for one word, chosen by `k` (so a session mixes them). */
function game(x: VocabWord, k: number, pool: VocabWord[], r: () => number, n: number): Exercise | null {
  const key = (kind: string) => `${x.id}|${kind}|${n}`;
  const distract = others(pool, x, 3, r);
  switch (k % 5) {
    case 0: // hear it → tap the picture
      return { kind: "picture", key: key("hear"), audio: x.fr, word: x.fr, showWord: false, answer: x.id, options: shuffle([x, ...distract], r).map((o) => ({ id: o.id, emoji: o.emoji, label: o.en })) };
    case 1: // read it → what does it mean
      return { kind: "choose", key: key("mean"), prompt: x.fr, promptLang: "fr", audio: x.fr, answer: x.en, options: shuffle([x.en, ...distract.map((o) => o.en)], r) };
    case 2: // un or une (nouns) — else picture with the word shown
      if (isNoun(x))
        return { kind: "choose", key: key("gender"), question: "gender", prompt: `… ${bare(x.fr)}`, promptLang: "fr", audio: x.fr, emoji: x.emoji, answer: indefinite(x), options: ["un", "une"] };
      return { kind: "picture", key: key("read"), audio: x.fr, word: x.fr, showWord: true, answer: x.id, options: shuffle([x, ...distract], r).map((o) => ({ id: o.id, emoji: o.emoji, label: o.en })) };
    case 3: // picture → which French word
      return { kind: "choose", key: key("name"), question: "name", prompt: x.emoji, promptLang: "en", answer: x.fr, options: shuffle([x.fr, ...distract.map((o) => o.fr)], r) };
    default: // type what you hear
      return { kind: "type", key: key("type"), audio: x.fr, answer: x.fr, en: `${x.emoji} ${x.en}` };
  }
}

/**
 * Build a session. `words` are the words of this session (new ones get an intro card first); `pool` gives the wrong
 * options (whole course by default). Deterministic for a seed.
 */
export function buildSession(opts: { mode: VocabMode; words: VocabWord[]; seed?: number; pool?: VocabWord[] }): Exercise[] {
  const r = rng(opts.seed ?? hashSeed(opts.words.map((x) => x.id).join(",")));
  const pool = opts.pool ?? ALL_WORDS;
  const out: Exercise[] = [];
  let n = 0;
  if (opts.mode === "learn") {
    // meet each word, then tap its picture straight away
    for (const x of opts.words) {
      out.push({ kind: "intro", key: `${x.id}|intro|${n++}`, item: introItem(x), lessonKind: "words" });
      const g = game(x, 0, pool, r, n++);
      if (g) out.push(g);
    }
    // pairs with everything just met
    if (opts.words.length >= 3) out.push({ kind: "match", key: `match|${opts.words.map((x) => x.id).join(",")}`, pairs: shuffle(opts.words, r).slice(0, 5).map((x) => [x.fr, x.emoji] as [string, string]) });
    // one more game each, mixed
    for (const [i, x] of shuffle(opts.words, r).entries()) {
      const g = game(x, 1 + (i % 4), pool, r, n++);
      if (g) out.push(g);
    }
    return out;
  }
  // practice / review: two games per word, different kinds, mixed order
  const rounds: Exercise[] = [];
  opts.words.forEach((x, i) => {
    const a = game(x, i, pool, r, n++);
    const b = game(x, i + 2, pool, r, n++);
    if (a) rounds.push(a);
    if (b) rounds.push(b);
  });
  const mixed = shuffle(rounds, r);
  if (opts.words.length >= 4) mixed.splice(Math.min(4, mixed.length), 0, { kind: "match", key: `match|${opts.words.slice(0, 5).map((x) => x.id).join(",")}`, pairs: opts.words.slice(0, 5).map((x) => [x.fr, x.emoji] as [string, string]) });
  return mixed;
}

/** Word ids an exercise is about (match = all its words; intro = none, it isn't graded). */
export function wordsOf(key: string): string[] {
  if (key.startsWith("match|")) return key.slice(6).split(",").filter(Boolean);
  const [id, kind] = key.split("|");
  return kind === "intro" ? [] : [id];
}

/**
 * Grade each word of a session once from the first-try outcomes of its games, and schedule it (FSRS).
 * A word is "good" only if every game about it was right first time.
 */
export function gradeSession(outcomes: Record<string, "correct" | "wrong" | "skipped">, cards: VocabCards, now = new Date()): VocabCards {
  const ok = new Map<string, boolean>();
  for (const [key, o] of Object.entries(outcomes)) {
    for (const id of wordsOf(key)) ok.set(id, (ok.get(id) ?? true) && o === "correct");
  }
  const next: VocabCards = {};
  for (const [id, good] of ok) {
    const card = cards[id] ?? newCard(now);
    next[id] = review(card, good ? "good" : "again", now);
  }
  return next;
}
