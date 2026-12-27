import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { id: string; user_id: string; arm?: string };
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ana = { slug: "ana", name: "Ana Roy", headline: "TEF speaking for busy adults", photo_path: null, hours: [{ d: 1 }], services: [{ price_cents: 6000 }, { price_cents: 1000, hidden: true }, { price_cents: 500, kind: "recorded" }, { price_cents: 4550 }] };
const db = { notes: [] as Row[], live: [ana] as unknown[], people: 5, mails: [] as { to: string; html: string }[], pushes: 0, fail: "" };

vi.mock("@/lib/billing/server/db", () => ({
  serviceRest: async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const q = decodeURIComponent(path);
    if (q.startsWith("auth/")) return { email: `${Number(q.slice(-6))}@t.test` };
    if (init.method === "POST") {
      const fresh = (init.body as Row[]).filter((r) => !db.notes.some((n) => n.id === r.id));
      db.notes.push(...fresh.map((r) => ({ ...r })));
      return fresh;
    }
    if (init.method === "PATCH") return void Object.assign(db.notes.find((n) => q.includes(n.id))!, init.body);
    if (q.includes("/instructors?")) return expect(q).toContain("status=eq.live"), db.live;
    if (q.includes("instructor_interest")) return [{ user_id: u(4) }];
    if (q.includes("profiles")) return Array.from({ length: db.people }, (_, i) => ({ id: u(i + 1), display_name: `Name${i + 1}`, ui_locale: i === 1 ? "fr" : "en" }));
    if (q.includes("account_suspensions")) return [{ user_id: u(5), starts_at: "2026-01-01", ends_at: null }];
    if (q.includes("reminder_prefs")) return [{ user_id: u(3), email: false, push: false }];
    return db.notes.filter((n) => !q.includes("arm=eq.failed") || n.arm === "failed");
  },
}));
vi.mock("@/lib/email/brevo", () => ({
  NEWS_TAG: "news",
  appUrl: () => "https://www.parle7.com",
  sendEmail: async (to: { email: string }, mail: { html: string }) => (to.email === db.fail ? { ok: false } : (db.mails.push({ to: to.email, html: mail.html }), { ok: true })),
}));
vi.mock("@/lib/push/server/send", () => ({ pushToUser: async () => (db.pushes++, { sent: 1, failed: 0, devices: 1 }) }));

import { BATCH, fromCents, MAILING_ADDRESS, teachersLaunch } from "./teachers-launch";

const ADDRESS = "1 Test Street, Toronto ON M1M 1M1";
describe("teachers launch", () => {
  process.env.SUPABASE_SECRET_KEY = "test-only-not-a-real-key-000000"; // signs the unsubscribe link
  beforeEach(() => Object.assign(db, { notes: [], live: [ana], people: 5, mails: [], pushes: 0, fail: "" }));

  it("a preview shows the finished e-mail and sends nothing", async () => {
    const r = await teachersLaunch(false, ADDRESS);
    expect(r).toMatchObject({ teachers: ["Ana Roy"], people: 4, waiting: 4 });
    if (!("preview" in r)) throw new Error("no preview");
    expect(r.preview.en.text).toContain("Ana Roy: TEF speaking for busy adults. From $45.50 CAD.");
    expect(r.preview.fr.text).toContain("À partir de 45,50 $ CA.");
    expect(r.preview.en.text).toContain(ADDRESS);
    expect(r.preview.en.text).toContain("free 15-minute demo");
    expect([db.notes.length, db.mails.length, db.pushes]).toEqual([0, 0, 0]);
  });
  it("never sends without a live teacher or without a postal address", async () => {
    expect(await teachersLaunch(true, "")).toMatchObject({ error: "address_missing" });
    db.live = [];
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ error: "no_live_teacher" });
    expect([db.notes.length, db.mails.length, db.pushes]).toEqual([0, 0, 0]);
    expect(MAILING_ADDRESS).not.toContain("@"); // an e-mail address is not a postal address
  });
  it("reaches everyone once, in their language, and respects their choices", async () => {
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ new: 4, waiting: 0, email_ok: 3, email_off: 1, push_ok: 3 });
    expect(db.mails.find((m) => m.to === "2@t.test")!.html).toContain("Voir les professeurs");
    expect(db.mails.every((m) => m.html.includes("/api/email/stop"))).toBe(true);
    expect(db.notes[0].user_id).toBe(u(4)); // asked to be told: first
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ new: 0, email_ok: 0, push_ok: 0 });
    expect(db.mails.length).toBe(3);
  });
  it("tries a failed e-mail again, without a second notification", async () => {
    db.fail = "1@t.test";
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ email_ok: 2, email_failed: 1 });
    db.fail = "";
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ new: 0, retried: 1, email_ok: 1, push_ok: 0 });
  });
  it("goes out in batches", async () => {
    db.people = BATCH + 50;
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ new: BATCH, waiting: 49 });
    expect(await teachersLaunch(true, ADDRESS)).toMatchObject({ new: 49, waiting: 0 });
    expect(new Set(db.mails.map((m) => m.to)).size).toBe(db.mails.length);
  });
  it("no price, no price line", () => {
    expect(fromCents([])).toBeNull();
    expect(fromCents(null)).toBeNull();
  });
});
