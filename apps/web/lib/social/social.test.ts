import { describe, expect, it } from "vitest";
import { ALL_BUCKETS, bucketOf, choose, EXPLORATION_FLOOR, posteriorMean, sampleBeta, update, type BanditState } from "@/lib/ml/bandit";
import { mulberry32 } from "@/lib/ml/irt";
import { BANNED, canNudge, inQuietHours, lintTone, localParts, minutesUntilAllowed, NUDGE_ARMS, nudgeReward, renderNudge, TEMPLATES, type NudgeArm, type NudgeContext } from "@/lib/engage/nudges";
import { levelBand, matchSquads, splitSizes, squadIsValid, type Candidate } from "./matching";
import { moderate } from "./moderation";
import { weeklySummary } from "@/lib/engage/weekly";
import { computeStreak } from "@/lib/engage/streak";
import { assign, hashUnit } from "@/lib/experiments";
import { pickBestSentence } from "@/lib/share/sentence";
import { isFrenchDraw } from "@/lib/core/draws";
import type { PracticeDay } from "@/lib/types";

describe("Thompson-sampling bandit (§10.6)", () => {
  it("buckets: days to exam × streak × anxiety (12 buckets)", () => {
    expect(bucketOf({ daysToExam: 5, streakActive: true, anxiety: false })).toBe("<14|active|calm");
    expect(bucketOf({ daysToExam: 30, streakActive: false, anxiety: true })).toBe("14-60|broken|anx");
    expect(bucketOf({ daysToExam: null, streakActive: true, anxiety: false })).toBe(">60|active|calm");
    expect(ALL_BUCKETS).toHaveLength(12);
  });
  it("Beta samples stay in (0,1) with the right mean", () => {
    const r = mulberry32(1);
    const xs = Array.from({ length: 3000 }, () => sampleBeta(8, 2, r));
    expect(xs.every((x) => x > 0 && x < 1)).toBe(true);
    expect(xs.reduce((a, b) => a + b, 0) / xs.length).toBeCloseTo(0.8, 1);
  });
  it("fractional rewards update α and β", () => {
    const s = update({}, "b", "progress", 0.3);
    expect(s["b|progress"]).toEqual({ a: 1.3, b: 1.7, n: 1 });
    expect(update({}, "b", "x", 7)["b|x"].a).toBe(2); // clamped
  });
  it("converges to the best arm on simulated rewards", () => {
    const rand = mulberry32(42);
    const truth: Record<string, number> = { progress: 0.2, weakest_link: 0.65, streak_kind: 0.3, tiny_step: 0.35 };
    const arms = Object.keys(truth);
    let s: BanditState = {};
    const picks: Record<string, number> = {};
    for (let t = 0; t < 1500; t++) {
      const { arm } = choose(s, "b", arms, rand);
      if (t >= 1000) picks[arm] = (picks[arm] ?? 0) + 1;
      s = update(s, "b", arm, rand() < truth[arm] ? 1 : 0);
    }
    expect(picks.weakest_link / 500).toBeGreaterThan(0.75);
    expect(posteriorMean(s, "b", "weakest_link")).toBeGreaterThan(posteriorMean(s, "b", "progress"));
  });
  it("keeps exploring at least the 10% floor (every arm still gets chosen)", () => {
    const rand = mulberry32(7);
    let s: BanditState = {};
    for (let i = 0; i < 200; i++) s = update(s, "b", "a", 1);
    const counts: Record<string, number> = {};
    for (let t = 0; t < 4000; t++) {
      const { arm } = choose(s, "b", ["a", "b", "c", "d"], rand);
      counts[arm] = (counts[arm] ?? 0) + 1;
    }
    // each other arm ≈ floor/4 = 2.5% of picks
    for (const k of ["b", "c", "d"]) expect(counts[k] / 4000).toBeGreaterThan(EXPLORATION_FLOOR / 4 / 2);
  });
});

describe("nudge copy + tone linter", () => {
  const ctx: NudgeContext = { name: "Lina", weakest: "writing", weakestFr: "l’écrit", gap: 0.4, minutes: 12, streak: 3, squadActive: 2, cutoff: 412 };
  it("every template in every arm passes the tone linter (EN + FR)", () => {
    for (const arm of Object.keys(TEMPLATES) as NudgeArm[])
      for (let v = 0; v < TEMPLATES[arm].length; v++)
        for (const c of [ctx, { ...ctx, streak: 0, gap: null, squadActive: null, weakest: null }]) {
          const out = renderNudge(arm, c, v);
          expect(lintTone(out.en)).toEqual([]);
          expect(lintTone(out.fr)).toEqual([]);
          expect(out.en.length).toBeLessThan(140);
        }
  });
  it("rejects loss framing, fake urgency and guilt in both languages", () => {
    expect(lintTone("Don't lose your streak!")).toContain("lose");
    expect(lintTone("Last chance to practise")).toContain("last chance");
    expect(lintTone("You will fail the exam")).toContain("fail");
    expect(lintTone("Ne perdez pas votre série")).toContain("perdez");
    expect(lintTone("Dernière chance !")).toContain("dernière chance");
    expect(lintTone("Hurry!! now")).toEqual(expect.arrayContaining(["hurry", "!!"]));
    expect(lintTone("Closer to seven")).toEqual([]);
    expect(lintTone("A lone wolf")).toEqual([]); // word boundaries: 'lone' is not 'lose'
    expect(BANNED.length).toBeGreaterThan(20);
  });
  it("arms list covers the bandit choices", () => expect(NUDGE_ARMS).toContain("weakest_link"));
});

describe("push scheduling (quiet hours, caps, pauses)", () => {
  const tz = "America/Toronto";
  it("local time by timezone", () => {
    const d = new Date("2026-11-24T02:30:00Z"); // 21:30 in Toronto (EST, UTC−5)
    expect(localParts(d, tz)).toEqual({ date: "2026-11-23", h: 21, m: 30 });
    expect(localParts(d, "Asia/Tokyo").h).toBe(11);
  });
  it("quiet hours 21:30–08:00 local", () => {
    expect(inQuietHours(new Date("2026-11-24T02:30:00Z"), tz)).toBe(true); // 21:30
    expect(inQuietHours(new Date("2026-11-24T02:29:00Z"), tz)).toBe(false); // 21:29
    expect(inQuietHours(new Date("2026-11-24T12:59:00Z"), tz)).toBe(true); // 07:59
    expect(inQuietHours(new Date("2026-11-24T13:00:00Z"), tz)).toBe(false); // 08:00
    // same instant, different zone: 11:30 in Tokyo is fine
    expect(inQuietHours(new Date("2026-11-24T02:30:00Z"), "Asia/Tokyo")).toBe(false);
    expect(minutesUntilAllowed(new Date("2026-11-24T02:30:00Z"), tz)).toBe(630);
    expect(minutesUntilAllowed(new Date("2026-11-24T12:00:00Z"), tz)).toBe(60);
  });
  const base = { tz, enabled: true, practisedToday: false, lastPractice: null as string | null };
  it("at most one nudge per local day", () => {
    const now = new Date("2026-11-24T18:00:00Z"); // 13:00
    expect(canNudge({ ...base, now, log: [] })).toEqual({ ok: true });
    expect(canNudge({ ...base, now, log: [{ sent_at: "2026-11-24T14:00:00Z", opened_at: null, practised_after: null }] })).toEqual({ ok: false, reason: "daily_cap" });
    // yesterday evening local (UTC date already today) does not count against today
    expect(canNudge({ ...base, now, log: [{ sent_at: "2026-11-24T01:00:00Z", opened_at: null, practised_after: null }] })).toEqual({ ok: true });
  });
  it("pauses after 2 ignored nudges until the learner comes back on their own", () => {
    const now = new Date("2026-11-26T18:00:00Z");
    const log = [
      { sent_at: "2026-11-24T15:00:00Z", opened_at: null, practised_after: false },
      { sent_at: "2026-11-25T15:00:00Z", opened_at: null, practised_after: false },
    ];
    expect(canNudge({ ...base, now, log })).toEqual({ ok: false, reason: "paused_after_ignored" });
    expect(canNudge({ ...base, now, log, lastPractice: "2026-11-26T10:00:00Z" })).toEqual({ ok: true });
    expect(canNudge({ ...base, now, log: [log[0], { ...log[1], opened_at: "2026-11-25T16:00:00Z" }] })).toEqual({ ok: true });
  });
  it("never nudges in quiet hours, when disabled, or after practice today", () => {
    expect(canNudge({ ...base, now: new Date("2026-11-24T03:00:00Z"), log: [] })).toEqual({ ok: false, reason: "quiet_hours" });
    expect(canNudge({ ...base, enabled: false, now: new Date("2026-11-24T18:00:00Z"), log: [] })).toEqual({ ok: false, reason: "disabled" });
    expect(canNudge({ ...base, practisedToday: true, now: new Date("2026-11-24T18:00:00Z"), log: [] })).toEqual({ ok: false, reason: "already_practised" });
  });
  it("reward: practice counts most, opening a little", () => {
    expect(nudgeReward(false, 0)).toBe(0);
    expect(nudgeReward(true, 0)).toBe(0.3);
    expect(nudgeReward(true, 15)).toBe(1);
    expect(nudgeReward(false, 7.5)).toBe(0.35);
  });
});

describe("squad matching", () => {
  const c = (id: string, exam: string, date: string | null, level: number): Candidate => ({ id, exam, exam_date: date, level });
  it("splits into balanced squads of 4–6", () => {
    expect(splitSizes(3)).toBeNull();
    expect(splitSizes(4)).toEqual([4]);
    expect(splitSizes(7)).toBeNull(); // 7 can't be 4–6 ×2 balanced? 4+3 → no
    expect(splitSizes(8)).toEqual([4, 4]);
    expect(splitSizes(13)).toEqual([5, 4, 4]);
  });
  it("matches when ≥ 4 compatible candidates exist; otherwise solo", () => {
    const four = [1, 2, 3, 4].map((i) => c(`u${i}`, "TEF_CANADA", `2027-03-${10 + i}`, 6.4));
    const r = matchSquads(four);
    expect(r.squads).toHaveLength(1);
    expect(r.solo).toHaveLength(0);
    expect(matchSquads(four.slice(0, 3)).solo).toHaveLength(3);
  });
  it("never mixes exams, level bands or far-apart dates", () => {
    const pool = [
      ...[1, 2, 3, 4, 5].map((i) => c(`a${i}`, "TEF_CANADA", `2027-03-0${i}`, 6.2)),
      ...[1, 2, 3].map((i) => c(`b${i}`, "TCF_CANADA", `2027-03-0${i}`, 6.2)),
      ...[1, 2, 3, 4].map((i) => c(`d${i}`, "TEF_CANADA", `2027-03-0${i}`, 7.5)),
      c("far", "TEF_CANADA", "2027-06-01", 6.2),
    ];
    const r = matchSquads(pool);
    for (const s of r.squads) expect(squadIsValid(s)).toBe(true);
    expect(r.solo.map((x) => x.id).sort()).toEqual(["b1", "b2", "b3", "far"]);
    expect(levelBand(6.99)).toBe("6–7");
  });
  it("within a long date run, windows slide so people still group with their neighbours", () => {
    const pool = Array.from({ length: 12 }, (_, i) => c(`p${i}`, "TCF_CANADA", new Date(Date.UTC(2027, 0, 1 + i * 5)).toISOString().slice(0, 10), 6.5));
    const r = matchSquads(pool);
    expect(r.squads.length).toBeGreaterThanOrEqual(1);
    for (const s of r.squads) expect(squadIsValid(s)).toBe(true);
  });
  it("learners without an exam date group together by exam + band", () => {
    const r = matchSquads([1, 2, 3, 4, 5].map((i) => c(`o${i}`, "TEF_CANADA", null, 5.5)));
    expect(r.squads).toHaveLength(1);
  });
});

describe("Community Moderator", () => {
  it("hides abusive messages (EN + FR)", () => {
    expect(moderate("You're so stupid").action).toBe("hide");
    expect(moderate("Ta gueule, imbécile").action).toBe("hide");
  });
  it("flags pasted real exam questions", () => {
    expect(moderate("Voici les vrais sujets du TEF de samedi").reasons).toContain("exam_leak");
    expect(moderate("I got this question on my TCF yesterday: A) le train B) le bus C) la voiture").action).toBe("flag");
    expect(moderate("TCF question 23 était sur le logement, quelqu'un a la réponse ?").action).toBe("flag");
    expect(moderate("Question:\nA) le train\nB) le bus\nC) la voiture\nD) à pied\n(du TEF)").reasons).toContain("exam_leak");
  });
  it("hides personal contact details", () => {
    expect(moderate("écris-moi à lina.m@example.com").reasons).toContain("contact_details");
    expect(moderate("mon numéro: +1 613 555 0199").action).toBe("hide");
  });
  it("allows normal study talk, even about the exams", () => {
    for (const ok of ["Bonne chance pour le TEF samedi !", "Who wants to practise section B tonight?", "J'ai fait un examen blanc, 6,8 en écrit 💪", "Le TCF a trois tâches à l'oral, non ?"])
      expect(moderate(ok)).toEqual({ action: "allow", reasons: [] });
  });
});

describe("weekly reset + fresh-start boost", () => {
  const day = (d: string, m: number, w = m): PracticeDay => ({ day: d, effort_minutes: m, weakest_skill_minutes: w, by_skill: { writing: m }, rest_day: false });
  it("summarises last Monday–Sunday: effort, qualified days, meter movement, focus", () => {
    const ledger = { "2026-11-16": day("2026-11-16", 20, 10), "2026-11-18": day("2026-11-18", 10, 2), "2026-11-22": day("2026-11-22", 30, 30), "2026-11-23": day("2026-11-23", 50) };
    const hist = [
      { skill: "writing" as const, at: "2026-11-10T10:00:00Z", mean: 6.0, sd: 0.6 },
      { skill: "writing" as const, at: "2026-11-19T10:00:00Z", mean: 6.4, sd: 0.5 },
    ];
    const s = weeklySummary(ledger, hist, "2026-11-24", "writing", true);
    expect(s.week_start).toBe("2026-11-16");
    expect(s.effort_minutes).toBe(60);
    expect(s.qualified_days).toBe(2);
    expect(s.active_days).toBe(3);
    expect(s.movement).toEqual([{ skill: "writing", from: 6, to: 6.4, delta: 0.4 }]);
    expect(s.best_day).toBe("2026-11-22");
    expect(s.focus).toBe("writing");
  });
  it("a bonus rest day adds to this week’s allowance", () => {
    const L = { "2026-11-23": day("2026-11-23", 20, 10) };
    expect(computeStreak(L, "2026-11-24", "writing").rest_left_this_week).toBe(2);
    expect(computeStreak(L, "2026-11-24", "writing", 28, { "2026-11-23": 1 }).rest_left_this_week).toBe(3);
  });
});

describe("experiments + share card", () => {
  it("assignment is deterministic and roughly balanced", () => {
    expect(assign("squad_vs_solo", "user-1")).toBe(assign("squad_vs_solo", "user-1"));
    const n = Array.from({ length: 2000 }, (_, i) => assign("squad_vs_solo", `u${i}`)).filter((v) => v === "squad").length;
    expect(n / 2000).toBeGreaterThan(0.44);
    expect(n / 2000).toBeLessThan(0.56);
    expect(hashUnit("x")).toBeLessThan(1);
  });
  it("best sentence: error-free, 6–28 words, prefers connectors, only the learner’s words", () => {
    const text = "Bonjour. Je pense que le télétravail est utile parce que on gagne du temps. Moi aussi je aime beaucoup travailler chez moi le matin avec un café chaud.";
    const errAt = text.indexOf("je aime");
    expect(pickBestSentence(text, [{ start: errAt, end: errAt + 7 }])).toBe("Je pense que le télétravail est utile parce que on gagne du temps.");
    expect(pickBestSentence("Oui. Non. Peut-être.", [])).toBeNull();
  });
});

describe("Draw-Day trigger", () => {
  it("recognises French-category draws in English and French", () => {
    expect(isFrenchDraw("French-language proficiency")).toBe(true);
    expect(isFrenchDraw("Compétence linguistique en français")).toBe(true);
    expect(isFrenchDraw("Francophone category")).toBe(true);
    expect(isFrenchDraw("Canadian Experience Class")).toBe(false);
    expect(isFrenchDraw("Healthcare occupations")).toBe(false);
  });
});
