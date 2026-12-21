import { describe, expect, it } from "vitest";
import { validateApplication } from "./apply";

const good = {
  name: "Marie Tremblay",
  email: "Marie@Example.com ",
  country: "Canada",
  website: "",
  experience: "Ten years teaching adults, B1 to C1, TEF Canada oral prep.",
  qualifications: "DAEFLE (Alliance française), 2016",
  evidence_links: ["https://example.com/marie-cv.pdf", ""],
  offer_type: "one_on_one" as const,
  offer_other: "",
  offer_title: "TEF speaking coaching",
  offer_description: "Six 45-minute sessions on Section A and B, with a recorded mock at the end.",
  locale: "fr" as const,
  accept: true,
};

describe("instructor application", () => {
  it("accepts a complete application and tidies it", () => {
    const r = validateApplication(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.email).toBe("marie@example.com");
      expect(r.value.evidence_links).toEqual(["https://example.com/marie-cv.pdf"]);
      expect("accept" in r.value).toBe(false);
    }
  });
  it("names every missing or wrong field", () => {
    const r = validateApplication({ ...good, email: "nope", evidence_links: ["http://insecure.example"], offer_type: "other", offer_other: "", accept: false });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toEqual({ email: "email", evidence_links: "url", offer_other: "required", accept: "accept" });
  });
  it("requires evidence and the acknowledgement", () => {
    const r = validateApplication({ ...good, evidence_links: [], accept: undefined as unknown as boolean });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["accept", "evidence_links"]);
  });
});
