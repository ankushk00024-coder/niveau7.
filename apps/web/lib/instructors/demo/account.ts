/** Test site: the teacher's own account (create, sign in, new password) and everything they do with their profile. */
import { AGREEMENT_VERSION, validSignature } from "../agreement";
import { addMonth, hostingOf } from "../money";
import type { AdminDemo } from "../demos";
import { changesBetween, missingFor, problemsIn, tidy, type PayoutMethod, type TeacherAdminInfo, type TeacherEvent, type TeacherProfile, type TeacherStudio } from "../teacher";
import { NO_ACCOUNT, SAMPLE_PASSWORD, type DemoInstructor, type DemoState } from "./seed";
import { change, demoKey, fullProfile, get, inst, owner } from "./store";
import { askReview, day, dashboard, foundingLeft, goLive, inviteLink, mail, mustSign, profileOf, resetLink, tell } from "./team";

const iso = () => new Date().toISOString();
const fail = (e: string): never => {
  throw new Error(e);
};
const token = () => `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
const DAY = 864e5;
const fresh = (at: string | null, ms: number) => !!at && Date.now() - new Date(at).getTime() < ms;

/** Only a fingerprint of a password is ever kept, even on the test site. */
export async function fingerprint(email: string, password: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`parle7:${email.trim().toLowerCase()}:${password}`));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const byInvite = (s: DemoState, t: string) => s.instructors.find((i) => !!t && i.account.invite === t && fresh(i.account.invited_at, 14 * DAY) && i.status !== "archived") ?? fail("link_expired");
const byReset = (s: DemoState, t: string) => s.instructors.find((i) => !!t && i.account.reset === t && fresh(i.account.reset_at, 3600_000) && i.status !== "archived") ?? fail("link_expired");

export const demoAccount = {
  peek(kind: "i" | "r", t: string) {
    const s = get();
    const i = kind === "i" ? byInvite(s, t) : byReset(s, t);
    return { name: i!.name, email: i!.email ?? "" };
  },
  /** Opens the account (or sets a new password) and signs the teacher in. The link works once. */
  setPassword: (kind: "i" | "r", t: string, hash: string) =>
    change((s) => {
      const i = (kind === "i" ? byInvite(s, t) : byReset(s, t))!;
      const first = !i.account.password;
      Object.assign(i.account, { password: hash, invite: null, reset: null, reset_at: null, last_sign_in: iso() });
      i.has_portal = true;
      if (first) tell(s, i, "account");
      return { key: demoKey(i.id) };
    }),
  signIn: (email: string, hash: string, sample: boolean) =>
    change((s) => {
      const i = s.instructors.find((x) => x.email?.toLowerCase() === email.trim().toLowerCase() && x.status !== "archived" && x.has_portal);
      const ok = i?.account.password && (i.account.password === hash || (sample && i.account.password === SAMPLE_PASSWORD));
      if (!i || !ok) return fail("wrong");
      i.account.last_sign_in = iso();
      return { key: demoKey(i.id) };
    }),
  /** Always answers the same, so nobody can find out who has an account. */
  forgot: (email: string) =>
    change((s) => {
      const i = s.instructors.find((x) => x.email?.toLowerCase() === email.trim().toLowerCase() && x.account.password && x.status !== "archived");
      if (!i) return;
      Object.assign(i.account, { reset: token(), reset_at: iso() });
      mail(s, i, { kind: "reset", url: resetLink(i.account.reset!) });
    }),
};

export const demoStudio = {
  load(key: string): TeacherStudio {
    const s = get();
    const i = owner(s, key);
    const p = profileOf(i);
    return {
      id: i.id, slug: i.slug, email: i.email, status: i.status, held: i.held, review: { at: i.review_at ?? null, note: i.review_note ?? null }, profile: p, missing: missingFor(p), signature: i.signature, must_sign: mustSign(i), hosting: hostingOf(i), founding_left: foundingLeft(s),
      requests: s.requests.filter((r) => r.instructor_id === i.id).map(({ instructor_id: _i, ...r }) => (void _i, r)), payout: i.payout, payouts: s.payouts.filter((x) => x.instructor_id === i.id), seen: { base: fullProfile(s, i), review_list: fullProfile(s, i).review_list },
    };
  },
  save: (key: string, draft: TeacherProfile) =>
    change((s) => {
      const i = owner(s, key);
      const before = profileOf(i);
      const p = tidy(draft);
      // a service the team took off stays off until the team brings it back
      const off = new Set((i.services ?? []).filter((x) => x.hidden).map((x) => x.title));
      p.services = p.services.map(({ hidden: _h, ...x }) => (void _h, off.has(x.title) ? { ...x, hidden: true } : x));
      if (problemsIn(p).length) fail("profile_problem");
      if ((i.status === "live" || i.review_at) && missingFor(p).length) fail("incomplete");
      Object.assign(i, p, { updated_at: iso() });
      const changes = changesBetween(tidy(before), p);
      if (i.published_at && changes.length) tell(s, i, "changed", { changes });
    }),
  sign: (key: string, name: string) =>
    change((s) => {
      const i = owner(s, key);
      if (!validSignature(name)) fail("bad_name");
      i.signature = { name: name.trim(), version: AGREEMENT_VERSION, at: iso() };
      mail(s, i, { kind: "signed", signed: i.signature.name, version: AGREEMENT_VERSION, date: day(i.signature.at, i.locale), url: `${dashboard()}?tab=team` });
      tell(s, i, "signed", { note: `Signed as “${i.signature.name}”, version ${AGREEMENT_VERSION}.` });
    }),
  publish: (key: string) =>
    change((s) => {
      const i = owner(s, key);
      if (i.held) fail("held");
      if (i.status === "live") return;
      if (i.status === "draft") return askReview(s, i);
      goLive(s, i);
      tell(s, i, "shown");
    }),
  hide: (key: string) =>
    change((s) => {
      const i = owner(s, key);
      if (i.status !== "live") fail("bad_state");
      i.status = "paused";
      tell(s, i, "hidden");
    }),
  request: (key: string, body: string) =>
    change((s) => {
      const i = owner(s, key);
      const text = body.trim().slice(0, 2000);
      if (text.length < 5) fail("empty");
      const r = { id: crypto.randomUUID(), instructor_id: i.id, body: text, created_at: iso(), done: false, answer: null };
      s.requests.unshift(r);
      tell(s, i, "request", { note: text, request_id: r.id });
    }),
  payout: (key: string, method: PayoutMethod, details: string) =>
    change((s) => {
      const i = owner(s, key);
      const x = details.trim().slice(0, 400);
      if (x.length < 5) fail("empty");
      const was = i.payout;
      i.payout = { method, details: x };
      if (was && (was.method !== method || was.details !== x)) tell(s, i, "changed", { note: "Changed how they are paid. Check with them before the next payout." });
    }),
  payHosting: (key: string) =>
    change((s) => {
      const i = owner(s, key);
      const h = hostingOf(i);
      if (h.kind === "none" || h.kind === "founder") return fail("bad_state");
      i.hosting_paid_until = addMonth(h.kind === "due" ? iso() : h.until);
      tell(s, i, "hosting", { note: `Paid until ${day(i.hosting_paid_until, "en")}.` });
    }),
};

export const demoTeachers = {
  demos(): AdminDemo[] {
    const s = get();
    return s.sessions.filter((x) => x.demo).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).map((x) => {
      const t = s.threads.find((y) => y.id === x.thread_id)!;
      const i = inst(s, t.instructor_id);
      return { id: x.id, starts_at: x.starts_at, booked_at: s.messages.find((m) => m.session_id === x.id)?.created_at ?? x.starts_at, confirmed: !!x.meet_url, status: x.status, outcome: x.outcome ?? null, outcome_at: x.outcome_at ?? null, final: false, instructor_id: i.id, instructor: i.name, photo_path: i.photo_path, learner_id: t.learner_id, learner: s.learners.find((l) => l.id === t.learner_id)?.name ?? "Learner", sent: [] };
    });
  },
  demoSet: (id: string, outcome: "came" | "missed") =>
    change((s) => {
      const x = s.sessions.find((y) => y.id === id && y.demo) ?? fail("not_found");
      Object.assign(x, { outcome, outcome_at: iso(), status: outcome === "came" ? "done" : "cancelled" });
    }),
  info(id: string): TeacherAdminInfo {
    const i: DemoInstructor = inst(get(), id);
    return {
      invited_at: i.account.invited_at, has_account: !!i.account.password, last_sign_in: i.account.last_sign_in, signature: i.signature, must_sign: mustSign(i), held: i.held, review: { at: i.review_at ?? null, note: i.review_note ?? null }, founder: i.founder, hosting: hostingOf(i), payout: i.payout,
      payouts: get().payouts.filter((p) => p.instructor_id === id),
    };
  },
  invite: (id: string) =>
    change((s) => {
      const i = inst(s, id);
      if (!i.email) fail("no_email");
      if (s.instructors.some((x) => x.id !== id && x.email?.toLowerCase() === i.email!.toLowerCase() && x.status !== "archived")) fail("email_taken");
      i.account = { ...NO_ACCOUNT, ...i.account, invite: token(), invited_at: iso() };
      mail(s, i, { kind: "account", url: inviteLink(i.account.invite!) });
      return { sent_to: i.email! };
    }),
  /** The team's answer to a new profile. Approving needs the version that was read. */
  review: (id: string, x: { ok: boolean; note?: string; seen?: string }) =>
    change((s) => {
      const i = inst(s, id);
      if (i.status !== "draft" || !i.review_at) fail("bad_state");
      if (x.ok) {
        if (i.updated_at !== x.seen) fail("conflict");
        if (!goLive(s, i)) mail(s, i, { kind: "published", url: dashboard() });
        return;
      }
      const note = (x.note ?? "").trim().slice(0, 2000);
      if (note.length < 5) fail("reason_required");
      Object.assign(i, { review_at: null, review_note: note });
      mail(s, i, { kind: "fix", note, url: `${dashboard()}?tab=profile` });
    }),
  setFounder: (id: string, on: boolean) => change((s) => void (inst(s, id).founder = on)),
  events(): TeacherEvent[] {
    const s = get();
    return s.events.slice(0, 100).map(({ request_id, mail_id: _m, ...e }) => {
      void _m;
      const i = inst(s, e.instructor_id);
      const r = s.requests.find((x) => x.id === request_id);
      return { ...e, instructor: i.name, photo_path: i.photo_path, request: r && { id: r.id, body: r.body, created_at: r.created_at, done: r.done, answer: r.answer } };
    });
  },
  markRead: (ids: string[]) => change((s) => s.events.forEach((e) => void (ids.includes(e.id) && (e.read = true)))),
  answer: (requestId: string, text: string) =>
    change((s) => {
      const r = s.requests.find((x) => x.id === requestId) ?? fail("not_found");
      if (text.trim().length < 2) fail("reason_required");
      Object.assign(r!, { done: true, answer: text.trim().slice(0, 2000) });
      mail(s, inst(s, r!.instructor_id), { kind: "answer", question: r!.body, answer: r!.answer!, url: `${dashboard()}?tab=team` });
    }),
};
/** Every e-mail the real site would have sent, newest first. */
export const demoMail = () => get().mail;
