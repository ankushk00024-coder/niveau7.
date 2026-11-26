import { describe, expect, it } from "vitest";
import { activityStatus, clientReadiness, cohortSummary, contrast, DEFAULT_SCOPE, invoiceFor, inviteToken, onBrand, redact, seatUsage, validEmail, weakestSkill, type ClientSnapshot } from "./cohort";
import { aiScore, duelPoints, leagueFor, nextPair, pairKey, peerWeight, PEER_CAP, seasonFor, standings } from "@/lib/duels/league";
import { pickTheme, screenNote, themeWeights, THEME_CATEGORIES } from "@/lib/themes/radar";
import { belowTarget, currencyFor, formatMoney, guaranteeStatus, planCompletion, REGIONAL_PRICES } from "@/lib/billing/guarantee";
import { crc32, unzipStored, zip } from "@/lib/privacy/export";
import { mulberry32 } from "@/lib/ml/irt";

const NOW = Date.UTC(2026, 10, 25, 12);
const day = (d: number) => new Date(NOW + d * 864e5).toISOString();
const client = (over: Partial<ClientSnapshot> = {}): ClientSnapshot => ({
  id: "c1",
  name: "A",
  exam: "TEF_CANADA",
  exam_date: day(60).slice(0, 10),
  target: 7,
  levels: { listening: { mean: 7.5, sd: 0.4 }, reading: { mean: 7.8, sd: 0.4 }, writing: { mean: 6.4, sd: 0.5 }, speaking: { mean: 6.9, sd: 0.5 } },
  readiness: 0.4,
  last_active: day(-1),
  minutes_7d: 120,
  samples: [{ id: "s", skill: "writing", excerpt: "…", nclc: 6.4, at: day(-2) }],
  scope: DEFAULT_SCOPE,
  joined_at: day(-30),
  sample: false,
  ...over,
});

describe("B2B cohort", () => {
  it("consultants only see what the client shares", () => {
    const r = redact(client());
    expect(r.levels).not.toBeNull();
    expect(r.samples).toBeNull(); // samples off by default
    const r2 = redact(client({ scope: { levels: false, readiness: false, activity: false, samples: true } }));
    expect([r2.levels, r2.readiness, r2.last_active, r2.minutes_7d]).toEqual([null, null, null, null]);
    expect(r2.samples).toHaveLength(1);
  });
  it("readiness needs all four skills; weakest skill; activity", () => {
    const c = client();
    expect(clientReadiness(c.levels, 7)).toBeGreaterThan(0);
    expect(clientReadiness({ writing: { mean: 7, sd: 0.5 } }, 7)).toBeNull();
    expect(weakestSkill(c.levels)).toBe("writing");
    expect(activityStatus(day(-2), NOW)).toBe("active");
    expect(activityStatus(day(-6), NOW)).toBe("slipping");
    expect(activityStatus(day(-20), NOW)).toBe("inactive");
    expect(activityStatus(null, NOW)).toBe("hidden");
  });
  it("cohort roll-up flags who needs attention", () => {
    const s = cohortSummary([client({ readiness: 0.85 }), client({ id: "2", readiness: 0.7 }), client({ id: "3", readiness: 0.3, exam_date: day(10).slice(0, 10) }), client({ id: "4", readiness: null, last_active: day(-30) })], NOW);
    expect(s).toMatchObject({ n: 4, ready: 1, close: 1, not_yet: 1, active: 3, needs_attention: 2 });
  });
  it("seats, invites, invoices", () => {
    expect(seatUsage(10, 7, 3)).toEqual({ used: 10, free: 0, full: true });
    const tok = inviteToken(mulberry32(1));
    expect(tok).toMatch(/^[A-Za-z0-9]{22}$/);
    expect(validEmail("a.b@clinic.ca")).toBe(true);
    expect(validEmail("nope@")).toBe(false);
    expect(invoiceFor(12, 1500, 0.13, "2026-11")).toMatchObject({ subtotal_cents: 18000, tax_cents: 2340, total_cents: 20340 });
  });
  it("white-label text stays readable on the brand colour", () => {
    expect(onBrand("#14213d")).toBe("#ffffff");
    expect(onBrand("#f6c453")).toBe("#14213d");
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
});

describe("Examiner Duels", () => {
  it("leagues by speaking level; 4-week seasons", () => {
    expect(leagueFor(5).id).toBe("bronze");
    expect(leagueFor(7).id).toBe("gold");
    expect(leagueFor(9.2).id).toBe("diamond");
    const s = seasonFor(NOW);
    expect(s.week).toBeGreaterThanOrEqual(1);
    expect(s.week).toBeLessThanOrEqual(4);
    expect((new Date(s.end).getTime() - new Date(s.start).getTime()) / 864e5).toBe(28);
    expect(seasonFor(Date.UTC(2026, 10, 2)).number).toBe(1);
    expect(seasonFor(Date.UTC(2026, 10, 30)).number).toBe(2);
  });
  it("peer votes never weigh more than 30%", () => {
    expect(peerWeight(0)).toBe(0);
    expect(peerWeight(5)).toBeCloseTo(0.15);
    expect(peerWeight(500)).toBe(PEER_CAP);
    // even a unanimous crowd can move the score by at most 30% of the scale
    const ai = 6;
    expect(duelPoints(ai, 100, 100) - Math.round(aiScore(ai))).toBeLessThanOrEqual(30);
    expect(duelPoints(ai, 0, 0)).toBe(Math.round(aiScore(ai)));
  });
  it("standings with promotion/relegation zones; fair pairing", () => {
    const st = standings(Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, points: i * 10 })));
    expect(st[0]).toMatchObject({ id: "p9", rank: 1, zone: "promote" });
    expect(st.filter((x) => x.zone === "promote")).toHaveLength(2);
    expect(st[9].zone).toBe("relegate");
    expect(standings([{ id: "a", points: 1 }, { id: "b", points: 2 }]).every((x) => x.zone === "stay")).toBe(true);
    const subs = [
      { id: "a", author: "me", votes: 0 },
      { id: "b", author: "x", votes: 3 },
      { id: "c", author: "y", votes: 0 },
      { id: "d", author: "z", votes: 1, hidden: true },
    ];
    const p = nextPair(subs, "me", new Set())!;
    expect(p.map((s) => s.id).sort()).toEqual(["b", "c"]);
    expect(nextPair(subs, "me", new Set([pairKey("b", "c")]))).toBeNull();
  });
});

describe("Theme Radar", () => {
  it("themes and formats only: verbatim questions are rejected", () => {
    expect(screenNote("Un sujet sur le télétravail, format lettre formelle").ok).toBe(true);
    expect(screenNote("").ok).toBe(true);
    expect(screenNote("La question était exactement sur les vélos en ville").reasons).toContain("verbatim");
    expect(screenNote("« Pensez-vous que les villes devraient interdire les voitures le dimanche » c'était ça").reasons).toContain("verbatim");
    expect(screenNote("Pensez-vous que les villes devraient interdire les voitures le dimanche ?").reasons).toContain("verbatim");
    expect(screenNote("x".repeat(200)).reasons).toContain("too_long");
  });
  it("weekly weights decay and never drop a theme to zero", () => {
    const rep = (theme: (typeof THEME_CATEGORIES)[number], d: number) => ({ theme, task: "TEF_EE_B", difficulty: 3, created_at: day(d), status: "accepted" as const });
    const w = themeWeights([rep("housing", -1), rep("housing", -2), rep("housing", -3), rep("work", -60), { ...rep("health", -1), status: "rejected" as const }], NOW);
    expect(w[0].theme).toBe("housing");
    expect(w[0].this_week).toBe(3);
    const work = w.find((x) => x.theme === "work")!;
    const health = w.find((x) => x.theme === "health")!;
    expect(work.weight).toBeGreaterThan(health.weight); // old report decays but still counts
    expect(health.count).toBe(0); // rejected reports don't count
    expect(w.every((x) => x.weight > 0)).toBe(true);
    expect(w.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(1);
  });
  it("generation picks follow the weights with a floor", () => {
    const weights = [
      { theme: "housing", weight: 0.9 },
      { theme: "work", weight: 0.1 },
    ];
    const r = mulberry32(3);
    const n = Array.from({ length: 2000 }, () => pickTheme(weights, r)).filter((x) => x === "housing").length / 2000;
    expect(n).toBeGreaterThan(0.75);
    expect(n).toBeLessThan(0.9);
  });
});

describe("Billing completion", () => {
  const base = { tier: "exam_pack", guaranteeActive: true, planCompletion: 0.85, mocksDone: 2, results: [{ verified: true, nclc: { writing: 6, speaking: 7 }, test_date: "2026-11-20" }], targets: { writing: 7, speaking: 7 }, alreadyClaimed: false };
  it("pass guarantee needs every condition", () => {
    expect(guaranteeStatus(base)).toMatchObject({ eligible: true, claimable: true });
    expect(guaranteeStatus({ ...base, planCompletion: 0.79 }).eligible).toBe(false);
    expect(guaranteeStatus({ ...base, mocksDone: 1 }).eligible).toBe(false);
    expect(guaranteeStatus({ ...base, tier: "sprint" }).eligible).toBe(false);
    expect(guaranteeStatus({ ...base, results: [{ ...base.results[0], verified: false }] }).conditions.find((c) => c.key === "official_result")!.value).toBe("awaiting verification");
    expect(guaranteeStatus({ ...base, results: [{ ...base.results[0], nclc: { writing: 7, speaking: 8 } }] }).eligible).toBe(false);
    expect(guaranteeStatus({ ...base, alreadyClaimed: true }).claimable).toBe(false);
    expect(belowTarget({ reading: 5 }, { writing: 7 })).toBe(false);
  });
  it("plan completion counts only missions due so far", () => {
    expect(planCompletion([{ for_date: "2026-11-20", status: "done" }, { for_date: "2026-11-21", status: "todo" }, { for_date: "2026-12-01", status: "todo" }], "2026-11-25")).toBe(0.5);
    expect(planCompletion([], "2026-11-25")).toBe(0);
  });
  it("regional pricing: CAD by default, INR for India", () => {
    expect(currencyFor("IN")).toBe("INR");
    expect(currencyFor("CA")).toBe("CAD");
    expect(currencyFor(null)).toBe("CAD");
    expect(formatMoney(REGIONAL_PRICES.sprint_monthly.INR, "INR", "en")).toMatch(/₹\s?2,500/);
    expect(formatMoney(REGIONAL_PRICES.exam_pack_12w.INR, "INR", "en")).toMatch(/₹\s?6,499/);
    expect(formatMoney(2900, "CAD", "en")).toMatch(/\$29/);
  });
});

describe("Data export zip", () => {
  it("CRC-32 matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
  });
  it("zip round-trips files", () => {
    const files = [
      { name: "data.json", data: new TextEncoder().encode('{"a":1}') },
      { name: "audio/s1/0.webm", data: new Uint8Array([1, 2, 3, 4]) },
    ];
    const z = zip(files);
    expect(z[0]).toBe(0x50); // 'P'
    const back = unzipStored(z);
    expect(back.map((f) => f.name)).toEqual(["data.json", "audio/s1/0.webm"]);
    expect(new TextDecoder().decode(back[0].data)).toBe('{"a":1}');
    expect([...back[1].data]).toEqual([1, 2, 3, 4]);
  });
});
