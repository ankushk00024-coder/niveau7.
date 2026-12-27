/**
 * Test site: what happens around a teacher's account — the e-mails that would go out, the team's Updates list, going live, the
 * hosting fee and the reminders. Works on the state it is given; store.ts and account.ts call it.
 */
import type { Locale } from "@/lib/email/templates";
import { AGREEMENT_VERSION } from "../agreement";
import { FOUNDING_TEACHERS, HOSTING_CENTS, HOSTING_REMIND_DAYS, hostingOf, money } from "../money";
import { teacherMail, type TeacherMail } from "../mail";
import { GROUP_MINUTES, mergeChanges, missingFor, problemsIn, type Change, TEAM_TITLE, type TeacherEventKind, type TeacherProfile } from "../teacher";
import type { InstructorStatus } from "../shared";
import type { DemoInstructor, DemoState } from "./seed";

const iso = () => new Date().toISOString();
const DAY = 864e5;
export const TEAM = "team@example.com";
export const origin = () => (typeof window === "undefined" ? "" : window.location.origin);
export const dashboard = () => `${origin()}/teach/dashboard`;
export const inviteLink = (token: string) => `${origin()}/teach/account#i=${token}`;
export const resetLink = (token: string) => `${origin()}/teach/account#r=${token}`;
export const day = (at: string, l: Locale) => new Intl.DateTimeFormat(l === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "long", year: "numeric" }).format(new Date(at));

export const profileOf = (i: DemoInstructor): TeacherProfile => ({
  name: i.name, headline: i.headline, photo_path: i.photo_path, bio: i.bio, teaching_style: i.teaching_style, years_teaching: i.years_teaching, learners_taught: i.learners_taught, country: i.country, city: i.city, timezone: i.timezone, intro_video_url: i.intro_video_url,
  languages: i.languages, specialties: i.specialties, levels: i.levels, exams: i.exams, formats: i.formats, highlights: i.highlights, qualifications: i.qualifications, results: i.results, gallery: i.gallery, sections: i.sections, shared_reviews: i.shared_reviews,
  students_agreed: i.students_agreed, services: i.services ?? [], hours: i.hours ?? [], availability: i.availability,
});
export const mustSign = (i: DemoInstructor) => i.signature?.version !== AGREEMENT_VERSION;
/** What learners see: an unpaid hosting fee hides a live profile. */
export const shown = (i: DemoInstructor): InstructorStatus => {
  const h = hostingOf(i);
  return i.status === "live" && h.kind === "due" && h.hidden ? "paused" : i.status;
};
export const foundingLeft = (s: DemoState) => Math.max(0, FOUNDING_TEACHERS - s.instructors.filter((i) => i.founder).length);

export function mail(s: DemoState, i: DemoInstructor, m: TeacherMail) {
  if (i.email) s.mail.unshift({ id: crypto.randomUUID(), to: i.email, name: i.name, locale: i.locale, block: teacherMail(m, i.locale), at: iso() });
}
/** One line in the team's list and one e-mail. Profile changes made within half an hour of each other stay one message. */
export function tell(s: DemoState, i: DemoInstructor, kind: TeacherEventKind, x: { changes?: Change[]; note?: string; request_id?: string } = {}) {
  const url = `${origin()}/admin/instructors/${i.id}`;
  const write = (changes: Change[], note: string | null) => teacherMail({ kind: "team", who: i.name, title: TEAM_TITLE[kind], note, changes, url }, "en");
  const open = kind === "changed" && x.changes ? s.events.find((e) => e.instructor_id === i.id && e.kind === "changed" && !e.note && Date.now() - new Date(e.updated_at).getTime() < GROUP_MINUTES * 60_000) : undefined;
  if (open) {
    open.changes = mergeChanges(open.changes, x.changes!);
    Object.assign(open, { updated_at: iso(), read: false });
    const m = s.mail.find((y) => y.id === open.mail_id);
    if (!open.changes.length) {
      s.events = s.events.filter((e) => e !== open);
      s.mail = s.mail.filter((y) => y !== m);
    } else if (m) Object.assign(m, { block: write(open.changes, null), at: iso() });
    return;
  }
  const mail_id = crypto.randomUUID();
  s.mail.unshift({ id: mail_id, to: TEAM, name: null, locale: "en", block: write(x.changes ?? [], x.note ?? null), at: iso() });
  s.events.unshift({ id: crypto.randomUUID(), instructor_id: i.id, kind, at: iso(), updated_at: iso(), read: false, changes: x.changes ?? [], note: x.note ?? null, request_id: x.request_id, mail_id });
}

const fail = (e: string): never => {
  throw new Error(e);
};
function ready(i: DemoInstructor) {
  if (mustSign(i)) fail("unsigned");
  if (missingFor(profileOf(i)).length) fail("incomplete");
  if (problemsIn(profileOf(i)).length) fail("profile_problem");
}
/** The only way onto the learners' list: signed, complete, nothing forbidden in it. The first five to publish are founders. */
export function goLive(s: DemoState, i: DemoInstructor) {
  ready(i);
  const first = !i.published_at;
  Object.assign(i, { status: "live", review_at: null, review_note: null, updated_at: iso() });
  if (first) {
    i.founder = foundingLeft(s) > 0;
    i.published_at = iso();
    mail(s, i, { kind: "published", url: dashboard() });
  }
  return first;
}

/** A new profile goes to the team first; only the team puts it in front of learners. */
export function askReview(s: DemoState, i: DemoInstructor) {
  if (i.review_at) return;
  ready(i);
  i.review_at = iso();
  tell(s, i, "review", { note: i.review_note ? `Sent again. You had asked: “${i.review_note}”` : "Learners can’t see it until you approve it." });
}

/** Reminders that a real clock would send. Returns true when something was sent. */
export function sweep(s: DemoState): boolean {
  let sent = false;
  for (const i of s.instructors) {
    const a = i.account;
    if (a.invited_at && !a.reminded && !i.published_at && !i.review_at && !i.review_note && i.status === "draft" && Date.now() - new Date(a.invited_at).getTime() > 2 * DAY) {
      a.reminded = true;
      mail(s, i, { kind: "finish", url: a.password || !a.invite ? dashboard() : inviteLink(a.invite) });
      sent = true;
    }
    const h = hostingOf(i);
    if (h.kind === "free" && i.status === "live" && i.hosting_reminded !== h.until && new Date(h.until).getTime() - Date.now() < HOSTING_REMIND_DAYS * DAY) {
      i.hosting_reminded = h.until;
      mail(s, i, { kind: "hosting", amount: money(HOSTING_CENTS, i.locale), date: day(h.until, i.locale), url: dashboard() });
      sent = true;
    }
  }
  return sent;
}
