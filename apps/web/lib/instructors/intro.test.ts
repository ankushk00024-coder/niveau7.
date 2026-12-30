import { describe, expect, it } from "vitest";
import { answerFor, topicOf } from "./ask";
import { clock, hoursLines, openSlots, servicesOf, zoned, type DayHours } from "./intro";
import type { InstructorProfile } from "./shared";

const evenings: DayHours[] = [1, 2, 3, 4, 5].map((day) => ({ day, from: "18:00", to: "19:00" }));
const NOW = Date.UTC(2026, 11, 28, 15, 0); // a Monday, 10:00 in Toronto

describe("demo times", () => {
  it("are the instructor's own clock, turned into exact moments (daylight saving included)", () => {
    expect(new Date(zoned(2026, 12, 28, 18 * 60, "America/Toronto")).toISOString()).toBe("2026-12-28T23:00:00.000Z");
    expect(new Date(zoned(2026, 7, 6, 18 * 60, "America/Toronto")).toISOString()).toBe("2026-07-06T22:00:00.000Z");
    expect(new Date(zoned(2026, 7, 6, 9 * 60, "Asia/Kolkata")).toISOString()).toBe("2026-07-06T03:30:00.000Z");
  });
  it("leave 12 hours' notice, skip days off and booked times", () => {
    const s = openSlots(evenings, "America/Toronto", [], NOW);
    expect(s[0]).toBe("2026-12-29T23:00:00.000Z"); // Monday evening is under 12 hours away
    expect(s.slice(0, 2)).toEqual(["2026-12-29T23:00:00.000Z", "2026-12-29T23:30:00.000Z"]);
    expect(s.some((x) => [0, 6].includes(new Date(new Date(x).getTime() - 5 * 3600_000).getUTCDay()))).toBe(false);
    const busy = openSlots(evenings, "America/Toronto", [{ starts_at: s[0], minutes: 60 }], NOW);
    expect(busy[0]).toBe("2026-12-30T23:00:00.000Z");
  });
  it("ignore impossible hours and an unknown time zone", () => {
    expect(openSlots([{ day: 2, from: "20:00", to: "18:00" }, { day: 3, from: "", to: "" }], "America/Toronto", [], NOW)).toEqual([]);
    expect(openSlots(evenings, "Nowhere/Land", [], NOW)).toEqual([]);
  });
});

describe("hours and services", () => {
  it("groups days that share the same hours", () => {
    expect(hoursLines([...evenings, { day: 6, from: "09:00", to: "12:30" }], false)).toEqual([{ days: "Mon to Fri", time: "6 pm to 7 pm" }, { days: "Sat", time: "9 am to 12:30 pm" }]);
    expect(hoursLines([{ day: 2, from: "09:00", to: "12:00" }, { day: 0, from: "09:00", to: "12:00" }], true)).toEqual([{ days: "Mar., dim.", time: "9 h à 12 h" }]);
    expect(clock("00:00", false)).toBe("12 am");
  });
  it("falls back to the hourly price, and to nothing without a price", () => {
    expect(servicesOf({ hourly_cents: 4500 }, false).map((s) => s.price_cents)).toEqual([4500, 2300]);
    expect(servicesOf({ hourly_cents: null, services: [] }, false)).toEqual([]);
  });
});

describe("ask a question", () => {
  const p = { name: "Camille Dufour", hourly_cents: 4500, services: [{ title: "Speaking", minutes: 60, price_cents: 4500 }], hours: evenings, timezone: "America/Toronto", demo_slots: [], languages: ["French", "English"], exams: ["TEF Canada"], levels: ["A2", "B1"], qualifications: [], years_teaching: 9, availability: null } as unknown as InstructorProfile;
  it("answers from the profile only", () => {
    expect(answerFor("How much does it cost?", p, false)).toBe("Speaking (60 min): $45.");
    expect(answerFor("Can I get a refund if I cancel?", p, false)).toContain("24 hours");
    expect(answerFor("Do you speak English?", p, false)).toBe("Camille speaks French and English.");
    expect(answerFor("Is the first call free?", p, false)).toContain("15 minutes");
    expect(answerFor("Quand êtes-vous disponible ?", p, true, "America/Toronto")).toContain("heure de Toronto");
  });
  it("never makes an answer up", () => {
    expect(topicOf("Do you like croissants?")).toBeNull();
    expect(answerFor("Do you like croissants?", p, false)).toBeNull();
    expect(answerFor("How much?", { ...p, services: null, hourly_cents: null } as InstructorProfile, false)).toBeNull();
  });
});
