/**
 * Supabase-backed DataSource (hybrid). Auth, profile, entitlement, goals, draws, leads, events, support
 * messages, account deletion and the backend report go to Supabase (RLS-protected). Every other feature
 * still runs on the in-browser mock, keyed to the real Supabase user id, until its module is migrated.
 */
import { openSlots } from "@/lib/instructors/intro";
import { isAdvisor } from "@/lib/instructors/shared";
import type { LoyaltyOffer } from "@/lib/loyalty/shared";
import type { CreatorPortal, Offer } from "@/lib/referral/shared";
import type { AcousticScore, DrawEvent, DrawInput, Entitlement, Goal, GoalInput, MySquad, Profile, Skill, SquadInvitePreview, SquadMemberStat, TranslateStatus } from "@/lib/types";
import { supabase, projectRef, supabaseEnabled, SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/client";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { BackendStatus, DataSource, Session } from "./source";
import { mockSource } from "./mock";
import { onDrawCreated } from "./mock-social";
import { entitlement, setRemoteEntitlement } from "./mock-plan";
import { squadSnapshot } from "./mock-community";
import { view, type StreakState } from "@/lib/engage/duo-streak";
import { xpFor, type CourseProgress } from "@/lib/course/engine";
import { CHECKPOINT_ID } from "@/lib/course/content";
import { deviceCourse, withLesson } from "./mock-basics";
import { deviceGuided, saveDeviceGuided } from "./mock-guided";
import type { NoFeedback, PronunciationCheck } from "@/lib/guided/feedback";
import { saveDeviceCourse } from "./course-store";
import { deviceVocab, mergeVocab, saveDeviceVocab } from "./mock-vocab";
import type { VocabCards } from "@/lib/vocab/engine";
import { attachMockAi } from "./mock-mcq";
import { batchLevels } from "@/lib/mock/full";
import type { AppNotification, McqItem, PdfPack, Stimulus, ReminderPrefs, ReviewState, StreakInfo } from "@/lib/types";
import { FREE_TRANSLATIONS } from "@/lib/ai/translate";
import { supabaseAdmin } from "./admin-supabase";
import type { AccountState, PracticeRecord, SoyaConversation, SoyaMessage, SoyaPrefsRow } from "./source";
import { EMPTY_BILLING, type BillingState, type CheckoutConfirmation, type CheckoutStart, type PortalStart, type TrialResult } from "@/lib/billing/types";
import { read, write } from "./store";
import { markAiPending, patchAttemptResult, patchSpeakingResult } from "./mock-writing";
import { mergeAiSpeaking, type AiSpeaking } from "@/lib/ai/speaking";
import { setExaminerListener } from "./mock-speaking";
import type { ExaminerInsight } from "@/lib/types";
import { mergeAiWriting, type AiWriting } from "@/lib/ai/writing";

const KEY_SESSION = "n7.mock.session";
const KEY_PROFILE = "n7.mock.profile";
const KEY_GOAL = "n7.mock.goal";

const PROFILE_COLS = "id, display_name, role, ui_locale, l1, country, province, timezone, birth_year, consent_voice, consent_research, consent_marketing, audio_retention_days, ai_budget_cents, created_at";
/** Columns a learner may change (mirrors the column grants in migration 0001). */
const EDITABLE = ["display_name", "ui_locale", "l1", "country", "province", "timezone", "birth_year", "consent_voice", "consent_research", "consent_marketing", "audio_retention_days"] as const;
const GOAL_COLS = "id, user_id, goal, exam, target_nclc, exam_date, exam_booked, hours_per_week, practice_anchor, current_crs, has_english_test, english_clb_min, has_spouse, french_estimate, is_active, created_at";

let uid: string | null = null;

/** Keep the mock layer keyed to the signed-in user; a different user on this browser starts clean. */
/** The last account used on this device, so Google can open straight on it next time (stays on this device only). */
const KEY_LAST_EMAIL = "n7.lastEmail";
export function lastEmail(): string | null {
  try {
    const e = localStorage.getItem(KEY_LAST_EMAIL);
    return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
  } catch {
    return null;
  }
}

function mirrorSession(s: Session | null) {
  uid = s?.userId ?? null;
  if (s?.email)
    try {
      localStorage.setItem(KEY_LAST_EMAIL, s.email);
    } catch {}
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

/** The saved sign-in exists but the network didn't answer (phone waking up, offline): not a sign-out, try again. */
export class AuthNetworkError extends Error {
  constructor() {
    super("AUTH_NETWORK");
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const storeKey = () => `sb-${projectRef()}-auth-token`;

function storedRefreshToken(): string | null {
  try {
    const raw = localStorage.getItem(storeKey());
    const j = raw ? (JSON.parse(raw) as { refresh_token?: string }) : null;
    return j?.refresh_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Renew a saved sign-in ourselves, with short retries. supabase-js caches a failed refresh for 60 s, so after a network blip
 * (very common when an iPhone reopens Safari) its own getSession() keeps answering "no session" for a minute.
 */
async function renewSaved(refreshToken: string): Promise<"ok" | "invalid" | "network"> {
  for (const wait of [0, 700, 1600, 3200]) {
    if (wait) await sleep(wait);
    let r: Response | null = null;
    try {
      r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, "content-type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    } catch {
      r = null;
    }
    if (!r || r.status >= 500 || r.status === 429) continue;
    if (!r.ok) return "invalid";
    const t = (await r.json().catch(() => null)) as { access_token?: string; refresh_token?: string } | null;
    if (!t?.access_token || !t.refresh_token) continue;
    const { error } = await supabase().auth.setSession({ access_token: t.access_token, refresh_token: t.refresh_token });
    if (!error) return "ok";
    if (!isAuthRetryableFetchError(error)) return "invalid";
  }
  return "network";
}

/** The browser lost its saved sign-in: restore it from the HttpOnly backup cookie (once per page load). */
let restoreTried = false;
async function restoreFromBackup(): Promise<"ok" | "none" | "network"> {
  if (restoreTried) return "none";
  restoreTried = true;
  let r: Response;
  try {
    r = await fetch("/api/auth/restore", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" } });
  } catch {
    restoreTried = false;
    return "network";
  }
  if (r.status === 503) {
    restoreTried = false;
    return "network";
  }
  if (r.status !== 200) return "none";
  const j = (await r.json().catch(() => null)) as { session?: { access_token?: string; refresh_token?: string } } | null;
  if (!j?.session?.access_token || !j.session.refresh_token) return "none";
  const { error } = await supabase().auth.setSession({ access_token: j.session.access_token, refresh_token: j.session.refresh_token });
  if (!error) return "ok";
  if (isAuthRetryableFetchError(error)) {
    restoreTried = false;
    return "network";
  }
  return "none";
}

async function currentSession(): Promise<Session | null> {
  const first = await supabase().auth.getSession();
  let session = first.data.session;
  // saved sign-in, but renewing it failed on the network: retry ourselves instead of reporting "signed out"
  if (!session && first.error && isAuthRetryableFetchError(first.error)) {
    const rt = storedRefreshToken();
    if (rt) {
      const res = await renewSaved(rt);
      if (res === "network") throw new AuthNetworkError();
      if (res === "ok") session = (await supabase().auth.getSession()).data.session;
    }
  }
  // nothing saved in this browser (storage wiped, private tab closed): try the server-side backup
  if (!session && !storedRefreshToken()) {
    const res = await restoreFromBackup();
    if (res === "network") throw new AuthNetworkError();
    if (res === "ok") session = (await supabase().auth.getSession()).data.session;
  }
  const u = session?.user;
  const s = u ? { userId: u.id, email: u.email ?? "" } : null;
  mirrorSession(s);
  return s;
}

/** Back up the current sign-in in the HttpOnly cookie whenever it changes (sign-in, hourly token refresh). */
const KEPT = "n7.kept";
function keepBackup(accessToken: string, refreshToken: string) {
  const tag = refreshToken.slice(-10);
  try {
    if (localStorage.getItem(KEPT) === tag) return;
  } catch {}
  void fetch("/api/auth/keep", {
    method: "POST",
    credentials: "same-origin",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }),
  })
    .then((r) => {
      if (r.ok)
        try {
          localStorage.setItem(KEPT, tag);
        } catch {}
    })
    .catch(() => {});
}
async function forgetBackup() {
  try {
    localStorage.removeItem(KEPT);
  } catch {}
  await fetch("/api/auth/keep", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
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

// ── Model Gateway (server routes /api/ai/*) ──────────────────────────────────
type GatewayStatus = { configured?: boolean; provider?: string; models?: string[]; speech?: boolean };
let statusP: Promise<GatewayStatus> | null = null;
function gatewayStatus() {
  statusP ??= fetch("/api/ai/status")
    .then((r) => (r.ok ? (r.json() as Promise<GatewayStatus>) : {}))
    .catch(() => ({}));
  return statusP;
}
export function aiAvailable() {
  return gatewayStatus().then((j) => !!j.configured);
}
export function speechAvailable() {
  return gatewayStatus().then((j) => !!j.speech);
}

/** Sound-based pronunciation scores for one recording (null → fall back to the transcript-based score). */
async function scorePronunciation(audio: Blob, sentence: string, givenWav: Blob | null = null): Promise<AcousticScore | null> {
  const c = await checkPronunciation(audio, sentence, givenWav);
  return c.ok ? c.score : null;
}
/** The same check, saying why when there is no result. `signal` = the learner moved on. */
async function checkPronunciation(audio: Blob, sentence: string, givenWav: Blob | null, signal?: AbortSignal, quick = false): Promise<PronunciationCheck> {
  const no = (reason: NoFeedback): PronunciationCheck => ({ ok: false, reason });
  if (audio.size < 1000) return no("too_short");
  const st = await gatewayStatus();
  if (!st.speech && !st.configured) return no("failed");
  const token = await accessToken();
  if (!token) return no("failed");
  // a WAV copy lets the AI listener score it when the sound-by-sound scorer can't (and works from every phone's format)
  const wav = givenWav ?? (audio.type === "audio/wav" ? audio : await import("@/lib/speaking/wav").then((m) => m.toWav16k(audio, 60)).catch(() => null));
  const form = new FormData();
  // one copy only: the WAV is what gets checked
  if (wav) form.append("wav", wav, "speech.wav");
  else form.append("audio", audio, "speech");
  if (quick) form.append("quick", "1");
  form.append("sentence", sentence);
  const ctl = new AbortController();
  let late = false;
  const timer = setTimeout(() => ((late = true), ctl.abort()), quick ? 15_000 : 25_000);
  const leave = () => ctl.abort();
  signal?.addEventListener("abort", leave);
  if (signal?.aborted) leave();
  try {
    const r = await fetch("/api/speech/pronunciation", { method: "POST", body: form, signal: ctl.signal, headers: { authorization: `Bearer ${token}` } });
    if (!r.ok) return no(r.status === 429 ? "daily_limit" : r.status === 402 ? "no_access" : "failed");
    const a = (await r.json()) as AcousticScore;
    return a && Array.isArray(a.words) ? { ok: true, score: a } : no("failed");
  } catch {
    return no(late ? "timeout" : "offline");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", leave);
  }
}
/** POST to a billing route as the signed-in learner. Errors carry the server's error code (e.g. "billing_not_configured"). */
async function billingCall<T>(path: string, body: unknown): Promise<T> {
  const token = await accessToken();
  if (!token) throw new Error("UNAUTHENTICATED");
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || `http_${r.status}`);
  return j;
}
/** Natural-voice clips already fetched in this tab (shared by replays and the next visit to the same clip). */
const clipCache = new Map<string, Promise<Blob | null>>();

async function accessToken() {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}
export async function callAi<T>(path: string, body: unknown, timeoutMs = 58_000): Promise<T | null> {
  if (!(await aiAvailable())) return null;
  const token = await accessToken();
  if (!token) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** AI grader + coach in the background; the attempt shows "processing" until it lands (or falls back to preview). */
async function aiScoreWriting(attemptId: string, input: { itemId: string; blueprintId: string; text: string }) {
  if (!(await aiAvailable())) return;
  markAiPending(attemptId, true);
  try {
    const item = (await mockSource.getItem(input.itemId)) ?? (input.itemId === (await mockSource.getDiagnosticItem()).id ? await mockSource.getDiagnosticItem() : null);
    const profile = read<Profile>(KEY_PROFILE);
    const goal = read<Goal>(KEY_GOAL);
    const ai = await callAi<AiWriting>("/api/ai/writing", {
      blueprint_id: input.blueprintId,
      item_id: input.itemId,
      prompt_fr: item?.content.prompt_fr,
      required_elements: item?.content.required_elements,
      text: input.text,
      l1: profile?.l1 ?? null,
      target: goal?.target_nclc?.writing ?? 7,
    });
    if (ai && ai.criteria) patchAttemptResult(attemptId, (r) => mergeAiWriting(r, ai, input.text, profile?.l1 ?? null));
    else markAiPending(attemptId, false);
  } catch {
    markAiPending(attemptId, false);
  }
}

/** AI speaking grader + coach from the transcript, in the background. */
async function aiScoreSpeaking(attemptId: string, session: { scenario_id: string; turns: import("@/lib/types").SpeakingTurn[] }) {
  if (!(await aiAvailable())) return;
  markAiPending(attemptId, true);
  try {
    const profile = read<Profile>(KEY_PROFILE);
    const goal = read<Goal>(KEY_GOAL);
    const learner = session.turns.filter((t) => t.speaker === "learner" && t.text.trim());
    const ai = await callAi<AiSpeaking>("/api/ai/speaking", {
      scenario_id: session.scenario_id,
      turns: session.turns.map((t) => ({ speaker: t.speaker, text: t.text })),
      l1: profile?.l1 ?? null,
      target: goal?.target_nclc?.speaking ?? 7,
      typed: learner.every((t) => t.input === "typed"),
    });
    if (ai && ai.criteria) patchSpeakingResult(attemptId, (r) => mergeAiSpeaking(r, ai, learner, profile?.l1 ?? null));
    else markAiPending(attemptId, false);
  } catch {
    markAiPending(attemptId, false);
  }
}


// ── daily streak (server: streak_me, updated by a trigger on every finished practice) ──
let lastStreak: StreakInfo | null = null;
const browserTz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
};
/** Keep the profile's time zone = this device's, so "today" and reminder times match the learner's clock. */
async function syncTimezone(serverTz: string) {
  const tz = browserTz();
  if (!tz || tz === serverTz || read<string>("n7.tzSynced") === tz || !uid) return;
  write("n7.tzSynced", tz);
  await supabase().from("profiles").update({ timezone: tz }).eq("id", uid);
}
async function serverStreak(): Promise<StreakInfo> {
  const { data, error } = await supabase().rpc("streak_me");
  if (error || !data) return mockSource.getStreak();
  const d = data as { tz: string; today: string; state: StreakState; days: string[] };
  void syncTimezone(d.tz).catch(() => {});
  lastStreak = view({ ...d.state, frozen_days: d.state.frozen_days ?? [] }, d.today, new Set(d.days ?? []));
  return lastStreak;
}
/** Rough device family for reviews (no user agent is stored). */
function devicePlatform() {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  const home = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone);
  const base = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : "desktop";
  return home ? `${base}_app` : base;
}

/** Finished lessons whose save failed (offline, network drop): sent again the next time the course is read. Same `ref` = never counted twice. */
const LESSONS_PENDING = "n7.mock.basicsPending";
async function sendLesson(p: PracticeRecord): Promise<boolean> {
  for (let n = 0; n < 2; n++) {
    try {
      const { error } = await supabase().rpc("practice_record", { p });
      if (!error || error.code === "22023") return true; // saved (or never acceptable: don't keep retrying)
    } catch {
      /* network */
    }
    if (n === 0) await new Promise((r) => setTimeout(r, 700));
  }
  return false;
}
async function flushLessons() {
  for (const p of read<PracticeRecord[]>(LESSONS_PENDING) ?? []) {
    if (!(await sendLesson(p))) return;
    write(LESSONS_PENDING, (read<PracticeRecord[]>(LESSONS_PENDING) ?? []).filter((x) => x.ref !== p.ref));
  }
}
async function serverCourse(): Promise<CourseProgress> {
  await flushLessons();
  const { data, error } = await supabase().rpc("basics_progress");
  let p = deviceCourse();
  if (error || !data) return p;
  for (const [id, r] of Object.entries(data as Record<string, { correct: number | null; total: number | null; at: string }>)) {
    p = withLesson(p, id, { correct: r.correct ?? 0, total: r.total ?? 0 }, r.at);
  }
  saveDeviceCourse(p); // practice features read the device copy (beginner mode)
  return p;
}

// ── squads: shared stats + leaderboard rows ───────────────────────────────
let lastPublish = 0;
async function publishStats(userId: string, force = true) {
  if (!force && Date.now() - lastPublish < 90_000) return;
  lastPublish = Date.now();
  const snap = await squadSnapshot();
  const name = (read<Profile>(KEY_PROFILE)?.display_name ?? "").trim().split(/\s+/)[0]?.slice(0, 40) || "Learner";
  await supabase()
    .from("squad_member_stats")
    .upsert({ user_id: userId, name, level: snap.level, best_skill: snap.best_skill, minutes_today: snap.minutes_today, minutes_week: snap.minutes_week, streak: lastStreak?.current ?? snap.streak, stat_day: localDay(), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
}
function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
type StatRow = { user_id: string; name: string; level: number | null; best_skill: Skill | null; minutes_today: number; minutes_week: number; streak: number; stat_day: string; updated_at: string };
async function loadMySquad(userId: string): Promise<MySquad | null> {
  const db = supabase();
  const mine = await db.from("squad_members").select("squad_id").eq("user_id", userId).limit(1).maybeSingle();
  if (mine.error || !mine.data) return null;
  const sid = (mine.data as { squad_id: string }).squad_id;
  const [sq, mem] = await Promise.all([
    db.from("squads").select("id, name, invite_token, owner_id, max_members").eq("id", sid).maybeSingle(),
    db.from("squad_members").select("user_id, joined_at").eq("squad_id", sid),
  ]);
  if (sq.error || !sq.data || mem.error) return null;
  const ids = (mem.data as { user_id: string }[]).map((m) => m.user_id);
  const st = ids.length ? await db.from("squad_member_stats").select("user_id, name, level, best_skill, minutes_today, minutes_week, streak, stat_day, updated_at").in("user_id", ids) : { data: [] };
  const byId = new Map(((st.data ?? []) as StatRow[]).map((r) => [r.user_id, r]));
  const today = localDay();
  const row = sq.data as { id: string; name: string; invite_token: string; owner_id: string | null; max_members: number };
  // a row from an earlier day means 0 minutes today; weekly minutes reset on Monday
  const weekStart = (() => {
    const d = new Date();
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return localDay(d);
  })();
  const members: SquadMemberStat[] = ids.map((id) => {
    const r = byId.get(id);
    const sameDay = r?.stat_day === today;
    const sameWeek = !!r && r.stat_day >= weekStart;
    const minsToday = sameDay ? Number(r!.minutes_today) : 0;
    return {
      user_id: id,
      name: r?.name ?? "Learner",
      is_me: id === userId,
      is_owner: id === row.owner_id,
      level: r?.level != null ? Number(r.level) : null,
      best_skill: r?.best_skill ?? null,
      minutes_today: minsToday,
      minutes_week: sameWeek ? Number(r!.minutes_week) : 0,
      streak: r?.streak ?? 0,
      practised_today: minsToday >= 1,
      updated_at: r?.updated_at ?? null,
    };
  });
  return { id: row.id, name: row.name, token: row.invite_token, is_owner: row.owner_id === userId, max_members: row.max_members, members };
}


// ── practice results → admin console (scores only, never answers) ──────────
let lastLevelSync = 0;
async function syncLevels(force = false) {
  if (!force && Date.now() - lastLevelSync < 60_000) return;
  lastLevelSync = Date.now();
  const est = await mockSource.getLevelEstimates();
  if (!est.length) return;
  await supabase().rpc("learner_levels_sync", { p: est.slice(0, 4).map((e) => ({ skill: e.skill, nclc_mean: e.nclc_mean, nclc_sd: e.nclc_sd, p_at_target: e.p_at_target, source: e.source })) });
}
async function recordPracticeNow(p: PracticeRecord) {
  try {
    await supabase().rpc("practice_record", { p });
    await syncLevels(p.kind !== "practice");
  } catch {
    /* tracking never blocks practice */
  }
}
const kindFor = (context: string | null | undefined): PracticeRecord["kind"] => (context === "diagnostic" ? "diagnostic" : context === "mock" ? "exam" : "practice");
const secsBetween = (a?: string | null, b?: string | null) => (a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000)) : null);
/** Writing is scored in the background: wait (≤ 2 min) for the score, then record it. */
function recordWritingWhenScored(attemptId: string, base: Omit<PracticeRecord, "score">) {
  let tries = 0;
  const tick = async () => {
    tries++;
    const a = await mockSource.getAttempt(attemptId).catch(() => null);
    const score = a?.result?.overall ?? null;
    if (score != null || tries >= 12) return recordPracticeNow({ ...base, score });
    setTimeout(tick, 10_000);
  };
  setTimeout(tick, 8_000);
}
async function recordMockIfFinished(mockId: string | null | undefined) {
  if (!mockId) return;
  const m = await mockSource.getMock(mockId).catch(() => null);
  if (!m?.finished_at || !m.result) return;
  const vals = Object.values(m.result.per_skill).filter((v): v is number => typeof v === "number");
  const score = vals.length ? Math.round((vals.reduce((a, v) => a + v, 0) / vals.length) * 10) / 10 : null;
  await recordPracticeNow({ kind: "exam", module: "mock", exam: m.exam, score, duration_s: secsBetween(m.started_at, m.finished_at), ref: `mock:${m.id}` });
}

type ServerNote = { id: string; kind: string; title_en: string | null; title_fr: string | null; body_en: string | null; body_fr: string | null; href: string | null; sent_at: string; read_at: string | null };
const serverNote = (n: ServerNote): AppNotification => ({
  id: `s:${n.id}`, kind: "nudge", arm: null, bucket: null,
  title_en: n.title_en ?? "", title_fr: n.title_fr ?? n.title_en ?? "", body_en: n.body_en ?? "", body_fr: n.body_fr ?? n.body_en ?? "",
  href: n.href ?? "/app", sent_at: n.sent_at, opened_at: n.read_at, channel: "in_app", reward: null, rewarded_at: null, practised_after: null,
});

export const supabaseSource: DataSource = {
  ...mockSource,

  // ── Inbox: this device's messages + the learner's server messages (reminders sent by the team's engine) ──
  async listNotifications() {
    const local = await mockSource.listNotifications();
    const { data: r, error } = await supabase().rpc("my_notifications");
    if (error || !Array.isArray(r)) return local;
    return [...local, ...(r as ServerNote[]).map(serverNote)].sort((a, b) => Date.parse(b.sent_at) - Date.parse(a.sent_at));
  },
  async markNotificationOpened(id) {
    if (!id.startsWith("s:")) return mockSource.markNotificationOpened(id);
    await supabase().rpc("my_notification_read", { p_id: id.slice(2) });
    return null;
  },

  // ── Writing: AI scoring through the Model Gateway ───────────────────────
  async submitWriting(input) {
    const a = await mockSource.submitWriting(input);
    void aiScoreWriting(a.id, input);
    if (input.context !== "gold") {
      recordWritingWhenScored(a.id, { kind: kindFor(input.context), module: input.context === "diagnostic" ? "diagnostic" : "writing", skill: "writing", duration_s: Math.round(input.durationMs / 1000), ref: `w:${a.id}` });
      if (input.mockId) setTimeout(() => void recordMockIfFinished(input.mockId), 30_000);
    }
    return a;
  },

  async completeSpeaking(sessionId, opts) {
    const out = await mockSource.completeSpeaking(sessionId, opts);
    if (out.attempt) void aiScoreSpeaking(out.attempt.id, out.session);
    const ctx = out.attempt?.context ?? null;
    void recordPracticeNow({
      kind: kindFor(ctx), module: ctx === "diagnostic" ? "diagnostic" : "speaking", skill: "speaking",
      score: out.attempt?.speaking_result?.overall ?? null, duration_s: secsBetween(out.session.started_at, out.session.ended_at ?? new Date().toISOString()),
      completed: !out.session.abandoned, ref: `s:${out.session.id}`,
    });
    void recordMockIfFinished(out.attempt?.mock_id);
    return out;
  },

  async finishMcqSet(setId) {
    const set = await mockSource.finishMcqSet(setId);
    const mod = set.context === "diagnostic" ? "diagnostic" : set.mock_id ? "mock" : set.ghost_of ? "ghost" : set.skill;
    void recordPracticeNow({
      kind: kindFor(set.context), module: mod, skill: set.skill, score: set.result?.nclc ?? null, correct: set.result?.correct ?? null,
      total: set.result?.total ?? null, duration_s: secsBetween(set.started_at, set.finished_at), ref: `mcq:${set.id}`,
    });
    void recordMockIfFinished(set.mock_id);
    return set;
  },
  async submitArmour(drillId, input) {
    const r = await mockSource.submitArmour(drillId, input);
    void recordPracticeNow({ kind: "practice", module: "opinion", skill: input.input === "voice" ? "speaking" : "writing", score: r.nclc, duration_s: Math.round(input.durationMs / 1000), ref: `arm:${drillId}:${Date.now()}` });
    return r;
  },
  async reviewGenome(errorType, grade, seconds) {
    const r = await mockSource.reviewGenome(errorType, grade, seconds);
    void recordPracticeNow({ kind: "practice", module: "genome", skill: "writing", correct: grade === "again" ? 0 : 1, total: 1, duration_s: Math.round(seconds), ref: `gen:${errorType}:${Date.now()}` });
    return r;
  },
  async completeStoryTask(id, nodeId, result) {
    const r = await mockSource.completeStoryTask(id, nodeId, result);
    void recordPracticeNow({ kind: "practice", module: "story", score: result.score, completed: result.status === "done", ref: `story:${id}:${nodeId}` });
    return r;
  },
  async submitDuel(input) {
    const r = await mockSource.submitDuel(input);
    void recordPracticeNow({ kind: "practice", module: "duels", skill: input.input === "voice" ? "speaking" : "writing", duration_s: Math.round(input.durationMs / 1000), ref: `duel:${r.id}` });
    return r;
  },

  // ── Auth ────────────────────────────────────────────────────────────────
  async getSession() {
    return currentSession();
  },
  async sendEmailOtp(email, locale) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_email");
    // our own branded e-mail from hello@parle7.com; Supabase's mailer only if our route is unavailable
    try {
      const r = await fetch("/api/auth/email-code", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, locale }) });
      if (r.ok) {
        const j = (await r.json().catch(() => ({}))) as { length?: number };
        return j.length && j.length >= 6 && j.length <= 10 ? j.length : 8;
      }
      const j = (await r.json().catch(() => ({}))) as { error?: string; fallback?: boolean };
      if (j.error === "rate_limited") throw new Error("rate_limited");
      if (j.error === "invalid_email") throw new Error("invalid_email");
    } catch (e) {
      if (e instanceof Error && (e.message === "rate_limited" || e.message === "invalid_email")) throw e;
    }
    const { error } = await supabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: callbackUrl() } });
    if (error) fail(error, "invalid_email");
    return 8; // project setting: 8-digit e-mail codes
  },
  async verifyEmailOtp(email, code) {
    const { data, error } = await supabase().auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error || !data.user) fail(error, "invalid_code");
    const s = { userId: data.user.id, email: data.user.email ?? email };
    mirrorSession(s);
    return s;
  },
  async verifyEmailLink(tokenHash, type) {
    const { data, error } = await supabase().auth.verifyOtp({ token_hash: tokenHash, type });
    if (error || !data.user) fail(error, "invalid_code");
    const s = { userId: data.user.id, email: data.user.email ?? "" };
    mirrorSession(s);
    return s;
  },
  async signInWithProvider(provider) {
    // Google opens on the account last used here (no typing in a home-screen app, whose storage is separate from the browser);
    // "select_account" still lets the learner pick another one
    const hint = lastEmail();
    const { error } = await supabase().auth.signInWithOAuth({
      provider,
      options: { redirectTo: callbackUrl(), queryParams: { prompt: "select_account", ...(hint ? { login_hint: hint } : {}) } },
    });
    if (error) fail(error, "provider_unavailable");
    // the browser is now leaving for the provider; this promise intentionally never settles
    return new Promise<Session>(() => {});
  },
  async signOut() {
    await forgetBackup(); // a real sign-out also forgets the "stay signed in" backup
    await supabase().auth.signOut();
    mirrorSession(null);
  },

  // ── Profile + entitlement ───────────────────────────────────────────────
  async getMe() {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    const [p, e] = await Promise.all([
      supabase().from("profiles").select(PROFILE_COLS).eq("id", s.userId).maybeSingle(),
      supabase().from("entitlements").select("tier, expires_at, source, will_renew, product_id").eq("user_id", s.userId).maybeSingle(),
    ]);
    if (p.error) fail(p.error);
    if (!p.data) throw new Error("UNAUTHENTICATED"); // account deleted or profile not created yet
    const profile = { ...(p.data as unknown as Omit<Profile, "email">), email: s.email } as Profile;
    write(KEY_PROFILE, profile);
    // Paid access comes only from the server (Stripe webhooks → billing_entitlements → this summary row).
    const db = e.data as (Entitlement & { source?: string | null; will_renew?: boolean; product_id?: string | null }) | null;
    const live = !!db && db.tier !== "free" && (!db.expires_at || new Date(db.expires_at).getTime() > Date.now());
    const ent: Entitlement = live ? { tier: db!.tier, expires_at: db!.expires_at } : { tier: "free", expires_at: db?.expires_at ?? null };
    setRemoteEntitlement(live ? { tier: db!.tier, source: "stripe", expires_at: db!.expires_at, will_renew: !!db!.will_renew, product_id: null } : null);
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
    await forgetBackup();
    await supabase().auth.signOut();
    mirrorSession(null);
    return { ...local, hard_delete_by: data ? String(data) : local.hard_delete_by };
  },

  // ── Backend portal ──────────────────────────────────────────────────────
  // ── Billing (Stripe) ────────────────────────────────────────────────────
  async getBilling(): Promise<BillingState> {
    const { data, error } = await supabase().rpc("billing_me");
    if (error) fail(error);
    const b = { ...EMPTY_BILLING, ...(data as Partial<BillingState>), mode: "stripe" as const };
    setRemoteEntitlement(
      b.has_access ? { tier: b.plan === "pro" ? "pro" : "premium", source: "stripe", expires_at: b.access_until, will_renew: !!b.subscription && !b.subscription.cancel_at_period_end, product_id: null } : null,
    );
    return b;
  },
  async startCheckout(planId) {
    return billingCall<CheckoutStart>("/api/billing/checkout", { plan: planId, locale: read<Profile>(KEY_PROFILE)?.ui_locale === "fr" ? "fr" : "en" });
  },
  async openBillingPortal() {
    return billingCall<PortalStart>("/api/billing/portal", { locale: read<Profile>(KEY_PROFILE)?.ui_locale === "fr" ? "fr" : "en" });
  },
  async syncBilling() {
    await billingCall<unknown>("/api/billing/sync", {}).catch(() => {});
  },
  async confirmCheckout(sessionId) {
    return billingCall<CheckoutConfirmation>("/api/billing/confirm", { session_id: sessionId });
  },
  async tryFeature(feature): Promise<TrialResult> {
    const { data, error } = await supabase().rpc("feature_trial_take", { p_feature: feature });
    if (error) fail(error);
    return data as TrialResult;
  },
  // The old in-browser checkout must never grant access when a real backend is connected.
  async checkout() {
    throw new Error("use_stripe_checkout");
  },

  async getAiStatus() {
    const j = await gatewayStatus();
    return { configured: !!j.configured, provider: j.provider ?? null, models: j.models ?? [], speech: !!j.speech };
  },
  async submitShadow(input) {
    let acoustic: AcousticScore | null = null;
    if (input.audio) {
      const sentence = (await mockSource.listShadowSentences()).find((x) => x.id === input.sentenceId);
      if (sentence) acoustic = await scorePronunciation(input.audio, sentence.fr, input.wav ?? null);
    }
    // a recording nobody could score (no sound score, nothing recognised) must not be saved as 0%
    if (input.input === "voice" && !acoustic && !input.heard.trim()) throw new Error("unscored");
    const r = await mockSource.submitShadow({ ...input, audio: null, acoustic });
    void recordPracticeNow({ kind: "practice", module: "pronunciation", skill: "speaking", correct: Math.round(r.accuracy), total: 100, duration_s: Math.round(input.durationMs / 1000), ref: `sh:${r.id}` });
    return r;
  },
  // ── Invite-link squads + leaderboard ────────────────────────────────────
  async getMySquad() {
    const s = await currentSession();
    if (!s) return null;
    return loadMySquad(s.userId);
  },
  async createMySquad(name) {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    const { error } = await supabase().rpc("squad_create", { p_name: name });
    if (error) throw new Error(/premium_required/.test(error.message) ? "premium_required" : "squad_failed");
    await publishStats(s.userId);
    const sq = await loadMySquad(s.userId);
    if (!sq) throw new Error("squad_failed");
    return sq;
  },
  async getSquadInvite(token) {
    if (!/^[0-9a-f]{32}$/i.test(token)) return null;
    const { data, error } = await supabase().rpc("squad_invite_preview", { p_token: token });
    if (error) throw new Error("invite_failed");
    return (data as SquadInvitePreview | null) ?? null;
  },
  async joinSquadByToken(token) {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    const { error } = await supabase().rpc("squad_join", { p_token: token });
    if (error) throw new Error(/squad_full/.test(error.message) ? "squad_full" : /invite_not_found/.test(error.message) ? "invite_not_found" : "squad_failed");
    await publishStats(s.userId);
    const sq = await loadMySquad(s.userId);
    if (!sq) throw new Error("squad_failed");
    return sq;
  },
  async leaveMySquad() {
    const { error } = await supabase().rpc("squad_leave");
    if (error) throw new Error("squad_failed");
  },
  async resetSquadLink() {
    const s = await currentSession();
    if (!s) throw new Error("UNAUTHENTICATED");
    const { error } = await supabase().rpc("squad_reset_link");
    if (error) throw new Error("not_owner");
    const sq = await loadMySquad(s.userId);
    if (!sq) throw new Error("squad_failed");
    return sq;
  },
  async publishSquadStats() {
    const s = await currentSession();
    if (s) await publishStats(s.userId, false).catch(() => {}); // at most every 90 s
  },

  // ── Translate to English (5 free, unlimited with Premium; counted on the server) ──
  async getTranslateStatus() {
    const token = await accessToken();
    if (!token) throw new Error("UNAUTHENTICATED");
    const r = await fetch("/api/ai/translate", { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
    if (!r || !r.ok) return { premium: entitlement().tier !== "free", used: 0, limit: FREE_TRANSLATIONS };
    return (await r.json()) as TranslateStatus;
  },
  async translateToEnglish(parts) {
    const token = await accessToken();
    if (!token) throw new Error("UNAUTHENTICATED");
    const r = await fetch("/api/ai/translate", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ parts }) }).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { en?: string[]; error?: string; premium?: boolean; used?: number; limit?: number }) : {};
    if (r?.status === 402 || j.error === "translate_limit") throw new Error("translate_limit");
    if (!r || !r.ok || !Array.isArray(j.en)) throw new Error("translate_unavailable");
    return { en: j.en, status: { premium: !!j.premium, used: j.used ?? 0, limit: j.limit ?? FREE_TRANSLATIONS } };
  },

  // ── Daily streak + French from zero + reminders ─────────────────────────
  async getStreak() {
    return serverStreak();
  },
  async getVocabCards() {
    const device = deviceVocab();
    const { data, error } = await supabase().rpc("vocab_get");
    if (error || !data) return device;
    const merged = mergeVocab(data as VocabCards, device);
    saveDeviceVocab(merged);
    return merged;
  },
  async saveVocabSession(r) {
    const before = lastStreak ?? (await serverStreak());
    const out = await mockSource.saveVocabSession(r); // device copy (works offline)
    const rows = Object.entries(r.updates).map(([word_id, card]) => ({ word_id, card, due: card.due }));
    for (let i = 0; i < rows.length; i += 100) await supabase().rpc("vocab_sync", { p: rows.slice(i, i + 100) });
    const total = Math.max(0, Math.min(500, Math.round(r.total)));
    await recordPracticeNow({ kind: "practice", module: "vocab", correct: Math.max(0, Math.min(total, Math.round(r.correct))), total, duration_s: Math.max(1, Math.min(21600, Math.round(r.seconds))), ref: `vocab:${r.deckId ?? "review"}:${Date.now().toString(36)}` });
    return { xp: out.xp, before, streak: await serverStreak() };
  },
  async startMockSection(mockId, idx) {
    // full mock (Pro): the learner lands on the first questions right away; four AI batches (easy → hard, at the paper's
    // level) are written in the background and join the running section as each one arrives. If the learner catches up,
    // the next text comes from the bank, so nobody waits.
    const m = await mockSource.getMock(mockId);
    const s = m?.sections[idx];
    if (m && s && m.kind === "full" && s.status === "todo" && (s.skill === "listening" || s.skill === "reading") && !m.ai_items?.[s.skill]?.length && (await aiAvailable())) {
      const level = m.level ?? (await supabaseSource.getLearnerLevel().catch(() => null));
      const seed = Math.floor(Math.random() * 10_000);
      const skill = s.skill;
      const out = await mockSource.startMockSection(mockId, idx, { progressive: true });
      batchLevels(level).forEach((lv, i) => {
        void callAi<{ stimuli: Stimulus[]; items: McqItem[] }>("/api/ai/mock-items", { exam: m.exam, skill, level: lv, seed: seed + i * 7 }, 55_000).then((b) => {
          if (b && Array.isArray(b.items) && Array.isArray(b.stimuli) && b.items.length) attachMockAi(mockId, skill, b);
        });
      });
      return out;
    }
    return mockSource.startMockSection(mockId, idx);
  },
  async listPdfPacks() {
    const { data, error } = await supabase().from("pdf_packs").select("*").order("sort").order("created_at", { ascending: false });
    if (error) throw new Error("LOAD_FAILED");
    return (data ?? []) as PdfPack[];
  },
  async openPdfPack(id) {
    const { data: path, error } = await supabase().rpc("pdf_pack_open", { p_id: id });
    if (error || typeof path !== "string") throw new Error(/pro_required/.test(error?.message ?? "") ? "PRO_REQUIRED" : "NOT_FOUND");
    const { data, error: e2 } = await supabase().storage.from("pdf-packs").createSignedUrl(path, 300, { download: false });
    if (e2 || !data?.signedUrl) throw new Error("LINK_FAILED");
    return data.signedUrl;
  },
  async uploadPdfPack(file) {
    if (file.type !== "application/pdf" || file.size > 25 * 1024 * 1024) throw new Error("NOT_PDF");
    const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (String.fromCharCode(...head) !== "%PDF-") throw new Error("NOT_PDF");
    const slug = file.name.toLowerCase().replace(/\.pdf$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "pack";
    const path = `packs/${slug}-${Date.now().toString(36)}.pdf`;
    const { error } = await supabase().storage.from("pdf-packs").upload(path, file, { contentType: "application/pdf", upsert: false });
    if (error) throw new Error("UPLOAD_FAILED");
    return { path, size: file.size };
  },
  async savePdfPack(p) {
    const { data, error } = await supabase().rpc("admin_pdf_pack_save", { p });
    if (error || !data) throw new Error(/forbidden/.test(error?.message ?? "") ? "FORBIDDEN" : "SAVE_FAILED");
    return data as string;
  },
  async deletePdfPack(id) {
    const { data: path, error } = await supabase().rpc("admin_pdf_pack_delete", { p_id: id });
    if (error) throw new Error("DELETE_FAILED");
    if (typeof path === "string") await supabase().storage.from("pdf-packs").remove([path]);
  },
  async getReviewState() {
    const { data, error } = await supabase().rpc("review_state");
    if (error || !data) return mockSource.getReviewState();
    const d = data as Partial<ReviewState>;
    return { eligible: !!d.eligible, active_days: d.active_days ?? 0, reviewed: !!d.reviewed, rating: d.rating ?? null, comment: d.comment ?? null, dismissed: d.dismissed ?? 0, show: !!d.show, card: d.card ?? !!d.show }; // a database without migration 20261224000300 has no `card`
  },
  async submitReview({ rating, comment, source }) {
    const { error } = await supabase().rpc("review_submit", { p_rating: rating, p_comment: comment, p_source: source, p_platform: devicePlatform(), p_locale: read<Profile>(KEY_PROFILE)?.ui_locale ?? null });
    if (error) throw new Error(/rate_limited/.test(error.message) ? "RATE_LIMITED" : /validation/.test(error.message) ? "VALIDATION" : "SAVE_FAILED");
  },
  async dismissReview() {
    await supabase().rpc("review_dismiss");
  },
  async setStartMode(mode) {
    await mockSource.setStartMode(mode);
    await supabase().rpc("learner_start_mode_set", { p_mode: mode });
  },
  async getPracticeProfile() {
    await serverCourse().catch(() => null);
    return mockSource.getPracticeProfile();
  },
  async getCourseProgress() {
    return serverCourse();
  },
  async checkPronunciation({ sentence, audio, wav, signal }) {
    const main = audio ?? wav;
    return main ? checkPronunciation(main, sentence, wav, signal, true) : { ok: false, reason: "too_short" };
  },
  async getGuidedDone() {
    const s = await currentSession();
    if (!s) return deviceGuided();
    await flushLessons();
    const { data } = await supabase().from("practice_results").select("ref").eq("user_id", s.userId).eq("module", "speaking").like("ref", "guided:%").limit(500);
    if (data) saveDeviceGuided([...deviceGuided(), ...(data as { ref: string }[]).map((r) => r.ref.split(":")[1])]);
    return deviceGuided();
  },
  async completeGuided(id, seconds) {
    await mockSource.completeGuided(id, seconds); // device copy (works offline)
    const rec: PracticeRecord = { kind: "practice", module: "speaking", skill: "speaking", duration_s: Math.max(1, Math.min(21600, Math.round(seconds))), ref: `guided:${id}:${Date.now().toString(36)}` };
    if (!(await sendLesson(rec))) write(LESSONS_PENDING, [...(read<PracticeRecord[]>(LESSONS_PENDING) ?? []), rec].slice(-40));
  },
  async completeLesson(id, r) {
    const before = lastStreak ?? (await serverStreak());
    await mockSource.completeLesson(id, r); // device copy (works offline)
    const total = Math.max(0, Math.min(500, Math.round(r.total)));
    const rec: PracticeRecord = { kind: "practice", module: "basics", correct: Math.max(0, Math.min(total, Math.round(r.correct))), total, duration_s: Math.max(1, Math.min(21600, Math.round(r.seconds))), ref: `basics:${id}:${Date.now().toString(36)}` };
    if (!(await sendLesson(rec))) write(LESSONS_PENDING, [...(read<PracticeRecord[]>(LESSONS_PENDING) ?? []), rec].slice(-40));
    const [progress, streak] = await Promise.all([serverCourse(), serverStreak()]);
    return { progress, before, streak, xp: id === CHECKPOINT_ID ? 0 : xpFor(r.total ? r.correct / r.total : 0) };
  },
  async getReminderPrefs() {
    const { data, error } = await supabase().rpc("reminder_prefs_get");
    if (error || !data) return mockSource.getReminderPrefs();
    return data as ReminderPrefs;
  },
  async setReminderPrefs(p) {
    const { data, error } = await supabase().rpc("reminder_prefs_set", { p });
    if (error) throw new Error(error.code === "22023" ? "VALIDATION" : "SAVE_FAILED");
    return data as ReminderPrefs;
  },
  async enablePush() {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return "denied";
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const k = await fetch("/api/push/key").then((x) => (x.ok ? (x.json() as Promise<{ key: string }>) : null));
      if (!k?.key) return "error";
      const raw = Uint8Array.from(atob(k.key.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.key.length + 3) % 4)), (c) => c.charCodeAt(0));
      let sub = await reg.pushManager.getSubscription();
      if (sub) {
        const cur = sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
        if (!cur || cur.length !== raw.length || cur.some((b, i) => b !== raw[i])) {
          await sub.unsubscribe().catch(() => {});
          sub = null;
        }
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
      const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      if (!j.endpoint || !j.keys?.p256dh || !j.keys.auth) return "error";
      const { error } = await supabase().rpc("push_subscribe", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
      return error ? "error" : "granted";
    } catch {
      return "error";
    }
  },

  // ── creator referrals ──
  async referralInfo(slug) {
    const { data, error } = await supabase().rpc("referral_info", { p_slug: slug });
    if (error) return null;
    return (data ?? null) as { slug: string; offer: Offer | null } | null;
  },
  async referralAttach(slug, source) {
    const { data, error } = await supabase().rpc("referral_attach", { p_slug: slug, p_source: source });
    if (error) throw new Error(error.message);
    return (data ?? null) as { slug: string; offer: Offer | null } | null;
  },
  async creatorPortal(key) {
    const r = await fetch("/api/creator/portal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("unavailable");
    return (await r.json()) as CreatorPortal;
  },
  async myLoyaltyOffer() {
    const { data, error } = await supabase().rpc("my_loyalty_offer");
    if (error) return null;
    return (data ?? null) as LoyaltyOffer | null;
  },
  async loyaltyOfferSeen() {
    await supabase().rpc("my_loyalty_offer_seen");
  },
  async myReferralOffer() {
    const { data, error } = await supabase().rpc("referral_my_offer");
    if (error) return null;
    return (data ?? null) as Offer | null;
  },

  // ── Soya AI (the French tutor) ──
  async soyaStatus() {
    const r = await fetch("/api/soya/status").catch(() => null);
    const j = r && r.ok ? ((await r.json().catch(() => null)) as { enabled?: boolean } | null) : null;
    return { enabled: !!j?.enabled };
  },
  async soyaConversations() {
    const { data, error } = await supabase().from("soya_conversations").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(50);
    if (error) throw new Error("LOAD_FAILED");
    return (data ?? []) as SoyaConversation[];
  },
  async soyaMessages(conversationId) {
    const { data, error } = await supabase().from("soya_messages").select("id, role, content, created_at").eq("conversation_id", conversationId).order("id").limit(200);
    if (error) throw new Error("LOAD_FAILED");
    return (data ?? []).map((m) => ({ ...m, id: String(m.id) })) as SoyaMessage[];
  },
  async soyaSend({ conversationId, text, regenerate }) {
    const token = await accessToken();
    if (!token) throw new Error("unauthenticated");
    // what the app already knows, so Soya never asks again (validated again on the server)
    const profile = read<Profile>(KEY_PROFILE);
    const goal = read<Goal>(KEY_GOAL);
    const nclc = await supabaseSource.getLearnerLevel().catch(() => null);
    // never the learner's name or e-mail (Privacy policy: the AI provider gets only what the task needs)
    const context = { firstName: null, nclc, exam: goal?.exam ?? null, l1: profile?.l1 ?? null };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 58_000);
    try {
      const r = await fetch("/api/soya/chat", {
        method: "POST",
        signal: ctl.signal,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ conversationId, text, regenerate: !!regenerate, context }),
      });
      const j = (await r.json().catch(() => null)) as { conversationId?: string; reply?: string; messageId?: number | string; error?: string } | null;
      if (!r.ok || !j?.reply || !j.conversationId) {
        const e = new Error(j?.error ?? (r.status === 429 ? "daily_limit" : "ai_failed")) as Error & { conversationId?: string };
        e.conversationId = j?.conversationId;
        throw e;
      }
      return { conversationId: j.conversationId, reply: j.reply, messageId: String(j.messageId ?? "") };
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") throw new Error("ai_busy");
      if (e instanceof TypeError) throw new Error("offline");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  },
  async soyaDelete(conversationId) {
    const { error } = await supabase().from("soya_conversations").delete().eq("id", conversationId);
    if (error) throw new Error("DELETE_FAILED");
  },
  async soyaGetPrefs() {
    const { data } = await supabase().from("soya_user_preferences").select("french_level, preferred_explanation_language, exam_target").maybeSingle();
    return (data as SoyaPrefsRow | null) ?? { french_level: null, preferred_explanation_language: "hinglish", exam_target: null };
  },
  async soyaSetPrefs(p) {
    const s = await currentSession();
    if (!s) throw new Error("unauthenticated");
    const { error } = await supabase().from("soya_user_preferences").upsert({ user_id: s.userId, ...p, updated_at: new Date().toISOString() });
    if (error) throw new Error("SAVE_FAILED");
  },
  async transcribeSpeech(recording, purpose) {
    const token = await accessToken();
    if (!token) return null;
    // the recorder already gives a 16 kHz WAV; other recordings are converted here
    const wav = recording.type === "audio/wav" ? recording : await import("@/lib/speaking/wav").then((m) => m.toWav16k(recording)).catch(() => null);
    if (!wav || wav.size > 4_000_000) return null;
    const form = new FormData();
    form.append("audio", wav, "answer.wav");
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 22_000);
    try {
      const r = await fetch("/api/speech/transcribe", { method: "POST", headers: { authorization: `Bearer ${token}`, ...(purpose ? { "x-p7-purpose": purpose } : {}) }, body: form, signal: ctl.signal });
      if (!r.ok) return null;
      const j = (await r.json().catch(() => null)) as { text?: string } | null;
      return j?.text?.trim() || null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  },
  async examinerClipUrls(sentences, gender, cast, set) {
    const token = await accessToken();
    if (!token || !sentences.length) return null;
    const r = await fetch("/api/tts/clip", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ ready: sentences, gender, cast, set }) }).catch(() => null);
    const j = r && r.ok ? ((await r.json().catch(() => null)) as { urls?: (string | null)[]; set?: string } | null) : null;
    return j?.urls?.length === sentences.length ? { urls: j.urls, set: j.set === "cast" ? "cast" : "shared" } : null;
  },
  async naturalClip(stim) {
    const lines = (stim.lines?.length ? stim.lines : [{ speaker: "", gender: "f" as const, text: stim.text }]).map((l) => ({ speaker: l.speaker ?? "", gender: l.gender ?? "f", text: l.text }));
    const k = `${stim.accent ?? "qc"}|${stim.delivery ?? ""}|${stim.voice_set === "cast" ? stim.cast : ""}|${JSON.stringify(lines)}`;
    let job = clipCache.get(k);
    if (!job) {
      job = (async () => {
        const token = await accessToken();
        if (!token) return null;
        const r = await fetch("/api/tts/clip", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ lines, accent: stim.accent ?? "qc", ...(stim.delivery ? { delivery: stim.delivery, fast: stim.live === true, cast: stim.cast, set: stim.voice_set } : {}) }) }).catch(() => null);
        const j = r && r.ok ? ((await r.json().catch(() => null)) as { url?: string } | null) : null;
        if (!j?.url) return null;
        const a = await fetch(j.url).catch(() => null);
        if (!a || !a.ok) return null;
        const b = await a.blob();
        return b.size > 1000 ? b : null;
      })();
      clipCache.set(k, job);
      // a failure may be temporary (busy model): forget it so the next visit tries again
      job.then((b) => !b && clipCache.delete(k)).catch(() => clipCache.delete(k));
    }
    return job.catch(() => null);
  },
  async sendTestPush(locale) {
    const token = await accessToken();
    if (!token) return "error";
    const r = await fetch("/api/push/test", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ locale }) }).catch(() => null);
    if (!r) return "error";
    if (r.status === 429) return "too_soon";
    if (!r.ok) return "error";
    const j = (await r.json().catch(() => null)) as { sent?: number; devices?: number } | null;
    if (!j?.devices) return "no_device";
    return j.sent ? "sent" : "error";
  },

  // ── Admin Control Center tracking (server clamps and validates everything) ──
  async trackActivity(module, seconds) {
    await supabase().rpc("activity_beat", { p_module: module, p_seconds: Math.round(seconds) });
  },
  async recordPractice(p) {
    await recordPracticeNow(p);
  },
  async leaderboard(period) {
    const { data: r, error } = await supabase().rpc("leaderboard_global", { p_period: period });
    if (error || !r) throw new Error("LEADERBOARD_UNAVAILABLE");
    return r as import("./source").GlobalBoard;
  },
  async leaderboardHide(hidden) {
    const { error } = await supabase().rpc("leaderboard_set_hidden", { p_hidden: hidden });
    if (error) throw new Error("SAVE_FAILED");
  },
  async instructorsList() {
    const { data: r, error } = await supabase().rpc("instructors_list");
    if (error || !r) throw new Error("INSTRUCTORS_UNAVAILABLE"); // each screen decides what to show then
    return r as import("@/lib/instructors/shared").InstructorsList;
  },
  async instructorGet(slug) {
    const { data: r, error } = await supabase().rpc("instructor_get", { p_slug: slug });
    if (error) throw new Error("INSTRUCTOR_UNAVAILABLE");
    if (!r) return null;
    // free demo calls: the open times are worked out here from the instructor's weekly hours and what is already taken
    const { busy, ...p } = r as import("@/lib/instructors/shared").InstructorProfile & { busy?: { starts_at: string; minutes: number }[] };
    if (busy && p.hours?.length && !isAdvisor(p)) p.demo_slots = openSlots(p.hours, p.timezone, busy);
    return p;
  },
  async instructorInterest() {
    const { error } = await supabase().rpc("instructor_interest_add");
    if (error) throw new Error("SAVE_FAILED");
  },
  async instructorConnect(instructorId, body) {
    const { data: r, error } = await supabase().rpc("instructor_connect", { p_instructor: instructorId, p_body: body });
    if (error) throw new Error(instrErr(error.message));
    return r as { thread: string; message: { reasons?: string[] } };
  },
  async learnerThreads() {
    const { data: r, error } = await supabase().rpc("learner_threads");
    if (error) throw new Error("THREADS_UNAVAILABLE");
    return (r ?? []) as import("@/lib/instructors/shared").LearnerThreadSummary[];
  },
  async learnerThread(threadId, after = 0) {
    const { data: r, error } = await supabase().rpc("learner_thread", { p_thread: threadId, p_after: after });
    if (error || !r) throw new Error(instrErr(error?.message ?? "not_found"));
    return r as import("@/lib/instructors/shared").LearnerThread;
  },
  async learnerThreadSend(threadId, body) {
    const { data: r, error } = await supabase().rpc("learner_thread_send", { p_thread: threadId, p_body: body });
    if (error) throw new Error(instrErr(error.message));
    return (r ?? {}) as { reasons?: string[] };
  },
  async learnerThreadTyping(threadId, typing) {
    const { data: r, error } = await supabase().rpc("learner_thread_typing", { p_thread: threadId, p_typing: typing });
    return !error && r === true;
  },
  instructorBookDemo: (instructorId, startsAt) => instructorPay<{ thread: string }>({ op: "demo", instructor: instructorId, starts_at: startsAt }),
  instructorBuy: (instructorId, s) => instructorPay<{ url: string }>({ op: "buy", instructor: instructorId, ...s }),
  instructorBuyDone: (checkout) => instructorPay<{ thread: string }>({ op: "confirm", checkout }),
  async instructorOrderStop(orderId) {
    await instructorPay({ op: "stop", order: orderId });
  },
  async instructorSessionAct(sessionId, action, detail) {
    if (action !== "pay") return void (await instructorPay({ op: "act", session: sessionId, action, detail }));
    window.location.assign((await instructorPay<{ url: string }>({ op: "session", session: sessionId })).url);
    await new Promise(() => {}); // the card page is opening
  },
  async instructorReview(instructorId, rating, body) {
    const { error } = await supabase().rpc("instructor_review_save", { p_instructor: instructorId, p_rating: rating, p_body: body });
    if (error) throw new Error(instrErr(error.message));
  },
  async engageCheck(module) {
    const { data: r, error } = await supabase().rpc("engage_check", { p_feature: module });
    if (error || !r) return { state: "ok" } as const; // engine unavailable → never block practice
    return r as import("./source").EngageCheck;
  },
  async engageSeen(kind, module) {
    await supabase().rpc("engage_seen", { p_kind: kind, p_feature: module });
  },
  async cancelAskState() {
    const { data: r, error } = await supabase().rpc("cancel_ask_state");
    if (error || !r) return { ask: false };
    return r as { ask: boolean; answered?: boolean; ends_at?: string };
  },
  async cancelAskDismiss() {
    await supabase().rpc("cancel_ask_dismiss");
  },
  async cancelFeedback(reason, details) {
    const { error } = await supabase().rpc("cancel_feedback_submit", { p_reason: reason, p_details: details });
    if (error) throw new Error(error.message.includes("rate_limited") ? "RATE_LIMITED" : "SAVE_FAILED");
  },
  async devicePing(d, key, model) {
    await supabase().rpc("device_ping", { p_key: key, p_os: d.os, p_browser: d.browser, p_form: d.form, p_method: d.method, p_version: d.safari, p_installed: d.installed, p_model: model ?? null });
  },
  async appOpened(via) {
    await supabase().rpc("app_open", { p_via: via });
    if (via === "sign_in") {
      // "New sign-in" e-mail (server dedupes: at most one per 10 minutes)
      const token = await accessToken();
      if (token) await fetch("/api/email/sign-in", { method: "POST", headers: { authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {});
    }
  },
  async getAccountState() {
    const { data, error } = await supabase().rpc("account_state");
    if (error) return { blocked: false };
    return data as AccountState;
  },
  admin: supabaseAdmin,

  async getBackendStatus(): Promise<BackendStatus> {
    const ref = projectRef();
    const { data, error } = await supabase().rpc("infra_report");
    if (error) return { connected: true, project_ref: ref, report: null, error: error.code === "42501" ? "forbidden" : error.message };
    return { connected: true, project_ref: ref, report: data as BackendStatus["report"] };
  },
};

// The examiner listens: a fast AI reads the learner's last answer and tells the engine what it meant (which fact was asked,
// what is already answered, how to react). The engine still speaks prepared, recorded lines, so the voice stays instant.
// Late or unavailable → the engine's own rules decide (24 Dec; the older AI rephrasing echoed learners and was slow).
if (typeof window !== "undefined" && supabaseEnabled && process.env.NEXT_PUBLIC_DATA_SOURCE !== "mock") {
  setExaminerListener((c) => callAi<ExaminerInsight>("/api/ai/examiner", c, 3500));
}

// keep the mock mirror in step with token refreshes / sign-outs in other tabs
if (typeof window !== "undefined") {
  try {
    supabase().auth.onAuthStateChange((event, session) => {
      const u = session?.user;
      mirrorSession(u ? { userId: u.id, email: u.email ?? "" } : null);
      if (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION")) {
        // outside the auth lock: never call Supabase from inside this callback
        setTimeout(() => keepBackup(session.access_token, session.refresh_token), 0);
      }
    });
  } catch {}
}

/** Database error → stable marketplace code. */
/** Paying an instructor, and everything that can give money back, goes through our server (Stripe, then the database). */
async function instructorPay<T = { ok: true }>(body: Record<string, unknown>): Promise<T> {
  const { data: s } = await supabase().auth.getSession();
  if (!s.session) throw new Error("unauthenticated");
  const r = await fetch("/api/instructors/pay", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${s.session.access_token}` },
    body: JSON.stringify({ ...body, locale: document.documentElement.lang.slice(0, 2) }),
  });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || "failed");
  return j;
}

function instrErr(message: string): string {
  const m = (message ?? "").toLowerCase();
  for (const k of ["not_available", "rate_limited", "closed", "empty", "too_long", "not_found", "no_session", "forbidden", "validation"]) if (m.includes(k)) return k;
  return "failed";
}
