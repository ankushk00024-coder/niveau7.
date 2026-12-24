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

describe("moments that sounded unnatural in the live sessions of 24 Dec", async () => {
  const { examinerReply, openingTurn, notEchoing } = await import("@/lib/speaking/examiner");
  const { personaById, scenarioById } = await import("@/lib/speaking/content");
  const { FRIEND, REACT } = await import("@/lib/speaking/examiner-lines");
  type Insight = import("@/lib/types").ExaminerInsight;
  const base: Insight = { wants: "answer", mood: "neutral", thin: false, covered: [], choice: null, slots: [], answer_fr: null };
  const talk = (id: string, turns: [string, Partial<Insight>][]) => {
    const scenario = scenarioById(id)!;
    const persona = personaById(scenario.persona_id);
    let state = openingTurn(scenario, persona, 3, "exam").state;
    return turns.map(([learnerText, i]) => {
      const t = examinerReply({ scenario, blueprintId: scenario.blueprint_id, persona, pressure: 3, mode: "exam", state, learnerText, timeRemainingSec: 200, insight: { ...base, ...i } });
      state = t.state;
      return t;
    });
  };
  it("TCF task 2: « ça coûte combien déjà ? » gets the price again, not the last answer again", () => {
    const r = talk("s-tcf2-1", [
      ["Et ça coûte combien ?", { slots: ["budget"] }],
      ["On peut payer en plusieurs fois ?", { answer_fr: "Je crois que tout se paye sur place." }],
      ["Ça coûte combien déjà ?", { wants: "repeat" }],
      ["Pardon, vous pouvez répéter ?", { wants: "repeat" }],
    ]);
    expect(r[2].reply_fr).toContain("neuf cents dollars");
    expect(r[2].reply_fr).not.toContain("sur place");
    expect(r[3].reply_fr).toContain("neuf cents dollars");
  });
  it("TCF task 3: an argument is never called « chouette »", () => {
    const r = talk("s-tcf3-1", [["Oui, parce que les notes ont monté dans la classe de ma fille.", { mood: "positive" }]]);
    expect(REACT.positive.some((l) => r[0].reply_fr.startsWith(l))).toBe(false);
    expect(REACT.debate.some((l) => r[0].reply_fr.startsWith(l))).toBe(true);
  });
  it("TEF B: an objection the learner has already answered is skipped, at most two in a debate", () => {
    const good = "Le club est gratuit parce que la ville paie tout, par exemple les vélos et les casques, donc tu ne dépenses rien.";
    expect(talk("s-tefb-1", [[good, {}]])[0].reply_fr).toContain("il pleut"); // the first prepared objection is really said
    const r = talk("s-tefb-1", [[good, { covered: [0, 1] }]]);
    expect(r[0].reply_fr).not.toContain("coûte combien");
    expect(r[0].reply_fr).toContain("épuisé");
    const all = talk("s-tefb-1", [[good, { covered: [0, 1, 2, 3, 4] }]]);
    expect(all[0].should_end).toBe(false);
  });
  it("no reaction starts with the same word as the line after it", () => {
    expect(notEchoing(FRIEND.weak, "D’accord, mais ça coûte combien ?")).not.toContain("D’accord, peut-être.");
    expect(notEchoing(["D’accord."], "D’accord, mais…")).toEqual(["D’accord."]);
  });
});
