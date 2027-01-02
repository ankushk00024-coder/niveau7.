/**
 * E-mails around teachers' accounts (server only). The database keeps two lists: e-mails waiting for a teacher (instructor_mail) and
 * updates for the team (instructor_events). `flushTeacherMail` sends what is due; it runs right after the action that caused an
 * e-mail and again every 15 minutes, and each e-mail is handed out once.
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render, type Locale } from "@/lib/email/templates";
import { teacherMail, type TeacherMail } from "../mail";
import { tidyScript, type Script } from "../marketing";
import { HOSTING_CENTS, money } from "../money";
import { inZone, knownZone } from "../zones";
import { keyHash, newKey } from "../portal";
import { TEAM_TITLE, type Change, type TeacherEventKind } from "../teacher";

if (typeof window !== "undefined") throw new Error("server-only");

/** Where the team reads updates. */
const TEAM = () => process.env.TEAM_EMAIL || "hello@parle7.com";
export const dashboardUrl = (tab?: string) => `${appUrl()}/teach/dashboard${tab ? `?tab=${tab}` : ""}`;
export const accountUrl = (kind: "i" | "r", token: string) => `${appUrl()}/teach/account#${kind}=${token}`;
const day = (at: string, l: Locale) => new Intl.DateTimeFormat(l === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto" }).format(new Date(at));
const L = (x: string | null | undefined): Locale => (x === "fr" ? "fr" : "en");

export async function sendTeacher(to: { email: string; name: string; locale?: string | null }, m: TeacherMail) {
  const locale = L(to.locale);
  return sendEmail({ email: to.email, name: to.name }, render("instructor_account", { locale, name: to.name, appUrl: appUrl(), block: teacherMail(m, locale) }), `instructor_${m.kind}`);
}

type Row = { id: number; kind: string; data: Record<string, string | number | null> & { script?: Script }; instructor_id: string; name: string; email: string; locale: string; has_account: boolean };
async function words(r: Row): Promise<TeacherMail | null> {
  const l = L(r.locale);
  const d = r.data;
  const cash = (x: unknown) => money(Number(x), l);
  switch (r.kind) {
    case "signed": return { kind: "signed", signed: String(d.signed), version: String(d.version), date: day(String(d.at), l), url: dashboardUrl("team") };
    case "published": return { kind: "published", url: dashboardUrl() };
    case "fix": return { kind: "fix", note: String(d.note), url: dashboardUrl("profile") };
    case "sold": return { kind: "sold", service: String(d.service), learner: String(d.learner), price: cash(d.price), share: cash(d.share), url: dashboardUrl(), ...(d.questions ? { questions: String(d.questions) } : {}), ...(d.asked_for && knownZone(d.timezone as string) ? { asked: inZone(String(d.asked_for), String(d.timezone), l === "fr") } : {}) };
    case "hosting": return { kind: "hosting", amount: money(HOSTING_CENTS, l), date: day(String(d.until), l), url: dashboardUrl("earnings") };
    case "paid": return { kind: "paid", amount: cash(d.amount), sessions: Number(d.sessions), reference: d.reference ? String(d.reference) : null, url: dashboardUrl("earnings") };
    case "answer": return { kind: "answer", question: String(d.question), answer: String(d.answer), url: dashboardUrl("team") };
    case "marketing": return { kind: "marketing", script: tidyScript(d.script!), url: dashboardUrl("marketing") };
    case "video_ok": return { kind: "video_ok", url: dashboardUrl("marketing") };
    case "video_fix": return { kind: "video_fix", note: String(d.note), url: dashboardUrl("marketing") };
    case "demo_asked": case "demo_confirm": case "demo_soon": case "demo_tell":
      return { kind: r.kind, learner: String(d.learner), when: inZone(String(d.starts_at), knownZone(d.timezone as string) ?? "America/Toronto", l === "fr"), url: r.kind === "demo_tell" ? dashboardUrl() : `${dashboardUrl()}?t=${d.thread}` };
    case "finish": {
      if (r.has_account) return { kind: "finish", url: dashboardUrl() };
      const token = newKey(); // no account yet: the reminder carries a fresh "create my account" link
      await serviceRpc("teacher_invite_renew", { p_id: r.instructor_id, p_token: await keyHash(token) });
      return { kind: "finish", url: accountUrl("i", token) };
    }
    default: return null;
  }
}

export async function flushTeacherMail(): Promise<{ teachers: number; team: number }> {
  const rep = { teachers: 0, team: 0 };
  if (!emailConfigured()) return rep;
  try {
    for (const r of (await serviceRpc<Row[]>("teacher_mail_claim", { p_limit: 20 })) ?? []) {
      const m = await words(r);
      const sent = m ? await sendTeacher(r, m) : { ok: false, error: "unknown_kind" };
      if (sent.ok) {
        rep.teachers++;
        await serviceRpc("teacher_mail_sent", { p_id: r.id });
      } else blog("warn", "teacher_mail_failed", { kind: r.kind, instructor: r.instructor_id, error: sent.error ?? "" });
    }
    type Ev = { id: string; kind: TeacherEventKind; note: string | null; changes: Change[]; instructor_id: string; name: string };
    for (const e of (await serviceRpc<Ev[]>("teacher_events_claim", {})) ?? []) {
      const m: TeacherMail = { kind: "team", who: e.name, title: TEAM_TITLE[e.kind], note: e.note, changes: e.changes, url: `${appUrl()}/admin/instructors/${e.instructor_id}` };
      const sent = await sendTeacher({ email: TEAM(), name: "Parlé 7" }, m);
      if (sent.ok) rep.team++;
      else {
        await serviceRpc("teacher_event_unsent", { p_id: e.id });
        blog("warn", "teacher_event_mail_failed", { kind: e.kind, error: sent.error ?? "" });
        break; // the mailer has a problem: the rest waits for the next run
      }
    }
  } catch (e) {
    blog("warn", "teacher_mail_flush_failed", { error: errText(e) });
  }
  return rep;
}
