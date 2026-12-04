import { describe, expect, it } from "vitest";
import { chunkText } from "./player";
import { SEED_STIMULI } from "@/lib/mcq/bank";

describe("chunkText (Chrome cuts utterances after ~15 s)", () => {
  it("keeps short lines whole", () => {
    expect(chunkText("Bonjour, ça va ?")).toEqual(["Bonjour, ça va ?"]);
  });
  it("splits long lines at sentence ends, never above the limit, losing no words", () => {
    for (const st of SEED_STIMULI.filter((s) => s.skill === "listening"))
      for (const l of st.lines ?? []) {
        const c = chunkText(l.text);
        expect(c.every((x) => x.length <= 160)).toBe(true);
        expect(c.join(" ").replace(/\s+/g, " ")).toBe(l.text.replace(/\s+/g, " ").trim());
      }
  });
  it("cuts a very long sentence at commas or spaces", () => {
    const long = Array.from({ length: 30 }, (_, i) => `mot${i}, encore un mot`).join(" ");
    const c = chunkText(long);
    expect(c.length).toBeGreaterThan(2);
    expect(c.every((x) => x.length <= 160 && x.length > 0)).toBe(true);
  });
});
