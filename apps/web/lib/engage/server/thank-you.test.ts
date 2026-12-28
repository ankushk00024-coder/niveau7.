import { beforeEach, describe, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({ due: [] as unknown[], stop: "https://x/stop" as string | null, rpc: vi.fn(), mail: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/billing/server/db", () => ({ serviceRpc: h.rpc }));
vi.mock("@/lib/billing/server/log", () => ({ blog: () => {}, errText: String }));
vi.mock("@/lib/email/brevo", () => ({ appUrl: () => "https://x", bulkAllowed: async () => true, emailConfigured: () => true, NEWS_TAG: "news", sendEmail: h.mail }));
vi.mock("@/lib/email/unsubscribe", () => ({ stopUrl: async () => h.stop }));
vi.mock("@/lib/push/server/send", () => ({ pushToUser: h.push }));
const { sendThankYouOffers } = await import("./thank-you");
const p = { event: 1, user_id: "u", email: "a@b.c", push: true, name: "Asha Rao", locale: "en", timezone: "America/Toronto", price: 1100, full: 2900, months: 3, expires_at: "2027-01-05T04:59:59Z", address: "12 Example Street, Toronto" };
const done = () => h.rpc.mock.calls.filter((c) => c[0] === "engage_message_done").map((c) => c[1].p_result);
beforeEach(() => {
  vi.clearAllMocks();
  h.stop = "https://x/stop";
  h.due = [p];
  h.rpc.mockImplementation(async (fn: string) => (fn === "loyalty_offers_claim" ? h.due : null));
  h.mail.mockResolvedValue({ ok: true });
  h.push.mockResolvedValue({ sent: 1, failed: 0, devices: 1 });
});
describe("thank-you price message", () => {
  it("says both prices, the last day in their time zone, the address and how to stop", async () => {
    expect(await sendThankYouOffers()).toBe(1);
    const m = h.mail.mock.calls[0][1];
    expect(m.subject).toContain("$11 a month");
    for (const x of ["$11 CAD a month for your first 3 months, instead of $29", "January 4, 2027", "12 Example Street", "https://x/stop", "/app/plans?from=offer"]) expect(m.text).toContain(x);
    expect(h.push.mock.calls[0][1]).toMatchObject({ title: "🎁 A thank-you price for you, Asha", url: "/app/plans?from=offer" });
    expect(done()).toEqual([{ push_ok: 1, push_failed: 0, email: "sent" }]);
  });
  it("French", async () => {
    h.due = [{ ...p, locale: "fr" }];
    await sendThankYouOffers();
    expect(h.mail.mock.calls[0][1].subject).toContain("11 $ par mois");
    expect(h.push.mock.calls[0][1].body).toContain("au lieu de 29 $");
  });
  it("no e-mail without a stop link or an address; notifications off = none", async () => {
    h.stop = null;
    await sendThankYouOffers();
    h.stop = "https://x/stop";
    h.due = [{ ...p, address: null, push: false }];
    await sendThankYouOffers();
    expect(h.mail).not.toHaveBeenCalled();
    expect(h.push).toHaveBeenCalledTimes(1);
  });
  it("tries once more after a hiccup, and one failure never stops the others", async () => {
    h.due = [p, { ...p, event: 2, user_id: "v" }];
    h.push.mockRejectedValueOnce(new Error("x"));
    h.mail.mockResolvedValueOnce({ ok: false, error: "503" });
    expect(await sendThankYouOffers()).toBe(2);
    expect(h.mail).toHaveBeenCalledTimes(3);
    expect(done()).toHaveLength(2);
  });
});
