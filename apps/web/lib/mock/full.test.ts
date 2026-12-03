import { describe, expect, it } from "vitest";
import { batchLevels, cleanBatch, FULL_MCQ, mockPrompt, orderSection, sectionSeconds } from "./full";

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
    expect(batchLevels(6)).toEqual([4, 5, 6, 7]);
    expect(batchLevels(1)[0]).toBeGreaterThanOrEqual(1);
    expect(batchLevels(12).at(-1)).toBeLessThanOrEqual(12);
    expect(batchLevels(null)).toEqual([3, 4, 5, 6]);
  });
  it("prompt names the exam and level and forbids copying real questions", () => {
    const p = mockPrompt({ exam: "TCF_CANADA", skill: "listening", level: 7, count: 10, seed: 3 });
    expect(p.system).toMatch(/TCF Canada/);
    expect(p.system).toMatch(/Never copy/);
    expect(p.user).toMatch(/NCLC 7/);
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
