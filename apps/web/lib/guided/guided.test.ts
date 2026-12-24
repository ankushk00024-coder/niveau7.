import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AcousticScore } from "@/lib/types";
import { checkAgainstBlind, normaliseAiPron } from "@/lib/speech/ai-pronunciation";
import { feedbackFrom } from "./feedback";
import { flow, onParagraph, startFlow, type Flow, type FlowEvent } from "./flow";
import { GUIDED_LESSONS, clipPath, clipsOf, inOrder, nextLesson, playableLesson, type GuidedEntry, type GuidedLesson } from "./lessons";

const intro = playableLesson("introduction")!;
const testLesson = (id: string, order: number, n: number): GuidedLesson => ({ ...intro, id, order, steps: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, fr: `Phrase ${i}`, en: `Sentence ${i}`, clip: clipPath(id, `s${i}`) })) });

describe("lessons", () => {
  const available = GUIDED_LESSONS.filter((l): l is GuidedLesson => l.availability === "available");
  it("have unique ids, 10–15 sentences and one clip per sentence plus the paragraph", () => {
    expect(new Set(GUIDED_LESSONS.map((l) => l.id)).size).toBe(GUIDED_LESSONS.length);
    for (const l of available) {
      expect(l.steps.length).toBeGreaterThanOrEqual(10);
      expect(l.steps.length).toBeLessThanOrEqual(15);
      expect(new Set(l.steps.map((s) => s.id)).size).toBe(l.steps.length);
      expect(new Set(clipsOf(l)).size).toBe(l.steps.length + 1);
      // the checking route takes at most 300 characters
      for (const s of l.steps) expect(s.fr.length).toBeLessThanOrEqual(300);
    }
  });
  it("the paragraph is built only from sentences the learner practised", () => {
    for (const l of available) {
      let left = l.paragraph.fr;
      for (const s of l.steps) left = left.replace(s.fr, "");
      expect(left.trim()).toBe("");
    }
  });
  it("only available lessons open; planned ones are never the next lesson", () => {
    expect(playableLesson("buying-a-coffee")).toBeNull();
    expect(playableLesson("more")).toBeNull();
    expect(playableLesson("nope")).toBeNull();
    expect(nextLesson("introduction")).toBeNull();
    const list: GuidedEntry[] = [testLesson("test-b", 5, 15), ...GUIDED_LESSONS];
    expect(inOrder(list).map((l) => l.id)).toEqual(["introduction", "buying-a-coffee", "test-b", "more"]);
    expect(nextLesson("introduction", list)?.id).toBe("test-b"); // skips the planned one
    expect(nextLesson("test-b", list)).toBeNull();
  });
  // RELEASE BLOCKER: fluent review + 11 approved recordings. Shows as "todo" until every file exists, then it is checked for good.
  const missing = available.flatMap(clipsOf).filter((c) => !existsSync(path.resolve(__dirname, "../../public", `.${c}`)));
  if (missing.length) it.todo(`approved recordings: ${missing.length} still missing from public/audio/guided`);
  else it("every approved recording is in place", () => expect(missing).toEqual([]));
});

const run = (f: Flow, ...e: FlowEvent[]) => e.reduce(flow, f);
const recorded = (f: Flow): Flow => {
  const a = f.attempt + 1;
  return run(f, { type: "record" }, { type: "recording", attempt: a }, { type: "stop" });
};
const TIP = { kind: "tip", word: "ans", status: "changed", sound: null } as const;

describe("lesson flow", () => {
  it.each([10, 15])("%i sentences: the paragraph opens only after the last one, then the lesson is done", (n) => {
    let f = startFlow(n);
    for (let i = 0; i < n; i++) {
      expect(f.step).toBe(i);
      expect(onParagraph(f)).toBe(false);
      f = recorded(f);
      f = run(f, { type: "outcome", attempt: f.attempt, outcome: i % 2 ? TIP : { kind: "none", reason: "failed" } }, { type: "advance", from: i });
    }
    expect(onParagraph(f)).toBe(true);
    expect(f.done).toBe(false);
    f = recorded(f);
    f = run(f, { type: "outcome", attempt: f.attempt, outcome: { kind: "saved" } }, { type: "advance", from: n });
    expect(f.done).toBe(true);
    expect(run(f, { type: "advance", from: n }, { type: "record" })).toEqual(f);
  });
  it("Retry stays on the sentence", () => {
    let f = recorded(startFlow(10));
    f = run(f, { type: "outcome", attempt: 1, outcome: TIP }, { type: "retry" });
    expect(f).toMatchObject({ step: 0, phase: "ready", outcome: null });
  });
  it("a double tap advances once and records once", () => {
    let f = recorded(startFlow(10));
    f = run(f, { type: "stop" }, { type: "outcome", attempt: 1, outcome: TIP }, { type: "advance", from: 0 }, { type: "advance", from: 0 });
    expect(f.step).toBe(1);
    expect(run(f, { type: "record" }, { type: "record" }).attempt).toBe(f.attempt + 1);
  });
  it("a late answer never lands on a newer attempt or on the next sentence", () => {
    let f = recorded(startFlow(10));
    f = run(f, { type: "advance", from: 0 }); // continue without waiting
    expect(run(f, { type: "outcome", attempt: 1, outcome: TIP })).toEqual(f);
    f = recorded(f);
    expect(run(f, { type: "outcome", attempt: 1, outcome: TIP })).toEqual(f);
  });
  it("a saved place outside the lesson starts from the beginning", () => {
    expect(startFlow(10, 4).step).toBe(4);
    expect(startFlow(10, 10).step).toBe(10);
    for (const bad of [11, -1, 2.5, NaN]) expect(startFlow(10, bad).step).toBe(0);
  });
});

/** the listener was shown the sentence and says every word was fine; `blind` is what was really heard */
const listen = (sentence: string, blind: string | null, scores: Record<string, number> = {}): AcousticScore =>
  checkAgainstBlind(normaliseAiPron({ heard: sentence, completeness: 100, words: sentence.split(/\s+/).filter((w) => /\p{L}/u.test(w)).map((w) => ({ word: w, score: scores[w] ?? 92 })) }, sentence), blind);
const fb = (s: AcousticScore) => feedbackFrom({ ok: true, score: s });

describe("feedback", () => {
  it("every sentence of the lesson is clear when it is said and transcribed as written", () => {
    for (const s of intro.steps) expect([s.fr, fb(listen(s.fr, s.fr))]).toEqual([s.fr, { kind: "clear" }]);
  });
  it("a transcript that writes the age in digits is not a mistake", () => {
    for (const heard of ["J'ai 23 ans.", "j'ai vingt trois ans", "J’ai vingt-trois ans"]) expect([heard, fb(listen("J’ai vingt-trois ans.", heard))]).toEqual([heard, { kind: "clear" }]);
    expect(fb(listen("J’ai vingt-trois ans.", "J'ai 24 ans.")).kind).toBe("tip");
  });
  it("gives one correction: the weakest word", () => {
    const f = fb(listen("J’aime la musique.", "J'aime la musique", { "J’aime": 65, "musique.": 45 }));
    expect(f).toMatchObject({ kind: "tip", word: "musique", status: "changed" });
  });
  it("silence and noise are not mistakes", () => {
    expect(fb(listen("J’aime la musique.", ""))).toEqual({ kind: "none", reason: "silent" });
    expect(fb(listen("J’aime la musique.", "zzz brrr"))).toEqual({ kind: "none", reason: "unmatched" });
  });
  it("no comparison, or the backup scorer: no feedback rather than a doubtful one", () => {
    expect(fb(listen("J’aime la musique.", null))).toEqual({ kind: "none", reason: "unreliable" });
    expect(fb({ ...listen("J’aime la musique.", "J'aime la musique"), provider: "lingolix" })).toEqual({ kind: "none", reason: "unreliable" });
  });
  it("why the paragraph is never checked against the model: correct personal details come out as mistakes", () => {
    const mine = "Bonjour ! Je m'appelle Priya. J'ai trente-et-un ans. J'habite à Calgary. Je parle anglais. J'apprends le français. J'aime la musique. Merci et à bientôt !";
    const s = listen(intro.paragraph.fr, mine);
    expect(s.words.filter((w) => w.accuracy <= 0.25).map((w) => w.word)).toEqual(expect.arrayContaining(["Alex.", "vingt-trois", "Toronto."]));
    expect(fb(s).kind).toBe("tip");
  });
});
