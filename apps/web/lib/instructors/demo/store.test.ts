import { beforeEach, describe, expect, it } from "vitest";
import { demoAdmin, demoKey, demoLearner, demoPortal, demoTools, resetDemo } from "./store";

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
    expect(after.totals.commission - before.totals.commission).toBe(900);
    expect(after.totals.ready - before.totals.ready).toBe(3600);
    demoAdmin.payOut(CAM);
    expect(mine(thread).pay?.status).toBe("paid_out");
    expect(demoLearner.get("camille-sample")?.can_review).toBe(true);
  });
  it("an old commission stays on sessions already offered", () => {
    const { thread } = offer();
    demoAdmin.setCommission(30);
    expect(mine(thread).pay?.commission_pct).toBe(20);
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
  it("application → approved → profile → published only when complete", () => {
    const a = demoAdmin.applications("open")[0];
    demoAdmin.decide(a.id, "approved", "");
    const { id } = demoAdmin.fromApplication(a.id);
    expect(demoAdmin.fromApplication(a.id).id).toBe(id);
    expect(() => demoAdmin.status(id, "live")).toThrow("incomplete");
    demoAdmin.save({ id, name: a.name, photo_path: "/demo/luc.svg", years_teaching: 8, hourly_cents: 4000 });
    demoAdmin.status(id, "live");
    expect(demoLearner.list().live.map((i) => i.name)).toContain(a.name);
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
});
