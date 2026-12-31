import { beforeEach, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ offers: [] as unknown[], teacher: null as unknown, stop: "https://x/stop" as string | null, room: true, rpc: vi.fn(), mail: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/billing/server/db", () => ({ serviceRpc: h.rpc }));
vi.mock("@/lib/billing/server/log", () => ({ blog: () => {}, errText: String }));
vi.mock("@/lib/email/brevo", () => ({ appUrl: () => "https://x", bulkAllowed: async () => h.room, emailConfigured: () => true, NEWS_TAG: "news", sendEmail: h.mail }));
vi.mock("@/lib/email/unsubscribe", () => ({ stopUrl: async () => h.stop }));
vi.mock("@/lib/push/server/send", () => ({ pushToUser: h.push }));
const { sendCheckoutReminders, sendOfferNews, sendTeacherNews } = await import("./campaigns");
const { render } = await import("@/lib/email/templates");
const { tidy } = await import("@/lib/email/campaigns");
const to = { event: 1, user_id: "u", email: "a@b.c", push: true, name: "Asha Rao", locale: "en" };
const offer = { ...to, what: "new_year", timezone: "America/Toronto", price: 1500, full: 2900, months: 3, expires_at: "2027-01-08T04:59:59Z", address: "12 Example Street, Toronto" };
const row = {
  slug: "asha-k", name: "Asha K", headline: "French tutor", bio: "I teach beginners.", photo_path: "photos/a.jpg", years: 2, taught: 40, qualifications: [{ title: "DELF B2", issuer: "Alliance Française", year: "2024" }],
  results: [{ label: "3 learners reached NCLC 7", detail: "" }], highlights: [], languages: ["French", "Hindi"], exams: ["TEF Canada"], levels: ["A1", "B2"], formats: ["One-on-one"], demo: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, { offers: [offer], teacher: { address: offer.address, teacher: row, people: [to] }, stop: "https://x/stop", room: true });
  h.rpc.mockImplementation(async (fn: string) => (fn === "offer_news_claim" || fn === "checkout_reminders_claim" ? h.offers : fn === "teacher_news_claim" ? h.teacher : null));
  h.mail.mockResolvedValue({ ok: true });
  h.push.mockResolvedValue({ sent: 1, failed: 0, devices: 1 });
});
const text = (i = 0) => h.mail.mock.calls[i][1].text as string;

describe("offers", () => {
  it("New Year: both prices, the last day in their time zone, address, stop link, and no promise of PR", async () => {
    expect(await sendOfferNews()).toBe(1);
    for (const x of ["$15 CAD a month for your first 3 months, instead of $29", "January 7, 2027", "up to 50 points", "12 Example Street", "https://x/stop", "/app/plans?from=offer"]) expect(text()).toContain(x);
    expect(text()).not.toMatch(/guarantee/i);
    expect(h.push.mock.calls[0][1].body).toContain("$15 a month for 3 months, then $29");
  });
  it("the $11 reminder is a different message, and French works", async () => {
    h.offers = [{ ...offer, what: "thanks_again", price: 1100 }, { ...offer, locale: "fr", user_id: "v" }];
    await sendOfferNews();
    const all = h.mail.mock.calls.map((c) => c[1].subject).join("|");
    expect(all).toContain("Your $11 price closes on January 7, 2027");
    expect(all).toContain("La RP canadienne");
  });
  it("the last day has no e-mail; no stop link or address = no e-mail", async () => {
    h.offers = [{ ...offer, what: "new_year_last" }, { ...offer, address: null }];
    await sendOfferNews();
    h.stop = null;
    h.offers = [offer];
    await sendOfferNews();
    expect(h.mail).not.toHaveBeenCalled();
    expect(h.push).toHaveBeenCalledTimes(3);
  });
  it("asks for no e-mail addresses when the credits kept for codes and payments are reached", async () => {
    h.room = false;
    await sendOfferNews();
    expect(h.rpc).toHaveBeenCalledWith("offer_news_claim", { p_limit: 40, p_mail: false });
  });
});
describe("an unfinished payment", () => {
  const left = { ...to, plan: "premium_3m", timezone: "America/Toronto", offer: null, expires_at: null, address: offer.address };
  it("says nothing was charged, asks what went wrong, shows the real prices and how to stop", async () => {
    h.offers = [left];
    expect(await sendCheckoutReminders()).toBe(1);
    for (const x of ["Nothing was charged", "reply to this e-mail", "$29 CAD", "$69 CAD (save $18)", "$99 CAD (save $249)", "renews automatically", "only once", "12 Example Street", "https://x/stop", "/app/plans?from=checkout&months=3"]) expect(text()).toContain(x);
    expect(text()).not.toMatch(/6 months|hurry|last chance|undefined|NaN/i);
    expect(h.push.mock.calls[0][1]).toMatchObject({ title: "Still want Premium, Asha?", url: "/app/plans?from=checkout&months=3" });
  });
  it("their own lower price replaces the list; Pro never shows it", async () => {
    h.offers = [{ ...left, offer: { price: 1500, full: 2900, months: 3 }, expires_at: "2027-01-08T04:59:59Z" }];
    await sendCheckoutReminders();
    for (const x of ["$15 CAD a month", "$29 CAD a month", "January 7, 2027", "months=1"]) expect(text()).toContain(x);
    expect(text()).not.toContain("$69");
    h.offers = [{ ...left, plan: "pro_monthly", locale: "fr" }];
    await sendCheckoutReminders();
    for (const x of ["Rien n’a été prélevé", "59 $ CAD", "177 $ CAD", "examens blancs"]) expect(text(1)).toContain(x);
    expect(text(1)).not.toMatch(/de moins|69 \$|undefined/);
    expect(h.push.mock.calls[1][1].title).toBe("Toujours envie de Pro, Asha ?");
  });
});
describe("a teacher a day", () => {
  it("photo, experience, qualifications, results and the profile link, never a price", async () => {
    expect(await sendTeacherNews()).toBe(1);
    const m = h.mail.mock.calls[0][1];
    for (const x of ["Asha K", "2 years", "40", "DELF B2, Alliance Française, 2024", "3 learners reached NCLC 7", "https://x/app/instructors/asha-k"]) expect(m.text).toContain(x);
    expect(m.text).not.toMatch(/\$|CAD/);
    expect(h.push.mock.calls[0][1]).toMatchObject({ title: "Meet Asha, your French teacher", url: "/app/instructors/asha-k" });
  });
  it("an exam advisor is never called a teacher", async () => {
    h.teacher = { address: "x", teacher: { ...row, formats: ["Exam advisor"], years: 0 }, people: [to, { ...to, locale: "fr" }] };
    await sendTeacherNews();
    for (const c of h.mail.mock.calls) expect(c[1].text + c[1].subject).not.toMatch(/French teacher|can now teach|professeur|donner des cours|demo|démo/);
    expect(h.mail.mock.calls[0][1].text).toContain("write down the questions");
    expect(JSON.stringify(h.push.mock.calls)).not.toMatch(/demo|démo/);
  });
  it("nothing to do on days without a teacher", async () => {
    h.teacher = null;
    expect(await sendTeacherNews()).toBe(0);
  });
  it("tidies what teachers typed", () => {
    expect(tidy("TEF CREDENTIALS \nREADING-12/12\nLISTENING-12/12\nSPEAKING-10/12\nWRITING-8/12")).toBe("TEF credentials: reading 12/12, listening 12/12, speaking 10/12, writing 8/12");
    const cut = "One of my students received NCLC 4 in her last attempt, within a month she achieved her goal (NCLC 5) for francophone wo";
    expect(tidy(cut)).toBe("One of my students received NCLC 4 in her last attempt, within a month she achieved her goal (NCLC 5) for francophone…");
    expect(tidy("TEF Canada")).toBe("TEF Canada");
  });
});
it("two free months: when payments start again, a question, and no strings", () => {
  const m = render("sorry_gift", { locale: "en", appUrl: "https://x", how: "payments", date: "2027-03-20T15:00:00Z", timezone: "America/Toronto" });
  for (const x of ["next 2 monthly payments are free", "March 20, 2027", "https://x/app?review=1", "you don’t have to change your rating"]) expect(m.text).toContain(x);
});
