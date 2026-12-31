import { describe, expect, it } from "vitest";
import { fromClock, hoursIn, hoursLines, openSlots, toClock, type DayHours } from "./intro";
import { missingFor, say, tidy, type TeacherProfile } from "./teacher";
import { clockZone, inZone, knownZone, nowIn, otherClock, zoneName, zonePlace } from "./zones";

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

describe("weekly hours on the learner's own clock", () => {
  const sakshi: DayHours[] = [{ day: 2, from: "10:00", to: "12:30" }, ...hours];
  const read = (h: DayHours[], from: string | null, to: string, now = NOW) => hoursLines(hoursIn(h, from, to, now), false);
  it("India mornings are the evening before in Toronto, past midnight", () => {
    expect(read(sakshi, "Asia/Kolkata", "America/Toronto")).toEqual([{ days: "Mon", time: "11:30 pm to 2 am" }, { days: "Tue to Fri", time: "8 pm to 2 am" }]);
  });
  it("follow daylight saving", () => {
    expect(read(hours, "Asia/Kolkata", "America/Toronto", Date.UTC(2027, 6, 5))).toEqual([{ days: "Tue to Fri", time: "9 pm to 3 am" }]);
  });
  it("agree with the demo times a learner can book", () => {
    const at = new Set(hoursIn(hours, "Asia/Kolkata", "America/Vancouver", NOW).map((h) => `${h.day} ${h.from}`));
    const slot = new Date(openSlots(hours, "Asia/Kolkata", [], NOW)[0]).toLocaleString("en-US", { timeZone: "America/Vancouver", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    expect(slot).toBe("Wed 18:00");
    expect(at.has("3 18:00")).toBe(true);
  });
  it("stay as they are in the same zone, or when the teacher's zone isn't known", () => {
    expect(hoursIn(hours, "Asia/Kolkata", "Asia/Calcutta", NOW)).toEqual(hours);
    expect(hoursIn(hours, null, "America/Toronto", NOW)).toEqual(hours);
  });
  it("an evening until midnight still shows", () => expect(read([{ day: 6, from: "18:00", to: "24:00" }], "America/Toronto", "America/Vancouver")).toEqual([{ days: "Sat", time: "4 pm to 10 pm" }]));
});

describe("provinces that stopped changing their clocks in 2026", () => {
  const h = (at: string, tz: string) => otherClock(at, "UTC", tz, false);
  const winter = "2027-01-15T01:00:00Z", summer = "2027-07-15T00:00:00Z"; // 8:00 pm in Toronto both times
  it("Vancouver is 2 hours behind Toronto in winter, Alberta 1, Manitoba the same", () => {
    expect([h(winter, "America/Toronto"), h(winter, "America/Vancouver"), h(winter, "America/Edmonton"), h(winter, "America/Winnipeg")].map((x) => /(\d+):00 p/.exec(x!)?.[1])).toEqual(["8", "6", "7", "8"]);
    expect([h(summer, "America/Toronto"), h(summer, "America/Vancouver"), h(summer, "America/Edmonton"), h(summer, "America/Winnipeg")].map((x) => /(\d+):00 p/.exec(x!)?.[1])).toEqual(["8", "5", "6", "7"]);
  });
  it("a session planned for 6 pm in Vancouver is 8 pm in Toronto in winter", () => expect(fromClock("2027-01-14T18:00", "America/Vancouver")).toBe("2027-01-15T01:00:00.000Z"));
  it("don't depend on how new the device's own time zone list is", () => {
    // These have kept one hour for years, so old and new lists agree on them.
    expect(["America/Vancouver", "America/Edmonton", "America/Winnipeg"].map(clockZone)).toEqual(["America/Phoenix", "America/Regina", "America/Panama"]);
    expect(clockZone("America/Toronto")).toBe("America/Toronto");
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

describe("a paid session booked directly", () => {
  it("every hour, ends before closing time, away from what is taken; the planning form starts from the same moment", () => {
    const now = Date.UTC(2027, 0, 3, 5); // Sunday, midnight in Toronto
    const h: DayHours[] = [{ day: 1, from: "17:00", to: "23:00" }];
    const s = openSlots(h, "America/Toronto", [], now, 60).filter((x) => x < "2027-01-06");
    expect(s.map((x) => toClock(x, "America/Toronto").slice(11))).toEqual(["17:00", "18:00", "19:00", "20:00", "21:00", "22:00"]);
    expect(openSlots(h, "America/Toronto", [{ starts_at: s[1], minutes: 60 }], now, 60)).not.toContain(s[1]);
    expect(openSlots(h, "America/Toronto", [], now + 24 * 3600_000, 60)[0] > "2027-01-10").toBe(true); // at least a day ahead
    for (const z of ["America/Toronto", "America/Vancouver", "Asia/Kolkata"]) expect(fromClock(toClock(s[0], z), z)).toBe(s[0]);
  });
});
