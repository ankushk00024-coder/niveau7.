import { describe, expect, it } from "vitest";
import { engagePush } from "./messages";
import { render } from "@/lib/email/templates";

describe("engagement notifications", () => {
  it("each kind opens the right screen, in both languages", () => {
    expect(engagePush("msg_install", "en", {}).url).toBe("/app?install=1");
    expect(engagePush("msg_upgrade", "fr", { free_sessions: 24 }).body).toContain("24");
    expect(engagePush("msg_upgrade", "en", {}).url).toBe("/app/plans?from=push");
    expect(engagePush("msg_cancel", "en", { name: "Asha Rao", stage: "autopay_off", nth: 1 }).title).toBe("💔 You turned off auto-pay, Asha");
    expect(engagePush("msg_cancel", "en", { stage: "autopay_off", nth: 1 }).url).toBe("/app/billing");
    expect(engagePush("msg_cancel", "en", { stage: "cancelled", nth: 1 }).url).toBe("/app/plans");
    const d1 = new Date(Date.UTC(2026, 11, 19));
    const d2 = new Date(Date.UTC(2026, 11, 20));
    const a = engagePush("msg_winback", "en", { idle_days: 8 }, d1);
    const b = engagePush("msg_winback", "en", { idle_days: 8 }, d2);
    expect(a.title).not.toBe(b.title); // the line changes day to day
    expect(a.url).toBe("/app");
    // the morning notification follows what the learner does
    expect(engagePush("msg_daily", "en", { streak: 4, name: "Asha" }, d1).title + engagePush("msg_daily", "en", { streak: 4 }, d1).body).toMatch(/4|5/);
    expect(engagePush("msg_daily", "fr", { idle_days: 9 }, d1).body.length).toBeGreaterThan(20);
    expect(engagePush("msg_daily", "en", { name: "user1234@x.com" }, d1).title).not.toContain("@");
  });
});

describe("engagement e-mails", () => {
  const base = { appUrl: "https://www.parle7.com", name: "Asha Rao" } as const;
  it("upgrade e-mail counts the learner's sessions and links to plans", () => {
    const m = render("engage_upgrade", { ...base, locale: "en", sessions: 26 });
    expect(m.subject).toContain("a lot");
    expect(m.text).toContain("26 free practice sessions");
    expect(m.html).toContain("/app/plans?from=email");
    expect(m.text).toContain("turn them off");
  });
  it("come-back e-mail differs for paying learners", () => {
    const free = render("engage_winback", { ...base, locale: "en", idleDays: 7 });
    const paid = render("engage_winback", { ...base, locale: "fr", idleDays: 2, paying: true });
    expect(free.subject).toContain("Your French is waiting for you");
    expect(free.text).toContain("stay free");
    expect(paid.text).toContain("Premium est actif");
  });
  it("auto-pay off: e-mail + push name the end date, get warmer each time and lead to Billing", () => {
    const ends = "2027-01-19T00:00:00Z";
    const p1 = engagePush("msg_cancel", "en", { stage: "autopay_off", nth: 1, ends_at: ends });
    const p3 = engagePush("msg_cancel", "fr", { stage: "autopay_off", nth: 3, ends_at: ends });
    expect(p1.body).toContain("Jan 19");
    expect(p3.title).toContain("19 janv.");
    const m1 = render("cancel_why", { ...base, locale: "en", stage: "autopay_off", nth: 1, date: ends });
    const m2 = render("cancel_why", { ...base, locale: "en", stage: "autopay_off", nth: 2, date: ends });
    expect(m1.subject).toContain("Don’t you want your NCLC 7?");
    expect(m2.subject).not.toBe(m1.subject);
    expect(m1.text).toContain("Turning auto-pay back on takes one tap");
    expect(m1.html).toContain("/app/billing");
  });
  it("cancelled: three different win-back messages that lead to the plans", () => {
    const subjects = [1, 2, 3].map((nth) => render("cancel_why", { ...base, locale: "en", stage: "cancelled", nth }).subject);
    expect(new Set(subjects).size).toBe(3);
    expect(render("cancel_why", { ...base, locale: "fr", stage: "cancelled", nth: 1 }).html).toContain("/app/plans");
    const titles = [1, 2, 3].map((nth) => engagePush("msg_cancel", "en", { stage: "cancelled", nth }).title);
    expect(new Set(titles).size).toBe(3);
    expect(engagePush("msg_cancel", "en", { stage: "cancelled", nth: 9 }).title).toBe(titles[2]); // never past the last line
  });
  it("cancellation copy never shames", () => {
    for (const stage of ["autopay_off", "cancelled"] as const)
      for (const nth of [1, 2, 3])
        for (const locale of ["en", "fr"] as const) {
          const t = render("cancel_why", { ...base, locale, stage, nth }).text.toLowerCase() + engagePush("msg_cancel", locale, { stage, nth }).body.toLowerCase();
          for (const w of ["lazy", "fail", "shame", "paresseux", "honte", "quitter"]) expect(t).not.toContain(w);
        }
  });
  it("turn-on-notifications e-mail: 4 different subjects, iPhone gets home-screen steps, button opens the pop-up", () => {
    const subjects = [1, 2, 3, 15].map((nth) => render("push_on", { ...base, locale: "en", nth }).subject);
    expect(new Set(subjects).size).toBe(4);
    const ios = render("push_on", { ...base, locale: "en", nth: 1, method: "ios_safari" });
    expect(ios.text).toContain("home screen");
    expect(ios.html).toContain("/app?push=1");
    const android = render("push_on", { ...base, locale: "fr", nth: 2, method: "android_chrome" });
    expect(android.text).toContain("Autoriser");
    expect(render("push_on", { ...base, locale: "en", nth: 4 }).subject).not.toContain("Last reminder"); // up to 15 are sent
    // not on the home screen yet: the same e-mail also shows how to add Parlé 7 there
    const both = render("push_on", { ...base, locale: "en", nth: 1, method: "android_chrome", installed: false }).text;
    expect(both).toContain("Allow notifications");
    expect(both).toContain("Add to home screen");
    expect(render("push_on", { ...base, locale: "en", nth: 1, method: "android_chrome", installed: true }).text).not.toContain("Add to home screen");
    expect(engagePush("msg_push", "en", {}).url).toBe("/app?push=1");
  });
});
