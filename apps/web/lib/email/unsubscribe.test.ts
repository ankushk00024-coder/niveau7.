import { beforeAll, describe, expect, it } from "vitest";
import { stopTokenOk, stopUrl } from "./unsubscribe";
import { render } from "./templates";

const ID = "11111111-2222-3333-4444-555555555555";
beforeAll(() => {
  process.env.SUPABASE_SECRET_KEY = "test-only-not-a-real-key-000000";
});

describe("stop reminder e-mails link", () => {
  it("is signed for one learner only", async () => {
    const u = new URL((await stopUrl("https://www.parle7.com", ID, "fr"))!);
    const t = u.searchParams.get("t")!;
    expect(u.searchParams.get("l")).toBe("fr");
    expect(await stopTokenOk(ID, t)).toBe(true);
    expect(await stopTokenOk(ID.replace("1", "2"), t)).toBe(false);
    expect(await stopTokenOk(ID, t.replace(/^./, (c) => (c === "0" ? "1" : "0")))).toBe(false);
    expect(await stopTokenOk(ID, "")).toBe(false);
  });
  it("no link without a learner", async () => {
    expect(await stopUrl("https://x", undefined, "en")).toBeNull();
    expect(await stopUrl("https://x", "a@b.co", "en")).toBeNull();
  });
  it("appears in reminders; come-back and streak e-mails add the phone steps only when they help", () => {
    const base = { locale: "en" as const, appUrl: "https://www.parle7.com", idleDays: 4, streak: 5, method: "ios_safari", stopUrl: "https://www.parle7.com/api/email/stop?u=1&t=2" };
    for (const kind of ["engage_winback", "streak_practice"] as const) {
      const off = render(kind, { ...base, notifications: false, installed: false });
      expect(off.html).toContain("Stop these e-mails</a>");
      expect(off.html).toContain("u=1&amp;t=2");
      expect(off.text).toMatch(/home screen/);
      const on = render(kind, { ...base, notifications: true, installed: true });
      expect(on.text).not.toMatch(/home screen|Notifications are off/);
    }
    expect(render("sign_in_code", { locale: "en", appUrl: "https://x", code: "123456" }).html).not.toContain("Stop these");
  });
});
