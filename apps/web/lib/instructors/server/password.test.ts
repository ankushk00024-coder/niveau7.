import { describe, expect, it } from "vitest";
import { checkPassword, hashPassword } from "./password";

describe("teacher passwords", () => {
  it("only the right password opens the account, and two hashes never look alike", async () => {
    const [a, b] = await Promise.all([hashPassword("bonjour été 7"), hashPassword("bonjour été 7")]);
    expect(a).not.toBe(b);
    expect(a).not.toContain("bonjour");
    expect(await checkPassword("bonjour été 7", a)).toBe(true);
    expect(await checkPassword("Bonjour été 7", a)).toBe(false);
    expect(await checkPassword("bonjour été 7", null)).toBe(false);
    expect(await checkPassword("", "p1$0$")).toBe(false);
  });
  it("accents typed on another keyboard still match", async () => {
    expect(await checkPassword("e\u0301cole12", await hashPassword("\u00e9cole12"))).toBe(true);
  });
});
