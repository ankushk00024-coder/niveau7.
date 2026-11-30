/**
 * Mock of the M7 surface: squad matching + Squad tab, chat with the Community Moderator, devices +
 * notification prefs, the Motivation agent (Thompson-sampling bandit, tone-linted copy, frequency caps,
 * 24 h reward job), Draw-Day events, the weekly reset card and the squad-vs-solo experiment.
 * In the preview, squadmates are clearly labelled SAMPLE learners; real matching runs server-side.
 * TODO(supabase): squads/squad_members/messages (Realtime), devices, notifications, bandit_state,
 * draw_events tables; `squad_match`, `motivation_send` and `nudge_reward` jobs; Expo push sender.
 */
import type { AppNotification, BanditArmRow, ChatMessage, DrawDayEvent, DrawEvent, Goal, LevelEstimate, LevelPoint, Mission, ModerationItem, MotivationRun, NotificationPrefs, Plan, PracticeDay, Profile, Skill, Squad, SquadMember, SquadState, StreakInfo, WeeklyResetCard } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { read, uuid, wait, write } from "./store";
import { matchSquads, levelBand, type Candidate } from "@/lib/social/matching";
import { moderate } from "@/lib/social/moderation";
import { ALL_BUCKETS, bucketOf, choose, params, posteriorMean, update, type BanditState } from "@/lib/ml/bandit";
import { canNudge, NUDGE_ARMS, nudgeReward, renderNudge, type NudgeArm } from "@/lib/engage/nudges";
import { weeklySummary } from "@/lib/engage/weekly";
import { computeStreak, weekStart } from "@/lib/engage/streak";
import { crsFrenchImpact } from "@/lib/core/crs";
import { isFrenchDraw } from "@/lib/core/draws";
import { assign, hashUnit } from "@/lib/experiments";
import { addExtraMission, bonusRest, currentWeakest, grantBonusRest, todayIso } from "./mock-plan";
import { isoAdd } from "@/lib/plan/planner";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  levels: "n7.mock.levels",
  ledger: "n7.mock.ledger",
  history: "n7.mock.levelhist",
  plan: "n7.mock.plan",
  mocks: "n7.mock.mocks",
  abandon: "n7.mock.abandonStreak",
  lastPractice: "n7.mock.lastPracticeAt",
  squad: "n7.mock.squad",
  chat: "n7.mock.chat",
  pendingReplies: "n7.mock.chatPending",
  prefs: "n7.mock.notifPrefs",
  devices: "n7.mock.devices",
  notifs: "n7.mock.notifications",
  welcomeDay: "n7.mock.welcomeDay",
  bandit: "n7.mock.bandit",
  draws: "n7.mock.drawEvents",
  weekly: "n7.mock.weeklyDismissed",
  exp: "n7.mock.expOverride",
};

/** Simulated matching delay in the preview (production SLA: within 24 h). */
export const MATCH_DELAY_MS = 3500;

const me = () => read<Session>(K.session);
const goal = () => read<Goal>(K.goal);
const profile = () => read<Profile>(K.profile);
const levels = () => read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
const ledger = () => read<Record<string, PracticeDay>>(K.ledger) ?? {};
const SK: Skill[] = ["listening", "reading", "writing", "speaking"];

function myLevels(): Partial<Record<Skill, number>> {
  const lv = levels();
  const out: Partial<Record<Skill, number>> = {};
  for (const s of SK) if (lv[s]) out[s] = Math.round(lv[s]!.nclc_mean * 10) / 10;
  return out;
}
function myMean() {
  const v = Object.values(myLevels());
  if (v.length) return v.reduce((a, b) => a + b, 0) / v.length;
  const fe = goal()?.french_estimate;
  return typeof fe === "number" ? fe : 6;
}

// ── experiment ──
function variant(): "squad" | "solo" {
  const o = read<"squad" | "solo">(K.exp);
  if (o) return o;
  const u = me();
  return u ? assign("squad_vs_solo", u.userId) : "squad";
}

// ── sample learners (preview stand-ins for the real candidate pool) ──
const NAMES = ["Amina K.", "Diego R.", "Priya S.", "Wei L.", "Fatou D.", "Mateo G.", "Sana H.", "Olu A.", "Karim T.", "Lucía P.", "Hiroshi T.", "Nadia B."];
const CITIES = ["Toronto", "Ottawa", "Calgary", "Moncton", "Vancouver", "Montréal", "Halifax", "Winnipeg", "Edmonton", "Sudbury", "Québec", "Regina"];
const HUES = [196, 28, 152, 262, 340, 46, 210, 120, 292, 8, 176, 236];
const SQUAD_NAMES = ["Les Huards", "Les Érables", "Équipe Aurore", "Les Castors", "Cap Boréal", "Les Outardes"];

function seededPool(seed: string, exam: string, date: string | null, mean: number): (Candidate & { name: string; city: string; hue: number })[] {
  const r = (k: string) => hashUnit(`${seed}:${k}`);
  const out: (Candidate & { name: string; city: string; hue: number })[] = [];
  const otherExam = exam === "TEF_CANADA" ? "TCF_CANADA" : "TEF_CANADA";
  for (let i = 0; i < NAMES.length; i++) {
    // 5 compatible learners (a squad of 6 with you), 4 at a different level band, 3 taking the other exam
    const kind = i < 5 ? "match" : i < 9 ? "band" : "exam";
    const offset = Math.round((r(`d${i}`) - 0.5) * 20); // ±10 days
    const lvl = kind === "band" ? (mean >= 6.5 ? mean - 1.6 : mean + 1.6) : clampBand(mean, mean + (r(`l${i}`) - 0.5) * 0.6);
    out.push({ id: `sample-${i}`, exam: kind === "exam" ? otherExam : exam, exam_date: date ? isoAdd(date, offset) : null, level: lvl, name: NAMES[i], city: CITIES[i], hue: HUES[i % HUES.length] });
  }
  return out;
}
function clampBand(anchor: number, v: number) {
  const band = levelBand(anchor);
  const lo = band === "≤5" ? 3 : band === "5–6" ? 5 : band === "6–7" ? 6 : 7;
  const hi = band === "≤5" ? 4.99 : band === "5–6" ? 5.99 : band === "6–7" ? 6.99 : 10;
  return Math.min(hi, Math.max(lo, v));
}

function memberActivity(id: string) {
  const today = todayIso();
  const wk = weekStart(today);
  const dayIdx = (new Date().getDay() + 6) % 7; // Mon = 0
  return {
    practised_today: hashUnit(`${today}:${id}`) < 0.6,
    mock_this_week: hashUnit(`${wk}:${id}`) < 0.18 + dayIdx * 0.1,
  };
}
function myMockThisWeek() {
  const wk = weekStart(todayIso());
  return (read<{ user_id: string; finished_at: string | null }[]>(K.mocks) ?? []).some((m) => m.user_id === me()?.userId && m.finished_at && m.finished_at.slice(0, 10) >= wk);
}

type StoredSquadState = Omit<SquadState, "variant" | "squad"> & { squad: Squad | null };
function state(): StoredSquadState {
  return read<StoredSquadState>(K.squad) ?? { status: "not_joined", requested_at: null, squad: null, visible: false, blocked: [], solo_reason: null };
}
function saveState(s: StoredSquadState) {
  write(K.squad, s);
}

/** The `squad_match` job (preview: runs MATCH_DELAY_MS after the request). */
function runMatching(s: StoredSquadState): StoredSquadState {
  if (s.status !== "matching" || !s.requested_at) return s;
  if (Date.now() - new Date(s.requested_at).getTime() < MATCH_DELAY_MS) return s;
  const g = goal();
  const u = me()!;
  const exam = g?.exam === "TCF_CANADA" || g?.exam === "TCF_QUEBEC" ? "TCF_CANADA" : g?.exam ? "TEF_CANADA" : null;
  if (!exam) return { ...s, status: "solo", solo_reason: "no_exam" };
  const date = g?.exam_date ?? null;
  const mean = myMean();
  const mine: Candidate = { id: u.userId, exam, exam_date: date, level: mean };
  const pool = seededPool(u.userId, exam, date, mean);
  const { squads } = matchSquads([mine, ...pool]);
  const found = squads.find((q) => q.some((c) => c.id === u.userId));
  if (!found) return { ...s, status: "solo", solo_reason: "too_few" };
  const id = `sq-${u.userId.slice(0, 6)}`;
  const dates = found.map((c) => c.exam_date).filter(Boolean).sort() as string[];
  const members: SquadMember[] = found.map((c) => {
    if (c.id === u.userId) return { id: c.id, name: profile()?.display_name ?? "You", hue: 350, exam, exam_date: date, levels: null, visible: s.visible, is_me: true, sample: false, practised_today: false, mock_this_week: false, city: null };
    const p = pool.find((x) => x.id === c.id)!;
    const lv: Partial<Record<Skill, number>> = {};
    SK.forEach((sk, i) => (lv[sk] = Math.round((c.level + (hashUnit(`${c.id}:${sk}`) - 0.5) * 1.2 + (i === 3 ? -0.2 : 0)) * 10) / 10));
    return { id: c.id, name: p.name, hue: p.hue, exam, exam_date: c.exam_date, levels: lv, visible: hashUnit(`vis:${c.id}`) > 0.2, is_me: false, sample: true, practised_today: false, mock_this_week: false, city: p.city };
  });
  const squad: Squad = { id, name: SQUAD_NAMES[Math.floor(hashUnit(id) * SQUAD_NAMES.length)], exam, window_start: dates[0] ?? null, window_end: dates[dates.length - 1] ?? null, band: levelBand(mean), members, created_at: new Date().toISOString(), week_start: weekStart(todayIso()) };
  // a warm welcome from two squadmates
  const others = members.filter((m) => !m.is_me);
  const t0 = Date.now();
  write(K.chat, [
    msg(squad.id, others[0], `Bienvenue dans ${squad.name} ! On passe tous le ${exam === "TEF_CANADA" ? "TEF" : "TCF"} à peu près en même temps 🙌`, t0 + 1000),
    msg(squad.id, others[1], "Hi everyone! Mock challenge this week? I'll go first 😄", t0 + 2000),
  ]);
  return { ...s, status: "matched", squad, solo_reason: null };
}

function msg(squadId: string, m: SquadMember, text: string, at: number): ChatMessage {
  return { id: uuid(), squad_id: squadId, author_id: m.id, author_name: m.name, text, at: new Date(at).toISOString(), status: "visible", reasons: [], reported_by_me: false };
}

function hydrate(s: StoredSquadState): SquadState {
  const sq = s.squad;
  if (!sq) return { ...s, variant: variant(), squad: null };
  const myLv = myLevels();
  const members = sq.members.map((m) => (m.is_me ? { ...m, visible: s.visible, levels: Object.keys(myLv).length ? myLv : null, practised_today: (ledger()[todayIso()]?.effort_minutes ?? 0) > 0, mock_this_week: myMockThisWeek() } : { ...m, ...memberActivity(m.id) }));
  return { ...s, variant: variant(), squad: { ...sq, members, week_start: weekStart(todayIso()) } };
}

// ── chat: peers reply kindly (preview); production = Supabase Realtime ──
const REPLIES = [
  "Bonne idée ! 👍",
  "Merci pour le partage, ça aide.",
  "Moi aussi je bloque sur la section B… on s'entraîne ensemble ce soir ?",
  "Courage, on avance tous à notre rythme.",
  "J'ai fait 20 minutes d'écoute aujourd'hui, l'accent acadien c'est pas facile 😅",
  "Same here! Writing connectors are my weak spot.",
  "Super ! Tu as essayé le Beat your score ? C'est motivant de battre son ancien score.",
];
function materializeReplies() {
  const pending = read<{ due: number; squad_id: string; member_id: string; text: string }[]>(K.pendingReplies) ?? [];
  const now = Date.now();
  const due = pending.filter((p) => p.due <= now);
  if (!due.length) return;
  const s = state();
  const chat = read<ChatMessage[]>(K.chat) ?? [];
  for (const p of due) {
    const m = s.squad?.members.find((x) => x.id === p.member_id);
    if (m) chat.push(msg(p.squad_id, m, p.text, p.due));
  }
  write(K.chat, chat);
  write(K.pendingReplies, pending.filter((p) => p.due > now));
}

// ── notifications + Motivation agent ──
function prefs(): NotificationPrefs {
  return read<NotificationPrefs>(K.prefs) ?? { enabled: true, push_permission: "default", device_registered: false, timezone: profile()?.timezone ?? "America/Toronto" };
}
function notifs(): AppNotification[] {
  return read<AppNotification[]>(K.notifs) ?? [];
}
function saveNotifs(n: AppNotification[]) {
  write(K.notifs, n.slice(0, 200));
}
function bandit(): BanditState {
  return read<BanditState>(K.bandit) ?? {};
}
function streakNow(): StreakInfo {
  return computeStreak(ledger(), todayIso(), currentWeakest(), 28, bonusRest());
}
const SKILL_FR: Record<Skill, string> = { listening: "l’écoute", reading: "la lecture", writing: "l’écrit", speaking: "l’oral" };

function motivationContext() {
  const g = goal();
  const wk = currentWeakest();
  const lv = levels();
  const today = todayIso();
  const days = g?.exam_date ? Math.round((Date.parse(g.exam_date) - Date.parse(today)) / 864e5) : null;
  const st = streakNow();
  const anxiety = (read<number>(K.abandon) ?? 0) >= 2;
  const sq = state();
  const squadActive = sq.status === "matched" && sq.squad ? sq.squad.members.filter((m) => !m.is_me && memberActivity(m.id).practised_today).length : null;
  return {
    bucket: bucketOf({ daysToExam: days != null && days >= 0 ? days : null, streakActive: st.current > 0, anxiety }),
    ctx: {
      name: (profile()?.display_name ?? "").split(" ")[0] || "Hi",
      weakest: wk,
      weakestFr: wk ? SKILL_FR[wk] : null,
      gap: wk && lv[wk] ? Math.max(0, (g?.target_nclc?.[wk] ?? 7) - lv[wk]!.nclc_mean) : null,
      minutes: 12,
      streak: st.current,
      squadActive,
    },
    practisedToday: st.today.effort > 0,
    inSquad: sq.status === "matched",
  };
}

function sendNotification(n: Omit<AppNotification, "id" | "sent_at" | "opened_at" | "channel" | "reward" | "rewarded_at" | "practised_after">): AppNotification {
  const p = prefs();
  const out: AppNotification = { ...n, id: uuid(), sent_at: new Date().toISOString(), opened_at: null, channel: p.device_registered && p.push_permission === "granted" ? "push" : "in_app", reward: null, rewarded_at: null, practised_after: null };
  saveNotifs([out, ...notifs()]);
  return out;
}

function nudgeLog() {
  return notifs().filter((n) => n.kind === "nudge" || n.kind === "draw_day");
}

/**
 * First open after signing up: start a fresh inbox with exactly two messages (welcome + the NCLC 7 target), and send
 * nothing else that day.
 */
function ensureWelcome(): AppNotification | null {
  if (notifs().some((n) => n.kind === "welcome")) return null;
  const now = Date.now();
  const mk = (i: number, en: string, fr: string, title_en: string, title_fr: string, href: string): AppNotification => ({
    id: uuid(),
    kind: "welcome",
    arm: null,
    bucket: null,
    title_en,
    title_fr,
    body_en: en,
    body_fr: fr,
    href,
    sent_at: new Date(now - i * 1000).toISOString(),
    opened_at: null,
    channel: "in_app",
    reward: null,
    rewarded_at: null,
    practised_after: null,
  });
  const name = (profile()?.display_name ?? "").split(" ")[0];
  const target = mk(0, "Your target is NCLC 7. Your plan starts today with one short practice.", "Votre cible : NCLC 7. Votre plan commence aujourd’hui par une courte pratique.", "Your target", "Votre cible", "/app/plan");
  const hello = mk(
    1,
    name ? `Congratulations ${name}, you’re in. Welcome to Parlé 7.` : "Congratulations, you’re in. Welcome to Parlé 7.",
    name ? `Félicitations ${name}, vous êtes connecté. Bienvenue sur Parlé 7.` : "Félicitations, vous êtes connecté. Bienvenue sur Parlé 7.",
    "Welcome",
    "Bienvenue",
    "/app",
  );
  saveNotifs([target, hello]); // fresh inbox: nothing from before
  write(K.welcomeDay, todayIso());
  return hello;
}

/** `motivation_send` job (preview: runs when the app opens). */
function runMotivationNow(now = new Date()): MotivationRun {
  const welcome = ensureWelcome();
  if (welcome) return { sent: welcome, reason: null };
  const p = prefs();
  const mc = motivationContext();
  const decision = canNudge({ now, tz: p.timezone, enabled: p.enabled, log: nudgeLog(), practisedToday: mc.practisedToday, lastPractice: read<string>(K.lastPractice) });
  if (!decision.ok) return { sent: null, reason: decision.reason };
  const monday = new Date(now).getDay() === 1;
  const arms = NUDGE_ARMS.filter((a) => (a !== "social" || mc.inSquad) && (a !== "fresh_start" || monday));
  const { arm } = choose(bandit(), mc.bucket, arms);
  const copy = renderNudge(arm as NudgeArm, mc.ctx, Math.floor(Math.random() * 3));
  const sent = sendNotification({ kind: "nudge", arm, bucket: mc.bucket, title_en: "Parlé 7", title_fr: "Parlé 7", body_en: copy.en, body_fr: copy.fr, href: "/app" });
  return { sent, reason: null };
}

/** `nudge_reward` job: 24 h after a send, reward = opened (0.3) + practice within 24 h (0.7). */
function runRewardJob(shiftHours = 0) {
  const now = Date.now() + shiftHours * 3600e3;
  const L = ledger();
  let state = bandit();
  let n = 0;
  const list = notifs().map((x) => {
    if (!x.arm || !x.bucket || x.rewarded_at || now - Date.parse(x.sent_at) < 24 * 3600e3) return x;
    const d0 = x.sent_at.slice(0, 10);
    const effort = (L[d0]?.effort_minutes ?? 0) + (L[isoAdd(d0, 1)]?.effort_minutes ?? 0);
    const r = nudgeReward(!!x.opened_at, effort);
    state = update(state, x.bucket, x.arm, r);
    n++;
    return { ...x, reward: r, rewarded_at: new Date(now).toISOString(), practised_after: effort > 0 };
  });
  saveNotifs(list);
  write(K.bandit, state);
  return n;
}

// ── draw day ──
function drawEvents(): DrawDayEvent[] {
  return read<DrawDayEvent[]>(K.draws) ?? [];
}
/** Called when staff add a draw (admin /draws). French-category draws reach eligible EE learners. */
export function onDrawCreated(d: DrawEvent) {
  if (!isFrenchDraw(d.category)) return;
  const g = goal();
  if (!g || g.goal !== "EXPRESS_ENTRY") return;
  const lv = myLevels();
  const cur = SK.every((s) => lv[s] != null) ? (lv as Record<Skill, number>) : undefined;
  const impact = crsFrenchImpact({ current: cur ? (Object.fromEntries(SK.map((s) => [s, Math.floor(cur[s])])) as Record<Skill, number>) : null, target: g.target_nclc, hasSpouse: !!g.has_spouse, hasEnglishTest: !!g.has_english_test, englishClbMin: g.english_clb_min, currentCrs: g.current_crs ?? null, frenchIsFirst: false });
  const ev: DrawDayEvent = { id: uuid(), draw: d, created_at: new Date().toISOString(), seen_at: null, dismissed_at: null, mission_id: null, boost_week: null, my_crs: g.current_crs ?? null, projected_crs: impact.projectedCrs };
  write(K.draws, [ev, ...drawEvents()].slice(0, 20));
  // bandit-permitted push: only if today’s caps / quiet hours allow it
  const p = prefs();
  const ok = canNudge({ now: new Date(), tz: p.timezone, enabled: p.enabled, log: nudgeLog(), practisedToday: false, lastPractice: read<string>(K.lastPractice) });
  if (ok.ok) {
    const mc = motivationContext();
    const copy = renderNudge("draw_day", { ...mc.ctx, cutoff: d.crs_cutoff });
    sendNotification({ kind: "draw_day", arm: "draw_day", bucket: mc.bucket, title_en: "Draw day", title_fr: "Jour de tirage", body_en: copy.en, body_fr: copy.fr, href: `/app/draw/${ev.id}` });
  }
}

export const socialMock: Pick<
  DataSource,
  | "getSquadState"
  | "joinSquadMatching"
  | "setSquadVisibility"
  | "leaveSquad"
  | "listSquadMessages"
  | "sendSquadMessage"
  | "reportMessage"
  | "blockMember"
  | "unblockMember"
  | "listModerationQueue"
  | "resolveModeration"
  | "getNotificationPrefs"
  | "setNotificationPrefs"
  | "registerDevice"
  | "listNotifications"
  | "markNotificationOpened"
  | "runMotivation"
  | "runRewardJob"
  | "getBanditState"
  | "getDrawDayEvent"
  | "getDrawEvent"
  | "acceptDrawChallenge"
  | "dismissDrawDay"
  | "getWeeklyReset"
  | "dismissWeeklyReset"
  | "setExperimentOverride"
> = {
  async getSquadState() {
    await wait(100);
    const s = runMatching(state());
    saveState(s);
    return hydrate(s);
  },
  async joinSquadMatching({ visible }) {
    await wait(300);
    const s = state();
    const next: StoredSquadState = { ...s, status: "matching", requested_at: new Date().toISOString(), visible, solo_reason: null };
    saveState(next);
    return hydrate(next);
  },
  async setSquadVisibility(visible) {
    await wait(150);
    const s = { ...state(), visible };
    saveState(s);
    return hydrate(s);
  },
  async leaveSquad() {
    await wait(250);
    write(K.chat, []);
    write(K.pendingReplies, []);
    const s: StoredSquadState = { status: "not_joined", requested_at: null, squad: null, visible: state().visible, blocked: [], solo_reason: null };
    saveState(s);
    return hydrate(s);
  },
  async listSquadMessages() {
    await wait(60);
    materializeReplies();
    const s = state();
    const mine = me()?.userId;
    return (read<ChatMessage[]>(K.chat) ?? [])
      .filter((m) => m.squad_id === s.squad?.id)
      .map((m) => (s.blocked.includes(m.author_id) && m.author_id !== mine ? { ...m, status: "hidden" as const, reasons: [...m.reasons, "blocked"] } : m))
      .sort((a, b) => a.at.localeCompare(b.at));
  },
  async sendSquadMessage(text) {
    await wait(200);
    const s = state();
    const u = me();
    if (!s.squad || !u) throw new Error("NO_SQUAD");
    const t = text.trim().slice(0, 600);
    if (!t) throw new Error("VALIDATION");
    const mod = moderate(t);
    const mine = s.squad.members.find((m) => m.is_me)!;
    const m: ChatMessage = { ...msg(s.squad.id, mine, t, Date.now()), status: mod.action === "allow" ? "visible" : mod.action === "hide" ? "hidden" : "flagged", reasons: mod.reasons };
    write(K.chat, [...(read<ChatMessage[]>(K.chat) ?? []), m]);
    if (m.status === "visible") {
      const others = s.squad.members.filter((x) => !x.is_me && !s.blocked.includes(x.id));
      if (others.length) {
        const who = others[Math.floor(Math.random() * others.length)];
        const pending = read<{ due: number; squad_id: string; member_id: string; text: string }[]>(K.pendingReplies) ?? [];
        write(K.pendingReplies, [...pending, { due: Date.now() + 2500, squad_id: s.squad.id, member_id: who.id, text: REPLIES[Math.floor(Math.random() * REPLIES.length)] }]);
      }
    }
    return m;
  },
  async reportMessage(id) {
    await wait(200);
    const chat = (read<ChatMessage[]>(K.chat) ?? []).map((m) => (m.id === id ? { ...m, status: m.status === "visible" ? ("hidden" as const) : m.status, reasons: Array.from(new Set([...m.reasons, "reported"])), reported_by_me: true } : m));
    write(K.chat, chat);
  },
  async blockMember(id) {
    await wait(200);
    const s = state();
    saveState({ ...s, blocked: Array.from(new Set([...s.blocked, id])) });
  },
  async unblockMember(id) {
    await wait(200);
    const s = state();
    saveState({ ...s, blocked: s.blocked.filter((x) => x !== id) });
  },
  async listModerationQueue() {
    await wait(120);
    const s = state();
    return (read<ChatMessage[]>(K.chat) ?? [])
      .filter((m) => m.status === "flagged" || m.status === "hidden" || m.reported_by_me)
      .map((m): ModerationItem => ({ message: m, squad_name: s.squad?.name ?? "—", source: m.reported_by_me ? "report" : "auto" }))
      .sort((a, b) => b.message.at.localeCompare(a.message.at));
  },
  async resolveModeration(id, action) {
    await wait(200);
    write(K.chat, (read<ChatMessage[]>(K.chat) ?? []).map((m) => (m.id === id ? { ...m, status: action === "restore" ? ("visible" as const) : ("removed" as const), reported_by_me: false } : m)));
  },
  async getNotificationPrefs() {
    return prefs();
  },
  async setNotificationPrefs(patch) {
    await wait(150);
    const p = { ...prefs(), ...patch };
    write(K.prefs, p);
    return p;
  },
  async registerDevice({ platform, permission }) {
    await wait(250);
    // `devices` row: one per browser/phone. Token is the Expo/Web Push token in production.
    const devices = read<{ id: string; platform: string; token: string; created_at: string }[]>(K.devices) ?? [];
    if (permission === "granted" && !devices.some((d) => d.platform === platform)) write(K.devices, [...devices, { id: uuid(), platform, token: `preview-${uuid().slice(0, 12)}`, created_at: new Date().toISOString() }]);
    const p = { ...prefs(), push_permission: permission, device_registered: permission === "granted" };
    write(K.prefs, p);
    return p;
  },
  async listNotifications() {
    await wait(80);
    return notifs();
  },
  async markNotificationOpened(id) {
    const list = notifs().map((n) => (n.id === id && !n.opened_at ? { ...n, opened_at: new Date().toISOString() } : n));
    saveNotifs(list);
    return list.find((n) => n.id === id) ?? null;
  },
  async runMotivation() {
    await wait(80);
    runRewardJob();
    return runMotivationNow();
  },
  async runRewardJob(shiftHours) {
    await wait(200);
    return runRewardJob(shiftHours ?? 0);
  },
  async getBanditState() {
    await wait(100);
    const st = bandit();
    const rows: BanditArmRow[] = [];
    for (const b of ALL_BUCKETS) for (const a of [...NUDGE_ARMS, "draw_day"]) {
      const p = params(st, b, a);
      rows.push({ bucket: b, arm: a, a: p.a, b: p.b, n: p.n, mean: posteriorMean(st, b, a) });
    }
    return { rows, log: nudgeLog() };
  },
  async getDrawDayEvent() {
    await wait(80);
    const ev = drawEvents().find((e) => !e.dismissed_at && Date.now() - Date.parse(e.created_at) < 7 * 864e5);
    if (ev && !ev.seen_at) write(K.draws, drawEvents().map((e) => (e.id === ev.id ? { ...e, seen_at: new Date().toISOString() } : e)));
    return ev ?? null;
  },
  async getDrawEvent(id) {
    await wait(80);
    return drawEvents().find((e) => e.id === id) ?? null;
  },
  async acceptDrawChallenge(id) {
    await wait(250);
    const ev = drawEvents().find((e) => e.id === id);
    if (!ev) throw new Error("NOT_FOUND");
    if (ev.mission_id) return ev;
    const today = todayIso();
    const mission: Mission = { id: `draw-${ev.id.slice(0, 8)}`, for_date: today, sort: 0, type: "draw_challenge", target_skill: null, target_micro_skill: null, est_minutes: 15, payload: { draw_id: ev.id }, status: "todo", completed_at: null, effort_minutes: null };
    addExtraMission(mission);
    // fresh-start boost: one bonus rest day this week (once per draw)
    const wk = weekStart(today);
    grantBonusRest(wk);
    const next = { ...ev, mission_id: mission.id, boost_week: wk };
    write(K.draws, drawEvents().map((e) => (e.id === id ? next : e)));
    return next;
  },
  async dismissDrawDay(id) {
    write(K.draws, drawEvents().map((e) => (e.id === id ? { ...e, dismissed_at: new Date().toISOString() } : e)));
  },
  async getWeeklyReset() {
    await wait(80);
    const today = todayIso();
    const plan = read<Plan>(K.plan);
    const focus = plan?.weakest ?? currentWeakest();
    const s = weeklySummary(ledger(), read<LevelPoint[]>(K.history) ?? [], today, focus, !!currentWeakest());
    const dismissed = (read<string[]>(K.weekly) ?? []).includes(s.week_start);
    return { week_start: s.week_start, effort_minutes: s.effort_minutes, qualified_days: s.qualified_days, active_days: s.active_days, movement: s.movement, focus, focus_share: focus && plan?.allocation?.[focus] != null ? plan.allocation[focus]! : null, best_day: s.best_day, dismissed } satisfies WeeklyResetCard;
  },
  async dismissWeeklyReset(week) {
    write(K.weekly, Array.from(new Set([...(read<string[]>(K.weekly) ?? []), week])));
  },
  async setExperimentOverride(v) {
    write(K.exp, v);
  },
};
