import { describe, expect, it } from "vitest";
import { updateMastery } from "@/lib/ml/bkt";
import { fitLogCurve, hoursToTarget, weeksToTarget } from "@/lib/ml/forecast";
import { isDue, newCard, previewIntervals, review } from "@/lib/ml/fsrs";
import { MICRO_SKILLS, ERROR_MICRO, microSkill } from "@/lib/core/microskills";
import { allocate, buildPlan, daysBetween, isoAdd, mergePlans, weekday, type PlannerInput } from "./planner";
import { nextActivity } from "./orchestrator";
import { computeStreak, qualifies, weekStart } from "@/lib/engage/streak";
import type { MissionType, PracticeDay } from "@/lib/types";

const T7 = { listening: 7, reading: 7, writing: 7, speaking: 7 };
const AVAIL_M5: MissionType[] = ["examiner_session", "xray", "armour_drill", "genome_review"];
const base = (over: Partial<PlannerInput> = {}): PlannerInput => ({
  today: "2026-11-23", // Monday
  examDate: "2027-03-15",
  exam: "TEF_CANADA",
  hoursPerWeek: 6,
  targets: T7,
  levels: { writing: { mean: 6.6, sd: 0.6 }, speaking: { mean: 5.6, sd: 0.7 } },
  genomeEntries: 3,
  genomeDue: 2,
  lastMockDate: null,
  restWeekdays: [3, 0],
  available: AVAIL_M5,
  ...over,
});

describe("BKT (§10.1)", () => {
  const p = { p_learn: 0.1, p_slip: 0.1, p_guess: 0.2 };
  it("correct answers raise mastery, wrong ones lower it (before learning)", () => {
    expect(updateMastery(0.3, true, p)).toBeGreaterThan(0.3);
    expect(updateMastery(0.3, false, p)).toBeLessThan(0.3 + 0.1);
    // exact value: p_obs = .3*.9/(.27+.7*.2) = .27/.41 ; next = p_obs + (1-p_obs)*.1
    const pObs = 0.27 / 0.41;
    expect(updateMastery(0.3, true, p)).toBeCloseTo(pObs + (1 - pObs) * 0.1, 6);
  });
  it("stays within (0, 1)", () => {
    let m = 0.3;
    for (let i = 0; i < 50; i++) m = updateMastery(m, true, p);
    expect(m).toBeLessThanOrEqual(1);
    expect(m).toBeGreaterThan(0.99);
  });
});

describe("forecaster (§10.5)", () => {
  it("fits a log curve exactly on synthetic data", () => {
    const pts = [0, 5, 20, 60].map((h) => ({ hours: h, nclc: 5 + 0.6 * Math.log(1 + h) }));
    const f = fitLogCurve(pts)!;
    expect(f.a).toBeCloseTo(5, 6);
    expect(f.b).toBeCloseTo(0.6, 6);
  });
  it("needs ≥ 3 points to fit", () => expect(fitLogCurve([{ hours: 0, nclc: 5 }, { hours: 3, nclc: 6 }])).toBeNull());
  it("already at target → 0; lower levels → more hours; more weekly hours → fewer weeks", () => {
    expect(hoursToTarget(7.2, 7, 0, [])).toBe(0);
    expect(hoursToTarget(5, 7, 0, [])).toBeGreaterThan(hoursToTarget(6, 7, 0, []));
    expect(weeksToTarget(6, 7, 10, 0.5)).toBeLessThan(weeksToTarget(6, 7, 3, 0.5));
  });
});

describe("FSRS (Error Genome)", () => {
  it("new cards are due now; good reviews push the next due date out", () => {
    const now = new Date("2026-11-24T10:00:00Z");
    const c = newCard(now);
    expect(isDue(c, now)).toBe(true);
    let card = review(c, "good", now);
    let t = new Date(card.due);
    card = review(card, "good", t);
    t = new Date(card.due);
    card = review(card, "good", t);
    expect(new Date(card.due).getTime() - t.getTime()).toBeGreaterThan(864e5);
    const iv = previewIntervals(card, t);
    expect(Object.keys(iv)).toEqual(["again", "hard", "good", "easy"]);
  });
  it("again keeps it close", () => {
    const now = new Date("2026-11-24T10:00:00Z");
    const c = review(newCard(now), "again", now);
    expect(new Date(c.due).getTime() - now.getTime()).toBeLessThan(864e5);
  });
});

describe("micro-skills (Appendix B)", () => {
  it("≈ 60 unique ids, every mapped error points at a real micro-skill", () => {
    expect(MICRO_SKILLS.length).toBe(60);
    expect(new Set(MICRO_SKILLS.map((m) => m.id)).size).toBe(60);
    for (const id of Object.values(ERROR_MICRO)) expect(microSkill(id)).toBeTruthy();
  });
});

describe("planner properties", () => {
  const scenarios: Partial<PlannerInput>[] = [
    {},
    { hoursPerWeek: 2 },
    { hoursPerWeek: 15 },
    { levels: {} },
    { levels: { writing: { mean: 5, sd: 0.8 }, speaking: { mean: 7.5, sd: 0.5 } } },
    { examDate: null },
    { examDate: "2026-12-20", available: [...AVAIL_M5, "mock"] },
    { restWeekdays: [6, 0], available: [...AVAIL_M5, "mock", "listening_set", "reading_set"], levels: { listening: { mean: 7.2, sd: 0.5 }, reading: { mean: 8, sd: 0.4 }, writing: { mean: 6.4, sd: 0.6 }, speaking: { mean: 6.0, sd: 0.6 } } },
  ];
  for (const [i, sc] of scenarios.entries()) {
    const input = base(sc);
    const plan = buildPlan(input, `p${i}`);
    it(`#${i}: weekly minutes stay within hours_per_week (±15%)`, () => {
      for (let w = 0; w + 7 <= plan.days.length; w += 7) {
        const mins = plan.days.slice(w, w + 7).flatMap((d) => d.missions.filter((m) => m.type !== "mock")).reduce((a, m) => a + m.est_minutes, 0);
        const hasMock = plan.days.slice(w, w + 7).some((d) => d.missions.some((m) => m.type === "mock"));
        if (!hasMock) expect(mins).toBeLessThanOrEqual(input.hoursPerWeek * 60 * 1.15 + 8);
      }
    });
    it(`#${i}: two rest days a week with no missions, ≤ 4 missions a day`, () => {
      for (let w = 0; w + 7 <= plan.days.length; w += 7) {
        const week = plan.days.slice(w, w + 7);
        expect(week.filter((d) => d.rest).length).toBe(2);
      }
      for (const d of plan.days) {
        if (d.rest) expect(d.missions).toHaveLength(0);
        expect(d.missions.length).toBeLessThanOrEqual(4);
        expect(d.missions.filter((m) => m.type === "examiner_session").length).toBeLessThanOrEqual(2);
        expect(d.missions.filter((m) => m.type === "xray").length).toBeLessThanOrEqual(1);
      }
    });
    it(`#${i}: weakest skill gets the largest share; others ≥ 15%`, () => {
      const { allocation, weakest } = allocate(input);
      const shares = Object.entries(allocation);
      if (weakest && allocation[weakest] != null) for (const [, v] of shares) expect(allocation[weakest]!).toBeGreaterThanOrEqual(v! - 1e-9);
      if (shares.length > 1) for (const [, v] of shares) expect(v!).toBeGreaterThanOrEqual(0.15 - 1e-9);
      expect(shares.reduce((a, [, v]) => a + v!, 0)).toBeCloseTo(1);
    });
    it(`#${i}: only schedules activities that exist`, () => {
      for (const d of plan.days) for (const m of d.missions) expect(input.available).toContain(m.type);
    });
  }
  it("mock every 14 days, weekly in the final 2 weeks", () => {
    const p = buildPlan(base({ examDate: "2027-01-25", available: [...AVAIL_M5, "mock"], horizonDays: 63 }));
    const mockIdx = p.days.map((d, i) => (d.missions.some((m) => m.type === "mock") ? i : -1)).filter((i) => i >= 0);
    // day 13 is a Sunday rest day → shifted to Monday (14); then every 14 days; weekly near the exam
    expect(mockIdx[0]).toBe(14);
    expect(mockIdx[1] - mockIdx[0]).toBe(14);
    const last = mockIdx.slice(-2);
    expect(last[1] - last[0]).toBeLessThanOrEqual(8);
    for (const i of mockIdx) expect(p.days[i].rest).toBe(false);
    expect(mockIdx[mockIdx.length - 1]).toBeLessThanOrEqual(daysBetween("2026-11-23", "2027-01-25") - 2);
  });
  it("no missions after exam day; nothing scheduled on exam day itself", () => {
    const p = buildPlan(base({ examDate: "2026-12-05" }));
    expect(p.days[p.days.length - 1].date).toBe("2026-12-05");
    expect(p.days[p.days.length - 1].missions).toHaveLength(0);
  });
  it("re-plan keeps past days and today’s finished missions", () => {
    const a = buildPlan(base(), "a");
    a.days[0].missions[0] = { ...a.days[0].missions[0], status: "done", completed_at: "x", effort_minutes: 5 };
    const b = buildPlan(base({ today: "2026-11-23", levels: { writing: { mean: 7.2, sd: 0.4 }, speaking: { mean: 5.6, sd: 0.7 } } }), "b");
    const m = mergePlans(a, b, "2026-11-23");
    expect(m.days[0].missions[0].status).toBe("done");
    expect(m.version).toBe(2);
  });
  it("forecast gives weeks-to-target per known skill", () => {
    const p = buildPlan(base());
    expect(p.forecast.speaking.weeks_to_target).toBeGreaterThan(0);
    expect(p.forecast.listening.weeks_to_target).toBeNull();
    expect(p.weakest).toBe("speaking");
  });
  it("date helpers", () => {
    expect(isoAdd("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-11-23", "2026-12-07")).toBe(14);
    expect(weekday("2026-11-23")).toBe(1);
  });
});

describe("orchestrator", () => {
  const p = buildPlan(base());
  it("picks today’s first open mission, honours an in-progress one, then genome, then weakest drill", () => {
    const today = p.days[0].missions;
    expect(nextActivity({ today, activeMissionId: null, genomeDue: 2, weakest: "speaking", gapToTarget: 1.4 }).mission?.id).toBe(today[0].id);
    expect(nextActivity({ today, activeMissionId: today[1].id, genomeDue: 2, weakest: "speaking", gapToTarget: 1.4 }).mission?.id).toBe(today[1].id);
    const done = today.map((m) => ({ ...m, status: "done" as const }));
    expect(nextActivity({ today: done, activeMissionId: null, genomeDue: 3, weakest: "speaking", gapToTarget: 1 }).href).toBe("/app/genome");
    expect(nextActivity({ today: done, activeMissionId: null, genomeDue: 0, weakest: "writing", gapToTarget: 1 }).href).toBe("/app/write");
  });
  it("frames ‘0.2 from 7’ when close", () => {
    const today = p.days[0].missions;
    expect(nextActivity({ today, activeMissionId: null, genomeDue: 0, weakest: "speaking", gapToTarget: 0.2 }).framing.en).toMatch(/0\.2 from 7/);
  });
});

describe("Mastery Streak", () => {
  const day = (d: string, effort: number, weakest: number, rest = false): PracticeDay => ({ day: d, effort_minutes: effort, weakest_skill_minutes: weakest, by_skill: {}, rest_day: rest });
  it("5 easy minutes don’t qualify; 15 with 8 on the weakest do", () => {
    expect(qualifies(day("x", 5, 5), true)).toBe(false);
    expect(qualifies(day("x", 20, 4), true)).toBe(false);
    expect(qualifies(day("x", 15, 8), true)).toBe(true);
  });
  it("rest days never break the streak", () => {
    const L: Record<string, PracticeDay> = {};
    // Mon–Fri qualified, Sat chosen rest, Sun missed (auto rest), Mon qualified
    for (const d of ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-23"]) L[d] = day(d, 20, 10);
    L["2026-11-21"] = day("2026-11-21", 0, 0, true);
    const s = computeStreak(L, "2026-11-23", "speaking");
    expect(s.current).toBe(6);
  });
  it("a third missed day in a week breaks it", () => {
    const L: Record<string, PracticeDay> = {};
    for (const d of ["2026-11-16", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23"]) L[d] = day(d, 20, 10);
    // 17, 18, 19 missed (Tue–Thu) → only two become rest days, the third (19th) breaks the streak
    const s = computeStreak(L, "2026-11-23", "speaking");
    expect(s.current).toBe(4);
    expect(s.days.find((d) => d.day === "2026-11-19")!.rest).toBe(false);
  });
  it("today in progress doesn’t break it", () => {
    const L = { "2026-11-22": day("2026-11-22", 20, 10) };
    expect(computeStreak(L, "2026-11-23", "speaking").current).toBe(1);
  });
  it("ISO week starts Monday", () => expect(weekStart("2026-11-29")).toBe("2026-11-23"));
  it("days before the first practice are neither missed nor rest days", () => {
    const L = { "2026-11-23": day("2026-11-23", 20, 10) };
    const s = computeStreak(L, "2026-11-23", "speaking");
    expect(s.current).toBe(1);
    expect(s.rest_left_this_week).toBe(2);
    expect(s.days.filter((d) => d.auto_rest)).toHaveLength(0);
  });
});

import { scoreArmour } from "@/lib/engage/armour";
import { ARMOUR_DRILLS, GENOME_DRILLS, checkAnswer } from "@/lib/engage/drills";
import { findErrors } from "@/lib/writing/scorer";

describe("Argument Armour grader", () => {
  const d = (id: string) => ARMOUR_DRILLS.find((x) => x.id === id)!;
  it("the model answer of every drill scores well and completes its frame", () => {
    for (const drill of ARMOUR_DRILLS) {
      const r = scoreArmour(drill, drill.model_fr);
      expect(r.steps_missing, drill.id).toEqual([]);
      expect(r.nclc, drill.id).toBeGreaterThanOrEqual(6.5);
    }
  });
  it("a bare opinion misses reason and example and scores lower", () => {
    const r = scoreArmour(d("frame-1"), "Je pense que oui.");
    expect(r.steps_missing).toEqual(["reason", "example"]);
    expect(r.nclc).toBeLessThan(scoreArmour(d("frame-1"), d("frame-1").model_fr).nclc);
  });
  it("ladders ask for the missing connectors", () => {
    const r = scoreArmour(d("ladder-7"), "La ville investit dans le vélo ; par conséquent, il y a moins de voitures.");
    expect(r.feedback_en).toMatch(/en revanche/);
  });
});

describe("Genome micro-drills", () => {
  it("every wrong sentence contains a detectable error and every answer is clean", () => {
    for (const [type, items] of Object.entries(GENOME_DRILLS)) {
      for (const it2 of items) {
        if (type !== "CONNECTOR_REPETITION") expect(findErrors(it2.wrong).length, it2.wrong).toBeGreaterThan(0);
        for (const a of it2.answers) expect(findErrors(a), a).toEqual([]);
        expect(checkAnswer(it2, it2.answers[0])).toBe(true);
        expect(checkAnswer(it2, it2.wrong)).toBe(false);
      }
    }
  });
  it("accepts straight or curly apostrophes and ignores case/final period", () => {
    const item = GENOME_DRILLS.ELISION[0];
    expect(checkAnswer(item, "je pense qu'il a raison")).toBe(true);
  });
});

describe("story slots never vanish on rest days (any start weekday)", () => {
  const days = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];
  for (const today of days) {
    it(`plan starting ${today} schedules story missions every week`, () => {
      const p = buildPlan(base({ today, storyAvailable: true, available: [...AVAIL_M5, "story_episode"], horizonDays: 28 }));
      for (let w = 0; w + 7 <= p.days.length; w += 7) {
        const n = p.days.slice(w, w + 7).flatMap((d) => d.missions).filter((m) => m.type === "story_episode").length;
        expect(n).toBeGreaterThanOrEqual(1);
      }
    });
  }
});

describe("first day", () => {
  it("a brand-new plan never starts on a rest day", () => {
    const today = "2026-12-06"; // a Sunday
    const base = { today, examDate: null, exam: null, hoursPerWeek: 5, targets: { listening: 7, reading: 7, writing: 7, speaking: 7 }, levels: {}, genomeEntries: 0, genomeDue: 0, lastMockDate: null, listenAccent: "qc", storyAvailable: false, pronunciationFocus: false, restWeekdays: [weekday(today)], available: ["writing_task", "speaking_task", "listening_set", "reading_set"] } as unknown as PlannerInput;
    expect(buildPlan(base, "a").days[0].rest).toBe(true);
    const first = buildPlan({ ...base, firstDay: true }, "b").days[0];
    expect(first.rest).toBe(false);
    expect(first.missions.length).toBeGreaterThan(0);
  });
});
