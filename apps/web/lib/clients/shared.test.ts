import { describe, expect, it } from "vitest";
import { change, cleanStats, isHttps, pct, safeStatsUrl, stale } from "./shared";

describe("client stats", () => {
  it("accepts a parle7-stats/1 answer and keeps only clean numbers", () => {
    const s = cleanStats({
      users: { total: 412, new_30d: 54, active_7d: 188, active_today: "x" },
      paying: { subscribers: 96 },
      revenue: { currency: "CAD", last_30d: 278400 },
      learning: { avg_nclc: 5.63, at_nclc7: 37 },
      daily: [{ day: "2026-12-01", new: 3, active: 40 }, { day: "bad", new: 1, active: 1 }],
      extra: "<script>",
    });
    expect(s?.users.total).toBe(412);
    expect(s?.users.active_today).toBeUndefined();
    expect(s?.revenue?.currency).toBe("cad");
    expect(s?.learning?.avg_nclc).toBe(5.6);
    expect(s?.daily).toHaveLength(1);
    expect(JSON.stringify(s)).not.toContain("script");
  });
  it("refuses an answer without a user total or with negative numbers", () => {
    expect(cleanStats({ paying: { subscribers: 3 } })).toBeNull();
    expect(cleanStats({ users: { total: -1 } })).toBeNull();
    expect(cleanStats("nope")).toBeNull();
  });
  it("only fetches public https addresses", () => {
    expect(safeStatsUrl("https://client.ca/api/platform/stats")).toBe(true);
    for (const u of ["http://client.ca/x", "https://localhost/x", "https://127.0.0.1/x", "https://[::1]/x", "https://intranet/x", "https://a.internal/x", "https://user:pw@client.ca/x", "https://client.ca:8443/x"])
      expect(safeStatsUrl(u)).toBe(false);
    expect(isHttps("https://admin.client.ca")).toBe(true);
    expect(isHttps("admin.client.ca")).toBe(false);
  });
  it("labels changes, shares and old automatic numbers", () => {
    expect(change(120, 90)).toBe("+30");
    expect(change(80, 90)).toBe("−10");
    expect(change(5, 5)).toBe("no change");
    expect(change(5, null)).toBe("");
    expect(pct(31, 120)).toBe("26%");
    expect(pct(3, 0)).toBe("—");
    const now = Date.parse("2026-12-14T12:00:00Z");
    const snap = (h: number, source: "auto" | "manual") => ({ id: 1, taken_at: new Date(now - h * 3600_000).toISOString(), source, users: 1, paying: 0, active_7d: 0, new_30d: 0, data: {} });
    expect(stale(snap(2, "auto"), now)).toBe(false);
    expect(stale(snap(13, "auto"), now)).toBe(true);
    expect(stale(snap(200, "manual"), now)).toBe(false);
    expect(stale(null, now)).toBe(true);
  });
});
