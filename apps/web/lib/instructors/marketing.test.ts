import { describe, expect, it } from "vitest";
import { instagramName, seconds, spoken, starterScript, tidyScript, videoLink } from "./marketing";

const p = { name: "Marie Lavoie", city: "ETOBICOKE", country: "Canada", years_teaching: 2, learners_taught: 114, exams: ["TEF Canada", "TCF Canada", "DELF"], languages: ["French", "English", "Hindi"], formats: ["One-on-one"] };

describe("welcome script", () => {
  it("is made of what the profile says, short, with no promise and no price", () => {
    const s = starterScript(p);
    const t = spoken(s);
    expect(t).toContain("I’m Marie, from Etobicoke, Canada.");
    expect(t).toContain("for 2 years, with 114 learners so far. I prepare learners for TEF Canada and TCF Canada.");
    expect(t).toContain("in English and Hindi too");
    expect(t).toContain("parle7.com");
    expect(t).not.toMatch(/\$|guarantee|buy/i);
    expect(seconds(s)).toBeGreaterThanOrEqual(20);
    expect(seconds(s)).toBeLessThanOrEqual(45);
  });
  it("never calls an exam advisor a teacher, and copes with an empty profile", () => {
    expect(spoken(starterScript({ ...p, formats: ["Exam advisor"] }))).not.toMatch(/teach|instructor\./i);
    expect(spoken(starterScript({ ...p, city: null, country: null, years_teaching: null, learners_taught: null, exams: [], languages: [] }))).not.toMatch(/null|undefined|, \.| {2}/);
  });
  it("drops empty parts and anything that isn't text", () => {
    expect(tidyScript({ scenes: [{ say: " Hi ", show: 3 as never }, { say: "  ", show: "x" }], caption: null as never })).toEqual({ scenes: [{ say: "Hi", show: "" }], caption: "" });
    expect(tidyScript({} as never).scenes).toEqual([]);
  });
});
describe("sending the video back", () => {
  it("takes web links only", () => {
    expect(videoLink(" https://drive.google.com/file/d/1/view?usp=sharing ")).toBe("https://drive.google.com/file/d/1/view?usp=sharing");
    for (const x of ["", "my video", "http://a.com/x", "javascript:alert(1)", "https://localhost/x", "https://a:b@c.com/"]) expect(videoLink(x)).toBeNull();
  });
  it("reads an Instagram name however it is written", () => {
    for (const x of ["@marie.french", "marie.french", "https://www.instagram.com/marie.french/?hl=en", "instagram.com/marie.french"]) expect(instagramName(x)).toBe("marie.french");
    expect(instagramName("")).toBe("");
    for (const x of ["marie french", "@", "é"]) expect(instagramName(x)).toBeNull();
  });
});
