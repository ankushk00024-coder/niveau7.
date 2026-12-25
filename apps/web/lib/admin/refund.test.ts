import { describe, expect, it } from "vitest";
import { toCents } from "./refund";

describe("refund amount", () => {
  it("reads normal amounts exactly", () => {
    expect(["29", "$29.00", "19.99", "12,5", "0.01", "29 $", "1.1"].map(toCents)).toEqual([2900, 2900, 1999, 1250, 1, 2900, 110]);
  });
  it("refuses anything unclear", () => {
    for (const t of ["", "0", "0.00", "-5", "1.999", "1,000.00", "1e3", "abc", "2 9", "."]) expect(toCents(t)).toBeNull();
  });
});
