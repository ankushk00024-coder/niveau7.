import { describe, expect, it } from "vitest";
import { cleanInsight, insightPrompt } from "./examiner-insight";
import { examinerPlan } from "./tts";
import { examinerClips } from "./tts-clips";
import { scenarioById, SPEAKING_SCENARIOS, voiceFor } from "@/lib/speaking/content";
import { scenarioSentences } from "@/lib/speaking/examiner";

const t1 = scenarioById("s-tcf1-1")!;
const t2 = scenarioById("s-tcf2-1")!;

describe("what the AI understood is validated before the engine uses it", () => {
  it("drops unknown facts, indexes and moods", () => {
    expect(cleanInsight({ wants: "answer", slots: ["budget", "hack", "food", "season"], answer_fr: "Peu importe." }, t2)).toMatchObject({ slots: ["budget", "food"], answer_fr: null });
    expect(cleanInsight({ wants: "answer", mood: "angry", thin: "yes", covered: [0, 0, 99, -1, 1.5], choice: 42 }, t1)).toMatchObject({ mood: "neutral", thin: false, covered: [0], choice: null });
    expect(cleanInsight({ wants: "dance" }, t1)).toBeNull();
    expect(cleanInsight(null, t1)).toBeNull();
  });
  it("keeps a live answer only when it is a plain French sentence", () => {
    const a = (answer_fr: string) => cleanInsight({ wants: "answer", slots: [], answer_fr }, t2)!.answer_fr;
    expect(a("Nadia : Oui, les chiens sont acceptés presque partout")).toBe("Oui, les chiens sont acceptés presque partout.");
    expect(a("The dogs are welcome and you can bring your dog.")).toBeNull();
    expect(a("Oui, et toi, tu as un chien ?")).toBeNull();
    expect(a("mot ".repeat(50))).toBeNull();
  });
  it("offers only the questions still open", () => {
    const p = insightPrompt(t1, ["q:0"], [{ speaker: "learner", text: "Bonjour" }]).system;
    expect(p).not.toContain("0: Qu’est-ce que vous faites");
    expect(p).toContain("1: Comment se passe");
  });
});

describe("examiner recordings", () => {
  it("3.8 models never get the cue they read aloud; a waiting learner gets the bare text at once", () => {
    const m = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"];
    const plan = examinerPlan(m);
    expect(plan[0]).toEqual({ model: "gemini-3.1-flash-tts-preview", mode: "styled" });
    expect(plan.filter((x) => x.mode === "styled").some((x) => x.model.includes("3.8"))).toBe(false);
    expect(examinerPlan(m, true).every((x) => x.mode === "bare")).toBe(true);
  });
  it("the recording job covers every sentence of every scenario, TCF first", () => {
    const clips = examinerClips();
    const have = new Set(clips.map((c) => `${c.lines[0].gender}|${c.title}`));
    for (const s of SPEAKING_SCENARIOS) for (const x of scenarioSentences(s)) expect(have.has(`${voiceFor(s.persona_id, "qc").gender}|${x}`)).toBe(true);
    expect(clips[0].title).toBe("Bonjour !");
    expect(clips.length).toBeLessThan(700); // each one costs a call of a small daily speech allowance
  });
});
