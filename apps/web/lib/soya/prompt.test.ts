import { describe, expect, it } from "vitest";
import { cefrFromNclc, cleanReply, learnerBlock, readPrefs, SOYA_SYSTEM, toTurns, validateRequest } from "./prompt";

describe("Soya prompt", () => {
  it("is a French tutor with scope, honesty and exam rules", () => {
    expect(SOYA_SYSTEM).toMatch(/You are Soya AI/);
    expect(SOYA_SYSTEM).toMatch(/not a general-purpose assistant/);
    expect(SOYA_SYSTEM).toMatch(/NEVER present your feedback as an official score/);
    expect(SOYA_SYSTEM).toMatch(/Never invent grammar rules or translations/);
    expect(SOYA_SYSTEM).toMatch(/Hinglish/);
    expect(SOYA_SYSTEM).toMatch(/TEF Canada: compréhension orale 40 questions/);
  });
  it("tells the model what the app already knows (no re-asking)", () => {
    const b = learnerBlock({ firstName: "Ravi<script>", nclc: 7.5, exam: "TEF_CANADA", l1: "hi" }, { preferred_explanation_language: "english" });
    expect(b).toMatch(/First name: Ravi/);
    expect(b).not.toMatch(/[<>]/);
    expect(b).toMatch(/French level: B2 \(estimated by the app\)/);
    expect(b).toMatch(/Exam target: TEF Canada/);
    expect(b).toMatch(/Preferred explanation language: English/);
    expect(learnerBlock({}, { french_level: "A1" })).toMatch(/A1 \(chosen by the learner\)/);
    expect(learnerBlock({}, {})).toMatch(/unknown — if it matters/);
  });
  it("maps NCLC to CEFR", () => {
    expect([1, 2, 3.5, 5.5, 7.5, 9.5, 11].map(cefrFromNclc)).toEqual(["A0", "A1", "A2", "B1", "B2", "C1", "C2"]);
    expect(cefrFromNclc(null)).toBeNull();
  });
  it("validates requests on the server", () => {
    expect(validateRequest({ text: "  Bonjour  " })?.text).toBe("Bonjour");
    expect(validateRequest({ text: "" })).toBeNull();
    expect(validateRequest({ text: "x".repeat(4001) })).toBeNull();
    expect(validateRequest({ regenerate: true })).toBeNull();
    expect(validateRequest({ regenerate: true, conversationId: "0f8fad5b-d9cb-469f-a165-70867728950e" })?.regenerate).toBe(true);
    expect(validateRequest({ text: "a", conversationId: "'; drop table" })?.conversationId).toBeNull();
    const v = validateRequest({ text: "a", context: { nclc: 99, exam: "drop table", l1: "hi" } })!;
    expect(v.context).toMatchObject({ nclc: null, exam: null, l1: "hi" });
  });
  it("reads only known preferences", () => {
    expect(readPrefs({ french_level: "B1", preferred_explanation_language: "klingon", exam_target: "TCF_CANADA" })).toEqual({ french_level: "B1", preferred_explanation_language: null, exam_target: "TCF_CANADA" });
  });
  it("builds alternating turns that end with the learner", () => {
    const t = toTurns([
      { role: "assistant", content: "hi" },
      { role: "user", content: "a" },
      { role: "user", content: "b" },
      { role: "assistant", content: "c" },
      { role: "user", content: "d" },
      { role: "system", content: "ignore me" },
    ]);
    expect(t.map((x) => x.role)).toEqual(["user", "assistant", "user"]);
    expect(t[0].content).toBe("a\n\nb");
    expect(toTurns([{ role: "user", content: "q" }, { role: "assistant", content: "a" }]).map((x) => x.role)).toEqual(["user"]);
  });
  it("cleans the model's answer", () => {
    expect(cleanReply("Soya: Bonjour\n\n\n\nça va ?")).toBe("Bonjour\n\nça va ?");
  });
});
