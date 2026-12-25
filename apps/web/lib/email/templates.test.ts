import { describe, expect, it } from "vitest";
import { deviceLabel, esc, firstName, fromOutbox, money, render, type EmailKind, type OutboxRow } from "./templates";
import { engagePush } from "@/lib/engage/messages";

const APP = "https://www.parle7.com";
const row = (kind: string, data: Record<string, unknown> = {}, extra: Partial<OutboxRow> = {}): OutboxRow => ({
  id: "1", kind, ref: "r", data, email: "a@b.co", name: "Asha Patel", locale: "en", timezone: "America/Toronto", livemode: true, invoice: null, subscription: null, ...extra,
});
const KINDS: EmailKind[] = ["receipt", "subscription_started", "payment_failed", "payment_action", "cancel_scheduled", "subscription_ended", "refund", "sign_in", "sign_in_code"];

describe("email templates", () => {
  it("renders every kind in EN and FR with subject, html and text", () => {
    for (const k of KINDS)
      for (const locale of ["en", "fr"] as const) {
        const m = render(k, { locale, appUrl: APP, amount: 2900, currency: "cad", date: "2027-01-01T12:00:00Z", name: "Asha" });
        expect(m.subject.length).toBeGreaterThan(5);
        expect(m.html).toContain(`lang="${locale}"`);
        expect(m.html).toContain(`${APP}/email/logo.png`);
        expect(m.text).toContain(locale === "fr" ? "Bonjour Asha" : "Hi Asha");
        expect(m.html).not.toMatch(/undefined|null|NaN/);
        expect(m.text).not.toMatch(/undefined|NaN/);
      }
  });
  it("formats money per locale", () => {
    expect(money(2900, "cad", "en")).toBe("$29.00");
    expect(money(2900, "cad", "fr").replace(/\s/g, " ")).toBe("29,00 $");
    expect(money(null, "cad", "en")).toBe("");
  });
  it("escapes names and never greets with an e-mail", () => {
    expect(esc(`<b>"x"</b>`)).toBe("&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
    expect(firstName("a@b.co")).toBe("");
    const m = render("receipt", { locale: "en", appUrl: APP, name: "<script>", amount: 100, currency: "cad" });
    expect(m.html).not.toContain("<script>");
  });
  it("labels test mode", () => {
    const m = render("receipt", { locale: "en", appUrl: APP, amount: 2900, currency: "cad", livemode: false });
    expect(m.subject.startsWith("[Test]")).toBe(true);
    expect(m.text).toContain("no real money");
  });
});

describe("billing event → e-mail", () => {
  it("maps the seven payment triggers", () => {
    expect(fromOutbox(row("invoice_paid", { total: 2900, currency: "cad" }), APP)?.kind).toBe("receipt");
    expect(fromOutbox(row("payment_succeeded", { amount: "2900", currency: "cad" }), APP)?.kind).toBe("receipt");
    expect(fromOutbox(row("subscription_active", { previous: null }), APP)?.kind).toBe("subscription_started");
    expect(fromOutbox(row("payment_failed", { invoice: "in_1" }), APP)?.kind).toBe("payment_failed");
    expect(fromOutbox(row("payment_action_required", { invoice: "in_1" }), APP)?.kind).toBe("payment_action");
    expect(fromOutbox(row("subscription_cancel_scheduled", { access_until: "2999-01-01T00:00:00Z" }), APP)?.kind).toBe("cancel_scheduled");
    expect(fromOutbox(row("subscription_canceled"), APP)?.kind).toBe("subscription_ended");
    expect(fromOutbox(row("refund", { amount: "2900", currency: "cad", full: true }), APP)?.vars.fullRefund).toBe(true);
  });
  it("skips events that shouldn't e-mail", () => {
    expect(fromOutbox(row("invoice_paid", { total: 0 }), APP)).toBeNull();
    expect(fromOutbox(row("subscription_active", { previous: "past_due" }), APP)).toBeNull();
    expect(fromOutbox(row("subscription_past_due"), APP)).toBeNull();
    expect(fromOutbox(row("dispute_needs_response"), APP)).toBeNull();
    expect(fromOutbox(row("subscription_cancel_scheduled", { access_until: "2000-01-01T00:00:00Z" }), APP)).toBeNull();
    expect(fromOutbox(row("subscription_cancel_scheduled", { access_until: "2999-01-01T00:00:00Z" }, { subscription: { status: "active", cancel_at_period_end: false } }), APP)).toBeNull();
  });
  it("uses the learner's language and the invoice link", () => {
    const m = fromOutbox(row("payment_action_required", {}, { locale: "fr", invoice: { amount_due: 2900, currency: "cad", url: "https://invoice.stripe.com/i/x" } }), APP)!;
    const r = render(m.kind, m.vars);
    expect(r.subject).toContain("banque");
    expect(r.html).toContain("https://invoice.stripe.com/i/x");
  });
});

describe("device label", () => {
  it("reads common browsers", () => {
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36")).toBe("Chrome on Windows");
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "fr")).toBe("Safari sur iPhone");
    expect(deviceLabel("")).toBe("");
  });
});

describe("streak reminder e-mails", () => {
  it("at-risk: names the streak, mentions freezes, links to the app and the settings", () => {
    const r = render("streak_at_risk", { locale: "en", appUrl: "https://www.parle7.com", name: "Asha Rao", streak: 12, freezesLeft: 1 });
    expect(r.subject).toMatch(/12 days|hours left/);
    expect(r.subject).not.toContain("{n}");
    expect(r.html).toContain("https://www.parle7.com/app");
    expect(r.text).toContain("1 streak freeze");
    expect(r.text).toContain("Notifications");
  });
  it("practice reminder in French, never shaming", () => {
    const r = render("streak_practice", { locale: "fr", appUrl: "https://www.parle7.com", streak: 0 });
    expect(r.subject).toMatch(/français|RP/);
    expect(r.text.toLowerCase()).not.toMatch(/lazy|shame|honte|paresse/);
  });
});

describe("review request e-mail", () => {
  it("asks for a rating out of 5 and links to the in-app pop-up", () => {
    const r = render("review_request", { locale: "en", appUrl: "https://www.parle7.com", name: "Asha" });
    expect(r.subject).toBe("How is Parlé 7 going for you?");
    expect(r.html).toContain("https://www.parle7.com/app?review=1");
    expect(r.text).toContain("out of 5");
    expect(r.text).toContain("Hi Asha,");
  });
  it("French, with no name", () => {
    const r = render("review_request", { locale: "fr", appUrl: "https://www.parle7.com" });
    expect(r.subject).toContain("Parlé 7");
    expect(r.text).toContain("Bonjour,");
    expect(r.text).toContain("sur 5");
  });
});

describe("payment congratulations e-mail", () => {
  const sub = (plan: string) => ({ status: "active", period_end: "2027-01-05T00:00:00Z", cancel_at_period_end: false, plan });
  it("names Premium after a Premium purchase", () => {
    const m = fromOutbox(row("subscription_active", {}, { subscription: sub("premium_monthly") } as Partial<OutboxRow>), APP)!;
    expect(m.kind).toBe("subscription_started");
    const r = render(m.kind, m.vars);
    expect(r.subject).toMatch(/Congratulations/);
    expect(r.subject).toContain("Premium");
    expect(r.text).toContain("Congratulations, Asha!");
    expect(r.text).toMatch(/payment was successful/);
    expect(r.text).toMatch(/Enjoy learning French on Parlé 7/);
    expect(r.text).not.toMatch(/PDF/);
  });
  it("names Pro (mocks + PDFs) after a Pro purchase, in French too", () => {
    const m = fromOutbox(row("subscription_active", {}, { subscription: sub("pro_monthly"), locale: "fr" } as Partial<OutboxRow>), APP)!;
    const r = render(m.kind, m.vars);
    expect(r.subject).toContain("Pro");
    expect(r.html).toContain('lang="fr"');
    expect(r.text).toMatch(/PDF/);
  });
  it("sends the upgrade message for a Premium → Pro switch", () => {
    const m = fromOutbox(row("plan_upgraded", { plan: "pro_monthly", subscription: "sub_1" }), APP)!;
    expect(m.kind).toBe("subscription_started");
    expect(m.vars.plan).toBe("pro");
    expect(m.vars.upgraded).toBe(true);
    expect(render(m.kind, m.vars).subject).toMatch(/Pro/);
  });
});

describe("sign-in code e-mail", () => {
  it("shows the code big, in the subject and in the text part, with the one-tap link", () => {
    const m = render("sign_in_code", { locale: "en", appUrl: "https://www.parle7.com", code: "482913", url: "https://www.parle7.com/auth/callback?token_hash=abc&type=magiclink" });
    expect(m.subject).toBe("482913 is your Parlé 7 code");
    expect(m.html).toContain("letter-spacing:10px");
    expect(m.html).toContain("482913");
    expect(m.text).toContain("482913");
    expect(m.html).toContain("token_hash=abc");
    const fr = render("sign_in_code", { locale: "fr", appUrl: "https://www.parle7.com", code: "111222" });
    expect(fr.subject).toContain("votre code Parlé 7");
  });
});

describe("speaking news", () => {
  it("both rounds, in both languages: own subject, the speaking page, a way to stop", () => {
    const seen = new Set<string>();
    for (const locale of ["en", "fr"] as const)
      for (const nth of [1, 2]) {
        const r = render("speaking_news", { locale, name: "Asha Rao", appUrl: "https://www.parle7.com", nth, stopUrl: "https://www.parle7.com/api/email/stop?u=1&t=2" });
        seen.add(r.subject);
        expect(r.text).toContain("https://www.parle7.com/app/speak");
        expect(r.text).toContain("/api/email/stop");
        expect(r.text).toContain("Asha");
        const p = engagePush("msg_speaking", locale, { name: "Asha Rao", nth });
        expect(p.url).toBe("/app/speak");
        expect(p.title).toContain("Asha");
      }
    expect(seen.size).toBe(4);
  });
});
