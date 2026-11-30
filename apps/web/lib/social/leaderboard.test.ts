import { describe, expect, it } from "vitest";
import { fmtMinutes, rankMembers } from "./leaderboard";
import type { SquadMemberStat } from "@/lib/types";

const m = (name: string, week: number, today: number, level: number | null): SquadMemberStat => ({ user_id: name, name, is_me: false, is_owner: false, level, best_skill: null, minutes_today: today, minutes_week: week, streak: 0, practised_today: today >= 1, updated_at: null });

describe("squad leaderboard", () => {
  it("ranks by minutes this week or today, level breaks ties", () => {
    const rows = [m("A", 100, 0, 6), m("B", 300, 10, 5), m("C", 100, 50, 7)];
    expect(rankMembers(rows, "week").map((r) => r.name)).toEqual(["B", "C", "A"]);
    expect(rankMembers(rows, "today").map((r) => r.name)).toEqual(["C", "B", "A"]);
  });
  it("formats practice time", () => {
    expect(fmtMinutes(0.4)).toBe("0 min");
    expect(fmtMinutes(25)).toBe("25 min");
    expect(fmtMinutes(125)).toBe("2 h 05");
  });
});
