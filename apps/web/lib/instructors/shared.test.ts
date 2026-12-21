import { describe, expect, it } from "vitest";
import { contactScan, normalizeMeet, sessionWindow, yearsLabel } from "./shared";

describe("contact guard (mirror of private.contact_scan)", () => {
  it("hides phone numbers but leaves dates, times and prices", () => {
    expect(contactScan("Call me on +1 (416) 555-0199 tomorrow").reasons).toEqual(["phone"]);
    expect(contactScan("मेरा नंबर 98765 43210 है").text).toContain("•••");
    expect(contactScan("Session on 2026-12-21 10:30, 45 minutes").reasons).toEqual([]);
    expect(contactScan("le 21/12/2026 à 10 h").reasons).toEqual([]);
    expect(contactScan("I scored 7 in writing and 8 in reading").reasons).toEqual([]);
  });
  it("hides e-mails, including spelled-out ones", () => {
    expect(contactScan("write to prof.marie@gmail.com").reasons).toContain("email");
    expect(contactScan("marie (at) gmail (dot) com").reasons).toContain("email");
  });
  it("hides other apps, payments, links and handles; keeps parle7.com", () => {
    const r = contactScan("Add me on WhatsApp or Insta @marie.fr, pay by UPI or PayPal, see www.marie-french.com");
    expect(r.reasons).toEqual(expect.arrayContaining(["app", "payment", "link"]));
    expect(r.text).not.toMatch(/whatsapp|paypal|upi|marie/i);
    expect(contactScan("follow @marie_prof for tips").reasons).toEqual(["handle"]);
    expect(contactScan("Open parle7.com/app/instructors").reasons).toEqual([]);
    expect(contactScan("Let’s do a Zoom call").reasons).toEqual(["app"]);
  });
  it("leaves ordinary French and English untouched", () => {
    const s = "Bonjour ! Je voudrais améliorer mon expression orale pour le TEF Canada. Pouvez-vous m’aider ?";
    expect(contactScan(s)).toEqual({ text: s, reasons: [] });
  });
});

describe("Google Meet links", () => {
  it("accepts the code, the short form and the full link", () => {
    expect(normalizeMeet("abc-defg-hij")).toBe("https://meet.google.com/abc-defg-hij");
    expect(normalizeMeet("meet.google.com/abc-defg-hij")).toBe("https://meet.google.com/abc-defg-hij");
    expect(normalizeMeet("https://meet.google.com/ABC-DEFG-HIJ?authuser=0")).toBe("https://meet.google.com/abc-defg-hij");
  });
  it("refuses anything else", () => {
    expect(normalizeMeet("https://zoom.us/j/123")).toBeNull();
    expect(normalizeMeet("https://meet.google.com.evil.com/abc-defg-hij")).toBeNull();
    expect(normalizeMeet("abc-defg")).toBeNull();
  });
});

describe("session window", () => {
  const start = Date.UTC(2026, 11, 22, 15, 0);
  const s = { starts_at: new Date(start).toISOString(), minutes: 60 };
  it("opens 15 minutes before, closes at the end", () => {
    expect(sessionWindow(s, start - 20 * 60_000)).toBe("soon");
    expect(sessionWindow(s, start - 10 * 60_000)).toBe("open");
    expect(sessionWindow(s, start + 30 * 60_000)).toBe("open");
    expect(sessionWindow(s, start + 61 * 60_000)).toBe("past");
    expect(sessionWindow({ ...s, status: "cancelled" }, start)).toBe("cancelled");
  });
});

describe("labels", () => {
  it("years", () => {
    expect(yearsLabel(1, false)).toBe("1 year teaching");
    expect(yearsLabel(8, true)).toBe("8 ans d’enseignement");
    expect(yearsLabel(null, false)).toBeNull();
  });
});
