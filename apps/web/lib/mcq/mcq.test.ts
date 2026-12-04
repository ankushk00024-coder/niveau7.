import { describe, expect, it } from "vitest";
import { bFromLevel, eap, fitRasch, information, mulberry32, nclcFromTheta, normal, pCorrect, pearson, selectNext, simulatePilot, thetaFromNclc } from "@/lib/ml/irt";
import { ACCENT_LADDER, LISTENING_STIMULI, READING_STIMULI, SEED_MCQ, SEED_STIMULI } from "./bank";
import { candidatesFor, groupByStimulus, coachTips, diagnosticShouldExtend, DIAGNOSTIC_SIZE, itemB, pickNext, scoreSet, timeLimitFor } from "./engine";
import { generateMcqDrafts, qaChecks, similarity } from "./generator";
import { band, pAtTarget, readiness, readinessDetail, weeksToReadiness, hoursNeeded } from "@/lib/core/readiness";
import { bookingAdvice } from "@/lib/core/booking";
import { examFit } from "@/lib/core/examfit";
import type { McqItem, McqResponse, Skill } from "@/lib/types";

const stimMap = new Map(SEED_STIMULI.map((s) => [s.id, s]));
const bankMap = new Map(SEED_MCQ.map((i) => [i.id, i]));

describe("Rasch IRT", () => {
  it("probability is 0.5 at θ = b and information peaks there", () => {
    expect(pCorrect(0.7, 0.7)).toBeCloseTo(0.5);
    expect(information(0, 0)).toBeCloseTo(0.25);
    expect(information(0, 2)).toBeLessThan(information(0, 0.5));
  });
  it("level ↔ θ ↔ NCLC maps are inverse (v0 linear map)", () => {
    expect(bFromLevel(7)).toBe(0);
    expect(nclcFromTheta(thetaFromNclc(8.4))).toBeCloseTo(8.4);
    expect(nclcFromTheta(99)).toBe(12);
  });
  it("EAP moves up with correct answers and down with wrong ones; SE shrinks with data", () => {
    const up = eap([{ b: 0, correct: true }, { b: 0.5, correct: true }, { b: 1, correct: true }]);
    const down = eap([{ b: 0, correct: false }, { b: -0.5, correct: false }, { b: -1, correct: false }]);
    expect(up.theta).toBeGreaterThan(0.3);
    expect(down.theta).toBeLessThan(-0.3);
    const few = eap([{ b: 0, correct: true }]);
    const many = eap(Array.from({ length: 12 }, (_, i) => ({ b: (i % 4) - 1.5, correct: i % 2 === 0 })));
    expect(many.se).toBeLessThan(few.se);
  });
  it("8 well-targeted items give NCLC SD ≤ 0.8 (Gap Radar AC)", () => {
    const rs = Array.from({ length: 8 }, (_, i) => ({ b: 0, correct: i % 2 === 0 }));
    expect(eap(rs).se * 1.25).toBeLessThanOrEqual(0.8);
  });
  it("selectNext picks the item with most information at θ, honouring penalties", () => {
    const c = [{ id: "far", b: 2 }, { id: "near", b: 0.1 }, { id: "mid", b: 0.8 }];
    expect(selectNext(0, c)!.id).toBe("near");
    expect(selectNext(0, [{ id: "near", b: 0.1, penalty: 0.2 }, { id: "mid", b: 0.8 }])!.id).toBe("mid");
  });
  it("recovers item difficulty from simulated data (r ≥ 0.9)", () => {
    const rand = mulberry32(3);
    const trueB: Record<string, number> = {};
    for (let i = 0; i < 40; i++) trueB[`i${i}`] = rand() * 4 - 2;
    const responses = simulatePilot(trueB, 400, 11);
    const anchor = Object.fromEntries(Object.keys(trueB).map((k) => [k, 0]));
    const fit = fitRasch(responses, anchor);
    const ids = Object.keys(fit.b);
    expect(ids.length).toBeGreaterThan(35);
    const r = pearson(ids.map((k) => trueB[k]), ids.map((k) => fit.b[k]));
    expect(r).toBeGreaterThanOrEqual(0.9);
    expect(fit.n.i0).toBe(400);
  });
  it("anchors fitted difficulties to the mean of the level-based b", () => {
    const trueB = { a: -1, b: 0, c: 1 };
    const res = simulatePilot(trueB, 300, 5);
    const fit = fitRasch(res, { a: 1, b: 1, c: 1 });
    const mean = Object.values(fit.b).reduce((s, x) => s + x, 0) / Object.values(fit.b).length;
    expect(mean).toBeCloseTo(1, 5);
  });
  it("normal() draws are roughly standard", () => {
    const r = mulberry32(9);
    const xs = Array.from({ length: 4000 }, () => normal(r));
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(Math.abs(m)).toBeLessThan(0.08);
  });
});

describe("seed item bank", () => {
  it("ids are unique and every item points to a stimulus of the same skill", () => {
    expect(new Set(SEED_MCQ.map((i) => i.id)).size).toBe(SEED_MCQ.length);
    expect(new Set(SEED_STIMULI.map((s) => s.id)).size).toBe(SEED_STIMULI.length);
    for (const i of SEED_MCQ) expect(stimMap.get(i.stimulus_id)?.skill).toBe(i.skill);
  });
  it("every item has 4 distinct options, a valid key and evidence that appears in the text", () => {
    for (const i of SEED_MCQ) {
      expect(i.options).toHaveLength(4);
      expect(new Set(i.options.map((o) => o.toLowerCase())).size).toBe(4);
      expect(i.answer).toBeGreaterThanOrEqual(0);
      expect(i.answer).toBeLessThan(4);
      expect(stimMap.get(i.stimulus_id)!.text.includes(i.evidence), `${i.id} evidence`).toBe(true);
    }
  });
  it("covers levels 4–10 in both skills with at least 30 items each", () => {
    for (const skill of ["listening", "reading"] as const) {
      const items = SEED_MCQ.filter((i) => i.skill === skill);
      expect(items.length).toBeGreaterThanOrEqual(30);
      expect(Math.min(...items.map((i) => i.level_target))).toBeLessThanOrEqual(4);
      expect(Math.max(...items.map((i) => i.level_target))).toBeGreaterThanOrEqual(10);
    }
  });
  it("answer keys are spread across A–D (no positional bias)", () => {
    const counts = [0, 0, 0, 0];
    for (const i of SEED_MCQ) counts[i.answer]++;
    for (const c of counts) expect(c).toBeGreaterThanOrEqual(8);
  });
  it("each rung of the accent ladder has clips; listening stimuli have speaker lines", () => {
    for (const r of ACCENT_LADDER.filter((x) => x.accent !== "mix")) expect(LISTENING_STIMULI.filter((s) => s.accent === r.accent).length).toBeGreaterThanOrEqual(3);
    for (const s of LISTENING_STIMULI) expect(s.lines?.length).toBeGreaterThan(0);
    for (const s of READING_STIMULI) expect(s.accent).toBeNull();
  });
  it("every stimulus has a glossary for tappable vocabulary", () => {
    for (const s of SEED_STIMULI) expect(s.glossary.length).toBeGreaterThanOrEqual(3);
  });
});

describe("adaptive sets", () => {
  const pool = candidatesFor(SEED_MCQ, stimMap, "listening", "qc");
  it("candidates respect the accent filter; mix includes everything", () => {
    expect(pool.every((i) => stimMap.get(i.stimulus_id)!.accent === "qc")).toBe(true);
    expect(candidatesFor(SEED_MCQ, stimMap, "listening", "mix").length).toBe(SEED_MCQ.filter((i) => i.skill === "listening").length);
  });
  it("never repeats an item within a set and targets θ", () => {
    const answered: string[] = [];
    let theta = 0;
    for (let k = 0; k < 6; k++) {
      const n = pickNext({ theta, pool: candidatesFor(SEED_MCQ, stimMap, "reading", null), answered, seenBefore: {}, lastStimulus: null })!;
      expect(answered).not.toContain(n.id);
      answered.push(n.id);
      theta += 0.3;
    }
    const easy = pickNext({ theta: thetaFromNclc(4), pool: candidatesFor(SEED_MCQ, stimMap, "reading", null), answered: [], seenBefore: {}, lastStimulus: null })!;
    expect(easy.level_target).toBeLessThanOrEqual(5);
  });
  it("one text at a time: a text's questions all come before the next text", () => {
    for (const skill of ["reading", "listening"] as const) {
      const pool = candidatesFor(SEED_MCQ, stimMap, skill, "mix");
      const answered: string[] = [];
      let last: string | null = null;
      for (let k = 0; k < 14; k++) {
        const n: McqItem = pickNext({ theta: 0, pool, answered, seenBefore: {}, lastStimulus: last, remaining: 14 - k })!;
        answered.push(n.id);
        last = n.stimulus_id;
      }
      const order = answered.map((id) => bankMap.get(id)!.stimulus_id);
      const blocks = order.filter((s, i) => i === 0 || s !== order[i - 1]);
      expect(new Set(blocks).size).toBe(blocks.length); // a text never comes back after another one
      for (const sid of new Set(order.slice(0, -1).filter((s) => s !== order.at(-1))))
        expect(order.filter((x) => x === sid).length).toBe(pool.filter((i) => i.stimulus_id === sid).length); // finished texts were finished
    }
  });
  it("fixed sections keep each text's questions together, easiest text first", () => {
    const items = [...SEED_MCQ.filter((i) => i.skill === "reading")].reverse().slice(0, 12);
    const g = groupByStimulus(items);
    const order = g.map((i) => i.stimulus_id);
    expect(new Set(order.filter((s, i) => i === 0 || s !== order[i - 1])).size).toBe(new Set(order).size);
    expect(itemB(g[0])).toBeLessThanOrEqual(itemB(g.at(-1)!) + 1);
  });
  it("a strong learner ends with a higher NCLC than a weak one", () => {
    const items = SEED_MCQ.filter((i) => i.skill === "reading").slice(0, 10);
    const mk = (good: boolean): McqResponse[] => items.map((i) => ({ item_id: i.id, selected: good ? i.answer : (i.answer + 1) % 4, correct: good, ms: 40000, plays: 1, at: "" }));
    const hi = scoreSet({ skill: "reading", responses: mk(true), bank: bankMap, stimuli: stimMap, priorTheta: 0, timed: false });
    const lo = scoreSet({ skill: "reading", responses: mk(false), bank: bankMap, stimuli: stimMap, priorTheta: 0, timed: false });
    expect(hi.nclc).toBeGreaterThan(lo.nclc + 2);
    expect(hi.correct).toBe(10);
    expect(hi.wpm).toBeGreaterThan(0);
    expect(lo.tips.length).toBeGreaterThan(0);
  });
  it("Gap Radar: every answer pattern ends with SD ≤ 0.8 within 10 items (stopping rule)", () => {
    for (const skill of ["reading", "listening"] as const)
      for (const pattern of [() => true, () => false, (k: number) => k % 2 === 0, (k: number) => k % 4 !== 0]) {
        const pool = candidatesFor(SEED_MCQ, stimMap, skill, "mix");
        const rs: McqResponse[] = [];
        let size = DIAGNOSTIC_SIZE;
        let theta = thetaFromNclc(6);
        let r = scoreSet({ skill, responses: rs, bank: bankMap, stimuli: stimMap, priorTheta: theta, timed: false });
        while (rs.length < size) {
          const it = pickNext({ theta, pool, answered: rs.map((x) => x.item_id), seenBefore: {}, lastStimulus: null })!;
          rs.push({ item_id: it.id, selected: 0, correct: pattern(rs.length), ms: 1000, plays: 1, at: "" });
          r = scoreSet({ skill, responses: rs, bank: bankMap, stimuli: stimMap, priorTheta: thetaFromNclc(6), timed: false });
          theta = r.theta;
          if (diagnosticShouldExtend(r.se, rs.length, size)) size++;
        }
        expect(rs.length).toBeLessThanOrEqual(10);
        expect(r.nclc_sd).toBeLessThanOrEqual(0.8);
      }
  });
  it("coach tips target the weakest question types", () => {
    const tips = coachTips({ inference: { correct: 0, total: 3 }, detail: { correct: 3, total: 3 } }, "listening", 20000, false);
    expect(tips[0].en).toMatch(/Inference/);
  });
  it("exam-timing limits", () => {
    expect(timeLimitFor("reading", 10, "exam")).toBe(900);
    expect(timeLimitFor("reading", 10, "practice")).toBeNull();
  });
  it("itemB prefers the fitted difficulty", () => {
    expect(itemB({ irt_b: 1.2, level_target: 4 })).toBe(1.2);
    expect(itemB({ irt_b: null, level_target: 8.25 })).toBeCloseTo(1);
  });
});

describe("Content Studio MCQ generator", () => {
  it("drafts pass QA checks and are deduplicated by similarity", () => {
    let n = 0;
    const out = generateMcqDrafts({ templateKey: "service_cut", count: 3, accent: "qc", seed: 4, existing: SEED_STIMULI, uid: () => `abcdef${n++}` });
    expect(out.items.length).toBeGreaterThan(0);
    for (const it of out.items) {
      expect(it.status).toBe("draft");
      expect(it.qa_notes!.filter((x) => x.startsWith("✗"))).toHaveLength(0);
    }
    expect(similarity("le chat dort sur le canapé ce soir", "le chat dort sur le canapé ce soir")).toBe(1);
  });
  it("QA flags evidence that is not in the text", () => {
    const notes = qaChecks({ options: ["a", "b", "c", "d"], answer: 0, evidence: "absent", stem: "Quoi ?" }, "texte");
    expect(notes.some((x) => x.startsWith("✗ evidence"))).toBe(true);
  });
});

describe("readiness (§10.3)", () => {
  const T: Record<Skill, number> = { listening: 7, reading: 7, writing: 7, speaking: 7 };
  it("is the product of per-skill probabilities and the weakest skill blocks", () => {
    const lv = { listening: { mean: 8, sd: 0.5 }, reading: { mean: 8, sd: 0.5 }, writing: { mean: 6.5, sd: 0.5 }, speaking: { mean: 7.5, sd: 0.5 } };
    const d = readinessDetail(lv, T);
    expect(d.complete).toBe(true);
    expect(d.value).toBeCloseTo(readiness(lv), 10);
    expect(d.blocker).toBe("writing");
    expect(d.band).toBe(band(d.value!));
  });
  it("is incomplete until all four skills are measured", () => {
    const d = readinessDetail({ writing: { mean: 7, sd: 1 } }, T);
    expect(d.complete).toBe(false);
    expect(d.value).toBeNull();
    expect(d.missing).toEqual(["listening", "reading", "speaking"]);
  });
  it("bands: ≥ 0.8 ready, 0.6–0.8 close, else not yet", () => {
    expect(band(0.8)).toBe("ready");
    expect(band(0.7)).toBe("close");
    expect(band(0.59)).toBe("not_yet");
  });
  it("forecasts weeks to 80% — sooner with more hours, 0 when already ready", () => {
    const lv = { listening: { mean: 6.5, sd: 0.5 }, reading: { mean: 6.8, sd: 0.5 }, writing: { mean: 6, sd: 0.5 }, speaking: { mean: 6.2, sd: 0.5 } };
    const slow = weeksToReadiness(lv, T, 3, {})!;
    const fast = weeksToReadiness(lv, T, 10, {})!;
    expect(fast).toBeLessThan(slow);
    const ready = { listening: { mean: 9, sd: 0.3 }, reading: { mean: 9, sd: 0.3 }, writing: { mean: 9, sd: 0.3 }, speaking: { mean: 9, sd: 0.3 } };
    expect(weeksToReadiness(ready, T, 5, {})).toBe(0);
    expect(hoursNeeded(lv, T, {}, fast)).toBeLessThanOrEqual(10);
    expect(pAtTarget(7, 0.5, 7)).toBeCloseTo(0.5, 2);
  });
});

describe("Booking Strategist", () => {
  const base = { today: "2026-12-01", exam: "TEF_CANADA" as const, resultsWeeks: 4, leadWeeks: 3 };
  it("window starts at the later of bookable and ready; fallback adds the retake gap", () => {
    const a = bookingAdvice({ ...base, weeksTo80: 8, deadline: "2027-06-01" });
    expect(a.readyDate).toBe("2027-01-26");
    expect(a.windowStart).toBe("2027-01-26");
    expect(a.latestSitting).toBe("2027-05-04");
    expect(a.fallbackSitting).toBe("2027-02-15");
    expect(a.status).toBe("ok");
    expect(a.validUntil).toBe("2029-01-26");
  });
  it("flags a conflict when readiness lands after the latest sitting", () => {
    expect(bookingAdvice({ ...base, weeksTo80: 30, deadline: "2027-03-01" }).status).toBe("conflict");
  });
  it("tight when the retake would not return results in time", () => {
    const a = bookingAdvice({ ...base, weeksTo80: 10, deadline: "2027-03-20" });
    expect(a.status).toBe("tight");
    expect(a.fallbackFits).toBe(false);
  });
  it("uses the TCF retake gap and handles unknown forecasts / no deadline", () => {
    const t = bookingAdvice({ ...base, exam: "TCF_CANADA", weeksTo80: 2, deadline: null });
    expect(t.windowStart).toBe("2026-12-22");
    expect(t.fallbackSitting).toBe("2027-01-21");
    expect(t.status).toBe("no_deadline");
    expect(bookingAdvice({ ...base, weeksTo80: null, deadline: "2027-05-01" }).status).toBe("unknown");
  });
});

describe("Exam Fit", () => {
  it("persuasion + two long texts + TEF taste → TEF Canada, clear", () => {
    const r = examFit({ goal: "EXPRESS_ENTRY", speaking: "convince", writing: "two_long", tasteTef: 5, tasteTcf: 3 });
    expect(r.exam).toBe("TEF_CANADA");
    expect(r.confidence).toBe("clear");
    expect(r.reasons.length).toBeGreaterThanOrEqual(3);
  });
  it("interview + three short texts → TCF; Quebec goals map to the Quebec versions", () => {
    expect(examFit({ goal: "CITIZENSHIP", speaking: "interview", writing: "three_short", tasteTef: 3, tasteTcf: 3 }).exam).toBe("TCF_CANADA");
    expect(examFit({ goal: "QUEBEC_PEQ", speaking: "interview", writing: "three_short", tasteTef: 3, tasteTcf: 3 }).exam).toBe("TCF_QUEBEC");
    expect(examFit({ goal: "QUEBEC_PSTQ", speaking: "convince", writing: "either", tasteTef: 3, tasteTcf: 3 }).exam).toBe("TEFAQ");
  });
  it("a tie is a toss-up with advice about seat availability", () => {
    const r = examFit({ goal: "EXPRESS_ENTRY", speaking: "either", writing: "either", tasteTef: 3, tasteTcf: 3 });
    expect(r.confidence).toBe("toss_up");
    expect(r.reasons.some((x) => /earliest seat/.test(x.en))).toBe(true);
  });
});
