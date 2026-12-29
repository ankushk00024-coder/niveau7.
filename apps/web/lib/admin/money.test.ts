import { describe, expect, it } from "vitest";
import { addMonths, asInput, bySector, monthLabel, monthOf, parseMoney, sectorsFor, type MoneyLine } from "./money";

const line = (sector: string, cents: number, kind: "in" | "out" = "out"): MoneyLine => ({ key: sector + cents, kind, sector, title: sector, cents });

describe("money page sums", () => {
  it("reads amounts the way people type them", () => {
    expect([parseMoney("$1,250.50"), parseMoney("20"), parseMoney(" 0.1 ")]).toEqual([125050, 2000, 10]);
    expect(["", "abc", "0", "-5", "1.234", "9999999999"].map((s) => parseMoney(s))).toEqual([null, null, null, null, null, null]);
    expect(parseMoney("0", true)).toBe(0);
    expect([asInput(2000), asInput(2050)]).toEqual(["20", "20.50"]);
  });
  it("moves between months over the new year", () => {
    expect([addMonths("2026-12-01", 1), addMonths("2027-01-01", -1), monthOf("2026-12-29")]).toEqual(["2027-01-01", "2026-12-01", "2026-12-01"]);
    expect(monthLabel("2026-12-01")).toBe("December 2026");
  });
  it("puts spending next to its budget, also when nothing is spent yet", () => {
    expect(bySector([line("Marketing", 300), line("Marketing", 200), line("Creators", 900), line("Plans", 5000, "in")], { Marketing: 400, Team: 100 })).toEqual([
      { sector: "Creators", cents: 900, budget: null },
      { sector: "Marketing", cents: 500, budget: 400 },
      { sector: "Team", cents: 0, budget: 100 },
    ]);
  });
  it("offers each sector once", () => {
    const s = sectorsFor("out", ["Marketing", "Office"]);
    expect(s.filter((x) => x === "Marketing")).toHaveLength(1);
    expect(s.at(-1)).toBe("Office");
  });
});
