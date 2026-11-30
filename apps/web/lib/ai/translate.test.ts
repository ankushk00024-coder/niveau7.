import { describe, expect, it } from "vitest";
import { cleanParts, FREE_TRANSLATIONS, hashParts, remaining, translatePrompt, validTranslation } from "./translate";

describe("translate helpers", () => {
  it("accepts 1–16 non-empty strings within the size cap", () => {
    expect(cleanParts(["  Bonjour  ", "Ça va ?"])).toEqual(["Bonjour", "Ça va ?"]);
    expect(cleanParts([])).toBeNull();
    expect(cleanParts(["ok", ""])).toBeNull();
    expect(cleanParts([1, "x"])).toBeNull();
    expect(cleanParts("Bonjour")).toBeNull();
    expect(cleanParts(Array(17).fill("a"))).toBeNull();
    expect(cleanParts(["a".repeat(8001)])).toBeNull();
  });
  it("hashes stably and distinguishes part boundaries", async () => {
    const a = await hashParts(["ab", "c"]);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashParts(["ab", "c"])).toBe(a);
    expect(await hashParts(["a", "bc"])).not.toBe(a);
  });
  it("only accepts one translation per part", () => {
    expect(validTranslation(["a", "b"], { en: ["A", "B"] })).toEqual(["A", "B"]);
    expect(validTranslation(["a", "b"], { en: ["A"] })).toBeNull();
    expect(validTranslation(["a"], { en: [""] })).toBeNull();
    expect(validTranslation(["a"], null)).toBeNull();
  });
  it("numbers every part and asks for the same count", () => {
    const { system, user } = translatePrompt(["Question ?", "Réponse"]);
    expect(user).toContain("[1]\nQuestion ?");
    expect(user).toContain("[2]\nRéponse");
    expect(system).toContain("exactly 2 translations");
  });
  it("counts what is left: 5 free, unlimited with Premium", () => {
    expect(FREE_TRANSLATIONS).toBe(5);
    expect(remaining(null)).toBe(5);
    expect(remaining({ premium: false, used: 3, limit: 5 })).toBe(2);
    expect(remaining({ premium: false, used: 9, limit: 5 })).toBe(0);
    expect(remaining({ premium: true, used: 5, limit: 5 })).toBe(Infinity);
  });
});
