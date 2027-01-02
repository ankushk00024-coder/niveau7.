/** Sends what is due around free demo calls: the learner's e-mail and notification (server only; each one is handed out once by the database). */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { pushToUser } from "@/lib/push/server/send";
import { demoMail, type DemoMailKind } from "../demo-mail";
import { clockZone, knownZone } from "../zones";

if (typeof window !== "undefined") throw new Error("server-only");

type Due = { session: string; kind: DemoMailKind; user_id: string; email: string | null; name: string | null; locale: string | null; timezone: string | null; instructor: string; slug: string; thread: string; starts_at: string; meet_url: string | null; missed: number };

/** Nobody's phone buzzes at night for a reminder that can wait; "starting soon" always does. */
export const quietNow = (kind: DemoMailKind, tz: string, now = Date.now()) => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: clockZone(tz), hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  return kind !== "soon" && (h < 7 || h >= 22);
};

export async function flushDemoMail(): Promise<number> {
  if (!emailConfigured()) return 0;
  let sent = 0;
  try {
    const due = (await serviceRpc<Due[]>("demo_mail_claim", { p_limit: 40 })) ?? [];
    await Promise.all(
      due.map(async (d) => {
        const l = d.locale === "fr" ? "fr" : "en";
        const tz = knownZone(d.timezone) ?? "America/Toronto";
        const { push, ...block } = demoMail({ ...d, timezone: tz, chat: `${appUrl()}/app/instructors/messages?t=${d.thread}`, profile: `${appUrl()}/app/instructors/${d.slug}` }, l);
        // confirmed and called off: the phone was told the moment the teacher tapped
        if (d.kind !== "confirmed" && d.kind !== "off" && !quietNow(d.kind, tz)) await pushToUser(d.user_id, { ...push, url: push.url.replace(appUrl(), ""), tag: `demo-${d.session}` });
        if (!d.email) return;
        const r = await sendEmail({ email: d.email, name: d.name }, render("instructor_account", { locale: l, name: d.name, appUrl: appUrl(), block }), `demo_${d.kind}`);
        if (r.ok) sent++;
        else {
          blog("warn", "demo_mail_failed", { kind: d.kind, session: d.session, error: r.error ?? "" });
          await serviceRpc("demo_mail_unsent", { p_session: d.session, p_kind: d.kind });
        }
      }),
    );
  } catch (e) {
    blog("warn", "demo_mail_flush_failed", { error: errText(e) });
  }
  return sent;
}
