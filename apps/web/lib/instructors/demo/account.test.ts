import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@/lib/email/templates";
import type { TeacherProfile } from "../teacher";
import { previewOf } from "../account";
import { demoAccount, demoMail, demoStudio, demoTeachers, fingerprint } from "./account";
import { change, get, demoAdmin, demoKey, demoLearner, demoPortal, demoTools, resetDemo } from "./store";

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) },
  window: Object.assign(new EventTarget(), { location: { origin: "https://test.example" } }),
});
const CAM = "00000000-0000-4000-8000-000000000001";
const K = demoKey(CAM);
const to = (email: string) => demoMail().filter((m) => m.to === email);
const link = (email: string) => to(email).find((m) => /#[ir]=/.test(m.block.cta?.url ?? ""))!.block.cta!.url.split("=")[1];
const HEL = "helene@example.com";

/** Approve the sample application, open the account, fill in the profile. */
function join(fill: Partial<TeacherProfile> = {}) {
  const a = demoAdmin.applications("open")[0];
  demoAdmin.decide(a.id, "approved", "");
  const { id } = demoAdmin.fromApplication(a.id);
  demoTeachers.invite(id);
  const { key } = demoAccount.setPassword("i", link(HEL), "hash-1");
  const p = demoStudio.load(key).profile;
  demoStudio.save(key, { ...p, photo_path: "/demo/luc.svg", years_teaching: 8, services: [{ ...p.services[0], price_cents: 5000 }, { title: "TCF programme", kind: "one_on_one", minutes: 60, sessions: 3, price_cents: 10_000 }], ...fill });
  return { id, key };
}

const approve = (id: string) => demoTeachers.review(id, { ok: true, seen: demoAdmin.one(id)!.updated_at });

describe("a teacher's account, from the application to the first payout", () => {
  beforeEach(() => {
    vi.useRealTimers();
    mem.clear();
    resetDemo();
  });

  it("the invitation opens the account once, and no e-mail ever carries a password", async () => {
    const { id, key } = join();
    expect(demoStudio.load(key).profile).toMatchObject({ name: "Hélène Marchand", headline: "Listening clinic for TCF Canada" }); // nothing typed twice
    const used = to(HEL).at(-1)!.block.cta!.url.split("=")[1];
    expect(() => demoAccount.setPassword("i", used, "x")).toThrow("link_expired");
    expect(demoAccount.signIn("HELENE@example.com ", "hash-1", false).key).toBe(key);
    for (const [e, h] of [[HEL, "nope"], ["nobody@example.com", "hash-1"]]) expect(() => demoAccount.signIn(e, h, false)).toThrow("wrong");
    demoAccount.forgot("nobody@example.com"); // says nothing either way
    demoAccount.forgot(HEL);
    demoAccount.setPassword("r", link(HEL), "hash-2");
    expect(() => demoAccount.signIn(HEL, "hash-1", false)).toThrow("wrong");
    expect(demoAccount.signIn(HEL, "hash-2", false).key).toBe(key);
    expect(JSON.stringify(demoMail())).not.toMatch(/hash-|password is|mot de passe est/i);
    expect(demoTeachers.info(id)).toMatchObject({ has_account: true, must_sign: true });
    expect(await fingerprint("A@b.c", "secret")).toBe(await fingerprint("a@b.c ", "secret"));
    demoAdmin.status(id, "archived");
    expect(() => demoAccount.signIn(HEL, "hash-2", false)).toThrow("wrong");
  });

  it("nobody publishes unsigned or incomplete, not even the team", () => {
    const { id, key } = join({ photo_path: null });
    expect(() => demoStudio.publish(key)).toThrow("unsigned");
    expect(() => demoAdmin.status(id, "live")).toThrow("unsigned");
    expect(() => demoStudio.sign(key, "Hélène")).toThrow("bad_name");
    demoStudio.sign(key, "Hélène Marchand");
    expect(() => demoStudio.publish(key)).toThrow("incomplete");
    expect(demoStudio.load(key).missing).toEqual(["photo_path"]);
    demoStudio.save(key, { ...demoStudio.load(key).profile, photo_path: "/demo/luc.svg" });
    expect(demoLearner.list().live.some((i) => i.id === id)).toBe(false);
    demoStudio.publish(key);
    approve(id);
    expect(demoLearner.list().live.find((i) => i.id === id)).toMatchObject({ from_cents: 5000 });
    expect(demoTeachers.info(id).founder).toBe(true); // four sample teachers + this one = five
    expect(demoStudio.load(key).founding_left).toBe(0);
    expect(demoTeachers.events().map((e) => e.kind)).toEqual(["review", "signed", "account"]);
  });

  it("a new profile waits for the team: nobody sees it, the team can ask for changes, then approves the version it read", () => {
    const { id, key } = join();
    demoStudio.sign(key, "Hélène Marchand");
    demoStudio.publish(key);
    const live = () => demoLearner.list().live.some((i) => i.id === id);
    expect(live()).toBe(false);
    expect(demoStudio.load(key)).toMatchObject({ status: "draft", review: { note: null } });
    expect(demoStudio.load(key).review.at).toBeTruthy();
    demoStudio.publish(key); // pressed twice: still one request
    expect(demoTeachers.events().filter((e) => e.kind === "review")).toHaveLength(1);
    expect(to("team@example.com")[0].block.subject).toMatch(/profile.*check/);
    change((s) => void (s.instructors.find((i) => i.id === id)!.account.invited_at = new Date(Date.now() - 3 * 864e5).toISOString()));
    get();
    expect(to(HEL).some((m) => /almost ready/.test(m.block.subject))).toBe(false); // it is our turn, not theirs
    expect(() => demoStudio.save(key, { ...demoStudio.load(key).profile, photo_path: null })).toThrow("incomplete");
    expect(() => demoTeachers.review(id, { ok: false, note: " x " })).toThrow("reason_required");
    demoTeachers.review(id, { ok: false, note: "Please use a clearer photo." });
    expect(live()).toBe(false);
    expect(demoStudio.load(key).review).toEqual({ at: null, note: "Please use a clearer photo." });
    expect(to(HEL)[0].block.paras.join(" ")).toContain("Please use a clearer photo.");
    expect(() => approve(id)).toThrow("bad_state"); // not sent again yet
    demoStudio.publish(key);
    expect(demoTeachers.events()[0]).toMatchObject({ kind: "review", note: expect.stringContaining("clearer photo") });
    const seen = demoAdmin.one(id)!.updated_at;
    vi.useFakeTimers({ now: Date.now() + 5000 });
    demoStudio.save(key, { ...demoStudio.load(key).profile, city: "Laval" });
    vi.useRealTimers();
    expect(() => demoTeachers.review(id, { ok: true, seen })).toThrow("conflict"); // changed since the team opened it
    approve(id);
    expect(live()).toBe(true);
    expect(to(HEL)[0].block.subject).toBe("Your profile is live on Parlé 7");
    expect(demoStudio.load(key).review).toEqual({ at: null, note: null });
    demoStudio.save(key, { ...demoStudio.load(key).profile, city: "Québec" }); // later changes go live at once
    expect(demoTeachers.events()[0].kind).toBe("changed");
    demoStudio.hide(key);
    demoStudio.publish(key); // back on without a second check
    expect(live()).toBe(true);
  });

  it("a live profile can't be broken or used to pass on contact details", () => {
    const p = demoStudio.load(K).profile;
    expect(() => demoStudio.save(K, { ...p, bio: `${p.bio} Call 416 555 0199` })).toThrow("profile_problem");
    expect(() => demoStudio.save(K, { ...p, photo_path: null })).toThrow("incomplete");
    expect(demoLearner.get("camille-sample")!.photo_path).toBeTruthy();
  });

  it("the preview is what learners will get", () => {
    const p = { ...demoStudio.load(K).profile, headline: "New headline" };
    const seen = previewOf(demoStudio.load(K).seen!, p); // made in the browser, without asking the server
    demoStudio.save(K, p);
    const { can_review: _a, my_thread: _b, my_demo: _c, ...real } = demoLearner.get("camille-sample")!;
    expect(seen).toMatchObject(real);
  });

  it("the team hears about changes once, with before and after", () => {
    const p = demoStudio.load(K).profile;
    const mails = demoMail().length;
    demoStudio.save(K, { ...p, city: "Laval" });
    demoStudio.save(K, { ...p, city: "Laval", headline: "New headline" });
    const [e, ...more] = demoTeachers.events();
    expect(more).toEqual([]);
    expect(e.changes.map((c) => c.field).sort()).toEqual(["city", "headline"]);
    expect(e.changes.find((c) => c.field === "city")).toMatchObject({ from: "Montréal", to: "Laval" });
    expect(demoMail().length).toBe(mails + 1);
    expect(demoMail()[0].block.paras.join(" ")).toContain("Now: New headline");
    demoStudio.save(K, p); // put back: nothing left to tell
    expect(demoTeachers.events()).toEqual([]);
    expect(demoMail().length).toBe(mails);
  });

  it("paused by the team: hidden at once, and the teacher can't undo it", () => {
    demoAdmin.status(CAM, "paused");
    expect(demoLearner.get("camille-sample")).toBeNull();
    expect(() => demoStudio.publish(K)).toThrow("held");
    demoAdmin.status(CAM, "live");
    expect(demoLearner.get("camille-sample")).toBeTruthy();
    demoStudio.hide(K);
    demoStudio.publish(K); // hiding it yourself is yours to undo
    expect(demoLearner.get("camille-sample")).toBeTruthy();
  });

  it("a service the team took off stays off when the teacher saves", () => {
    const i = demoAdmin.one(CAM)!;
    demoAdmin.save({ ...i, services: i.services!.map((x, n) => (n === 0 ? { ...x, hidden: true } : x)) });
    expect(() => demoLearner.buy(CAM, { title: "TEF speaking session", price_cents: 4500 })).toThrow("not_available");
    const p = demoStudio.load(K).profile;
    demoStudio.save(K, { ...p, services: p.services.map(({ hidden: _h, ...x }) => x) });
    expect(demoStudio.load(K).profile.services[0].hidden).toBe(true);
  });

  it("one reminder after two days, never a second one", () => {
    const a = demoAdmin.applications("open")[0];
    demoTeachers.invite(demoAdmin.fromApplication(a.id).id);
    expect(to(HEL)).toHaveLength(1);
    demoTools.twoDays();
    get();
    get();
    expect(to(HEL).map((m) => m.block.subject)).toEqual(["Your Parlé 7 profile is almost ready", "Welcome! Create your Parlé 7 instructor account"]);
    expect(to(HEL)[0].block.cta!.url).toContain("#i="); // no account yet, so it leads to creating one
  });

  it("hosting: reminder before the charge, hidden when unpaid, back once paid; founders never", () => {
    expect(demoTools.hosting()).toBeNull();
    demoTeachers.setFounder(CAM, false);
    const s = get().instructors[0];
    expect(demoStudio.load(K).hosting.kind).toBe("free");
    demoTools.hosting(); // six days before the fee
    get();
    expect(to(s.email!).map((m) => m.block.subject)).toEqual(["Your free month on Parlé 7 ends soon"]);
    demoTools.hosting(); // eight days after it was due
    expect(demoStudio.load(K).hosting).toMatchObject({ kind: "due", hidden: true });
    expect(demoLearner.list().live.some((i) => i.id === CAM)).toBe(false);
    demoStudio.payHosting(K);
    expect(demoLearner.list().live.some((i) => i.id === CAM)).toBe(true);
    expect(demoStudio.load(K).hosting.kind).toBe("paid");
    demoTeachers.setFounder(CAM, true);
    expect(demoStudio.load(K).hosting.kind).toBe("founder");
  });

  it("a paid programme: planned one by one, paid out as given, the rest refunded", () => {
    const { id, key } = join();
    demoStudio.sign(key, "Hélène Marchand");
    demoStudio.publish(key);
    approve(id);
    expect(() => demoLearner.buy(id, { title: "TCF programme", price_cents: 1 })).toThrow("price_changed");
    const { thread } = demoLearner.buy(id, { title: "TCF programme", price_cents: 10_000 });
    const order = () => demoPortal.thread(key, thread).orders![0];
    expect(order()).toMatchObject({ left: 3, refundable_cents: 10_000, commission_pct: 10 });
    expect(to(HEL)[0].block.subject).toBe("Test L. paid for “TCF programme”");
    const plan = (h = 72) => demoPortal.session(key, thread, { title: "Lesson", starts_at: new Date(Date.now() + h * 3600_000).toISOString(), minutes: 60, meet_url: "abc-defg-hij", order_id: order().id });
    plan();
    expect(order()).toMatchObject({ left: 2, refundable_cents: 6667 });
    const first = demoLearner.thread(thread).sessions[0];
    expect(first).toMatchObject({ pay: { status: "held", price_cents: 3333 }, meet_url: "https://meet.google.com/abc-defg-hij" }); // already paid: no second payment
    demoLearner.act(first.id, "cancel"); // in time: goes back into the programme
    expect(order()).toMatchObject({ left: 3, refundable_cents: 10_000 });
    plan();
    demoTools.finish();
    demoLearner.act(demoLearner.thread(thread).sessions.find((x) => x.pay)!.id, "confirm");
    const mine = () => demoPortal.load(key).money!.totals;
    expect(mine()).toMatchObject({ held: 6000, waiting: 3000, ready: 0 });
    demoLearner.stop(order().id);
    expect(mine()).toMatchObject({ held: 0, waiting: 3000, refunded: 6667 });
    expect(() => plan()).toThrow("bad_state");
    expect(() => demoLearner.stop(order().id)).toThrow("bad_state");
    demoTools.week();
    expect(mine().ready).toBe(3000);
    expect(() => demoAdmin.payOut(id, "x")).toThrow("no_payout_details");
    demoStudio.payout(key, "interac", "helene at her bank");
    demoAdmin.payOut(id, "Interac 9");
    expect(demoStudio.load(key).payouts[0]).toMatchObject({ amount_cents: 3000, reference: "Interac 9" });
    expect(to(HEL)[0].block.subject).toBe("We paid you $30");
  });

  it("recorded courses can't be bought yet", () => {
    expect(() => demoLearner.buy(CAM, { title: "Section B on video", price_cents: 0 })).toThrow("not_available");
  });

  it("a request reaches the team and the answer comes back", () => {
    demoStudio.request(K, "Could I add a downloadable worksheet?");
    const e = demoTeachers.events()[0];
    expect(e).toMatchObject({ kind: "request", request: { done: false } });
    demoTeachers.answer(e.request!.id, "Yes, share it in a note.");
    expect(demoStudio.load(K).requests[0]).toMatchObject({ done: true, answer: "Yes, share it in a note." });
  });

  it("a teacher only ever reaches their own profile, and learners never see private details", () => {
    expect(() => demoStudio.load("demo_x".padEnd(43, "_"))).toThrow("not_found");
    const seen = JSON.stringify([demoLearner.list(), demoLearner.get("camille-sample")]);
    for (const x of ["camille@example.com", "commission", "signature", "payout", "hosting"]) expect(seen).not.toContain(x);
    for (const m of demoMail()) expect(render("instructor_account", { locale: m.locale, appUrl: "https://x.test", name: m.name, block: m.block }).html).toContain("Parlé 7");
  });
});
