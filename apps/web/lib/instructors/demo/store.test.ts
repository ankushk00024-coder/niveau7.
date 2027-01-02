import { openSlots } from "../intro";
import { beforeEach, describe, expect, it } from "vitest";
import { change, demoAdmin, demoKey, demoLearner, demoPortal, demoTools, resetDemo } from "./store";

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) },
  window: Object.assign(new EventTarget(), { location: { origin: "https://test.example" } }),
});
const CAM = "00000000-0000-4000-8000-000000000001";
const K = demoKey(CAM);
const offer = (hours = 72, price_cents = 4500) => {
  const { thread } = demoLearner.connect(CAM, "Bonjour !");
  demoPortal.session(K, thread, { title: "Trial", starts_at: new Date(Date.now() + hours * 3600_000).toISOString(), minutes: 60, meet_url: "abc-defg-hij", price_cents });
  return { thread, s: demoLearner.thread(thread).sessions[0] };
};
const mine = (thread: string) => demoLearner.thread(thread).sessions[0];

describe("instructor test site: the whole journey", () => {
  beforeEach(() => {
    mem.clear();
    resetDemo();
  });
  it("hides the Meet link until it is paid, everywhere the learner can look", () => {
    const { thread, s } = offer();
    expect(s.meet_url).toBe("");
    expect(JSON.stringify([demoLearner.thread(thread), demoLearner.threads()])).not.toContain("meet.google");
    demoLearner.act(s.id, "pay");
    expect(mine(thread).meet_url).toContain("meet.google.com/abc-defg-hij");
    expect(() => demoLearner.act(s.id, "pay")).toThrow("bad_state"); // never paid twice
  });
  it("money: held → confirmed → released with the commission → paid out", () => {
    const before = demoAdmin.money();
    const { thread, s } = offer();
    demoLearner.act(s.id, "pay");
    expect(() => demoLearner.act(s.id, "confirm")).toThrow("bad_state"); // not before it happened
    demoTools.finish();
    demoLearner.act(s.id, "confirm");
    const after = demoAdmin.money();
    expect(after.totals.commission - before.totals.commission).toBe(450);
    expect(after.totals.waiting - before.totals.waiting).toBe(4050); // the week for problems and refunds
    demoAdmin.payOut(CAM, "first");
    expect(mine(thread).pay?.status).toBe("released"); // only what is due was paid
    demoTools.week();
    demoAdmin.payOut(CAM, "Interac 123");
    expect(mine(thread).pay?.status).toBe("paid_out");
    expect(demoAdmin.money().payouts[0]).toMatchObject({ amount_cents: 4050, reference: "Interac 123", sessions: 1 });
    expect(() => demoAdmin.payOut(CAM, "again")).toThrow("bad_state"); // never paid twice
    expect(demoLearner.get("camille-sample")?.can_review).toBe(true);
  });
  it("an old commission stays on sessions already offered", () => {
    const { thread } = offer();
    demoAdmin.setCommission(30);
    expect(mine(thread).pay?.commission_pct).toBe(10);
  });
  it("cancelling: learner late = no refund, instructor = always a refund", () => {
    const a = offer(5);
    demoLearner.act(a.s.id, "pay");
    demoLearner.act(a.s.id, "cancel");
    expect(mine(a.thread).pay?.status).toBe("released");
    resetDemo();
    const b = offer(5);
    demoLearner.act(b.s.id, "pay");
    demoPortal.sessionStatus(K, b.thread, b.s.id, "cancelled");
    expect(mine(b.thread).pay).toMatchObject({ status: "refunded", refund_cents: 4500 });
  });
  it("a reported problem blocks the money, even after 48 hours, until the team decides", () => {
    const { thread, s } = offer();
    demoLearner.act(s.id, "pay");
    demoTools.finish();
    demoLearner.act(s.id, "report", "Nobody came");
    demoTools.skip48();
    expect(mine(thread).pay?.status).toBe("disputed");
    demoAdmin.settle(s.id, "refund");
    expect(mine(thread).pay?.status).toBe("refunded");
  });
  it("releases by itself after 48 hours without an answer", () => {
    const { thread, s } = offer();
    demoLearner.act(s.id, "pay");
    demoTools.finish();
    expect(mine(thread).pay?.status).toBe("held");
    demoTools.skip48();
    expect(mine(thread).pay?.status).toBe("released");
  });
  it("a phone number never reaches the other side, whole or in pieces", () => {
    const { thread } = demoLearner.connect(CAM, "Call me 416 555 0199");
    demoLearner.send(thread, "987");
    demoLearner.send(thread, "654");
    demoLearner.send(thread, "3210");
    const seen = JSON.stringify(demoPortal.thread(K, thread)) + JSON.stringify(demoPortal.load(K));
    for (const x of ["416", "0199", "987", "654", "3210"]) expect(seen.replace(/"id":\d+|\d{4}-\d\d-\d\dT[\d:.]+Z|[0-9a-f-]{36}/g, "")).not.toContain(x);
    expect(demoAdmin.one(CAM)!.flags[0].excerpt).toBe("3210"); // staff can see what was tried
  });
  it("one instructor can't open another's conversation, nor a switched-off link", () => {
    const { thread } = offer();
    expect(() => demoPortal.thread(demoKey("00000000-0000-4000-8000-000000000002"), thread)).toThrow("not_found");
    demoAdmin.revoke(CAM);
    expect(() => demoPortal.load(K)).toThrow("not_found");
  });
  it("an exam advisor: no demo, a paid session booked directly with a time and the learner's questions", () => {
    const i = demoAdmin.one(CAM)!;
    demoAdmin.save({ ...i, formats: ["Exam advisor", ...i.formats] });
    const p = demoLearner.get("camille-sample")!;
    expect(p.demo_slots).toBeUndefined();
    const s = p.services!.find((x) => !x.hidden && x.price_cents > 0 && !x.months)!;
    const at = openSlots(p.hours!, p.timezone, p.taken!, Date.now(), s.minutes)[0];
    expect(() => demoLearner.bookDemo(CAM, at)).toThrow("not_available");
    const want = { title: s.title, price_cents: s.price_cents, questions: "TEF or TCF? Call me 416 555 0199", asked_for: at };
    const { thread } = demoLearner.buy(CAM, want);
    const o = demoPortal.thread(K, thread).orders![0];
    expect(o.asked_for).toBe(at);
    expect(o.questions).toContain("TEF or TCF?");
    expect(o.questions).not.toContain("0199");
    expect(demoLearner.get("camille-sample")!.taken).toContainEqual({ starts_at: at, minutes: s.minutes });
    expect(() => demoLearner.buy(CAM, want)).toThrow("slot_taken");
    expect(demoLearner.buy(CAM, { title: s.title, price_cents: s.price_cents }).thread).toBe(thread); // no open time: no time asked for
  });
  it("demo call: asked by the learner, confirmed by the instructor with a Meet link, free, once", () => {
    const at = demoLearner.get("camille-sample")!.demo_slots![0];
    expect(() => demoLearner.bookDemo(CAM, new Date(Date.now() + 3600_000).toISOString())).toThrow("slot_taken");
    const { thread } = demoLearner.bookDemo(CAM, at);
    expect(demoLearner.get("camille-sample")).toMatchObject({ my_demo: { starts_at: at, confirmed: false }, demo_slots: [] });
    expect(() => demoLearner.bookDemo(CAM, at)).toThrow("demo_used");
    const s = mine(thread);
    expect(s).toMatchObject({ demo: true, meet_url: "", minutes: 15 });
    expect(() => demoPortal.accept(K, thread, s.id, "zoom.us/123")).toThrow("bad_meet");
    expect(() => demoLearner.act(s.id, "accept", "abc-defg-hij")).toThrow("bad_state");
    demoPortal.accept(K, thread, s.id, "abc-defg-hij");
    expect(mine(thread).meet_url).toContain("abc-defg-hij");
    expect(demoAdmin.money().rows.some((r) => r.id === s.id)).toBe(false); // no money involved
    expect(() => demoLearner.review(CAM, 5, "x")).toThrow("no_session"); // a demo is not a paid session
    demoLearner.act(s.id, "cancel");
    expect(demoLearner.get("camille-sample")!.demo_slots).toContain(at);
  });
  it("a demo nobody came to: one tap, taken back or kept, then a new one; not after two", () => {
    const miss = () => {
      const { thread } = demoLearner.bookDemo(CAM, demoLearner.get("camille-sample")!.demo_slots![0]);
      const s = demoPortal.thread(K, thread).sessions.find((x) => x.demo && x.status === "scheduled")!;
      demoPortal.accept(K, thread, s.id, "abc-defg-hij");
      expect(() => demoPortal.sessionStatus(K, thread, s.id, "missed")).toThrow("bad_state"); // not before it starts
      change((st) => void (st.sessions.find((x) => x.id === s.id)!.starts_at = new Date(Date.now() - 6 * 60_000).toISOString()));
      expect(demoPortal.load(K).demos!.map((x) => x.id)).toContain(s.id);
      expect(() => demoLearner.act(s.id, "missed")).toThrow("bad_state");
      demoPortal.sessionStatus(K, thread, s.id, "missed");
      demoPortal.sessionStatus(K, thread, s.id, "undo");
      demoPortal.sessionStatus(K, thread, s.id, "missed");
      expect(demoPortal.thread(K, thread).sessions.find((x) => x.id === s.id)).toMatchObject({ status: "cancelled", outcome: "missed" });
    };
    miss();
    miss();
    expect(() => demoLearner.bookDemo(CAM, demoLearner.get("camille-sample")!.demo_slots![0])).toThrow("demo_missed");
  });
});
