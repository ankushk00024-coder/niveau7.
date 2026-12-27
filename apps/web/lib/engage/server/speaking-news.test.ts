import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id: string; user_id: string; bucket: string; arm?: string; sent_at: string };
const u = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const db = { notes: [] as Row[], failMail: new Set<string>(), mails: [] as string[], pushes: [] as string[] };

vi.mock("@/lib/billing/server/db", () => ({
  serviceRpc: vi.fn(),
  serviceRest: async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const q = decodeURIComponent(path);
    if (q.startsWith("auth/")) return { email: `${q.slice(-1)}@t.test` };
    if (init.method === "POST") {
      const fresh = (init.body as Row[]).filter((r) => !db.notes.some((n) => n.id === r.id));
      db.notes.push(...fresh.map((r) => ({ ...r, sent_at: new Date().toISOString() })));
      return fresh;
    }
    if (init.method === "PATCH") return void Object.assign(db.notes.find((n) => q.includes(n.id))!, init.body);
    if (q.includes("learning_sessions")) return [1, 1, 2, 4, 5, 6].map((n) => ({ user_id: u(n) }));
    if (q.includes("practice_results")) return [{ user_id: u(2) }, { user_id: u(3) }];
    if (q.includes("profiles")) return [1, 2, 3, 4, 5, 7].map((n) => ({ id: u(n), display_name: `Name${n}`, ui_locale: n === 2 ? "fr" : "en" })); // 6 = staff, 7 = never tried
    if (q.includes("account_suspensions")) return [{ user_id: u(5), starts_at: "2026-01-01", ends_at: null }];
    if (q.includes("reminder_prefs")) return [{ user_id: u(4), email: false, push: false }];
    const bucket = /bucket=eq\.(\w+)/.exec(q)![1];
    const before = /sent_at=lte\.([^&]+)/.exec(q)?.[1];
    return db.notes.filter((n) => n.bucket === bucket && (!q.includes("arm=eq.failed") || n.arm === "failed") && (!before || n.sent_at <= before));
  },
}));
vi.mock("@/lib/email/brevo", () => ({
  NEWS_TAG: "news",
  appUrl: () => "https://www.parle7.com",
  sendEmail: async (to: { email: string }, mail: { subject: string }) => (db.failMail.has(to.email) ? { ok: false } : (db.mails.push(`${to.email} ${mail.subject}`), { ok: true })),
}));
vi.mock("@/lib/push/server/send", () => ({ pushToUser: async (id: string) => (db.pushes.push(id), { sent: 1, failed: 0, devices: 1 }) }));

import { noteId, speakingNews } from "./speaking-news";

describe("speaking news", () => {
  process.env.SUPABASE_SECRET_KEY = "test-only-not-a-real-key-000000"; // signs the unsubscribe link
  beforeEach(() => {
    db.notes = [];
    db.failMail.clear();
    db.mails = [];
    db.pushes = [];
  });
  it("dry run sends nothing", async () => {
    expect((await speakingNews(1, true)).people).toBe(4);
    expect([db.notes.length, db.mails.length, db.pushes.length]).toEqual([0, 0, 0]);
  });
  it("reaches learners who tried speaking, once, and respects their choices", async () => {
    expect(await speakingNews(1)).toMatchObject({ people: 4, new: 4, email_ok: 3, email_off: 1, push_ok: 3 });
    expect(db.mails.find((m) => m.startsWith("2@"))).toContain("Nous avons");
    expect(db.notes.length).toBe(4); // the in-app message always arrives
    expect(await speakingNews(1)).toMatchObject({ new: 0, retried: 0, email_ok: 0, push_ok: 0 });
    expect(db.mails.length).toBe(3);
  });
  it("tries a failed e-mail again without a second notification", async () => {
    db.failMail.add("1@t.test");
    expect(await speakingNews(1)).toMatchObject({ email_ok: 2, email_failed: 1 });
    db.failMail.clear();
    expect(await speakingNews(1)).toMatchObject({ new: 0, retried: 1, email_ok: 1, push_ok: 0 });
    expect(db.pushes.length).toBe(3);
  });
  it("round 2 goes to the same people, only a day later", async () => {
    await speakingNews(1);
    expect((await speakingNews(2)).people).toBe(0);
    db.notes.forEach((n) => (n.sent_at = new Date(Date.now() - 24 * 3_600_000).toISOString()));
    expect(await speakingNews(2)).toMatchObject({ people: 4, new: 4, email_ok: 3 });
    expect(await noteId(u(1), 1)).not.toBe(await noteId(u(1), 2));
  });
});
