import { describe, expect, it } from "vitest";
import { BELOW_MIN, SCORE_RANGE, SKILLS, TABLES, toNclc, type ConvExam } from "./nclc";
import { additionalFrenchPoints, ALL_SEVEN, crsFrenchImpact, pointsPerAbility, secondLanguagePoints, uniform } from "./crs";
import { addDays, addYears, examDates, parseDate } from "./rules";

const EXAMS: ConvExam[] = ["TEF_CANADA", "TCF_CANADA"];

describe("NCLC conversion — every table edge", () => {
  for (const exam of EXAMS) {
    for (const skill of SKILLS) {
      const bands = TABLES[exam][skill];
      it(`${exam} ${skill}: bands are contiguous and descending`, () => {
        for (let i = 0; i < bands.length - 1; i++) {
          expect(bands[i].nclc).toBe(bands[i + 1].nclc + 1);
          expect(bands[i].min).toBe(bands[i + 1].max + 1);
        }
      });
      for (const b of bands) {
        it(`${exam} ${skill}: ${b.min} and ${b.max} → NCLC ${b.nclc}`, () => {
          const lo = toNclc(exam, skill, b.min);
          const hi = toNclc(exam, skill, b.max);
          expect(lo).toMatchObject({ ok: true, nclc: b.nclc, belowMin: false });
          expect(hi).toMatchObject({ ok: true, nclc: b.nclc, belowMin: false });
        });
      }
      const lowest = bands[bands.length - 1];
      const range = SCORE_RANGE[exam][skill];
      it(`${exam} ${skill}: just under NCLC 4 → below 4`, () => {
        if (lowest.min - 1 >= range.min) expect(toNclc(exam, skill, lowest.min - 1)).toMatchObject({ ok: true, nclc: BELOW_MIN, belowMin: true });
      });
      it(`${exam} ${skill}: range limits`, () => {
        expect(toNclc(exam, skill, range.max)).toMatchObject({ ok: true });
        expect(toNclc(exam, skill, range.min)).toMatchObject({ ok: true });
        if (range.min > 0) expect(toNclc(exam, skill, range.min - 1)).toMatchObject({ ok: false, issue: "below_range" });
      });
    }
  }

  it("TEF /699-style score triggers the wrong-column warning", () => {
    expect(toNclc("TEF_CANADA", "listening", 500)).toMatchObject({ ok: false, issue: "tef_new_scale" });
    expect(toNclc("TEF_CANADA", "reading", 301)).toMatchObject({ ok: false, issue: "tef_new_scale" });
    expect(toNclc("TEF_CANADA", "speaking", 699)).toMatchObject({ ok: false, issue: "tef_new_scale" });
    expect(toNclc("TEF_CANADA", "speaking", 700)).toMatchObject({ ok: false, issue: "above_range" });
  });
  it("rejects bad input", () => {
    expect(toNclc("TCF_CANADA", "writing", 21)).toMatchObject({ ok: false, issue: "above_range" });
    expect(toNclc("TCF_CANADA", "writing", 10.5)).toMatchObject({ ok: false, issue: "not_integer" });
    expect(toNclc("TCF_CANADA", "writing", NaN)).toMatchObject({ ok: false, issue: "not_a_number" });
    expect(toNclc("TEF_CANADA", "writing", -1)).toMatchObject({ ok: false, issue: "below_range" });
  });
  it("spot checks", () => {
    expect(toNclc("TEF_CANADA", "speaking", 310)).toMatchObject({ nclc: 7 });
    expect(toNclc("TEF_CANADA", "speaking", 309)).toMatchObject({ nclc: 6 });
    expect(toNclc("TCF_CANADA", "listening", 458)).toMatchObject({ nclc: 7 });
    expect(toNclc("TCF_CANADA", "reading", 453)).toMatchObject({ nclc: 7 });
    expect(toNclc("TCF_CANADA", "reading", 452)).toMatchObject({ nclc: 6 });
    expect(toNclc("TCF_CANADA", "speaking", 6)).toMatchObject({ nclc: 5 });
    expect(toNclc("TCF_CANADA", "speaking", 3)).toMatchObject({ nclc: BELOW_MIN, belowMin: true });
  });
});

describe("CRS French impact", () => {
  it("points per ability", () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10, 12].map(pointsPerAbility)).toEqual([0, 0, 1, 1, 3, 3, 6, 6, 6]);
  });
  it("second-language cap: 24 single, 22 with spouse", () => {
    expect(secondLanguagePoints(uniform(9), false)).toBe(24);
    expect(secondLanguagePoints(uniform(9), true)).toBe(22);
    expect(secondLanguagePoints(uniform(7), true)).toBe(12);
  });
  it("additional points: 50 with English CLB 5+, 25 with CLB ≤ 4 or no test, 0 if any skill < 7", () => {
    expect(additionalFrenchPoints(ALL_SEVEN, true, 5)).toBe(50);
    expect(additionalFrenchPoints(ALL_SEVEN, true, 9)).toBe(50);
    expect(additionalFrenchPoints(ALL_SEVEN, true, 4)).toBe(25);
    expect(additionalFrenchPoints(ALL_SEVEN, false, null)).toBe(25);
    expect(additionalFrenchPoints({ ...ALL_SEVEN, speaking: 6 }, true, 9)).toBe(0);
  });
  it("no English test → +25 at target", () => {
    const r = crsFrenchImpact({ current: uniform(5), hasEnglishTest: false, hasSpouse: false });
    expect(r.breakdown.target.additional).toBe(25);
    expect(r.notes).toContain("english_clb_low");
  });
  it("typical EE candidate: NCLC 5 → 7 with CLB 9 English", () => {
    const r = crsFrenchImpact({ current: uniform(5), hasEnglishTest: true, englishClbMin: 9, hasSpouse: false, currentCrs: 470 });
    expect(r.currentFrenchPoints).toBe(4);
    expect(r.projectedAtTarget).toBe(12 + 50);
    expect(r.delta).toBe(58);
    expect(r.projectedCrs).toBe(528);
    expect(r.eligibleFrenchCategory).toBe(true);
  });
  it("spouse cap applies at high targets", () => {
    const r = crsFrenchImpact({ current: uniform(5), target: uniform(9), hasEnglishTest: true, englishClbMin: 7, hasSpouse: true });
    expect(r.breakdown.target.secondLanguage).toBe(22);
    expect(r.notes).toContain("spouse_cap");
  });
  it("unknown current level counts as 0 points", () => {
    const r = crsFrenchImpact({ current: null, hasEnglishTest: true, englishClbMin: 7, hasSpouse: false });
    expect(r.currentFrenchPoints).toBe(0);
    expect(r.delta).toBe(62);
    expect(r.notes).toContain("unknown_current");
  });
  it("never projects below current level", () => {
    const r = crsFrenchImpact({ current: uniform(9), hasEnglishTest: true, englishClbMin: 7, hasSpouse: false });
    expect(r.delta).toBe(0);
    expect(r.notes).toContain("already_eligible");
  });
  it("French as first language is a complex case", () => {
    const r = crsFrenchImpact({ current: uniform(8), hasEnglishTest: false, hasSpouse: false, frenchIsFirst: true });
    expect(r.complexCase).toBe(true);
    expect(r.projectedCrs).toBeNull();
  });
});

describe("exam rules", () => {
  it("TEF 20-day retake, TCF 30-day retake, 2-year validity", () => {
    expect(examDates("TEF_CANADA", "2026-03-10", "2026-03-11")).toMatchObject({ earliestRetake: "2026-03-30", expires: "2028-03-10", canRetakeNow: false });
    expect(examDates("TCF_CANADA", "2026-01-15", "2026-03-01")).toMatchObject({ earliestRetake: "2026-02-14", expires: "2028-01-15", canRetakeNow: true });
  });
  it("leap day rolls to 28 Feb", () => expect(addYears("2028-02-29", 2)).toBe("2030-02-28"));
  it("month overflow", () => expect(addDays("2026-12-20", 20)).toBe("2027-01-09"));
  it("rejects invalid dates", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("26-1-1")).toBeNull();
  });
  it("TCF re-marking suspended from 2026-09-01", () => {
    expect(examDates("TCF_CANADA", "2026-09-01").remarkSuspended).toBe(true);
    expect(examDates("TCF_CANADA", "2026-08-31").remarkSuspended).toBe(false);
    expect(examDates("TEF_CANADA", "2026-10-01").remarkSuspended).toBe(false);
  });
  it("expired results", () => expect(examDates("TEF_CANADA", "2024-01-01", "2026-11-23").expired).toBe(true));
});
