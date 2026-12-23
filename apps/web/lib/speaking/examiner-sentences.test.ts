import { describe, expect, it } from "vitest";
import { examinerReply, examinerSentences, initialState, openingTurn, scenarioSentences } from "./examiner";
import { SPEAKING_SCENARIOS, personaById } from "./content";

const ANSWERS = [
  "Bonjour",
  "Je m'appelle Ravi, j'habite à Toronto depuis deux ans avec ma femme et mes deux enfants, et je travaille dans une banque.",
  "Quel est le prix ?",
  "Est-ce qu'il y a un parking ? Quels sont les horaires ? C'est combien pour une semaine ?",
  "Je pense que c'est une bonne idée parce que par exemple l'année dernière mes amis ont fait ça et ils étaient très contents.",
  "Oui.",
  "Pourquoi ?",
  "Merci beaucoup, au revoir.",
];

describe("examiner sentences are all known in advance (so the voice starts at once)", () => {
  it("splits a line into sentences", () => {
    expect(examinerSentences("D’accord, je vois. Vous habitez où ?")).toEqual(["D’accord, je vois.", "Vous habitez où ?"]);
    expect(examinerSentences("Hmm, je ne sais pas…  Autre chose ?")).toEqual(["Hmm, je ne sais pas…", "Autre chose ?"]);
  });

  it("every sentence the engine says in every scenario is in that scenario's prewarm list", () => {
    const misses: string[] = [];
    let said = 0;
    for (const sc of SPEAKING_SCENARIOS) {
      const known = new Set(scenarioSentences(sc));
      const persona = personaById(sc.persona_id);
      for (const pressure of [1, 3, 5]) {
        for (const mode of ["exam", "confidence"] as const) {
          const o = openingTurn(sc, persona, pressure, mode);
          const lines = [o.reply_fr];
          let st = o.state ?? initialState();
          for (const a of [...ANSWERS, ...ANSWERS]) {
            if (st.ended) break;
            const out = examinerReply({ scenario: sc, blueprintId: sc.blueprint_id, persona, pressure, mode, state: st, learnerText: a, timeRemainingSec: 200 });
            lines.push(out.reply_fr);
            st = out.state;
          }
          for (const l of lines)
            for (const s of examinerSentences(l)) {
              said++;
              // "Comme je vous l’ai dit, …" repeats an answer in lower case: rare, spoken by the device voice if not recorded
              if (!known.has(s) && !/^Comme je (te|vous) l’ai dit/.test(s)) misses.push(`${sc.id}: ${s}`);
            }
        }
      }
    }
    expect(said).toBeGreaterThan(500);
    expect([...new Set(misses)].slice(0, 20)).toEqual([]);
  });
});
