import { describe, expect, it } from "vitest";
import { engagePush } from "./messages";
import { render } from "@/lib/email/templates";

describe("engagement notifications", () => {
  it("each kind opens the right screen, in both languages", () => {
    expect(engagePush("msg_install", "en", {}).url).toBe("/app?install=1");
    expect(engagePush("msg_upgrade", "fr", { free_sessions: 24 }).body).toContain("24");
    expect(engagePush("msg_upgrade", "en", {}).url).toBe("/app/plans?from=push");
    expect(engagePush("msg_cancel", "en", { name: "Asha Rao" }).title).toBe("💔 We’ll miss you, Asha");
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
  it("cancellation e-mail asks why and explains how to keep the subscription", () => {
    const m = render("cancel_why", { ...base, locale: "en" });
    expect(m.text).toContain("switch renewal back on");
  });
});
