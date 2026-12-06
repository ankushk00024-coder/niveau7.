import { describe, expect, it } from "vitest";
import { batchLevels, cleanBatch, EXAM_TASKS, FULL_MCQ, MOCK_LEVELS, mockLevelId, mockPrompt, nclcOfLevel, orderSection, sectionSeconds, taskOf } from "./full";

let n = 0;
const uid = () => `id${++n}`;
const reading = (over: Record<string, unknown> = {}) => ({
  title: "Avis aux résidents",
  kind: "notice",
  text: "La piscine municipale sera fermée du 3 au 10 mars pour des travaux d’entretien. Pendant cette période, les résidents peuvent utiliser gratuitement la piscine du centre communautaire Saint-Roch, ouverte de 7 h à 21 h.",
  questions: [
    { stem: "Pourquoi la piscine est-elle fermée ?", options: ["Pour des travaux", "Pour une fête", "Par manque d’eau", "À cause d’une grève"], answer: 0, evidence: "pour des travaux d’entretien", qtype: "detail", level: 4 },
    { stem: "Jusqu’à quelle heure ouvre l’autre piscine ?", options: ["19 h", "20 h", "21 h", "22 h"], answer: 2, evidence: "de 7 h à 21 h", qtype: "numbers", level: 5 },
  ],
  ...over,
});

describe("full mock structure", () => {
  it("matches the official exam lengths", () => {
    expect(FULL_MCQ.TEF_CANADA.listening).toEqual({ questions: 40, minutes: 40 });
    expect(FULL_MCQ.TCF_CANADA.reading).toEqual({ questions: 39, minutes: 60 });
  });
  it("scales time to the questions actually served", () => {
    expect(sectionSeconds("TEF_CANADA", "reading", 40)).toBe(60 * 60);
    expect(sectionSeconds("TEF_CANADA", "reading", 20)).toBe(30 * 60);
    expect(sectionSeconds("TCF_CANADA", "listening", 999)).toBe(35 * 60);
  });
  it("centres batches on the learner, easy to hard, one level above at the top", () => {
    expect(batchLevels(6)).toEqual([5, 5.5, 6, 6.5]);
    expect(batchLevels(1)[0]).toBeGreaterThanOrEqual(1);
    expect(batchLevels(12).at(-1)).toBeLessThanOrEqual(12);
    // the chosen level holds: an A1 paper stays at A1, a C2 paper stays at C1/C2
    expect(Math.max(...batchLevels(2))).toBeLessThanOrEqual(2.5);
    expect(Math.min(...batchLevels(11))).toBeGreaterThanOrEqual(10);
    for (const l of MOCK_LEVELS) expect(batchLevels(l.nclc).every((x) => Math.abs(x - l.nclc) <= 1)).toBe(true);
  });
  it("prompt names the exam and level and forbids copying real questions", () => {
    const p = mockPrompt({ exam: "TCF_CANADA", skill: "listening", level: 7, count: 10, seed: 3 });
    expect(p.system).toMatch(/TCF Canada/);
    expect(p.system).toMatch(/Never copy/);
    expect(p.user).toMatch(/NCLC 7/);
  });
  it("prompt carries the real paper's structure and the CEFR level descriptors", () => {
    const tcf = mockPrompt({ exam: "TCF_CANADA", skill: "reading", level: 2, count: 10, seed: 1 });
    expect(tcf.system).toMatch(/39 questions, 60 minutes/);
    expect(tcf.system).toMatch(/CEFR A1/);
    expect(tcf.system).toMatch(/30–80 words/);
    const tef = mockPrompt({ exam: "TEF_CANADA", skill: "listening", level: 11, count: 10, seed: 1 });
    expect(tef.system).toMatch(/40 questions, 40 minutes/);
    expect(tef.system).toMatch(/CEFR C2/);
    expect(tef.system).toMatch(/irony/);
    expect(tef.user).toMatch(/2 to 4 questions/);
  });
  it("levels A1 → C2 map to the NCLC scale and back", () => {
    expect(MOCK_LEVELS.map((l) => l.id)).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
    for (const l of MOCK_LEVELS) expect(mockLevelId(l.nclc)).toBe(l.id);
    expect(nclcOfLevel("B2")).toBe(7.5);
    expect(nclcOfLevel("Z9")).toBeNull();
  });
  it("papers follow the official task list and timing", () => {
    expect(EXAM_TASKS.TEF_CANADA.map((t) => t.blueprint)).toEqual(["TEF_EE_A", "TEF_EE_B", "TEF_EO_A", "TEF_EO_B"]);
    expect(EXAM_TASKS.TCF_CANADA.map((t) => t.blueprint)).toEqual(["TCF_EE_T1", "TCF_EE_T2", "TCF_EE_T3", "TCF_EO_T1", "TCF_EO_T2", "TCF_EO_T3"]);
    const mins = (e: "TEF_CANADA" | "TCF_CANADA", k: string) => EXAM_TASKS[e].filter((t) => t.skill === k).reduce((a, t) => a + t.seconds, 0) / 60;
    expect(mins("TEF_CANADA", "writing")).toBe(60);
    expect(mins("TEF_CANADA", "speaking")).toBe(15);
    expect(mins("TCF_CANADA", "writing")).toBe(60);
    expect(mins("TCF_CANADA", "speaking")).toBe(12);
    expect(taskOf("TCF_CANADA", "TCF_EO_T2")?.seconds).toBe(330);
  });
});

describe("cleanBatch", () => {
  it("keeps valid reading questions", () => {
    const r = cleanBatch({ texts: [reading()] }, { skill: "reading", level: 5, uid });
    expect(r.items).toHaveLength(2);
    expect(r.stimuli).toHaveLength(1);
    expect(r.items[0].stimulus_id).toBe(r.stimuli[0].id);
    expect(r.items.every((i) => i.source === "ai_generated" && i.status === "live")).toBe(true);
    expect(r.rejected).toBe(0);
  });
  it("rejects evidence not in the text, duplicate options, bad keys", () => {
    const t = reading({
      questions: [
        { stem: "Q1 ?", options: ["a", "b", "c", "d"], answer: 1, evidence: "pas dans le texte" },
        { stem: "Q2 ?", options: ["a", "a", "c", "d"], answer: 1, evidence: "piscine" },
        { stem: "Q3 ?", options: ["a", "b", "c", "d"], answer: 4, evidence: "piscine" },
        { stem: "Q4 ?", options: ["a", "b", "c"], answer: 0, evidence: "piscine" },
      ],
    });
    const r = cleanBatch({ texts: [t] }, { skill: "reading", level: 5, uid });
    expect(r.items).toHaveLength(0);
    expect(r.stimuli).toHaveLength(0);
    expect(r.rejected).toBe(4);
  });
  it("builds listening scripts from spoken lines", () => {
    const r = cleanBatch(
      { texts: [{ title: "Message", kind: "voicemail", lines: [{ speaker: "Julie", gender: "f", text: "Bonjour, c’est Julie de la clinique. Votre rendez-vous de jeudi est déplacé à vendredi, 14 h." }], questions: [{ stem: "Quel jour est le nouveau rendez-vous ?", options: ["Mercredi", "Jeudi", "Vendredi", "Samedi"], answer: 2, evidence: "déplacé à vendredi" }] }] },
      { skill: "listening", level: 4, uid, accent: "acadian" },
    );
    expect(r.items).toHaveLength(1);
    expect(r.stimuli[0].lines?.[0].speaker).toBe("Julie");
    expect(r.stimuli[0].accent).toBe("acadian");
  });
  it("survives garbage", () => {
    expect(cleanBatch(null, { skill: "reading", level: 5, uid }).items).toEqual([]);
    expect(cleanBatch({ texts: "x" }, { skill: "reading", level: 5, uid }).items).toEqual([]);
  });
  it("orders texts easy to hard, questions of a text together", () => {
    const hard = cleanBatch({ texts: [reading({ questions: reading().questions.map((q) => ({ ...q, level: 9 })) })] }, { skill: "reading", level: 9, uid }).items;
    const easy = cleanBatch({ texts: [reading({ questions: reading().questions.map((q) => ({ ...q, level: 3 })) })] }, { skill: "reading", level: 3, uid }).items;
    const o = orderSection([...hard, ...easy]);
    expect(o.map((i) => i.level_target)).toEqual([3, 3, 9, 9]);
  });
});
