import type { AgentName, AgentRun, AgentRunStatus, DlqMessage, DrawEvent, Entitlement, Goal, Profile, QueueName, QueueStat } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { read, uuid, wait, write } from "./store";
import { writingMock } from "./mock-writing";
import { deleteAllClips, speakingMock } from "./mock-speaking";
import { entitlement, planMock } from "./mock-plan";
import { basicsMock } from "./mock-basics";
import { guidedMock } from "./mock-guided";
import { soyaMock } from "./mock-soya";
import { vocabMock } from "./mock-vocab";
import { pdfMock } from "./mock-pdfs";
import { mcqMock } from "./mock-mcq";
import { onDrawCreated, socialMock } from "./mock-social";
import { storyMock } from "./mock-story";
import { trustMock } from "./mock-trust";
import { b2bMock } from "./mock-b2b";
import { arenaMock } from "./mock-arena";
import { opsMock } from "./mock-ops";
import { communityMock } from "./mock-community";
import { previewAdmin } from "./admin-preview";

const KEY_SESSION = "n7.mock.session";
const KEY_PROFILE = "n7.mock.profile";
const KEY_GOAL = "n7.mock.goal";
const KEY_DRAWS = "n7.mock.draws";
const KEY_LEADS = "n7.mock.leads";
const KEY_EVENTS = "n7.mock.events";

// Sample rows so the screens have something to show. Clearly labelled "sample" in the UI;
// real cut-offs are entered by staff in /admin/draws.
const SAMPLE_DRAWS: DrawEvent[] = [
  { id: "d1", draw_date: "2026-10-28", category: "French-language proficiency", invitations: 3000, crs_cutoff: 412, source_url: null, created_at: "2026-10-28T18:00:00Z" },
  { id: "d2", draw_date: "2026-09-30", category: "French-language proficiency", invitations: 2500, crs_cutoff: 428, source_url: null, created_at: "2026-09-30T18:00:00Z" },
  { id: "d3", draw_date: "2026-08-19", category: "French-language proficiency", invitations: 2000, crs_cutoff: 446, source_url: null, created_at: "2026-08-19T18:00:00Z" },
  { id: "d4", draw_date: "2026-07-08", category: "French-language proficiency", invitations: 1800, crs_cutoff: 439, source_url: null, created_at: "2026-07-08T18:00:00Z" },
];
function draws(): DrawEvent[] {
  return read<DrawEvent[]>(KEY_DRAWS) ?? SAMPLE_DRAWS;
}
function sortDraws(d: DrawEvent[]) {
  return [...d].sort((a, b) => b.draw_date.localeCompare(a.draw_date));
}

function newProfile(s: Session): Profile {
  return {
    id: s.userId,
    email: s.email,
    display_name: s.email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    role: "learner",
    ui_locale: "en",
    l1: null,
    country: "CA",
    province: null,
    timezone: "America/Toronto",
    birth_year: null,
    consent_voice: false,
    consent_research: false,
    consent_marketing: false,
    audio_retention_days: 90,
    ai_budget_cents: 50,
    created_at: new Date().toISOString(),
  };
}

/** Same email → same user id (like Supabase Auth); first sign-in creates the profile (signup trigger). */
function startSession(email: string): Session {
  const existing = read<Profile>(KEY_PROFILE);
  const s: Session = { userId: existing && existing.email === email ? existing.id : uuid(), email };
  write(KEY_SESSION, s);
  if (!existing || existing.email !== email) write(KEY_PROFILE, newProfile(s));
  return s;
}

// ── deterministic pseudo-random so the admin tables look stable ──
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const AGENTS: { agent: AgentName; tier: "fast" | "standard" | "frontier" }[] = [
  { agent: "grader", tier: "frontier" },
  { agent: "judge", tier: "frontier" },
  { agent: "coach", tier: "standard" },
  { agent: "examiner", tier: "standard" },
  { agent: "orchestrator", tier: "fast" },
  { agent: "planner", tier: "fast" },
  { agent: "strategist", tier: "fast" },
  { agent: "content_studio", tier: "frontier" },
  { agent: "motivation", tier: "fast" },
  { agent: "moderator", tier: "fast" },
];
const MODELS = {
  fast: [{ provider: "anthropic", model: "claude-haiku-5-5" }],
  standard: [{ provider: "anthropic", model: "claude-sonnet-5-5" }],
  frontier: [
    { provider: "anthropic", model: "claude-opus-5-5" },
    { provider: "openai", model: "frontier-b" },
    { provider: "google", model: "frontier-c" },
  ],
};

let cachedRuns: AgentRun[] | null = null;
function seedRuns(): AgentRun[] {
  if (cachedRuns) return cachedRuns;
  const r = rng(7);
  const now = Date.now();
  const runs: AgentRun[] = [];
  for (let i = 0; i < 240; i++) {
    const a = AGENTS[Math.floor(r() * AGENTS.length)];
    const m = MODELS[a.tier][Math.floor(r() * MODELS[a.tier].length)];
    const roll = r();
    const status: AgentRunStatus =
      roll < 0.84 ? "ok" : roll < 0.9 ? "retried" : roll < 0.93 ? "fallback" : roll < 0.95 ? "timeout" : roll < 0.97 ? "invalid_output" : roll < 0.99 ? "error" : "over_budget";
    const tin = Math.floor((a.tier === "frontier" ? 2400 : a.tier === "standard" ? 1400 : 500) * (0.6 + r()));
    const tout = Math.floor((a.tier === "frontier" ? 700 : a.tier === "standard" ? 450 : 90) * (0.5 + r()));
    const rate = a.tier === "frontier" ? 0.0015 : a.tier === "standard" ? 0.0006 : 0.0001;
    runs.push({
      id: 98000 - i,
      user_id: r() < 0.9 ? uuid().slice(0, 8) : null,
      agent: a.agent,
      prompt_version: `v${1 + Math.floor(r() * 3)}`,
      provider: m.provider,
      model: m.model,
      input_hash: Math.floor(r() * 1e12).toString(16).padStart(10, "0"),
      tokens_in: tin,
      tokens_out: tout,
      cost_cents: +((tin + tout * 4) * rate * 0.1).toFixed(4),
      latency_ms: Math.floor((a.tier === "frontier" ? 9000 : a.tier === "standard" ? 3200 : 700) * (0.4 + r() * 1.3)),
      status,
      error:
        status === "ok"
          ? null
          : status === "retried"
            ? "ZodError: criteria[2].nclc expected number ≤ 12 — repaired on retry"
            : status === "fallback"
              ? "503 from primary provider — routed to next entry"
              : status === "timeout"
                ? "Timed out after tier budget"
                : status === "invalid_output"
                  ? "AIOutputInvalid after 1 repair attempt"
                  : status === "over_budget"
                    ? "Daily ai_budget_cents exceeded — non-critical call refused"
                    : "Provider error 500",
      created_at: new Date(now - i * 1000 * 60 * (2 + r() * 9)).toISOString(),
    });
  }
  cachedRuns = runs;
  return runs;
}

const queueState: Record<QueueName, QueueStat> = {
  score_writing: { name: "score_writing", depth: 4, in_flight: 2, dlq_depth: 1, oldest_age_sec: 18, processed_24h: 1284, failed_24h: 3, avg_ms: 21400 },
  score_speaking: { name: "score_speaking", depth: 7, in_flight: 3, dlq_depth: 2, oldest_age_sec: 41, processed_24h: 902, failed_24h: 5, avg_ms: 26800 },
  plan_refresh: { name: "plan_refresh", depth: 0, in_flight: 0, dlq_depth: 0, oldest_age_sec: 0, processed_24h: 2210, failed_24h: 0, avg_ms: 1900 },
  content_generate: { name: "content_generate", depth: 12, in_flight: 1, dlq_depth: 0, oldest_age_sec: 320, processed_24h: 140, failed_24h: 1, avg_ms: 38200 },
  notify: { name: "notify", depth: 0, in_flight: 0, dlq_depth: 0, oldest_age_sec: 0, processed_24h: 3105, failed_24h: 0, avg_ms: 420 },
  calibrate: { name: "calibrate", depth: 0, in_flight: 0, dlq_depth: 0, oldest_age_sec: 0, processed_24h: 1, failed_24h: 0, avg_ms: 64000 },
  media: { name: "media", depth: 1, in_flight: 0, dlq_depth: 0, oldest_age_sec: 6, processed_24h: 77, failed_24h: 0, avg_ms: 5200 },
};

const dlq: DlqMessage[] = [
  { msg_id: 5512, queue: "score_writing", attempts: 3, enqueued_at: new Date(Date.now() - 3600e3).toISOString(), last_error: "AIOutputInvalid: judge.criteria missing 'coherence'", payload: { attemptId: "a3f1…e2", blueprint: "TEF_EE_B" } },
  { msg_id: 7820, queue: "score_speaking", attempts: 3, enqueued_at: new Date(Date.now() - 5400e3).toISOString(), last_error: "STT timeout (fr-CA) after 3 retries", payload: { attemptId: "9bc0…41", blueprint: "TCF_EO_T3" } },
  { msg_id: 7826, queue: "score_speaking", attempts: 3, enqueued_at: new Date(Date.now() - 1900e3).toISOString(), last_error: "Storage object not found: audio/…/4.m4a", payload: { attemptId: "1d77…0a", blueprint: "TEF_EO_A" } },
];

export const mockSource: DataSource = {
  ...writingMock,
  ...speakingMock,
  ...planMock,
  ...basicsMock,
  ...guidedMock,
  ...soyaMock,
  // the browser preview has no creators: links show no offer
  referralInfo: async () => null,
  referralAttach: async () => null,
  myReferralOffer: async () => null,
  myLoyaltyOffer: async () => null,
  loyaltyOfferSeen: async () => {},
  creatorPortal: async () => null,
  ...vocabMock,
  ...pdfMock,
  ...mcqMock,
  ...socialMock,
  ...storyMock,
  ...trustMock,
  ...b2bMock,
  ...arenaMock,
  ...communityMock,
  // admin tracking is a no-op in the browser preview (no server to report to)
  async trackActivity() {},
  async recordPractice() {},
  async appOpened() {},
  async devicePing() {},
  async engageCheck() {
    return { state: "ok" } as const;
  },
  async engageSeen() {},
  async leaderboard(period) {
    // preview: only the learner on this device (the real board is on the server)
    return { period, total: 1, hidden: false, me: { rank: 1, minutes: 42, sessions: 6, streak: 2 }, rows: [{ rank: 1, name: "You", minutes: 42, sessions: 6, streak: 2, me: true }] };
  },
  async leaderboardHide() {},
  // instructor marketplace: the browser preview has no instructors (the page shows "launching soon")
  async instructorsList() {
    return { live: [], interested: false, unread: 0 };
  },
  async instructorGet() {
    return null;
  },
  async instructorInterest() {},
  async instructorConnect() {
    throw new Error("not_available");
  },
  async learnerThreads() {
    return [];
  },
  async learnerThread() {
    throw new Error("not_found");
  },
  async learnerThreadSend() {
    throw new Error("not_found");
  },
  async learnerThreadTyping() {
    return false;
  },
  async instructorReview() {
    throw new Error("no_session");
  },
  async instructorBookDemo() {
    throw new Error("not_available");
  },
  async instructorSessionAct() {
    throw new Error("not_available");
  },
  async cancelAskState() {
    return { ask: false };
  },
  async cancelAskDismiss() {},
  async cancelFeedback() {},
  async getAccountState() {
    return read<{ blocked: boolean; kind?: "suspension" | "deactivation"; ends_at?: string | null; reason?: string | null }>("n7.mock.accountState") ?? { blocked: false };
  },
  admin: previewAdmin,
  ...opsMock,
  // mock sections are scored attempts: advance pending scoring before reading the mock
  async getMock(id: string) {
    await writingMock.getLevelEstimates();
    return mcqMock.getMock(id);
  },
  async listMocks() {
    await writingMock.getLevelEstimates();
    return mcqMock.listMocks();
  },
  async getAiStatus() {
    return { configured: false, provider: null, models: [], speech: false };
  },
  async getBackendStatus() {
    await wait(200);
    return { connected: false, project_ref: null, report: null };
  },
  async getSession() {
    await wait(120);
    return read<Session>(KEY_SESSION);
  },
  async sendEmailOtp(email) {
    await wait(900);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_email");
    return 6;
  },
  async verifyEmailOtp(email, code) {
    await wait(800);
    if (!/^\d{6,8}$/.test(code)) throw new Error("invalid_code");
    return startSession(email);
  },
  async verifyEmailLink() {
    await wait(300);
    return startSession("demo.learner@gmail.com");
  },
  async signInWithProvider() {
    await wait(1100);
    return startSession("demo.learner@gmail.com");
  },
  async signOut() {
    await wait(200);
    try {
      localStorage.removeItem(KEY_SESSION);
    } catch {}
  },
  async getMe() {
    await wait(250);
    const s = read<Session>(KEY_SESSION);
    if (!s) throw new Error("UNAUTHENTICATED");
    let p = read<Profile>(KEY_PROFILE);
    if (!p) {
      p = newProfile(s);
      write(KEY_PROFILE, p);
    }
    const e = entitlement();
    return { profile: p, entitlement: { tier: e.tier, expires_at: e.expires_at } satisfies Entitlement };
  },
  async updateMe(patch) {
    await wait(450);
    const p = read<Profile>(KEY_PROFILE);
    if (!p) throw new Error("UNAUTHENTICATED");
    const next = { ...p, ...patch };
    write(KEY_PROFILE, next);
    return next;
  },
  async deleteMyAudio() {
    await wait(500);
    await deleteAllClips();
  },
  async getActiveGoal() {
    await wait(150);
    const s = read<Session>(KEY_SESSION);
    const g = read<Goal>(KEY_GOAL);
    return s && g && g.user_id === s.userId && g.is_active ? g : null;
  },
  async createGoal(input) {
    await wait(500);
    const s = read<Session>(KEY_SESSION);
    if (!s) throw new Error("UNAUTHENTICATED");
    // one active goal per user (unique index one_active_goal)
    const g: Goal = { ...input, id: uuid(), user_id: s.userId, is_active: true, created_at: new Date().toISOString() };
    write(KEY_GOAL, g);
    return g;
  },
  async updateGoal(id, patch) {
    await wait(350);
    const g = read<Goal>(KEY_GOAL);
    if (!g || g.id !== id) throw new Error("NOT_FOUND");
    const next = { ...g, ...patch };
    write(KEY_GOAL, next);
    return next;
  },
  async listDraws() {
    await wait(150);
    return sortDraws(draws());
  },
  async createDraw(input) {
    await wait(300);
    const d: DrawEvent = { ...input, id: uuid(), created_at: new Date().toISOString() };
    write(KEY_DRAWS, sortDraws([...draws(), d]));
    // draw_created → Draw-Day event for eligible Express Entry learners (in-app banner + permitted push)
    onDrawCreated(d);
    return d;
  },
  async updateDraw(id, patch) {
    await wait(300);
    const list = draws();
    const i = list.findIndex((d) => d.id === id);
    if (i < 0) throw new Error("NOT_FOUND");
    list[i] = { ...list[i], ...patch };
    write(KEY_DRAWS, sortDraws(list));
    return list[i];
  },
  async deleteDraw(id) {
    await wait(250);
    write(KEY_DRAWS, draws().filter((d) => d.id !== id));
  },
  async createLead(input) {
    await wait(700);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) throw new Error("invalid_email");
    const leads = read<unknown[]>(KEY_LEADS) ?? [];
    write(KEY_LEADS, [...leads, { ...input, created_at: new Date().toISOString() }]);
  },
  track(event) {
    const list = read<unknown[]>(KEY_EVENTS) ?? [];
    write(KEY_EVENTS, [...list.slice(-199), { ...event, at: new Date().toISOString() }]);
  },
  async listAgentRuns(filter) {
    await wait(300);
    const q = filter.search?.trim().toLowerCase();
    return seedRuns().filter(
      (r) =>
        (!filter.agent || filter.agent === "all" || r.agent === filter.agent) &&
        (!filter.status || filter.status === "all" || r.status === filter.status) &&
        (!q || r.model.includes(q) || r.input_hash.includes(q) || String(r.id).includes(q) || (r.user_id ?? "").includes(q)),
    );
  },
  async listQueues() {
    await wait(200);
    // jitter so the live view breathes
    return Object.values(queueState).map((s) => {
      const d = Math.max(0, s.depth + Math.round((Math.random() - 0.5) * 3));
      return { ...s, depth: d, in_flight: Math.min(d, s.in_flight), dlq_depth: dlq.filter((m) => m.queue === s.name).length };
    });
  },
  async listDlq(queue) {
    await wait(200);
    return dlq.filter((m) => m.queue === queue);
  },
  async retryDlq(queue, ids) {
    await wait(700);
    for (const id of ids) {
      const i = dlq.findIndex((m) => m.msg_id === id && m.queue === queue);
      if (i >= 0) dlq.splice(i, 1);
    }
    queueState[queue].depth += ids.length;
  },
  async setDemoRole(role) {
    const p = read<Profile>(KEY_PROFILE);
    if (p) write(KEY_PROFILE, { ...p, role });
  },
};
