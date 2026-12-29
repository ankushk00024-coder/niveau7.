import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_SESSIONS, monthsIn, serviceLine, type Service } from "./intro";
import { monthOf, monthStart, totals } from "./money";
import { canPlan } from "./shared";
import { problemsIn, tidy, type TeacherProfile } from "./teacher";
import { demoAdmin, demoKey, demoLearner, demoPortal, get, change } from "./demo/store";

const DAY = 864e5;
const course: Service = { title: "Full course", minutes: 60, price_cents: 180_000, kind: "group", months: 7 };

describe("a course sold by its length", () => {
  it("shows months, never a number of sessions", () => {
    expect(serviceLine(course, false)).toBe("Group, 7 months");
    expect(serviceLine({ ...course, months: 1 }, false)).toBe("Group, 1 month");
    expect(serviceLine(course, true)).toBe("En groupe, 7 mois");
    expect(monthOf({ month: 2, months: 7 }, false)).toBe("Month 2 of 7");
    expect(monthsIn({ months: undefined })).toBe(0);
  });
  it("is saved without sessions; a pack can go far above 100", () => {
    const p = { ...get().instructors[0], services: [{ ...course, sessions: 100, when: "Mondays" }, { ...course, months: undefined, sessions: 300 }, { ...course, months: 99 }] } as unknown as TeacherProfile;
    const s = tidy(p).services;
    expect(s[0]).toMatchObject({ months: 7, when: "Mondays" });
    expect(s[0]).not.toHaveProperty("sessions");
    expect(s[1].sessions).toBe(300);
    expect(s[1]).not.toHaveProperty("months");
    expect(s[2].months).toBe(24);
    expect(MAX_SESSIONS).toBeGreaterThan(100);
    expect(problemsIn({ ...tidy(p), services: [s[0]] }).filter((x) => x.field === "services")).toEqual([]);
  });
  it("keeps the day of the month, also in short months", () => {
    expect(monthStart("2027-01-31T10:00:00.000Z", 1)).toBe("2027-02-28T10:00:00.000Z");
    expect(monthStart("2027-01-31T10:00:00.000Z", 2)).toBe("2027-03-31T10:00:00.000Z");
    expect(monthStart("2026-12-15T10:00:00.000Z", 13)).toBe("2028-01-15T10:00:00.000Z");
  });
});

describe("the money of a course", () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date("2027-01-05T12:00:00Z") }));
  afterEach(() => void vi.useRealTimers());
  const start = () => {
    const i = change((s) => {
      const x = s.instructors.find((y) => y.status === "live" && y.has_portal)!;
      x.services = [...(x.services ?? []), { ...course, title: `Course ${s.next}` }];
      return { id: x.id, title: x.services.at(-1)!.title };
    });
    const { thread } = demoLearner.buy(i.id, { title: i.title, price_cents: 180_000 });
    const order = () => demoLearner.thread(thread, 0).orders!.find((o) => o.title === i.title)!;
    const plan = (hours: number) => demoPortal.session(demoKey(i.id), thread, { title: "Class", starts_at: new Date(Date.now() + hours * 3600_000).toISOString(), minutes: 60, meet_url: "abc-defg-hij", order_id: order().id });
    return { i, thread, order, plan };
  };
  it("is earned month by month, whatever the number of sessions", () => {
    const { thread, order, plan, i } = start();
    expect(order()).toMatchObject({ sessions: 7, left: 7, refundable_cents: 180_000, months: [] });
    for (let n = 0; n < 12; n++) plan(72 + n * 24);
    expect(order()).toMatchObject({ left: 7, refundable_cents: 180_000 }); // more than a day before the first session
    expect(demoLearner.thread(thread, 0).sessions!.filter((s) => s.order_id === order().id)).toHaveLength(12);
    vi.setSystemTime(Date.now() + 4 * DAY);
    expect(order().months!.map((m) => m.status)).toEqual(["held"]);
    expect(order()).toMatchObject({ left: 6, refundable_cents: 180_000 - 25_714 });
    expect(demoLearner.thread(thread, 0).sessions!.filter((s) => s.order_id === order().id)).toHaveLength(12); // months aren't sessions
    vi.setSystemTime(Date.now() + 33 * DAY);
    expect(order().months!.map((m) => m.status)).toEqual(["released", "held"]);
    demoLearner.act(order().months![1].id, "report", "No classes");
    vi.setSystemTime(Date.now() + 31 * DAY);
    expect(order().months).toHaveLength(2); // nothing more is taken while a problem is open
    demoAdmin.settle(order().months![1].id, "release");
    expect(order().months).toHaveLength(3);
    demoLearner.stop(order().id);
    const rows = get().sessions.filter((x) => x.order_id === order().id && x.month);
    expect(rows.reduce((n, x) => n + x.pay!.price_cents, 0) + order().refund_cents!).toBe(180_000);
    expect(canPlan(order())).toBe(true); // the month already paid is still taught
    plan(24);
    vi.setSystemTime(Date.now() + 40 * DAY);
    expect(order().months).toHaveLength(3);
    expect(() => plan(24)).toThrow("bad_state");
    expect(totals(rows.map((x) => ({ ...x, pay: x.pay! }))).refunded).toBe(0);
    expect(i.id).toBeTruthy();
  });
  it("starts again with the next session when the teacher takes the first one back", () => {
    const { thread, order, plan, i } = start();
    plan(20);
    expect(order().months).toHaveLength(1);
    const first = demoLearner.thread(thread, 0).sessions!.find((s) => s.order_id === order().id)!;
    demoPortal.sessionStatus(demoKey(i.id), thread, first.id, "cancelled");
    expect(order()).toMatchObject({ months: [], refundable_cents: 180_000 });
  });
});
