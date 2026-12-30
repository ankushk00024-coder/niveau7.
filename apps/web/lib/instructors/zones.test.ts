import { describe, expect, it } from "vitest";
import { openSlots, type DayHours } from "./intro";
import { missingFor, say, tidy, type TeacherProfile } from "./teacher";
import { inZone, knownZone, nowIn, otherClock, zoneName, zonePlace } from "./zones";

// Sakshi's real case, 30 Dec 2026: 6:30 am to 12:30 pm in India, zone saved by staff as the word "India".
const hours: DayHours[] = [3, 4, 5, 6].map((day) => ({ day, from: "06:30", to: "12:30" }));
const NOW = Date.UTC(2026, 11, 30, 4, 14);

describe("a teacher's time zone", () => {
  it("“India” means India: a demo is never offered at 10 pm there", () => {
    const s = openSlots(hours, "India", [], NOW);
    expect(s).not.toContain("2026-12-30T16:30:00.000Z"); // 10 pm in India, what a learner booked
    expect(s[0]).toBe("2026-12-31T01:00:00.000Z"); // 6:30 am in India
    expect(s).toEqual(openSlots(hours, "Asia/Kolkata", [], NOW));
  });
  it("an unknown or missing zone offers nothing, instead of guessing Toronto", () => {
    expect(openSlots(hours, "Nowhere/Land", [], NOW)).toEqual([]);
    expect(openSlots(hours, null, [], NOW)).toEqual([]);
  });
  it("reads words, old names and real names; refuses what it can't be sure of", () => {
    expect(knownZone("India")).toBe("Asia/Kolkata");
    expect(knownZone(" chandigarh ")).toBe("Asia/Kolkata");
    expect(knownZone("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(knownZone("Montréal")).toBe("America/Toronto");
    expect(knownZone("America/Vancouver")).toBe("America/Vancouver");
    for (const x of ["Canada", "EST", "IST", "GMT+5", "", null]) expect(knownZone(x)).toBeNull();
  });
  it("is saved as a real zone", () => {
    const list = { languages: [], specialties: [], levels: [], exams: [], formats: [], highlights: [], qualifications: [], results: [], gallery: [], sections: [], shared_reviews: [], services: [], hours };
    expect(tidy({ name: "T", ...list, timezone: "India" } as unknown as TeacherProfile).timezone).toBe("Asia/Kolkata");
    expect(tidy({ name: "T", ...list, timezone: "somewhere" } as unknown as TeacherProfile).timezone).toBeNull();
    const p = tidy({ name: "T", ...list, timezone: "India" } as unknown as TeacherProfile);
    expect(say("timezone", p)).toBe("India time");
    expect(missingFor(p)).not.toContain("timezone");
    expect(missingFor({ ...p, timezone: null })).toContain("timezone");
    expect(missingFor({ ...p, timezone: null, hours: [] })).not.toContain("timezone");
  });
});

describe("times in words", () => {
  const at = "2026-12-30T16:30:00.000Z";
  it("always carry the name of the place", () => {
    expect(zoneName("Asia/Kolkata", false)).toBe("India time");
    expect(zoneName("Asia/Kolkata", true)).toBe("heure de l’Inde");
    expect(zoneName("America/Toronto", false)).toBe("Toronto time");
    expect(zoneName("America/St_Johns", false)).toBe("St. John’s time");
    expect(zoneName("America/Dawson_Creek", false)).toBe("Dawson Creek time");
    expect(zonePlace("Asia/Calcutta", false)).toBe("India");
    expect(inZone(at, "Asia/Kolkata", false)).toMatch(/Wed.*Dec.*30.*10:00 p\.m\. India time/);
  });
  it("the other person's clock shows only when it differs, with the day when that differs too", () => {
    expect(otherClock(at, "Asia/Kolkata", "America/Toronto", false)).toMatch(/^11:30 a\.m\.$/);
    expect(otherClock("2027-01-01T01:00:00.000Z", "Asia/Kolkata", "America/Toronto", false)).toMatch(/^Thu.*8:00 p\.m\.$/);
    expect(otherClock(at, "America/Toronto", "America/New_York", false)).toBeNull();
    expect(otherClock(at, "Asia/Kolkata", null, false)).toBeNull();
    expect(otherClock(at, "Asia/Kolkata", "India??", false)).toBeNull();
  });
  it("says what time it is there now", () => expect(nowIn("Asia/Kolkata", false, Date.parse(at))).toMatch(/10:00 p\.m\./));
});
