import { describe, expect, it } from "vitest";
import { firstName } from "./names";

describe("firstName", () => {
  it("keeps real names", () => {
    expect(firstName("Aswad Ashraf")).toBe("Aswad");
    expect(firstName("élodie")).toBe("Élodie");
    expect(firstName("Li")).toBe("Li");
  });
  it("turns an e-mail local part into a first name when it reads like one", () => {
    expect(firstName("john.smith92")).toBe("John");
    expect(firstName("priya_k")).toBe("Priya");
  });
  it("drops handles that aren't names", () => {
    expect(firstName("qa01.parle7")).toBe("");
    expect(firstName("x")).toBe("");
    expect(firstName("abc")).toBe("");
    expect(firstName(null)).toBe("");
    expect(firstName("12345")).toBe("");
  });
});
