import { describe, expect, it } from "vitest";
import { examinerReply, examinerSentences, looksEnglish, initialState, isRepeatRequest, openingTurn, scenarioSentences } from "./examiner";
import { ALL_PERSONAS, SPEAKING_SCENARIOS, personaById } from "./content";
import { STORY_SCENARIOS } from "@/lib/story/season1";
import { pickNewScenario } from "./pick";
import type { ExaminerInsight, SpeakingScenario } from "@/lib/types";

const LONG = "Alors je pense que c'est très important parce que par exemple dans ma famille ".repeat(8);
const MIXES: Record<string, string[]> = {
  mixed: ["Bonjour", "Je m'appelle Ravi, j'habite à Toronto depuis deux ans avec ma femme et mes deux enfants, et je travaille dans une banque.", "Quel est le prix ?", "Est-ce qu'il y a un parking ? Quels sont les horaires ? C'est combien pour une semaine ?", "Je pense que c'est une bonne idée parce que par exemple l'année dernière mes amis ont fait ça et ils étaient très contents.", "Oui.", "Pourquoi ?", LONG],
  short: ["Oui.", "Non.", "Je sais pas.", "Oui.", "Euh.", "Bien.", "Oui oui.", "Non."],
  weak: Array(8).fill("Je pense que c'est bien, vraiment bien."),
  strong: Array(8).fill("Je comprends, mais c'est utile, donc par exemple la semaine dernière mon ami a économisé cinquante dollars et il était content."),
};
const INS: ExaminerInsight = { wants: "answer", mood: "neutral", thin: false, covered: [], choice: null, slots: [], answer_fr: null };

function play(sc: SpeakingScenario, answers: string[], pressure = 3, insight: (i: number) => ExaminerInsight | null = () => null, mode: "exam" | "confidence" = "exam") {
  const persona = personaById(sc.persona_id);
  const o = openingTurn(sc, persona, pressure, mode);
  const lines = [o.reply_fr];
  const notes: string[] = [];
  let st = o.state;
  for (const [i, a] of answers.entries()) {
    const out = examinerReply({ scenario: sc, blueprintId: sc.blueprint_id, persona, pressure, mode, state: st, learnerText: a, timeRemainingSec: 200, insight: insight(i) });
    lines.push(out.reply_fr);
    notes.push(out.internal_note);
    st = out.state;
    if (st.ended) break;
  }
  return { lines, notes, state: st };
}
const dup = (lines: string[]) => {
  const s = lines.flatMap(examinerSentences);
  return s.filter((x, i) => s.indexOf(x) !== i);
};
const sc = (id: string) => SPEAKING_SCENARIOS.find((s) => s.id === id)!;
const TCF = SPEAKING_SCENARIOS.filter((s) => s.blueprint_id.startsWith("TCF"));

describe("the examiner's lines are all known in advance (so the voice starts at once)", () => {
  it("splits a line into sentences", () => {
    expect(examinerSentences("D’accord, je vois. Vous habitez où ?")).toEqual(["D’accord, je vois.", "Vous habitez où ?"]);
  });
  it("every sentence of every scenario is in that scenario's list", () => {
    const misses = new Set<string>();
    let said = 0;
    for (const s of [...SPEAKING_SCENARIOS, ...STORY_SCENARIOS]) {
      const known = new Set(scenarioSentences(s));
      for (const pressure of [1, 3, 5])
        for (const mode of ["exam", "confidence"] as const)
          for (const a of Object.values(MIXES))
            for (const mood of [null, "positive", "empathy", "surprise", "unclear", "off_topic", "not_french"] as const) {
              const ins = (i: number) => (mood === null ? null : mood === "unclear" || mood === "off_topic" || mood === "not_french" ? { ...INS, wants: i % 3 ? mood : ("answer" as const) } : { ...INS, mood, thin: i % 2 === 0 });
              for (const x of play(s, a, pressure, ins, mode).lines.flatMap(examinerSentences)) {
                said++;
                if (!known.has(x)) misses.add(`${s.id}: ${x}`);
              }
            }
    }
    expect(said).toBeGreaterThan(5000);
    expect([...misses].slice(0, 20)).toEqual([]);
  });
});

describe("the TCF examiner never repeats itself", () => {
  it("task 1 and task 3: no sentence is said twice, whatever the learner answers", () => {
    for (const s of TCF.filter((x) => x.blueprint_id !== "TCF_EO_T2"))
      for (const p of [1, 3, 5])
        for (const [name, a] of Object.entries(MIXES))
          for (const ins of [() => null, () => INS, () => ({ ...INS, thin: true })]) expect({ s: s.id, p, name, dup: dup(play(s, a, p, ins).lines) }).toEqual({ s: s.id, p, name, dup: [] });
  });
  it("short answers get a follow-up about that very topic", () => {
    const { lines } = play(sc("s-tcf1-1"), MIXES.short);
    expect(lines[1]).toContain("Et votre famille, elle vit avec vous ?");
    expect(lines[2]).toContain("Qu’est-ce que vous faites dans la vie ?");
    expect(lines[3]).toContain("Qu’est-ce qui vous plaît le plus dans cette activité ?");
  });
  it("a bare « Oui » gets a follow-up even when the AI calls it unclear", () => {
    expect(play(sc("s-tcf1-1"), ["Oui."], 3, () => ({ ...INS, wants: "unclear" })).notes[0]).toBe("follow_up:0");
  });
  it("a beginner's short sentence counts as a full answer", () => {
    expect(play(sc("s-tcf1-a1"), ["Je m'appelle Ravi."]).notes[0]).toBe("question:0");
  });
  it("skips a question the learner already answered", () => {
    const { lines, notes } = play(sc("s-tcf1-1"), ["Je m'appelle Ravi, je suis ingénieur et je travaille dans une banque à Toronto depuis deux ans."], 3, () => ({ ...INS, covered: [0] }));
    expect(notes[0]).toBe("question:1");
    expect(lines.join(" ")).not.toContain("Qu’est-ce que vous faites dans la vie");
  });
  it("task 3: takes the question that follows from what was said", () => {
    expect(play(sc("s-tcf3-1"), [MIXES.strong[0]], 3, () => ({ ...INS, choice: 2 })).notes[0]).toBe("probe:2");
  });
  it("task 2: answers the question it was asked, live when the facts don't cover it, and closes politely", () => {
    const steps: ExaminerInsight[] = [
      { ...INS, slots: ["budget"] },
      { ...INS, answer_fr: "Oui, les chiens sont acceptés presque partout, sauf sur l’île." },
      { ...INS, wants: "bye" },
    ];
    const { lines, notes, state } = play(sc("s-tcf2-1"), ["Ça t'est revenu à combien ?", "Est-ce que je peux emmener mon chien ?", "Merci beaucoup, au revoir !"], 3, (i) => steps[i]);
    expect(lines[1]).toContain("neuf cents dollars");
    expect(lines[2]).toContain("les chiens sont acceptés");
    expect(notes).toEqual(["revealed:budget", "answered_live", "goodbye"]);
    expect(lines[3]).toBe("Bon voyage, et raconte-moi tout au retour !");
    expect(state.ended).toBe(true);
  });
  it("doesn't call an empty answer interesting, and understands the price without the AI", () => {
    expect(play(sc("s-tcf3-3"), ["Je ne sais pas."]).lines[1]).not.toMatch(/intéressant|se tient|se discute|idée/);
    expect(play(sc("s-tcf2-2"), ["C'est combien par jour ?"]).lines[1]).toContain("neuf dollars");
  });
  it("task 2: vague or impossible questions get different replies each time", () => {
    const out = play(sc("s-tcf2-2"), ["Je cherche une garderie.", "Mon fils a trois ans.", "Il est très gentil.", "Il aime les voitures."]).lines.slice(1);
    expect(new Set(out).size).toBe(4);
  });
  it("speaks to a colleague with tu and to a director with vous", () => {
    expect(scenarioSentences(sc("s-tcf2-1")).join(" ")).not.toMatch(/(?<!\p{L})(vous|votre)(?!\p{L})/iu);
    expect(scenarioSentences(sc("s-tcf2-c1")).join(" ")).not.toMatch(/(?<!\p{L})(tu|toi|te)(?!\p{L})/iu);
  });
});

describe("understands requests", () => {
  it("repeats the question when asked, in every task", () => {
    expect(isRepeatRequest("Pardon, vous pouvez répéter ?")).toBe(true);
    expect(isRepeatRequest("Je n'ai pas compris la question.")).toBe(true);
    expect(isRepeatRequest("Au début je n'ai pas compris pourquoi les gens étaient si calmes dans le métro, mais maintenant oui.")).toBe(false);
    const { lines } = play(sc("s-tcf1-1"), ["Je m'appelle Ravi, je suis ingénieur et je travaille dans une banque à Toronto.", "Pardon, vous pouvez répéter ?"]);
    expect(lines[2]).toContain("Qu’est-ce que vous faites dans la vie ?");
  });
  it("TEF B never circles on one objection", () => {
    const { state } = play(sc("s-tefb-1"), Array(20).fill("Oui."), 5);
    expect(state.ended).toBe(true);
  });
});

describe("content and choice of topic", () => {
  it("task 1 has one tailored follow-up per answer; ids are unique; personas exist", () => {
    for (const s of TCF.filter((x) => x.blueprint_id === "TCF_EO_T1")) expect([s.id, s.follow?.length]).toEqual([s.id, s.questions!.length + 1]);
    expect(new Set(SPEAKING_SCENARIOS.map((s) => s.id)).size).toBe(SPEAKING_SCENARIOS.length);
    for (const s of SPEAKING_SCENARIOS) expect(ALL_PERSONAS.some((p) => p.id === s.persona_id)).toBe(true);
  });
  it("serves another topic at the level each time, then the one done longest ago", () => {
    const list = TCF.filter((x) => x.blueprint_id === "TCF_EO_T3");
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) seen.unshift(list[pickNewScenario(list, 7, seen, {}, () => 0)].id);
    expect(new Set(seen).size).toBe(4);
    for (const id of seen) expect(list.find((s) => s.id === id)!.level_target).toBeLessThanOrEqual(8);
    const near = list.filter((s) => s.level_target >= 5 && s.level_target <= 8).map((s) => s.id);
    expect(list[pickNewScenario(list, 7, near, {}, () => 0)].id).toBe(near[near.length - 1]);
  });
});

describe("an answer nobody could follow is never passed over", () => {
  const WRONG = ["Hey, please, like something good.", "Hey please, I want something good."];
  const ONE = ["s-tcf1-1", "s-tcf2-1", "s-tcf3-1", ...SPEAKING_SCENARIOS.filter((s) => s.blueprint_id.startsWith("TEF")).slice(0, 40).map((s) => s.id)];
  it("English: every examiner asks for French, even without the AI", () => {
    for (const id of ONE) {
      const { lines, notes } = play(sc(id), WRONG);
      expect(notes[0], id).toBe("not_french:0");
      expect(lines[1], id).toMatch(/français|simplement/i);
    }
  });
  it("French with an English word, or a French name, is not English", () => {
    for (const a of ["J'aime le hockey et le shopping.", "Je travaille chez Google, c'est good.", "On parle de mon job.", "Oui.", "Je suis content, on y va.", "Je do not sais pas comment dire, mais j'habite à Paris."]) expect(looksEnglish(a), a).toBe(false);
  });
  it("off topic: says so and asks the same question again; then a second line; then it moves on", () => {
    const off = () => ({ ...INS, wants: "off_topic" as const });
    const { lines, notes } = play(sc("s-tcf1-1"), ["Les voitures rouges mangent bien.", "Le ciel est une banane bleue.", "Le chat est dans la voiture."], 3, off);
    expect(notes.slice(0, 2)).toEqual(["off_topic:0", "off_topic:1"].map((x, i) => (i ? x : "off_topic")));
    expect(lines[1]).toMatch(/question|autre chose/);
    expect(notes[2]).not.toMatch(/off_topic/);
  });
  it("TEF section B: the friend says they are lost instead of arguing on", () => {
    const b = SPEAKING_SCENARIOS.find((s) => s.blueprint_id === "TEF_EO_B")!;
    expect(play(b, ["La table dort demain parce que rouge."], 3, () => ({ ...INS, wants: "unclear" })).notes[0]).toBe("unclear:0");
  });
});
