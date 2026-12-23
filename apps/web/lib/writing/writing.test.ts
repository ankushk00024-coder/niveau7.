import { describe, expect, it } from "vitest";
import { applyFixes, countWords, exampleFor, findErrors, scoreWriting } from "./scorer";
import { changeRatio, wordDiff } from "./diff";
import { WRITING_BLUEPRINTS, SEED_ITEMS, SEED_RUBRICS } from "./content";
import { biasByGroup, ece, mae, qwk, withinOne, writingGates } from "@/lib/ml/metrics";
import { updateLevel } from "@/lib/ml/level";

const bp = (id: string) => WRITING_BLUEPRINTS.find((b) => b.id === id)!;

const WEAK =
  "Je suis d'accord avec cette idée. Je pense que il est bon pour les gens. Hier je ai allé à le bureau et c'est pas loin et c'est rapide et c'est facile. Les gens pense que le télétravail est mauvais mais je pense que non mais il y a beaucoup des avantages mais aussi problemes. Il faut que je vais au bureau deux fois.";

const STRONG = `Madame, Monsieur,

Je vous écris pour réagir à l’article sur le télétravail. D’une part, travailler à domicile permet d’économiser du temps : en effet, beaucoup d’employés passent plus d’une heure par jour dans les transports. D’autre part, la concentration est souvent meilleure loin des bruits du bureau.

Cependant, il faut que les entreprises soient prudentes, car l’isolement peut nuire à l’esprit d’équipe. Par conséquent, je propose un modèle hybride, bien que ce soit plus difficile à organiser.

En conclusion, le télétravail ne devrait pas devenir la norme absolue, mais une option encadrée.

Veuillez agréer mes salutations distinguées.`;

describe("error detection", () => {
  const errs = findErrors(WEAK);
  const types = errs.map((e) => e.type);
  it("finds the common learner errors", () => {
    expect(types).toContain("ELISION");
    expect(types).toContain("PASSE_COMPOSE_AUX");
    expect(types).toContain("PREPOSITION");
    expect(types).toContain("NEGATION");
    expect(types).toContain("VERB_AGREEMENT");
    expect(types).toContain("ARTICLE_PARTITIVE");
    expect(types).toContain("SPELLING_ACCENT");
    expect(types).toContain("SUBJONCTIF_MISSING");
  });
  it("spans point at the exact excerpt and never overlap", () => {
    for (const e of errs) expect(WEAK.slice(e.start, e.end)).toBe(e.excerpt);
    for (let i = 1; i < errs.length; i++) expect(errs[i].start).toBeGreaterThanOrEqual(errs[i - 1].end);
  });
  it("corrections are right", () => {
    const fixed = applyFixes(WEAK, errs);
    expect(fixed).toContain("qu’il est bon");
    expect(fixed).toContain("je suis allé(e) au bureau");
    expect(fixed).toContain("ce n’est pas loin");
    expect(fixed).toContain("Les gens pensent");
    expect(fixed).toContain("beaucoup d’avantages");
    expect(fixed).toContain("Il faut que j’aille");
    expect(fixed).toContain("problèmes");
  });
  it("does not flag correct French", () => {
    expect(findErrors("Il faut que je sois prêt. Bien que ce soit cher, je suis allé au marché. Les gens sont gentils.")).toEqual([]);
    expect(findErrors("Elle a parlé de la ville. Ils ont acheté du pain.")).toEqual([]);
    // "à le" inside a word or "de leur" must not match
    expect(findErrors("Je parle de leur projet et de lecture.")).toEqual([]);
    expect(applyFixes("Il y a trop des voitures.", findErrors("Il y a trop des voitures."))).toBe("Il y a trop de voitures.");
  });
  it("movement verbs agree with plural and feminine subjects", () => {
    expect(applyFixes("Ils ont arrivé tard.", findErrors("Ils ont arrivé tard."))).toBe("Ils sont arrivés tard.");
    expect(applyFixes("Elles ont parti.", findErrors("Elles ont parti."))).toBe("Elles sont parties.");
    expect(applyFixes("Elle a resté ici.", findErrors("Elle a resté ici."))).toBe("Elle est restée ici.");
  });
  it("feminine nouns: article and adjective agree; 'mon idée' stays correct", () => {
    expect(applyFixes("dans le même ville", findErrors("dans le même ville"))).toBe("dans la même ville");
    expect(applyFixes("un bon idée", findErrors("un bon idée"))).toBe("une bonne idée");
    expect(applyFixes("ce semaine", findErrors("ce semaine"))).toBe("cette semaine");
    expect(findErrors("Mon idée et mon entreprise.")).toEqual([]);
    expect(applyFixes("le équipe", findErrors("le équipe"))).toBe("l’équipe");
  });
  it("keeps capitalisation", () => {
    expect(applyFixes("A cause du froid.", findErrors("A cause du froid."))).toBe("À cause du froid.");
  });
  it("example sentence shows before/after", () => {
    const at = WEAK.indexOf("je ai allé");
    expect(exampleFor(WEAK, at, [])).toBe("Hier je ai allé à le bureau et c'est pas loin et c'est rapide et c'est facile.");
    expect(exampleFor(WEAK, at, findErrors(WEAK))).toContain("Hier je suis allé(e) au bureau");
  });
});

describe("scoring pipeline (preview)", () => {
  const weak = scoreWriting({ text: WEAK, blueprint: bp("TEF_EE_B"), requiredElements: [], l1: "hi" });
  const strong = scoreWriting({ text: STRONG, blueprint: bp("TEF_EE_B"), requiredElements: [], l1: "es" });
  it("ranks a strong text above a weak one", () => {
    expect(strong.overall).toBeGreaterThan(weak.overall + 1);
    // anchored to the weakest of grammar / vocabulary / task (team rule 23 Dec): the strong sample's task score (4.8)
    // holds it below its plain average, but it still clearly beats the weak text
    expect(strong.overall).toBeGreaterThanOrEqual(5.5);
    expect(strong.overall).toBeLessThanOrEqual(Math.min(...strong.criteria.filter((c) => c.key !== "coherence").map((c) => c.nclc)) + 1);
    expect(weak.overall).toBeLessThan(5);
  });
  it("always has a CI around the score and 4 criteria", () => {
    for (const r of [weak, strong]) {
      expect(r.ci_low).toBeLessThan(r.overall);
      expect(r.ci_high).toBeGreaterThanOrEqual(r.overall); // equal when the score sits at its ceiling
      expect(r.criteria.map((c) => c.key)).toEqual(["task", "coherence", "lexicon", "grammar"]);
      expect(r.grader_votes).toHaveLength(3);
      expect(r.uncertain).toBe(r.disagreement > 1);
    }
  });
  it("is deterministic (re-score stability)", () => {
    const again = scoreWriting({ text: WEAK, blueprint: bp("TEF_EE_B"), requiredElements: [], l1: "hi" });
    expect(again.overall).toBe(weak.overall);
  });
  it("exactly one top fix, ≤ 3 drills, summary ≤ 120 words", () => {
    expect(weak.feedback.top_fix.title_en.length).toBeGreaterThan(0);
    expect(weak.feedback.drills.length).toBeGreaterThan(0);
    expect(weak.feedback.drills.length).toBeLessThanOrEqual(3);
    expect(countWords(weak.feedback.summary_en)).toBeLessThanOrEqual(120);
    expect(weak.feedback.l1).toBe("hi");
    expect(weak.feedback.summary_l1).toBeNull(); // only the real Coach writes L1 text
  });
  it("rewrite changes ≤ 25% of the words", () => {
    expect(changeRatio(WEAK, weak.feedback.rewrite_text)).toBeLessThanOrEqual(0.25);
    expect(changeRatio(STRONG, strong.feedback.rewrite_text)).toBe(0);
  });
  it("short texts are capped and flagged for task completion", () => {
    const r = scoreWriting({ text: "Bonjour, je suis content.", blueprint: bp("TCF_EE_T1"), requiredElements: [], l1: null });
    expect(r.overall).toBeLessThanOrEqual(5);
    expect(r.errors.some((e) => e.type === "TASK_ELEMENT_MISSING")).toBe(true);
  });
  it("strengths highlight precise connectors", () => {
    expect(strong.feedback.highlights.some((h) => h.type === "strength")).toBe(true);
    expect(strong.signals.connectors.length).toBeGreaterThanOrEqual(3);
  });
});

describe("word diff", () => {
  it("marks additions and deletions", () => {
    const d = wordDiff("je vais à le marché", "je vais au marché");
    expect(d.filter((p) => p.type === "del").map((p) => p.text.trim()).join(" ")).toBe("à le");
    expect(d.filter((p) => p.type === "add").map((p) => p.text.trim()).join(" ")).toBe("au");
    expect(d.map((p) => (p.type === "del" ? "" : p.text)).join("")).toBe("je vais au marché");
  });
});

describe("metrics", () => {
  it("QWK = 1 for perfect agreement and ≤ 0 for reversed", () => {
    expect(qwk([4, 5, 6, 7, 8], [4, 5, 6, 7, 8])).toBeCloseTo(1);
    expect(qwk([4, 5, 6, 7, 8], [8, 7, 6, 5, 4])).toBeLessThan(0);
  });
  it("QWK matches a known value", () => {
    // classic example: ratings 1–3
    expect(qwk([1, 2, 3, 1, 2, 3], [1, 2, 3, 2, 3, 1], 1, 3)).toBeCloseTo(0.25, 5); // hand-computed
    expect(qwk([1, 1, 2, 2, 3, 3], [1, 2, 2, 2, 3, 3], 1, 3)).toBeCloseTo(6 / 7, 5); // hand-computed
  });
  it("within-1, MAE, ECE, bias", () => {
    expect(withinOne([6, 7, 8], [6, 9, 8])).toBeCloseTo(2 / 3);
    expect(mae([6, 7], [7, 9])).toBe(1.5);
    expect(ece([0.9, 0.9, 0.1, 0.1], [1, 1, 0, 0])).toBeCloseTo(0.1);
    expect(biasByGroup([7, 8, 5], [6, 8, 6], ["hi", "hi", "tl"])).toEqual([
      { group: "hi", n: 2, bias: 0.5 },
      { group: "tl", n: 1, bias: -1 },
    ]);
  });
  it("gates report null when nothing to evaluate", () => {
    expect(writingGates([], [], []).gates.every((g) => g.pass === null)).toBe(true);
  });
});

describe("level estimation (§10.2)", () => {
  it("first score sets the prior with sd 1", () => {
    const l = updateLevel(null, 6.2, 0.6);
    expect(l.mean).toBe(6.2);
    expect(l.sd).toBe(1);
  });
  it("new evidence moves the mean and shrinks the sd", () => {
    const now = new Date("2026-11-24T00:00:00Z");
    const l = updateLevel({ mean: 6, sd: 1, updatedAt: now.toISOString() }, 7, 1, now);
    expect(l.mean).toBeCloseTo(6.5);
    expect(l.sd).toBeCloseTo(Math.sqrt(0.5));
    expect(l.p_at_target).toBeGreaterThan(0);
  });
});

describe("seed content", () => {
  it("≥ 4 live prompts per writing blueprint (incl. one beginner-level), each with a rubric", () => {
    for (const b of WRITING_BLUEPRINTS) {
      const live = SEED_ITEMS.filter((i) => i.blueprint_id === b.id && i.status === "live");
      expect(live.length).toBeGreaterThanOrEqual(4);
      expect(live.some((i) => i.level_target <= 4.5)).toBe(true);
      expect(SEED_RUBRICS.find((r) => r.id === b.rubric_id)).toBeTruthy();
    }
  });
  it("rubric weights sum to 1", () => {
    for (const r of SEED_RUBRICS) expect(r.criteria.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1);
  });
});

import { cosine } from "@/lib/data/mock-writing";
import { SEED_ITEMS as SEEDS } from "./content";

describe("Content Studio similarity check", () => {
  it("identical prompts score 1, different ones stay under the 0.9 cut-off", () => {
    const a = SEEDS[4].content.prompt_fr;
    expect(cosine(a, a)).toBeCloseTo(1);
    for (let i = 0; i < SEEDS.length; i++)
      for (let j = i + 1; j < SEEDS.length; j++)
        if (SEEDS[i].blueprint_id === SEEDS[j].blueprint_id) expect(cosine(`${SEEDS[i].content.lead_fr ?? ""} ${SEEDS[i].content.prompt_fr}`, `${SEEDS[j].content.lead_fr ?? ""} ${SEEDS[j].content.prompt_fr}`)).toBeLessThan(0.9);
  });
});

import { linkingWords } from "./scorer";
describe("feedback that doesn't contradict itself", () => {
  it("counts simple linking words too (not 'et')", () => {
    expect(linkingWords("Je viens parce que j’aime Montréal. Ensuite, je travaille, donc je reste.")).toEqual(expect.arrayContaining(["parce que", "ensuite", "donc"]));
    expect(linkingWords("Le chat dort et mange.")).toEqual([]);
  });
});
