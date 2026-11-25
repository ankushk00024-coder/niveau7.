/**
 * Supabase-backed DataSource (hybrid). Auth, profile, entitlement, goals, draws, leads, events, support
 * messages, account deletion and the backend report go to Supabase (RLS-protected). Every other feature
 * still runs on the in-browser mock, keyed to the real Supabase user id, until its module is migrated.
 */
import type { DrawEvent, DrawInput, Entitlement, Goal, GoalInput, Profile } from "@/lib/types";
import { supabase, projectRef } from "@/lib/supabase/client";
import type { BackendStatus, DataSource, Session } from "./source";
import { mockSource } from "./mock";
import { onDrawCreated } from "./mock-social";
import { entitlement as previewEntitlement } from "./mock-plan";
import { read, write } from "./store";

const KEY_SESSION = "n7.mock.session";
const KEY_PROFILE = "n7.mock.profile";
const KEY_GOAL = "n7.mock.goal";

const PROFILE_COLS = "id, display_name, role, ui_locale, l1, country, province, timezone, birth_year, consent_voice, consent_research, consent_marketing, audio_retention_days, ai_budget_cents, created_at";
/** Columns a learner may change (mirrors the column grants in migration 0001). */
const EDITABLE = ["display_name", "ui_locale", "l1", "country", "province", "timezone", "birth_year", "consent_voice", "consent_research", "consent_marketing", "audio_retention_days"] as const;
const GOAL_COLS = "id, user_id, goal, exam, target_nclc, exam_date, exam_booked, hours_per_week, practice_anchor, current_crs, has_english_test, english_clb_min, has_spouse, french_estimate, is_active, created_at";

let uid: string | null = null;

/** Keep the mock layer keyed to the signed-in user; a different user on this browser starts clean. */
function mirrorSession(s: Session | null) {
  uid = s?.userId ?? null;
  const prev = read<Session>(KEY_SESSION);
  if (!s) {
    try {
      localStorage.removeItem(KEY_SESSION);
    } catch {}
    return;
  }
  if (prev && prev.userId !== s.userId) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith("n7.mock.")) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }
  write(KEY_SESSION, s);
}

function fail(error: { message?: string; code?: string; status?: number } | null, fallback = "REQUEST_FAILED"): never {
  const m = (error?.message ?? "").toLowerCase();
  if (error?.status === 429 || m.includes("rate limit") || m.includes("too many")) throw new Error("rate_limited");
  if (m.includes("jwt") || m.includes("not signed in") || error?.code === "PGRST301") throw new Error("UNAUTHENTICATED");
  throw new Error(error?.message || fallback);
}

function origin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}
/** Same-site path from ?next= (never an absolute URL — open-redirect guard). */
function nextParam() {
  if (typeof window === "undefined") return "/app";
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/app";
}
const callbackUrl = () => `${origin()}/auth/callback?next=${encodeURIComponent(nextParam())}`;

async function currentSession(): Promise<Session | null> {
  const { data } = await supabase().auth.getSession();
  const u = data.session?.user;
  const s = u ? { userId: u.id, email: u.email ?? "" } : null;
  mirrorSession(s);
  return s;
}

function toDraw(r: Record<string, unknown>): DrawEvent {
  return {
    id: String(r.id),
    draw_date: String(r.draw_date),
    category: String(r.category),
    invitations: Number(r.invitations ?? 0),
    crs_cutoff: Number(r.crs_cutoff ?? 0),
    source_url: (r.source_url as string | null) ?? null,
    created_at: String(r.created_at),
  };
}
const sortDraws = (l: DrawEvent[]) => [...l].sort((a, b) => b.draw_date.localeCompare(a.draw_date));

export const supabaseSource: DataSource = {
  ...mockSource,

  // ── Auth ────────────────────────────────────────────────────────────────
  async getSession() {
    return currentSession();
  },
  async sendEmailOtp(email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_email");
    const { error } = await supabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: callbackUrl() } });
    if (error) fail(error, "invalid_email");
  },
  async verifyEmailOtp(email, code) {
    const { data, error } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error || !data.user) fail(error, "invalid_code");
    const s = { userId: data.user.id, email: data.user.email ?? email };
    mirrorSession(s);
    return s;
  },
  async signInWithProvider(provider) {
    const { error } = await supabase().auth.signInWithOAuth({ provider, options: { redirectTo: callbackUrl() } });
    if (error) fail(error, "provider_unavailable");
    // the browser is now leaving for the provider; this promise intentionally never settles
    return new Promise<Session>(() => {});
  },
  async signOut() {
    await supabase().auth.signOut();
    mirrorSession(null);
  },

  // ── Profile + entitlement ───────────────────────────────────────────────
  async getMe() {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    const [p, e] = await Promise.all([
      supabase().from("profiles").select(PROFILE_COLS).eq("id", s.userId).maybeSingle(),
      supabase().from("entitlements").select("tier, expires_at").eq("user_id", s.userId).maybeSingle(),
    ]);
    if (p.error) fail(p.error);
    if (!p.data) throw new Error("UNAUTHENTICATED"); // account deleted or profile not created yet
    const profile = { ...(p.data as unknown as Omit<Profile, "email">), email: s.email } as Profile;
    write(KEY_PROFILE, profile);
    // paid tiers come from Stripe/RevenueCat webhooks; until then the PREVIEW checkout entitlement applies
    const db = (e.data as Entitlement | null) ?? { tier: "free", expires_at: null };
    const local = previewEntitlement();
    const ent: Entitlement = db.tier !== "free" ? db : { tier: local.tier, expires_at: local.expires_at };
    return { profile, entitlement: ent };
  },
  async updateMe(patch) {
    if (!uid) await currentSession();
    if (!uid) throw new Error("UNAUTHENTICATED");
    const clean: Record<string, unknown> = {};
    for (const k of EDITABLE) if (k in patch) clean[k] = (patch as Record<string, unknown>)[k];
    const { data, error } = await supabase().from("profiles").update(clean).eq("id", uid).select(PROFILE_COLS).single();
    if (error) fail(error);
    const prev = read<Profile>(KEY_PROFILE);
    const profile = { ...(data as unknown as Omit<Profile, "email">), email: prev?.email ?? "" } as Profile;
    write(KEY_PROFILE, profile);
    return profile;
  },

  // ── Goals ───────────────────────────────────────────────────────────────
  async getActiveGoal() {
    const s = await currentSession();
    if (!s) return null;
    const { data, error } = await supabase().from("goals").select(GOAL_COLS).eq("user_id", s.userId).eq("is_active", true).maybeSingle();
    if (error) fail(error);
    const g = (data as Goal | null) ?? null;
    if (g) write(KEY_GOAL, g);
    return g;
  },
  async createGoal(input: GoalInput) {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    // one active goal per user (unique index) — retire the old one first
    const off = await supabase().from("goals").update({ is_active: false }).eq("user_id", s.userId).eq("is_active", true);
    if (off.error) fail(off.error);
    const { data, error } = await supabase().from("goals").insert({ ...input, user_id: s.userId, is_active: true }).select(GOAL_COLS).single();
    if (error) fail(error);
    write(KEY_GOAL, data);
    return data as Goal;
  },
  async updateGoal(id, patch) {
    const { data, error } = await supabase().from("goals").update(patch).eq("id", id).select(GOAL_COLS).single();
    if (error) fail(error, "NOT_FOUND");
    write(KEY_GOAL, data);
    return data as Goal;
  },

  // ── Draws (public read, editors write) ──────────────────────────────────
  async listDraws() {
    const { data, error } = await supabase().from("draw_events").select("*").order("draw_date", { ascending: false });
    if (error) fail(error);
    return sortDraws((data ?? []).map(toDraw));
  },
  async createDraw(input: DrawInput) {
    const { data, error } = await supabase().from("draw_events").insert(input).select("*").single();
    if (error) fail(error);
    const d = toDraw(data);
    onDrawCreated(d);
    return d;
  },
  async updateDraw(id, patch) {
    const { data, error } = await supabase().from("draw_events").update(patch).eq("id", id).select("*").single();
    if (error) fail(error, "NOT_FOUND");
    return toDraw(data);
  },
  async deleteDraw(id) {
    const { error } = await supabase().from("draw_events").delete().eq("id", id);
    if (error) fail(error);
  },

  // ── Leads + analytics mirror ────────────────────────────────────────────
  async createLead(input) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Error("invalid_email");
    if (!input.consent_marketing) throw new Error("consent_required");
    const delta = Number((input.payload as { delta?: unknown }).delta);
    const { error } = await supabase().from("leads").insert({ email: input.email, consent: true, crs_delta: Number.isFinite(delta) ? Math.round(delta) : null, source: input.source });
    if (error) fail(error);
    await mockSource.createLead(input);
  },
  track(event) {
    mockSource.track(event);
    void supabase().from("events").insert({ user_id: uid, name: event.name, props: event.props ?? {} }).then(() => undefined, () => undefined);
  },

  // ── Support + account deletion ──────────────────────────────────────────
  async submitFeedback(input) {
    const f = await mockSource.submitFeedback(input);
    if (uid) {
      const { error } = await supabase().from("support_messages").insert({ user_id: uid, kind: f.kind, message: f.message, page: f.page || null });
      if (error) fail(error);
    }
    return f;
  },
  async deleteAccount(confirm) {
    if (confirm !== "DELETE") throw new Error("VALIDATION");
    const { data, error } = await supabase().rpc("request_account_deletion");
    if (error) fail(error);
    const local = await mockSource.deleteAccount(confirm);
    await supabase().auth.signOut();
    mirrorSession(null);
    return { ...local, hard_delete_by: data ? String(data) : local.hard_delete_by };
  },

  // ── Backend portal ──────────────────────────────────────────────────────
  async getBackendStatus(): Promise<BackendStatus> {
    const ref = projectRef();
    const { data, error } = await supabase().rpc("infra_report");
    if (error) return { connected: true, project_ref: ref, report: null, error: error.code === "42501" ? "forbidden" : error.message };
    return { connected: true, project_ref: ref, report: data as BackendStatus["report"] };
  },
};

// keep the mock mirror in step with token refreshes / sign-outs in other tabs
if (typeof window !== "undefined") {
  try {
    supabase().auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      mirrorSession(u ? { userId: u.id, email: u.email ?? "" } : null);
    });
  } catch {}
}
