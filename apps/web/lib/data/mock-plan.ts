/**
 * Mock of the M5 surface: plans & missions (Planner A5 + plan_refresh), Orchestrator state, effort
 * ledger + Streak, Repeat mistakes (FSRS), BKT skill states, level history, Opinion practice and
 * billing / entitlements (RevenueCat + Stripe → `entitlements`, simulated).
 * TODO(supabase): /api/v1/plan/*, /genome/*, /streak/*, /entitlements + webhooks.
 */
import type { BillingState, TrialResult } from "@/lib/billing/types";
import { FREE_TRY_MINUTES, isFree, isProOnly, type Feature } from "@/lib/billing/features";
import { isPlanId, PLANS } from "@/lib/billing/catalog";
import type { ArmourResult, Attempt, Entitlement2, GenomeEntry, Goal, LevelEstimate, LevelPoint, Mission, MissionType, Plan, PracticeDay, Product, ProductId, Profile, Skill, SkillState, StreakInfo, WritingResult } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { read, uuid, wait, write } from "./store";
import { buildPlan, mergePlans, weakestSkill } from "@/lib/plan/planner";
import { replay, view } from "@/lib/engage/duo-streak";
import { isDue, newCard, review } from "@/lib/ml/fsrs";
import { updateMastery } from "@/lib/ml/bkt";
import { CRITERION_MAP, ERROR_MICRO, microSkill } from "@/lib/core/microskills";
import { ARMOUR_DRILLS, GENOME_DRILLS } from "@/lib/engage/drills";
import { scoreArmour } from "@/lib/engage/armour";
import { flagOn } from "@/lib/flags";

const K = {
  activeTime: "n7.mock.activeTime",
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  levels: "n7.mock.levels",
  attempts: "n7.mock.attempts",
  plan: "n7.mock.plan",
  ledger: "n7.mock.ledger",
  genome: "n7.mock.genome2",
  skills: "n7.mock.skillstates",
  history: "n7.mock.levelhist",
  active: "n7.mock.activeMission",
  rest: "n7.mock.restWeekdays",
  ent: "n7.mock.entitlement",
  armour: "n7.mock.armourLog",
  extra: "n7.mock.extraMissions",
  bonusRest: "n7.mock.bonusRest",
  lastPractice: "n7.mock.lastPracticeAt",
};

/** Mission types that exist in the app. */
export const AVAILABLE_TYPES: MissionType[] = ["examiner_session", "xray", "armour_drill", "genome_review", "listening_set", "reading_set", "mock", "shadowing", "story_episode"];

/** Real minutes spent in the app today (active-time ticks). */
export function activeMinutesToday(): number {
  return Math.round(((read<Record<string, number>>(K.activeTime) ?? {})[todayIso()] ?? 0) / 6) / 10;
}

function isoShift(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
/** Days with any finished practice on this device (the browser preview's streak; Supabase keeps the real one). */
export function practicedDays() {
  const ledger = read<Record<string, PracticeDay>>(K.ledger) ?? {};
  return Object.values(ledger).filter((d) => d.effort_minutes > 0).map((d) => d.day);
}
export function deviceStreak(): StreakInfo {
  const days = practicedDays();
  const today = todayIso();
  return view(replay(days.filter((d) => d <= today)), today, new Set(days));
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ── products & entitlements ──
/** Placeholder prices (CAD) — set the real ones in RevenueCat / Stripe. */
export const PRODUCTS: Product[] = [
  { id: "sprint_monthly", tier: "sprint", name_en: "Sprint", name_fr: "Sprint", price_cents: 2900, currency: "CAD", period_en: "per month", period_fr: "par mois", ai_budget_cents: 300 },
  { id: "exam_pack_12w", tier: "exam_pack", name_en: "Exam Pack", name_fr: "Forfait Examen", price_cents: 11900, currency: "CAD", period_en: "12 weeks, one payment", period_fr: "12 semaines, paiement unique", ai_budget_cents: 500 },
];
export const FREE_WEEKLY_SCORED = 3;
export const AI_BUDGET: Record<string, number> = { free: 50, sprint: 300, exam_pack: 500, pro_b2b: 500 };

/**
 * With a real backend the server's entitlement is the only truth: the Supabase data source sets it here after every
 * `billing_me()` and the local preview record is ignored. Without a backend (local demos) the preview record is used.
 */
let remoteEnt: Entitlement2 | null = null;
let remoteMode = false;
export function setRemoteEntitlement(e: Entitlement2 | null) {
  remoteMode = true;
  remoteEnt = e;
}
export function entitlement(): Entitlement2 {
  if (remoteMode) return remoteEnt ?? { tier: "free", source: null, expires_at: null, will_renew: false, product_id: null };
  const e = read<Entitlement2>(K.ent);
  if (!e) return { tier: "free", source: null, expires_at: null, will_renew: false, product_id: null };
  if (e.expires_at && new Date(e.expires_at).getTime() < Date.now() && e.tier !== "free") return { tier: "free", source: e.source, expires_at: e.expires_at, will_renew: false, product_id: null };
  return e;
}

function isoWeekStartMs(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = (x.getDay() + 6) % 7;
  return x.getTime() - wd * 864e5;
}
/**
 * Scored attempts are no longer counted per week: free features (writing, listening) are unlimited, and Premium
 * features are opened by the route gate (subscribers, or the one free try). The server still caps AI use per day.
 */
export function scoringAllowance(_context: string) {
  const ent = entitlement();
  const me = read<Session>(K.session);
  const since = isoWeekStartMs();
  const used = (read<Attempt[]>(K.attempts) ?? []).filter((a) => a.user_id === me?.userId && a.context !== "diagnostic" && new Date(a.created_at).getTime() >= since).length;
  return { allowed: true, used, limit: null, tier: ent.tier };
}

// ── preview billing (no backend, no money): same shapes as the Stripe flow ──
const K_TRIALS = "n7.mock.trials";
export function previewBilling(): BillingState {
  const e = entitlement();
  const paid = e.tier !== "free" && (!e.expires_at || new Date(e.expires_at).getTime() > Date.now());
  const pro = paid && (e.tier === "pro" || String(e.product_id ?? "").startsWith("pro"));
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  return {
    mode: "preview",
    has_access: paid,
    plan: pro ? "pro" : paid ? "premium" : "free",
    tier: pro ? "pro" : paid ? "premium" : "free",
    day_start: day.toISOString(),
    access_until: e.expires_at,
    subscription: paid
      ? { status: "active", plan_id: e.product_id && isPlanId(e.product_id) ? e.product_id : pro ? "pro_monthly" : "premium_monthly", current_period_end: e.expires_at, cancel_at_period_end: !e.will_renew, cancel_at: null, currency: "cad", interval: "month" }
      : null,
    last_payment_failed: false,
    pending_checkout: false,
    invoices: [],
    trials: read<Record<string, string>>(K_TRIALS) ?? {},
  };
}
export function previewTry(feature: Feature): TrialResult {
  const b = previewBilling();
  if (isProOnly(feature)) return { allowed: b.plan === "pro", paid: b.plan === "pro", pro_only: true, tier: b.plan };
  if (isFree(feature) || b.has_access) return { allowed: true, paid: true, tier: b.plan };
  // one free use a day: the first open of the day starts it
  const day0 = new Date(b.day_start!).getTime();
  const trials = read<Record<string, string>>(K_TRIALS) ?? {};
  if (!trials[feature] || new Date(trials[feature]).getTime() < day0) write(K_TRIALS, { ...trials, [feature]: new Date().toISOString() });
  const started = (read<Record<string, string>>(K_TRIALS) ?? {})[feature]!;
  const ends = new Date(new Date(started).getTime() + FREE_TRY_MINUTES * 60_000);
  return { allowed: ends.getTime() > Date.now(), paid: false, started_at: started, ends_at: ends.toISOString(), next_at: new Date(day0 + 864e5).toISOString(), tier: "free" };
}

// ── learner model helpers ──
/** BKT evidence on micro-skills + a level-history point for `skill`, then re-plan (used by MCQ sets). */
export function recordObservations(skill: Skill, obs: { micro: string; correct: boolean }[]) {
  const now = new Date().toISOString();
  const states = read<Record<string, SkillState>>(K.skills) ?? {};
  for (const o of obs) {
    const m = microSkill(o.micro);
    if (!m) continue;
    const prev = states[o.micro];
    states[o.micro] = { micro_skill_id: o.micro, p_mastery: updateMastery(prev?.p_mastery ?? m.prior, o.correct, m), n_obs: (prev?.n_obs ?? 0) + 1, updated_at: now };
  }
  write(K.skills, states);
  const lv = levels()[skill];
  if (lv) write(K.history, [...(read<LevelPoint[]>(K.history) ?? []), { skill, at: now, mean: lv.nclc_mean, sd: lv.nclc_sd }].slice(-400));
  refresh();
}
function goal() {
  return read<Goal>(K.goal);
}
function levels(): Partial<Record<Skill, LevelEstimate>> {
  return read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
}
export function currentWeakest(): Skill | null {
  const lv = levels();
  const targets = goal()?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 };
  return weakestSkill(Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, { mean: v!.nclc_mean, sd: v!.nclc_sd }])), targets);
}

type GenomeStore = Record<string, Omit<GenomeEntry, "due">>;
function genome(): GenomeStore {
  return read<GenomeStore>(K.genome) ?? {};
}
function weekIndex(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / (7 * 864e5));
}

/** Called once per scored attempt (worker side effects): BKT, Repeat mistakes, level history, re-plan. */
export function recordScored(a: Attempt, result: Pick<WritingResult, "criteria" | "errors" | "overall">) {
  const now = new Date().toISOString();
  // Repeat mistakes: counts, weekly trend, FSRS card per error type
  const g = genome();
  for (const e of result.errors) {
    const prev = g[e.type];
    const weekly = prev ? [...prev.weekly] : [0, 0, 0, 0, 0, 0];
    weekly[5] += 1;
    g[e.type] = {
      error_type: e.type,
      count: (prev?.count ?? 0) + 1,
      first_seen: prev?.first_seen ?? now,
      last_seen: now,
      weekly,
      // a fresh occurrence makes the card due again
      card: prev ? { ...prev.card, due: now } : newCard(),
      micro_skill: ERROR_MICRO[e.type] ?? null,
    };
  }
  write(K.genome, g);

  // BKT: criteria at/above target = correct evidence; each error = incorrect evidence for its micro-skill
  const target = goal()?.target_nclc?.[a.skill] ?? 7;
  const states = read<Record<string, SkillState>>(K.skills) ?? {};
  const observe = (id: string, correct: boolean) => {
    const m = microSkill(id);
    if (!m) return;
    const prev = states[id];
    states[id] = { micro_skill_id: id, p_mastery: updateMastery(prev?.p_mastery ?? m.prior, correct, m), n_obs: (prev?.n_obs ?? 0) + 1, updated_at: now };
  };
  const map = CRITERION_MAP[a.skill as "writing" | "speaking"] ?? {};
  for (const c of result.criteria) for (const id of map[c.key] ?? []) observe(id, c.nclc >= target);
  for (const t of new Set(result.errors.map((e) => e.type))) if (ERROR_MICRO[t]) observe(ERROR_MICRO[t], false);
  write(K.skills, states);

  // level history (for charts / forecaster)
  const lv = levels()[a.skill];
  if (lv) write(K.history, [...(read<LevelPoint[]>(K.history) ?? []), { skill: a.skill, at: now, mean: lv.nclc_mean, sd: lv.nclc_sd }].slice(-400));

  refresh();
}

/** Effort minutes feed the Streak; a mission id marks that mission done. */
export function logEffort(skill: Skill | null, minutes: number, missionId?: string | null) {
  const day = todayIso();
  const ledger = read<Record<string, PracticeDay>>(K.ledger) ?? {};
  const e = ledger[day] ?? { day, effort_minutes: 0, weakest_skill_minutes: 0, by_skill: {}, rest_day: false };
  const m = Math.max(0, Math.min(45, minutes));
  if (m > 0) write(K.lastPractice, new Date().toISOString());
  e.effort_minutes += m;
  if (skill) e.by_skill[skill] = (e.by_skill[skill] ?? 0) + m;
  const wk = currentWeakest();
  if (skill && (!wk || skill === wk)) e.weakest_skill_minutes += m;
  if (e.rest_day && e.effort_minutes > 0) e.rest_day = false; // practising on a chosen rest day is fine
  ledger[day] = e;
  write(K.ledger, ledger);
  if (missionId) completeMission(missionId, m);
}

function completeMission(id: string, effort: number) {
  const p = read<Plan>(K.plan);
  if (!p) return;
  const patch = { status: "done" as const, completed_at: new Date().toISOString(), effort_minutes: Math.round(effort) };
  for (const d of p.days) for (const m of d.missions) if (m.id === id && m.status === "todo") Object.assign(m, patch);
  write(K.plan, p);
  const extra = read<Mission[]>(K.extra) ?? [];
  if (extra.some((m) => m.id === id)) write(K.extra, extra.map((m) => (m.id === id && m.status === "todo" ? { ...m, ...patch } : m)));
  if (read<string>(K.active) === id) write(K.active, null);
}

function lastMockDate(): string | null {
  const mocks = read<{ finished_at: string | null; started_at: string }[]>("n7.mock.mocks") ?? [];
  const d = mocks.map((m) => (m.finished_at ?? m.started_at).slice(0, 10)).sort().pop();
  return d ?? null;
}
/** Current Listening practice rung: the first accent with < 70% correct over its last answers (qc → acadian → west_africa → mix). */
export function listenRung(): string {
  const sets = (read<{ skill: string; accent: string | null; context: string; responses: { correct: boolean }[] }[]>("n7.mock.mcqSets") ?? []).filter((x) => x.context !== "diagnostic" && x.context !== "mock");
  for (const a of ["qc", "acadian", "west_africa"]) {
    const rs = sets.filter((x) => x.skill === "listening" && x.accent === a).flatMap((x) => x.responses);
    if (rs.length < 5 || rs.filter((r) => r.correct).length / rs.length < 0.7) return a;
  }
  return "mix";
}

/** The day this learner's first plan was made (a brand-new account never opens on a rest day). */
function planStartedOn(today: string) {
  const k = "n7.mock.planStart";
  const v = read<string>(k);
  if (v) return v;
  write(k, today);
  return today;
}

function plannerInput(today: string) {
  const g = goal();
  const lv = levels();
  const gen = Object.values(genome());
  return {
    today,
    examDate: g?.exam_date && g.exam_date >= today ? g.exam_date : null,
    exam: g?.exam ?? null,
    hoursPerWeek: g?.hours_per_week ?? 5,
    targets: g?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 },
    levels: Object.fromEntries(Object.entries(lv).map(([k, v]) => [k, { mean: v!.nclc_mean, sd: v!.nclc_sd }])) as Partial<Record<Skill, { mean: number; sd: number }>>,
    genomeEntries: gen.length,
    genomeDue: gen.filter((x) => isDue(x.card)).length,
    lastMockDate: lastMockDate(),
    listenAccent: listenRung(),
    storyAvailable: flagOn("story_s1"),
    pronunciationFocus: !!lv.speaking,
    restWeekdays: read<number[]>(K.rest) ?? [3, 0],
    firstDay: planStartedOn(today) === today,
    available: AVAILABLE_TYPES,
  };
}

/** plan_refresh job: rebuild from today, keeping past days and today’s finished missions. */
function refresh(): Plan {
  const today = todayIso();
  const fresh = buildPlan(plannerInput(today), `pl-${uuid().slice(0, 6)}`);
  const merged = withExtras(mergePlans(read<Plan>(K.plan), fresh, today));
  write(K.plan, merged);
  return merged;
}

/** One-off missions (e.g. a Draw-Day challenge) survive re-plans: re-attach them to their day. */
function withExtras(p: Plan): Plan {
  const extra = read<Mission[]>(K.extra) ?? [];
  for (const x of extra) {
    const day = p.days.find((d) => d.date === x.for_date);
    if (!day) continue;
    day.missions = [x, ...day.missions.filter((m) => m.id !== x.id)].map((m, i) => ({ ...m, sort: i }));
  }
  return p;
}

/** Adds a one-off mission to today (kept across re-plans). */
export function addExtraMission(m: Mission) {
  write(K.extra, [...(read<Mission[]>(K.extra) ?? []).filter((x) => x.id !== m.id), m]);
  refresh();
}
export function bonusRest(): Record<string, number> {
  return read<Record<string, number>>(K.bonusRest) ?? {};
}
export function grantBonusRest(weekMonday: string) {
  const b = bonusRest();
  b[weekMonday] = (b[weekMonday] ?? 0) + 1;
  write(K.bonusRest, b);
}
export { refresh as refreshPlanNow };

export const planMock: Pick<
  DataSource,
  | "getPlan"
  | "getWeekProgress"
  | "logActiveTime"
  | "refreshPlan"
  | "updateMission"
  | "setActiveMission"
  | "getActiveMission"
  | "getStreak"
  | "getRestWeekdays"
  | "setRestWeekdays"
  | "getGenome"
  | "reviewGenome"
  | "getSkillStates"
  | "getLevelHistory"
  | "submitArmour"
  | "getBilling"
  | "startCheckout"
  | "openBillingPortal"
  | "syncBilling"
  | "confirmCheckout"
  | "tryFeature"
  | "listProducts"
  | "getEntitlement"
  | "checkout"
  | "restorePurchases"
  | "cancelSubscription"
  | "getScoringAllowance"
> = {
  async getPlan() {
    await wait(120);
    const p = read<Plan>(K.plan);
    // nightly refresh equivalent: rebuild when the plan was generated before today
    if (!p || p.generated_at.slice(0, 10) < todayIso() || !p.days.some((d) => d.date === todayIso())) return refresh();
    return p;
  },
  async refreshPlan() {
    await wait(500);
    return refresh();
  },
  async updateMission(id, status) {
    await wait(120);
    const p = read<Plan>(K.plan);
    if (!p) throw new Error("NOT_FOUND");
    let found: Mission | null = null;
    for (const d of p.days)
      for (const m of d.missions)
        if (m.id === id) {
          m.status = status;
          m.completed_at = status === "todo" ? null : new Date().toISOString();
          found = m;
        }
    if (!found) throw new Error("NOT_FOUND");
    write(K.plan, p);
    const f: Mission = found;
    const extra = read<Mission[]>(K.extra) ?? [];
    if (extra.some((m) => m.id === id)) write(K.extra, extra.map((m) => (m.id === id ? { ...m, status: f.status, completed_at: f.completed_at } : m)));
    return found;
  },
  async setActiveMission(id) {
    write(K.active, id);
  },
  async getActiveMission() {
    return read<string>(K.active);
  },
  async getWeekProgress() {
    // Monday-based week (the weekly reset runs on Mondays)
    const today = todayIso();
    const [y, m, d] = today.split("-").map(Number);
    const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    const start = new Date(Date.UTC(y, m - 1, d - dow)).toISOString().slice(0, 10);
    const ledger = read<Record<string, PracticeDay>>(K.ledger) ?? {};
    const effort = Object.values(ledger).filter((e) => e.day >= start && e.day <= today).reduce((a, e) => a + e.effort_minutes, 0);
    // time actually spent in the app this week (seconds per day), so even 10 minutes moves the bar
    const active = Object.entries(read<Record<string, number>>(K.activeTime) ?? {}).filter(([day]) => day >= start && day <= today).reduce((a, [, sec]) => a + sec, 0) / 60;
    return { week_start: start, minutes: Math.round(Math.max(effort, active) * 10) / 10, goal_minutes: Math.round((goal()?.hours_per_week ?? 5) * 60) };
  },
  logActiveTime(seconds) {
    if (!(seconds > 0) || seconds > 600) return;
    const day = todayIso();
    const all = read<Record<string, number>>(K.activeTime) ?? {};
    // keep ~5 weeks
    const keep = Object.fromEntries(Object.entries(all).filter(([d]) => d >= isoShift(day, -35)));
    keep[day] = (keep[day] ?? 0) + seconds;
    write(K.activeTime, keep);
  },
  async getStreak() {
    await wait(60);
    return deviceStreak();
  },
  async getRestWeekdays() {
    return read<number[]>(K.rest) ?? [3, 0];
  },
  async setRestWeekdays(days) {
    if (days.length !== 2) throw new Error("VALIDATION");
    write(K.rest, days);
    refresh();
  },
  async getGenome() {
    await wait(120);
    const now = new Date();
    return Object.values(genome())
      .map((g) => {
        // roll the weekly window forward
        const shift = Math.min(6, weekIndex(g.last_seen));
        const weekly = shift > 0 ? [...g.weekly.slice(shift), ...Array(shift).fill(0)] : g.weekly;
        return { ...g, weekly, due: isDue(g.card, now) } as GenomeEntry;
      })
      .sort((a, b) => Number(b.due) - Number(a.due) || b.count - a.count);
  },
  async reviewGenome(type, grade, seconds) {
    await wait(150);
    const g = genome();
    if (!g[type]) throw new Error("NOT_FOUND");
    g[type] = { ...g[type], card: review(g[type].card, grade) };
    write(K.genome, g);
    const ms = ERROR_MICRO[type];
    const skill = ms ? microSkill(ms)?.skill ?? null : null;
    // a review is a ~2-minute micro-drill: count at least 1 and at most 3 effort minutes
    logEffort(skill, Math.min(3, Math.max(1, seconds / 60)), read<string>(K.active));
    return { ...g[type], due: isDue(g[type].card) } as GenomeEntry;
  },
  async getSkillStates() {
    await wait(80);
    return Object.values(read<Record<string, SkillState>>(K.skills) ?? {});
  },
  async getLevelHistory() {
    await wait(80);
    return read<LevelPoint[]>(K.history) ?? [];
  },
  async submitArmour(drillId, { text, durationMs, missionId }) {
    await wait(700);
    const drill = ARMOUR_DRILLS.find((d) => d.id === drillId);
    if (!drill) throw new Error("NOT_FOUND");
    const r: ArmourResult = scoreArmour(drill, text);
    const skill: Skill = drill.format === "spoken" ? "speaking" : "writing";
    logEffort(skill, Math.max(1.5, durationMs / 60000), missionId);
    write(K.armour, [{ drill_id: drillId, nclc: r.nclc, at: new Date().toISOString() }, ...(read<unknown[]>(K.armour) ?? [])].slice(0, 100));
    return r;
  },
  async getBilling() {
    return previewBilling();
  },
  async startCheckout(planId) {
    // PREVIEW (no backend): no payment is taken; a real deployment goes through Stripe Checkout.
    if (!isPlanId(planId)) throw new Error("unknown_plan");
    const cur = previewBilling();
    const want = PLANS[planId].tier;
    if (cur.plan === want && cur.subscription?.plan_id === planId) return { already_active: true as const };
    await wait(900);
    const e: Entitlement2 = { tier: want, source: "stripe", expires_at: new Date(Date.now() + PLANS[planId].months * 30 * 864e5).toISOString(), will_renew: true, product_id: planId };
    write(K.ent, e);
    if (cur.has_access) return { changed: true as const, plan: planId };
    return { url: "/app/checkout/success?session_id=cs_test_preview000000" };
  },
  async openBillingPortal() {
    return { no_customer: true as const };
  },
  async syncBilling() {},
  async confirmCheckout() {
    // PREVIEW: no Stripe; reports the local preview plan as paid
    const b = previewBilling();
    if (!b.has_access) return { state: "not_paid" as const };
    const plan = b.subscription?.plan_id && isPlanId(b.subscription.plan_id) ? b.subscription.plan_id : b.plan === "pro" ? "pro_monthly" : "premium_monthly";
    return { state: "paid" as const, plan, amount: PLANS[plan].amount, currency: "cad", renews_at: b.access_until ?? null, receipt_url: null, invoice_number: null, has_access: true };
  },
  async tryFeature(feature) {
    return previewTry(feature);
  },
  async listProducts() {
    return PRODUCTS;
  },
  async getEntitlement() {
    return entitlement();
  },
  async checkout(productId: ProductId, platform) {
    // PREVIEW: no payment is taken. In production: RevenueCat purchase (iOS/Android) or Stripe
    // Checkout (web) → webhook → `entitlements` row (source of truth across devices).
    await wait(1400);
    const p = PRODUCTS.find((x) => x.id === productId);
    if (!p) throw new Error("NOT_FOUND");
    const expires = new Date(Date.now() + (productId === "exam_pack_12w" ? 84 : 30) * 864e5).toISOString();
    const e: Entitlement2 = { tier: p.tier, source: platform === "web" ? "stripe" : "revenuecat", expires_at: expires, will_renew: productId === "sprint_monthly", product_id: productId };
    write(K.ent, e);
    const prof = read<Profile>(K.profile);
    if (prof) write(K.profile, { ...prof, ai_budget_cents: p.ai_budget_cents });
    return e;
  },
  async restorePurchases() {
    await wait(900);
    return entitlement();
  },
  async cancelSubscription() {
    await wait(600);
    const e = entitlement();
    // cancelling keeps access until the end of the paid period
    const next = { ...e, will_renew: false };
    write(K.ent, next);
    return next;
  },
  async getScoringAllowance(context) {
    return scoringAllowance(context);
  },
};

export { GENOME_DRILLS };
