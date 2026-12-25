import { describe, expect, it } from "vitest";
import { GUIDED_LESSONS } from "@/lib/guided/lessons";
import { compareHeard } from "./heard";

/** heard words that don't belong, and sentence words that weren't said */
const marks = (target: string, heard: string) => {
  const r = compareHeard(target, heard);
  const t = target.split(/\s+/).filter((w) => /\p{L}|\d/u.test(w));
  return { red: r.words.filter((w) => !w.ok).map((w) => w.text), missing: t.filter((_, i) => !r.said[i]) };
};
const GOOD = { red: [], missing: [] };

describe("what was said against the sentence", () => {
  it("every guided sentence matches itself", () => {
    for (const l of GUIDED_LESSONS) for (const s of l.steps) expect(marks(s.fr, s.fr), s.fr).toEqual(GOOD);
  });
  it("a different sentence is red from start to end", () => {
    expect(marks("Je voudrais un café, s’il vous plaît.", "Hey, please, something good.")).toEqual({ red: ["Hey,", "please,", "something", "good."], missing: ["Je", "voudrais", "un", "café,", "s’il", "vous", "plaît."] });
  });
  it("marks only the wrong words", () => {
    expect(marks("J’habite à Toronto.", "J’habite à Montréal.")).toEqual({ red: ["Montréal."], missing: ["Toronto."] });
    expect(marks("Je m’appelle Alex.", "Je ne m’appelle pas Alex.")).toEqual({ red: ["ne", "pas"], missing: [] });
    expect(marks("J’ai un chat.", "J’ai une chat.").red).toEqual(["une"]);
  });
  it("hesitations, repeats, digits and same-sounding spelling are not mistakes", () => {
    expect(marks("Je m’appelle Alex.", "Euh, je je m’appelle Alex.")).toEqual(GOOD);
    expect(marks("J’ai vingt-trois ans.", "J’ai 23 ans")).toEqual(GOOD);
    expect(marks("Il est parlé ici.", "Il et parler ici")).toEqual(GOOD);
  });
  it("nothing heard: nothing said", () => {
    expect(compareHeard("Je suis là.", "")).toEqual({ words: [], said: [false, false, false] });
  });
});
