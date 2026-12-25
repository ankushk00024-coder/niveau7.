import { describe, expect, it } from "vitest";
import type { AcousticScore } from "@/lib/types";
import { checkAgainstBlind, normaliseAiPron } from "@/lib/speech/ai-pronunciation";
import { feedbackFrom, type Feedback } from "./feedback";
import { flow, onParagraph, startFlow, type Flow, type FlowEvent } from "./flow";
import { guidedClips } from "@/lib/ai/tts-clips";
import { examinerSentences } from "@/lib/speaking/examiner";
import { currentLesson, findLesson, GUIDED_LESSONS, isOpen, nextLesson } from "./lessons";

const intro = findLesson("introduction")!;

describe("lessons", () => {
  it("20 lessons with unique ids, 10–15 sentences each, easiest level first", () => {
    expect(GUIDED_LESSONS).toHaveLength(20);
    expect(new Set(GUIDED_LESSONS.map((l) => l.id)).size).toBe(20);
    expect(GUIDED_LESSONS.map((l) => l.level)).toEqual([...GUIDED_LESSONS.map((l) => l.level)].sort());
    for (const l of GUIDED_LESSONS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(10);
      expect(l.steps.length).toBeLessThanOrEqual(15);
      expect(new Set(l.steps.map((s) => s.fr)).size).toBe(l.steps.length);
      for (const s of l.steps) {
        expect(s.fr.length).toBeLessThanOrEqual(80); // one breath, and far below the checking route's 300
        expect(s.fr).toMatch(/[.!?]$/);
        expect(s.fr).not.toMatch(/'| [!?:;]/); // French apostrophes and spacing
      }
    }
  });
  it("the paragraph is built only from sentences the learner practised", () => {
    for (const l of GUIDED_LESSONS) {
      let left = l.paragraph.fr;
      for (const s of l.steps) left = left.replace(s.fr, "");
      expect(left.trim()).toBe("");
      expect(l.paragraph.fr.length).toBeGreaterThan(80);
    }
  });
  it("every sentence, and every piece of every paragraph, has its recording in the server's list", () => {
    const list = new Set(guidedClips(["A1", "A2", "B1"]).map((c) => `${c.lines[0].gender}|${c.lines[0].text}`));
    for (const l of GUIDED_LESSONS) for (const t of [...l.steps.map((s) => s.fr), l.paragraph.fr].flatMap(examinerSentences)) expect(list).toContain(`${l.voice}|${t}`);
  });
  it("lessons open one by one, and a finished one stays open", () => {
    const [a, b, c] = GUIDED_LESSONS.map((l) => l.id);
    expect(GUIDED_LESSONS.filter((l) => isOpen(l.id, [])).map((l) => l.id)).toEqual([a]);
    expect(GUIDED_LESSONS.filter((l) => isOpen(l.id, [a])).map((l) => l.id)).toEqual([a, b]);
    expect(isOpen(c, [a, b])).toBe(true);
    expect(isOpen(b, [b])).toBe(true);
    expect(isOpen("nope", [a])).toBe(false);
    expect(currentLesson([])?.id).toBe(a);
    expect(currentLesson([a, b])?.id).toBe(c);
    expect(currentLesson(GUIDED_LESSONS.map((l) => l.id))).toBeNull();
    expect(nextLesson(a)?.id).toBe(b);
    expect(nextLesson(GUIDED_LESSONS[19].id)).toBeNull();
    expect(nextLesson("nope")).toBeNull();
  });
});

const run = (f: Flow, ...e: FlowEvent[]) => e.reduce(flow, f);
const recorded = (f: Flow): Flow => {
  const a = f.attempt + 1;
  return run(f, { type: "record" }, { type: "recording", attempt: a }, { type: "stop" });
};
const TIP = { kind: "tip", word: "ans", status: "changed", sound: null, heard: [] } satisfies Feedback;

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
  it("every sentence of every lesson is clear when it is said and transcribed as written", () => {
    for (const s of GUIDED_LESSONS.flatMap((l) => l.steps)) expect([s.fr, fb(listen(s.fr, s.fr))]).toEqual([s.fr, { kind: "clear" }]);
  });
  it("a transcript that writes the age in digits is not a mistake", () => {
    for (const heard of ["J'ai 23 ans.", "j'ai vingt trois ans", "J’ai vingt-trois ans"]) expect([heard, fb(listen("J’ai vingt-trois ans.", heard))]).toEqual([heard, { kind: "clear" }]);
    expect(fb(listen("J’ai vingt-trois ans.", "J'ai 24 ans.")).kind).toBe("tip");
  });
  it.each([
    ["Je me lève à sept heures.", "Je me lève à 7 heures."],
    ["Je me lève à sept heures.", "Je me lève à 7h."],
    ["Je travaille jusqu’à cinq heures.", "je travaille jusqu'à 5 heures"],
    ["Il a dix-huit ans.", "Il a 18 ans."],
    ["Le film commence à dix-neuf heures.", "Le film commence à 19h."],
    ["Je peux passer jeudi après dix-sept heures.", "Je peux passer jeudi après 17 heures."],
    ["J’ai une table et quatre chaises.", "J'ai une table et 4 chaises."],
    ["Il est au deuxième étage.", "Il est au 2e étage."],
    ["Je cherche un logement pour le premier juillet.", "Je cherche un logement pour le 1er juillet."],
    ["Bonjour, j’ai un rendez-vous à dix heures.", "Bonjour, j'ai un rendez vous à 10 heures."],
  ])("numbers written as digits are not mistakes: %s / %s", (target, heard) => {
    expect(fb(listen(target.replace(/ ([!?])/g, "\u00a0$1"), heard))).toEqual({ kind: "clear" });
  });
  it("gives one correction: the weakest word", () => {
    const f = fb(listen("J’aime la musique.", "J'aime la musique", { "J’aime": 65, "musique.": 45 }));
    expect(f).toMatchObject({ kind: "tip", word: "musique", status: "changed" });
  });
  it("silence is not a mistake", () => {
    expect(fb(listen("J’aime la musique.", ""))).toEqual({ kind: "none", reason: "silent" });
  });
  it("another sentence: says so, with every word we heard marked and its English", () => {
    const s = { ...listen("Je voudrais un café, s’il vous plaît.", "Hey, please, something good."), text_en: "Hey, please, something good." };
    expect(fb(s)).toEqual({ kind: "wrong", en: "Hey, please, something good.", heard: ["Hey,", "please,", "something", "good."].map((text) => ({ text, ok: false })) });
    expect(fb(listen("Je voudrais un café, s’il vous plaît.", "Je veux une voiture rouge."))).toMatchObject({ kind: "wrong", heard: [{ text: "Je", ok: true }, { ok: false }, { ok: false }, { ok: false }, { ok: false }] });
  });
  it("one wrong word shows what was said instead; an added word is named", () => {
    expect(fb(listen("J’habite à Toronto.", "J’habite à Montréal."))).toMatchObject({ kind: "tip", word: "Toronto", status: "missed", heard: [{ ok: true }, { ok: true }, { text: "Montréal.", ok: false }] });
    expect(fb(listen("J’ai un chat.", "J’ai pas un chat."))).toMatchObject({ kind: "tip", word: "pas", status: "extra" });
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
