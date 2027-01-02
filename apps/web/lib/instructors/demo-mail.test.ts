import { describe, expect, it } from "vitest";
import { demoMail, type DemoCall, type DemoMailKind } from "./demo-mail";
import { teacherMail } from "./mail";
import { demoCounts, demoState, type AdminDemo } from "./demos";
import { demoToAnswer } from "./shared";

const NOW = Date.parse("2027-01-05T02:00:00Z");
const call = (kind: DemoMailKind, mins: number, x: Partial<DemoCall> = {}): DemoCall => ({
  kind, instructor: "Ada Teacher", starts_at: new Date(NOW + mins * 60_000).toISOString(), timezone: "America/Regina", meet_url: "https://meet.google.com/abc-defg-hij", missed: 1, chat: "https://x.test/app/instructors/messages?t=1", profile: "https://x.test/app/instructors/ada", ...x,
});
const all = (b: ReturnType<typeof demoMail>) => [b.subject, b.preheader, b.heading, ...b.paras, ...(b.rows ?? []).flat(), b.cta?.label, b.note].join("\n");

describe("demo e-mails to the learner", () => {
  it("every one exists in both languages, in the learner's own time, signed by the site", () => {
    for (const k of ["confirmed", "day", "hours", "soon", "missed", "dropped", "off"] as const)
      for (const l of ["en", "fr"] as const) {
        const b = demoMail(call(k, 180), l, NOW);
        expect(all(b)).toContain("Ada");
        expect(all(b)).toMatch(l === "fr" ? /23\s?h/ : /11:00/); // 8 p.m. + 3 h in Regina
        expect(all(b)).not.toMatch(/undefined|guarantee|refund/i);
        expect(b.push.url).not.toContain("meet.google.com"); // a phone notification only opens Parlé 7
      }
  });
  it("says honestly how long is left", () => {
    expect(demoMail(call("hours", 182), "en", NOW).subject).toContain("3 hours");
    expect(demoMail(call("hours", 80), "en", NOW).subject).toContain("1 hour:");
    expect(demoMail(call("soon", 28), "en", NOW).paras[0]).toContain("30 minutes");
  });
  it("starting soon opens Google Meet; reminders say how to cancel", () => {
    expect(demoMail(call("soon", 30), "en", NOW).cta?.url).toContain("meet.google.com");
    expect(demoMail(call("day", 1200), "en", NOW).note).toContain("Cancel demo");
  });
  it("a missed demo invites them back; after the second one it says free demos are closed", () => {
    expect(demoMail(call("missed", -60), "en", NOW).cta).toMatchObject({ label: "Choose another time", url: "https://x.test/app/instructors/ada" });
    const two = demoMail(call("missed", -60, { missed: 2 }), "en", NOW);
    expect(two.cta?.url).toContain("messages");
    expect(two.paras.join(" ")).toContain("closed for you for now");
  });
  it("the teacher's four", () => {
    for (const kind of ["demo_asked", "demo_confirm", "demo_soon", "demo_tell"] as const)
      for (const l of ["en", "fr"] as const) expect(JSON.stringify(teacherMail({ kind, learner: "Zoe D.", when: "Monday", url: "https://x.test" }, l))).toContain("Zoe D.");
  });
});

describe("what happened to a demo", () => {
  const d = (x: Partial<AdminDemo>, mins: number) => ({ starts_at: new Date(NOW + mins * 60_000).toISOString(), confirmed: true, status: "scheduled", outcome: null, ...x }) as AdminDemo;
  it("one plain state each", () => {
    expect(demoState(d({ confirmed: false }, 60), NOW)).toBe("waiting");
    expect(demoState(d({}, 60), NOW)).toBe("booked");
    expect(demoState(d({}, -10), NOW)).toBe("no_answer");
    expect(demoState(d({ confirmed: false }, -10), NOW)).toBe("unconfirmed");
    expect(demoState(d({ status: "cancelled" }, -10), NOW)).toBe("cancelled");
    expect(demoState(d({ status: "cancelled", outcome: "called_off" }, 10), NOW)).toBe("cancelled");
    expect(demoState(d({ status: "cancelled", outcome: "missed" }, -10), NOW)).toBe("missed");
    expect(demoCounts([d({}, 60), d({ outcome: "missed" }, -60), d({ outcome: "missed" }, -60 * 24 * 40)], NOW)).toMatchObject({ booked: 1, missed: 1 });
  });
  it("the teacher is asked from five minutes after the start", () => {
    const s = (mins: number, x = {}) => ({ demo: true, meet_url: "x", status: "scheduled" as const, starts_at: new Date(NOW + mins * 60_000).toISOString(), ...x });
    expect(demoToAnswer(s(-4), NOW)).toBe(false);
    expect(demoToAnswer(s(-5), NOW)).toBe(true);
    expect(demoToAnswer(s(-5, { meet_url: "" }), NOW)).toBe(false);
    expect(demoToAnswer(s(-5, { demo: false }), NOW)).toBe(false);
  });
});
