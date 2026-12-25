/**
 * The instructor test site's backend, in the browser: same operations and rules as the real one (connect, chat with hidden
 * contact details, Google Meet sessions, notes, reviews, applications, publishing) plus session payments with Parlé 7's
 * commission. State lives in localStorage, so every window of the same browser sees the same data at once.
 */
import type { AdminInstructor, AdminInstructorDetail, InstructorSaveInput, ApplicationStatus } from "@/lib/admin/types";
import type { ApplicationInput } from "../apply";
import { contactScan, normalizeMeet, splitNumber } from "../shared";
import type { InstructorCard, InstructorProfile, InstructorsList, LearnerThread, LearnerThreadSummary, PortalData, PortalLearner, PortalThread, ThreadMessage, ThreadSession } from "../shared";
import { cleanHours, DEMO_MINUTES, openSlots } from "../intro";
import { autoReleaseDue, MAX_PRICE_CENTS, MIN_PRICE_CENTS, refundOnCancel, totals, type MoneyRow, type SessionAction } from "../money";
import { ME, seed, VERSION, type DemoInstructor, type DemoLearner, type DemoMessage, type DemoSession, type DemoState, type DemoThread } from "./seed";

const KEY = "p7.instructor-test";
const CHANGED = "p7-instructor-test";
type Side = "learner" | "instructor";
const fail = (e: string): never => {
  throw new Error(e);
};
const iso = () => new Date().toISOString();
const clone = <T>(x: T): T => (x === undefined ? x : (JSON.parse(JSON.stringify(x)) as T));

let memory: DemoState | null = null; // private windows without storage
function get(): DemoState {
  let s: DemoState | null = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY) ?? "null") as DemoState | null;
  } catch {}
  s ??= memory;
  if (!s || s.v !== VERSION) put((s = seed()));
  let moved = false;
  for (const x of s.sessions)
    if (x.pay && autoReleaseDue(x, x.pay.status)) {
      x.pay = { ...x.pay, status: "released", released_at: iso() };
      x.status = "done";
      moved = true;
    }
  if (moved) put(s);
  return s;
}
function put(s: DemoState) {
  memory = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
function change<T>(fn: (s: DemoState) => T): T {
  const s = get();
  const r = fn(s);
  put(s);
  if (typeof BroadcastChannel !== "undefined") {
    const c = new BroadcastChannel(CHANGED);
    c.postMessage(1);
    c.close();
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGED));
  return clone(r);
}
/** Calls back when anything changed, in this window or another one. */
export function onDemoChange(fn: () => void): () => void {
  window.addEventListener(CHANGED, fn);
  const c = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANGED) : null;
  if (c) c.onmessage = fn;
  return () => {
    window.removeEventListener(CHANGED, fn);
    c?.close();
  };
}
export function resetDemo() {
  change((s) => Object.assign(s, seed()));
}

// ── helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const inst = (s: DemoState, id: string): DemoInstructor => s.instructors.find((i) => i.id === id) ?? fail("not_found");
const thread = (s: DemoState, id: string): DemoThread => s.threads.find((t) => t.id === id) ?? fail("not_found");
const learner = (s: DemoState, id: string): DemoLearner => s.learners.find((l) => l.id === id)!;
const msgsOf = (s: DemoState, t: string) => s.messages.filter((m) => m.thread_id === t);
const unread = (s: DemoState, t: DemoThread, side: Side) => msgsOf(s, t.id).filter((m) => m.sender !== side && m.sender !== "system" && m.id > t.seen[side]).length;
const lastAt = (s: DemoState, t: DemoThread) => msgsOf(s, t.id).at(-1)?.created_at ?? t.created_at;
const byRecent = (s: DemoState) => (a: DemoThread, b: DemoThread) => lastAt(s, b).localeCompare(lastAt(s, a));
const shortName = (n: string) => n.split(/\s+/).map((p, i) => (i ? `${p[0]}.` : p)).slice(0, 2).join(" ");
const portalLearner = (s: DemoState, t: DemoThread): PortalLearner => {
  const l = learner(s, t.learner_id);
  return { name: shortName(l.name), exam: l.exam, exam_date: l.exam_date, since: t.created_at };
};
const isOver = (x: { starts_at: string; minutes: number }) => new Date(x.starts_at).getTime() + x.minutes * 60_000 < Date.now();
const upcoming = (x: DemoSession) => x.status === "scheduled" && !isOver(x);

/** The learner gets the Meet link only once the session is paid. */
const viewSession = (x: DemoSession, side: Side): ThreadSession => ({
  id: x.id, title: x.title, starts_at: x.starts_at, minutes: x.minutes, status: x.status, pay: x.pay, demo: x.demo,
  meet_url: side === "learner" && x.pay && !["held", "released", "paid_out", "disputed"].includes(x.pay.status) ? "" : x.meet_url,
});
function viewMessage(s: DemoState, m: DemoMessage, side: Side): ThreadMessage {
  const out: ThreadMessage = { id: m.id, sender: m.sender, kind: m.kind, body: m.body, flagged: m.flagged, created_at: m.created_at, data: {} };
  const x = m.session_id && s.sessions.find((y) => y.id === m.session_id);
  if (x) {
    const v = viewSession(x, side);
    out.data = { session_id: x.id, title: v.title, starts_at: v.starts_at, minutes: v.minutes, meet_url: v.meet_url, status: v.status, pay: v.pay, demo: v.demo };
  }
  const n = m.note_id && s.notes.find((y) => y.id === m.note_id);
  if (n) out.data = { note_id: n.id, title: n.title, body: n.body };
  return out;
}
function last(s: DemoState, t: DemoThread) {
  const m = msgsOf(s, t.id).filter((x) => x.kind !== "system").at(-1);
  return m ? { sender: m.sender, kind: m.kind, body: m.body } : null;
}
function post(s: DemoState, t: DemoThread, sender: Side, body: string, x: Partial<DemoMessage> = {}): { reasons: string[] } {
  const raw = body.trim();
  if (!raw) fail("empty");
  if (raw.length > 4000) fail("too_long");
  if (t.status !== "open") fail("closed");
  const scan = contactScan(raw);
  const reasons: string[] = [...scan.reasons];
  let text = scan.text;
  // a phone number sent in pieces ("987", "654", "3210"): hide every piece
  if (!reasons.length && !x.kind) {
    const mine = msgsOf(s, t.id).filter((m) => m.sender === sender && m.kind === "text" && Date.now() - new Date(m.created_at).getTime() < 15 * 60_000).slice(-9);
    const n = splitNumber(mine.map((m) => m.raw ?? m.body), raw);
    if (n > 0) {
      for (const m of mine.slice(-n)) Object.assign(m, { raw: m.raw ?? m.body, body: "•••", flagged: true, reasons: ["phone"] });
      text = "•••";
      reasons.push("phone");
    }
  }
  s.messages.push({ id: s.next++, thread_id: t.id, sender, kind: "text", body: text, flagged: reasons.length > 0, reasons, ...(reasons.length ? { raw } : {}), created_at: iso(), ...x });
  return { reasons };
}
function rating(s: DemoState, id: string) {
  const r = s.reviews.filter((x) => x.instructor_id === id && !x.hidden);
  return { rating: r.length ? Math.round((r.reduce((a, x) => a + x.rating, 0) / r.length) * 10) / 10 : null, reviews: r.length };
}
function card(s: DemoState, i: DemoInstructor): InstructorCard {
  return {
    id: i.id, slug: i.slug, name: i.name, headline: i.headline, photo_path: i.photo_path, years_teaching: i.years_teaching, learners_taught: i.learners_taught, languages: i.languages, specialties: i.specialties,
    levels: i.levels, exams: i.exams, formats: i.formats, country: i.country, city: i.city, featured: i.featured, highlights: i.highlights, hourly_cents: i.hourly_cents ?? null,
    ...rating(s, i.id), learners: s.threads.filter((t) => t.instructor_id === i.id).length,
  };
}
const moneyRow = (s: DemoState, x: DemoSession): MoneyRow => {
  const t = thread(s, x.thread_id);
  const i = inst(s, t.instructor_id);
  return { id: x.id, instructor_id: i.id, instructor: i.name, learner: shortName(learner(s, t.learner_id).name), title: x.title, starts_at: x.starts_at, pay: x.pay! };
};
const busyOf = (s: DemoState, instructor: string) => s.sessions.filter((x) => x.status === "scheduled" && thread(s, x.thread_id).instructor_id === instructor);
const slotsOf = (s: DemoState, i: DemoInstructor) => (i.status === "live" ? openSlots(cleanHours(i.hours), i.timezone, busyOf(s, i.id)) : []);
const moneyRows = (s: DemoState, instructor?: string) =>
  s.sessions.filter((x) => x.pay).map((x) => moneyRow(s, x)).filter((r) => !instructor || r.instructor_id === instructor).sort((a, b) => b.starts_at.localeCompare(a.starts_at));
const session = (s: DemoState, id: string): DemoSession => s.sessions.find((x) => x.id === id) ?? fail("not_found");
const release = (x: DemoSession) => {
  x.status = "done";
  x.pay = { ...x.pay!, status: "released", released_at: iso() };
};

/** The tester's conversation with an instructor, opened if needed. */
function reach(s: DemoState, i: DemoInstructor): DemoThread {
  let t = s.threads.find((x) => x.instructor_id === i.id && x.learner_id === ME);
  if (t) return t;
  if (i.status !== "live") fail("not_available");
  t = { id: crypto.randomUUID(), instructor_id: i.id, learner_id: ME, status: "open", created_at: iso(), seen: { learner: 0, instructor: 0 } };
  s.threads.push(t);
  s.messages.push({ id: s.next++, thread_id: t.id, sender: "system", kind: "system", body: "connected", flagged: false, reasons: [], created_at: iso() });
  return t;
}

// ── learner ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export const demoLearner = {
  list(): InstructorsList {
    const s = get();
    return {
      live: s.instructors.filter((i) => i.status === "live").sort((a, b) => Number(b.featured) - Number(a.featured)).map((i) => card(s, i)),
      interested: s.interested,
      unread: s.threads.filter((t) => t.learner_id === ME).reduce((n, t) => n + unread(s, t, "learner"), 0),
    };
  },
  get(slug: string): InstructorProfile | null {
    const s = get();
    const i = s.instructors.find((x) => x.slug === slug && (x.status === "live" || x.status === "paused"));
    if (!i) return null;
    const t = s.threads.find((x) => x.instructor_id === i.id && x.learner_id === ME);
    const demo = t && s.sessions.find((x) => x.thread_id === t.id && x.demo && x.status !== "cancelled");
    return {
      ...card(s, i), bio: i.bio, teaching_style: i.teaching_style, availability: i.availability, intro_video_url: i.intro_video_url, qualifications: i.qualifications, results: i.results, timezone: i.timezone, status: i.status,
      review_list: s.reviews.filter((r) => r.instructor_id === i.id && !r.hidden).map((r) => ({ name: r.name, rating: r.rating, body: r.body, created_at: r.created_at, me: r.learner_id === ME })),
      my_thread: t?.id ?? null, services: i.services ?? null, hours: cleanHours(i.hours), demo_slots: demo ? [] : slotsOf(s, i),
      my_demo: demo ? { starts_at: demo.starts_at, confirmed: !!demo.meet_url, over: isOver(demo) } : null,
      can_review: !!t && s.sessions.some((x) => x.thread_id === t.id && x.status === "done" && !!x.pay && ["released", "paid_out"].includes(x.pay.status)),
    };
  },
  interest: () => change((s) => void (s.interested = true)),
  connect: (instructorId: string, body: string) => change((s) => { const t = reach(s, inst(s, instructorId)); return { thread: t.id, message: post(s, t, "learner", body) }; }),
  bookDemo: (instructorId: string, startsAt: string) =>
    change((s) => {
      const i = inst(s, instructorId);
      if (i.status !== "live") fail("not_available");
      const mine = s.threads.find((x) => x.instructor_id === i.id && x.learner_id === ME);
      if (mine && s.sessions.some((x) => x.thread_id === mine.id && x.demo && x.status !== "cancelled")) fail("demo_used");
      if (!slotsOf(s, i).includes(startsAt)) fail("slot_taken");
      const t = reach(s, i);
      if (t.status !== "open") fail("closed");
      const x: DemoSession = { id: crypto.randomUUID(), thread_id: t.id, title: "Demo", starts_at: startsAt, minutes: DEMO_MINUTES, meet_url: "", status: "scheduled", demo: true };
      s.sessions.push(x);
      post(s, t, "learner", x.title, { kind: "session", session_id: x.id });
      return { thread: t.id };
    }),
  threads(): LearnerThreadSummary[] {
    const s = get();
    return s.threads.filter((t) => t.learner_id === ME).sort(byRecent(s)).map((t) => {
      const i = inst(s, t.instructor_id);
      const n = s.sessions.filter((x) => x.thread_id === t.id && upcoming(x)).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
      return {
        id: t.id, status: t.status, unread: unread(s, t, "learner"), last_message_at: lastAt(s, t), last: last(s, t), next_session: n ? viewSession(n, "learner") : null,
        instructor: { id: i.id, slug: i.slug, name: i.name, photo_path: i.photo_path, headline: i.headline, status: i.status },
      };
    });
  },
  thread(id: string, after = 0): LearnerThread {
    const s = get();
    const t = thread(s, id);
    if (t.learner_id !== ME) fail("not_found");
    markSeen(t, "learner");
    const i = inst(s, t.instructor_id);
    return {
      id, status: t.status, instructor: { id: i.id, slug: i.slug, name: i.name, photo_path: i.photo_path, headline: i.headline, status: i.status },
      messages: msgsOf(s, id).filter((m) => m.id > after).map((m) => viewMessage(s, m, "learner")),
      notes: s.notes.filter((n) => n.thread_id === id).map(({ thread_id: _t, ...n }) => (void _t, n)).reverse(),
      sessions: s.sessions.filter((x) => x.thread_id === id).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map((x) => viewSession(x, "learner")),
    };
  },
  send: (id: string, body: string) => change((s) => (thread(s, id).learner_id === ME ? post(s, thread(s, id), "learner", body) : fail("not_found"))),
  review: (instructorId: string, stars: number, body: string) =>
    change((s) => {
      const t = s.threads.find((x) => x.instructor_id === instructorId && x.learner_id === ME);
      if (!t || !s.sessions.some((x) => x.thread_id === t.id && x.status === "done" && !!x.pay)) fail("no_session");
      if (!(stars >= 1 && stars <= 5)) fail("validation");
      s.reviews = s.reviews.filter((r) => !(r.instructor_id === instructorId && r.learner_id === ME));
      s.reviews.unshift({ instructor_id: instructorId, learner_id: ME, name: shortName(learner(s, ME).name), rating: Math.round(stars), body: contactScan(body.trim().slice(0, 1000)).text || null, created_at: iso(), hidden: false });
    }),
  act: (sessionId: string, action: SessionAction, detail?: string) => change((s) => (thread(s, session(s, sessionId).thread_id).learner_id === ME ? act(s, sessionId, action, "learner", detail) : fail("not_found"))),
};

/** Reading a conversation marks it read (only written when something changed, so windows don't wake each other for nothing). */
function markSeen(t: DemoThread, side: Side) {
  const s = get();
  const x = thread(s, t.id);
  const top = msgsOf(s, t.id).at(-1)?.id ?? 0;
  if (x.seen[side] >= top) return;
  x.seen[side] = top;
  put(s);
}

/** The one place a session changes state, with who is allowed to do what and when. */
function act(s: DemoState, id: string, action: SessionAction, by: Side, detail?: string) {
  const x = session(s, id);
  const st = x.pay?.status;
  if (!x.pay) {
    // a free demo call: the instructor confirms it with a Meet link, either side can call it off
    if (x.status !== "scheduled") fail("bad_state");
    if (action === "accept") {
      if (by !== "instructor" || isOver(x)) fail("bad_state");
      x.meet_url = normalizeMeet(detail ?? "") ?? fail("bad_meet");
    } else if (action === "cancel" && !isOver(x)) x.status = "cancelled";
    else if (action === "done" && by === "instructor" && isOver(x)) x.status = "done";
    else fail("bad_state");
    return { ok: true as const };
  }
  if (action === "pay") {
    if (by !== "learner" || st !== "awaiting" || x.status !== "scheduled") fail("bad_state");
    if (isOver(x)) fail("bad_time");
    x.pay = { ...x.pay, status: "held", paid_at: iso() };
  } else if (action === "cancel") {
    if (x.status !== "scheduled" || isOver(x)) fail("bad_state");
    if (st === "awaiting") x.status = "cancelled";
    else if (st === "held") {
      const refund = refundOnCancel({ price_cents: x.pay.price_cents, starts_at: x.starts_at }, by);
      x.status = "cancelled";
      x.pay = refund ? { ...x.pay, status: "refunded", refund_cents: refund } : { ...x.pay, status: "released", released_at: iso() };
    } else fail("bad_state");
  } else if (action === "done") {
    // the instructor says it happened; the money still waits for the learner (or 48 hours)
    if (by !== "instructor" || st !== "held" || !isOver(x)) fail("bad_state");
    x.status = "done";
  } else if (action === "confirm") {
    if (by !== "learner" || st !== "held" || !isOver(x)) fail("bad_state");
    release(x);
  } else if (action === "report") {
    if (by !== "learner" || st !== "held" || !isOver(x)) fail("bad_state");
    x.pay = { ...x.pay, status: "disputed", problem: (detail ?? "").trim().slice(0, 1000) || null };
  }
  return { ok: true as const };
}

// ── instructor dashboard ─────────────────────────────────────────────────────────────────────────────────────────────
export const demoKey = (instructorId: string) => `demo_${instructorId}`.padEnd(43, "_");
function owner(s: DemoState, key: string): DemoInstructor {
  const i = s.instructors.find((x) => demoKey(x.id) === key);
  if (!i || !i.has_portal || i.status === "archived") fail("not_found");
  return i!;
}
const ownThread = (s: DemoState, key: string, id: string) => {
  const t = thread(s, id);
  if (t.instructor_id !== owner(s, key).id) fail("not_found");
  return t;
};
export const demoPortal = {
  load(key: string): PortalData {
    const s = get();
    const i = owner(s, key);
    const ts = s.threads.filter((t) => t.instructor_id === i.id).sort(byRecent(s));
    const ids = new Set(ts.map((t) => t.id));
    const se = s.sessions.filter((x) => ids.has(x.thread_id));
    const rows = moneyRows(s, i.id);
    return {
      profile: { ...card(s, i), status: i.status, bio: i.bio, availability: i.availability, timezone: i.timezone },
      stats: {
        learners: ts.length, new_7d: ts.filter((t) => Date.now() - new Date(t.created_at).getTime() < 7 * 864e5).length, unread: ts.reduce((n, t) => n + unread(s, t, "instructor"), 0),
        sessions_upcoming: se.filter(upcoming).length, sessions_done: se.filter((x) => x.status === "done").length, notes: s.notes.filter((n) => ids.has(n.thread_id)).length,
        flags: s.messages.filter((m) => ids.has(m.thread_id) && m.flagged && m.sender === "instructor").length,
      },
      threads: ts.map((t) => ({ id: t.id, status: t.status, unread: unread(s, t, "instructor"), last_message_at: lastAt(s, t), created_at: t.created_at, learner: portalLearner(s, t), last: last(s, t) })),
      upcoming: se.filter(upcoming).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map((x) => ({ ...viewSession(x, "instructor"), thread_id: x.thread_id, learner: portalLearner(s, thread(s, x.thread_id)) })),
      reviews: s.reviews.filter((r) => r.instructor_id === i.id && !r.hidden).map(({ name, rating: stars, body, created_at }) => ({ name, rating: stars, body, created_at })),
      money: { commission_pct: i.commission_pct ?? s.commission_pct, payouts_ready: i.payouts_ready, totals: totals(rows), rows },
    };
  },
  thread(key: string, id: string, after = 0): PortalThread {
    const s = get();
    const t = ownThread(s, key, id);
    markSeen(t, "instructor");
    return {
      id, status: t.status, learner: portalLearner(s, t), messages: msgsOf(s, id).filter((m) => m.id > after).map((m) => viewMessage(s, m, "instructor")),
      notes: s.notes.filter((n) => n.thread_id === id).map(({ thread_id: _t, ...n }) => (void _t, n)).reverse(),
      sessions: s.sessions.filter((x) => x.thread_id === id).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map((x) => viewSession(x, "instructor")),
    };
  },
  send: (key: string, id: string, body: string) => change((s) => ({ ok: true as const, message: post(s, ownThread(s, key, id), "instructor", body) })),
  session: (key: string, id: string, p: { title: string; starts_at: string; minutes: number; meet_url: string; price_cents?: number }) =>
    change((s) => {
      const t = ownThread(s, key, id);
      const i = owner(s, key);
      const meet = normalizeMeet(p.meet_url) ?? fail("bad_meet");
      const at = new Date(p.starts_at).getTime();
      if (!(at > Date.now() - 15 * 60_000 && at < Date.now() + 120 * 864e5)) fail("bad_time");
      if (!(p.minutes >= 15 && p.minutes <= 180)) fail("bad_minutes");
      const price = Math.round(p.price_cents ?? 0);
      if (!(price >= MIN_PRICE_CENTS && price <= MAX_PRICE_CENTS)) fail("bad_price");
      const title = contactScan(p.title.trim().slice(0, 120)).text;
      if (title.length < 2) fail("validation");
      const x: DemoSession = {
        id: crypto.randomUUID(), thread_id: t.id, title, starts_at: new Date(at).toISOString(), minutes: p.minutes, meet_url: meet!, status: "scheduled",
        pay: { price_cents: price, commission_pct: i.commission_pct ?? s.commission_pct, status: "awaiting" }, // the commission is fixed the day the session is offered
      };
      s.sessions.push(x);
      post(s, t, "instructor", title, { kind: "session", session_id: x.id });
      return { ok: true as const };
    }),
  note: (key: string, id: string, n: { title: string; body: string }) =>
    change((s) => {
      const t = ownThread(s, key, id);
      const title = contactScan(n.title.trim().slice(0, 120));
      const body = contactScan(n.body.slice(0, 20000));
      if (title.text.length < 2 || !body.text.trim()) fail("empty");
      const x = { id: crypto.randomUUID(), thread_id: t.id, title: title.text, body: body.text, created_at: iso() };
      s.notes.push(x);
      const reasons = [...new Set([...title.reasons, ...body.reasons])];
      post(s, t, "instructor", title.text, { kind: "note", note_id: x.id, flagged: reasons.length > 0, reasons, ...(reasons.length ? { raw: `${n.title}\n${n.body}`.slice(0, 600) } : {}) });
      return { ok: true as const, message: { reasons } };
    }),
  sessionStatus: (key: string, id: string, sid: string, status: "done" | "cancelled" | "scheduled") =>
    change((s) => {
      ownThread(s, key, id);
      if (session(s, sid).thread_id !== id) fail("not_found");
      return act(s, sid, status === "done" ? "done" : "cancel", "instructor");
    }),
  accept: (key: string, id: string, sid: string, meet: string) =>
    change((s) => {
      ownThread(s, key, id);
      if (session(s, sid).thread_id !== id) fail("not_found");
      return act(s, sid, "accept", "instructor", meet);
    }),
  payouts: (key: string) => change((s) => void (owner(s, key).payouts_ready = true)),
};

export function demoApply(v: Omit<ApplicationInput, "accept">) {
  change((s) => {
    s.applications.unshift({
      ...v, website: v.website || null, offer_other: v.offer_other || null, offer_type: v.offer_type || "other", id: crypto.randomUUID(), status: "submitted", reviewer_email: null, decision_reason: null, history: [], instructor_id: null, created_at: iso(), updated_at: iso(),
    });
  });
}

// ── staff ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TEAM = "team@example.com";
function adminRow(s: DemoState, i: DemoInstructor): AdminInstructor {
  const ts = s.threads.filter((t) => t.instructor_id === i.id);
  const ids = new Set(ts.map((t) => t.id));
  const ms = s.messages.filter((m) => ids.has(m.thread_id) && m.kind !== "system");
  const { payouts_ready: _p, ...row } = i;
  void _p;
  return {
    ...row,
    stats: {
      learners: ts.length, active_7d: ts.filter((t) => Date.now() - new Date(lastAt(s, t)).getTime() < 7 * 864e5).length, messages: ms.length, sessions: s.sessions.filter((x) => ids.has(x.thread_id)).length,
      notes: s.notes.filter((n) => ids.has(n.thread_id)).length, flags: ms.filter((m) => m.flagged).length, flags_open: ms.filter((m) => m.flagged && !m.reviewed).length, unanswered: ts.filter((t) => unread(s, t, "instructor") > 0).length, ...rating(s, i.id),
    },
  };
}
const slugify = (s: DemoState, name: string, id: string) => {
  const b = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "instructor";
  let x = b;
  for (let n = 2; s.instructors.some((i) => i.slug === x && i.id !== id); n++) x = `${b}-${n}`;
  return x;
};
const blank = (id: string): DemoInstructor => ({
  id, slug: "", status: "draft", featured: false, name: "", headline: null, photo_path: null, bio: null, years_teaching: null, learners_taught: null, languages: ["French", "English"], specialties: [], levels: [], exams: [], formats: ["One-on-one"], highlights: [], country: null, city: null,
  timezone: null, teaching_style: null, availability: null, intro_video_url: null, qualifications: [], results: [], email: null, phone: null, resume_path: null, internal_notes: null, application_id: null, has_portal: false, portal_sent_at: null, portal_sent_to: null, portal_opened_at: null,
  portal_opens: 0, published_at: null, created_at: iso(), updated_at: iso(), hourly_cents: null, commission_pct: null, payouts_ready: false,
});
const portalLink = (id: string) => `${window.location.origin}/teach/dashboard#k=${demoKey(id)}`;

export const demoAdmin = {
  overview() {
    const s = get();
    return {
      instructors: s.instructors.map((i) => adminRow(s, i)),
      applications: { open: s.applications.filter((a) => ["submitted", "in_review", "needs_info"].includes(a.status)).length, new: s.applications.filter((a) => a.status === "submitted").length },
      interest: s.interested ? 1 : 0, flags_open: s.messages.filter((m) => m.flagged && !m.reviewed).length, threads: s.threads.length,
      sessions_week: s.sessions.filter((x) => Math.abs(new Date(x.starts_at).getTime() - Date.now()) < 7 * 864e5).length,
    };
  },
  one(id: string): AdminInstructorDetail | null {
    const s = get();
    const i = s.instructors.find((x) => x.id === id);
    if (!i) return null;
    const ts = s.threads.filter((t) => t.instructor_id === id).sort(byRecent(s));
    const ids = new Set(ts.map((t) => t.id));
    return {
      ...adminRow(s, i),
      threads: ts.map((t) => {
        const ms = msgsOf(s, t.id).filter((m) => m.kind !== "system");
        return {
          id: t.id, learner_id: t.learner_id, learner_name: learner(s, t.learner_id).name, learner_email: null, status: t.status, created_at: t.created_at, last_message_at: lastAt(s, t), instructor_unread: unread(s, t, "instructor"), messages: ms.length,
          from_learner: ms.filter((m) => m.sender === "learner").length, from_instructor: ms.filter((m) => m.sender === "instructor").length, sessions: ms.filter((m) => m.kind === "session").length, notes: ms.filter((m) => m.kind === "note").length, flags: ms.filter((m) => m.flagged).length,
        };
      }),
      flags: s.messages.filter((m) => ids.has(m.thread_id) && m.flagged).reverse().map((m) => ({ message_id: m.id, thread_id: m.thread_id, sender: m.sender as Side, reasons: m.reasons, excerpt: (m.raw ?? m.body).slice(0, 600), reviewed: !!m.reviewed, created_at: m.created_at })),
      sessions: s.sessions.filter((x) => ids.has(x.thread_id)).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).map((x) => ({ id: x.id, thread_id: x.thread_id, title: x.title, starts_at: x.starts_at, minutes: x.minutes, status: x.status, learner_name: learner(s, thread(s, x.thread_id).learner_id).name })),
      review_list: s.reviews.filter((r) => r.instructor_id === id).map(({ instructor_id: _i, ...r }) => (void _i, r)),
    };
  },
  save: (p: InstructorSaveInput) =>
    change((s) => {
      let i = p.id ? inst(s, p.id) : null;
      if (!i) s.instructors.push((i = blank(crypto.randomUUID())));
      const { id: _id, status: _st, ...rest } = p;
      void _id; void _st;
      Object.assign(i, rest, { updated_at: iso() });
      i.slug = slugify(s, p.slug || p.name, i.id);
      return { id: i.id, slug: i.slug };
    }),
  status: (id: string, status: AdminInstructor["status"]) =>
    change((s) => {
      const i = inst(s, id);
      if (status === "live" && !(i.photo_path && i.headline && i.bio && i.years_teaching != null && i.hourly_cents)) fail("incomplete");
      i.status = status;
      if (status === "live") i.published_at ??= iso();
      if (status === "archived") for (const t of s.threads) if (t.instructor_id === id) t.status = "closed";
    }),
  link: (id: string, sentTo?: string) =>
    change((s) => {
      Object.assign(inst(s, id), { has_portal: true, portal_sent_at: iso(), portal_sent_to: sentTo ?? null });
      return { link: portalLink(id) };
    }),
  revoke: (id: string) => change((s) => void (inst(s, id).has_portal = false)),
  flagReviewed: (m: number) => change((s) => void (s.messages.find((x) => x.id === m)!.reviewed = true)),
  hideReview: (i: string, l: string, hidden: boolean) =>
    change((s) => {
      for (const r of s.reviews) if (r.instructor_id === i && r.learner_id === l) r.hidden = hidden;
    }),
  applications: (status: "open" | "all" | ApplicationStatus) =>
    clone(get().applications.filter((a) => status === "all" || (status === "open" ? ["submitted", "in_review", "needs_info"].includes(a.status) : a.status === status))),
  decide: (id: string, status: ApplicationStatus, reason: string) =>
    change((s) => {
      const a = s.applications.find((x) => x.id === id) ?? fail("not_found");
      if (["needs_info", "declined"].includes(status) && !reason.trim()) fail("reason_required");
      Object.assign(a!, { status, decision_reason: reason.trim() || null, reviewer_email: TEAM, updated_at: iso() });
      a!.history.push({ at: iso(), status, by: TEAM, reason: reason.trim() || null });
      return { emailed: false };
    }),
  fromApplication: (id: string) =>
    change((s) => {
      const a = s.applications.find((x) => x.id === id) ?? fail("not_found");
      if (a!.instructor_id) return { id: a!.instructor_id };
      const i = blank(crypto.randomUUID());
      Object.assign(i, { name: a!.name, email: a!.email, country: a!.country, bio: a!.experience, headline: a!.offer_title, qualifications: [{ title: a!.qualifications.slice(0, 200) }], application_id: a!.id });
      i.slug = slugify(s, i.name, i.id);
      s.instructors.push(i);
      a!.instructor_id = i.id;
      return { id: i.id };
    }),
  money() {
    const s = get();
    const rows = moneyRows(s);
    return {
      commission_pct: s.commission_pct, totals: totals(rows), rows,
      instructors: s.instructors.map((i) => ({ id: i.id, name: i.name, photo_path: i.photo_path, commission_pct: i.commission_pct ?? null, payouts_ready: i.payouts_ready, totals: totals(rows.filter((r) => r.instructor_id === i.id)) })),
    };
  },
  setCommission: (pct: number) => change((s) => void (Number.isFinite(pct) && pct >= 0 && pct <= 60 ? (s.commission_pct = pct) : fail("validation"))),
  settle: (sessionId: string, how: "refund" | "release") =>
    change((s) => {
      const x = session(s, sessionId);
      if (x.pay?.status !== "disputed") return fail("bad_state");
      if (how === "release") release(x);
      else {
        x.status = "cancelled";
        x.pay = { ...x.pay, status: "refunded", refund_cents: x.pay.price_cents };
      }
    }),
  payOut: (instructorId: string) =>
    change((s) => {
      if (!inst(s, instructorId).payouts_ready) fail("no_payout_account");
      for (const r of moneyRows(s, instructorId)) if (r.pay.status === "released") session(s, r.id).pay = { ...r.pay, status: "paid_out" };
    }),
};

// ── test tools: move a session in time so the whole flow can be tried in a minute ─────────────────────────────────────
export const demoTools = {
  start: () => change((s) => shift(s, (x) => new Date(Date.now() + 5 * 60_000).toISOString(), (x) => x.status === "scheduled" && (x.pay ? x.pay.status === "held" : !!x.meet_url) && new Date(x.starts_at).getTime() > Date.now())),
  finish: () => change((s) => shift(s, (x) => new Date(Date.now() - (x.minutes + 1) * 60_000).toISOString(), (x) => x.status === "scheduled" && (x.pay ? x.pay.status === "held" : !!x.meet_url) && !isOver(x))),
  skip48: () => change((s) => shift(s, (x) => new Date(Date.now() - (x.minutes + 49 * 60) * 60_000).toISOString(), (x) => x.pay?.status === "held" && isOver(x))),
};
/** Moves the tester's own newest matching session (else anyone's); returns its title or null. */
function shift(s: DemoState, to: (x: DemoSession) => string, ok: (x: DemoSession) => boolean): string | null {
  const c = s.sessions.filter(ok);
  const x = c.filter((y) => thread(s, y.thread_id).learner_id === ME).at(-1) ?? c.at(-1);
  if (!x) return null;
  x.starts_at = to(x);
  return x.title;
}
