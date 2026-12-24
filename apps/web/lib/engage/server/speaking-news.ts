/**
 * One-off news for everyone who has tried speaking ("it is much better now"), sent twice a day apart (server only).
 * The in-app message is the claim: its id is fixed per person and round, so inserting it a second time does nothing and nobody can get
 * the same round twice, even if two runs overlap. `bucket` names the round, `arm` says what happened to the e-mail.
 */
if (typeof window !== "undefined") throw new Error("speaking news is server-only");

import { serviceRest } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { appUrl, sendEmail, SPEAKING_NEWS_TAG } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { stopUrl } from "@/lib/email/unsubscribe";
import { engagePush } from "@/lib/engage/messages";
import { pushToUser } from "@/lib/push/server/send";

export type Round = 1 | 2;
type Note = { id: string; user_id: string };
type Profile = { id: string; display_name: string | null; ui_locale: string | null };
type Prefs = { user_id: string; email: boolean | null; push: boolean | null };

const PAGE = 1000;
/** Every row, page by page (the API returns at most 1,000 at a time). */
async function all<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = await serviceRest<T[]>(`rest/v1/${path}&limit=${PAGE}&offset=${from}`);
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

export async function noteId(userId: string, round: Round): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`speaking-news:${round}:${userId}`))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

/** Round 1: learners who opened speaking or pronunciation. Round 2: the people of round 1, from 20 hours to 3 days later. */
async function audience(round: Round): Promise<Profile[]> {
  const now = Date.now();
  const iso = (h: number) => encodeURIComponent(new Date(now - h * 3_600_000).toISOString());
  const tried =
    round === 1
      ? (
          await Promise.all([
            all<{ user_id: string }>("learning_sessions?select=user_id&module=in.(speaking,pronunciation)&order=id"),
            all<{ user_id: string }>("practice_results?select=user_id&module=in.(speaking,pronunciation)&order=id"),
          ])
        ).flat()
      : await all<{ user_id: string }>(`notifications?select=user_id&bucket=eq.speaking_news_1&sent_at=lte.${iso(20)}&sent_at=gte.${iso(72)}&order=id`);
  const ids = new Set(tried.map((r) => r.user_id));
  const [profiles, stops] = await Promise.all([
    all<Profile>("profiles?select=id,display_name,ui_locale&role=eq.learner&order=id"),
    all<{ user_id: string; starts_at: string; ends_at: string | null }>("account_suspensions?select=user_id,starts_at,ends_at&lifted_at=is.null&order=id"),
  ]);
  const blocked = new Set(stops.filter((s) => Date.parse(s.starts_at) <= now && (!s.ends_at || Date.parse(s.ends_at) > now)).map((s) => s.user_id));
  return profiles.filter((p) => ids.has(p.id) && !blocked.has(p.id));
}

export async function speakingNews(round: Round, dry = false) {
  const people = await audience(round);
  const rep = { round, people: people.length, new: 0, retried: 0, email_ok: 0, email_failed: 0, email_off: 0, push_ok: 0, push_failed: 0 };
  if (dry || !people.length) return rep;
  const byId = new Map(people.map((p) => [p.id, p]));
  const prefs = new Map((await all<Prefs>("reminder_prefs?select=user_id,email,push&order=user_id")).map((p) => [p.user_id, p]));

  const copy = { en: engagePush("msg_speaking", "en", { nth: round }), fr: engagePush("msg_speaking", "fr", { nth: round }) };
  const bucket = `speaking_news_${round}`;
  const failed = await all<Note>(`notifications?select=id,user_id&bucket=eq.${bucket}&arm=eq.failed&order=id`);
  const rows = await Promise.all(
    people.map(async (p) => ({
      id: await noteId(p.id, round), user_id: p.id, kind: "reminder", bucket, href: copy.en.url,
      title_en: copy.en.title, title_fr: copy.fr.title, body_en: copy.en.body, body_fr: copy.fr.body,
    })),
  );
  // only rows that were not there yet come back
  const fresh = await serviceRest<Note[]>("rest/v1/notifications?on_conflict=id&select=id,user_id", { method: "POST", body: rows, prefer: "resolution=ignore-duplicates,return=representation" });
  const queue = [...fresh.map((n) => ({ ...n, first: true })), ...failed.filter((n) => byId.has(n.user_id)).map((n) => ({ ...n, first: false }))];
  rep.new = fresh.length;
  rep.retried = queue.length - fresh.length;

  const base = appUrl();
  const mark = (id: string, arm: string) => serviceRest(`rest/v1/notifications?id=eq.${id}`, { method: "PATCH", body: { arm }, prefer: "return=minimal" });
  const one = async (n: Note & { first: boolean }) => {
    const p = byId.get(n.user_id)!;
    const pref = prefs.get(n.user_id);
    const locale = p.ui_locale === "fr" ? "fr" : "en";
    let arm = "off";
    if (pref?.email !== false) {
      arm = "failed";
      try {
        const { email } = await serviceRest<{ email?: string | null }>(`auth/v1/admin/users/${n.user_id}`);
        if (!email) arm = "off";
        else {
          const stop = await stopUrl(base, n.user_id, locale);
          const r = await sendEmail({ email, name: p.display_name }, render("speaking_news", { locale, name: p.display_name, appUrl: base, nth: round, stopUrl: stop }), SPEAKING_NEWS_TAG, { stopUrl: stop });
          if (r.ok) arm = "sent";
          else if (r.permanent) arm = "rejected";
          if (!r.ok) blog("warn", "speaking_news_email_failed", { user: n.user_id, error: r.error });
        }
      } catch (e) {
        blog("warn", "speaking_news_email_failed", { user: n.user_id, error: errText(e) });
      }
    }
    if (arm === "sent") rep.email_ok++;
    else if (arm === "off") rep.email_off++;
    else rep.email_failed++;
    await mark(n.id, arm).catch((e) => blog("error", "speaking_news_mark_failed", { user: n.user_id, arm, error: errText(e) }));
    if (n.first && pref?.push !== false) {
      const r = await pushToUser(n.user_id, engagePush("msg_speaking", locale, { name: p.display_name, nth: round }));
      rep.push_ok += r.sent;
      rep.push_failed += r.failed;
    }
  };
  // six at a time: about 165 people take well under a minute, and nothing is flooded
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let n = queue.shift(); n; n = queue.shift()) await one(n);
    }),
  );
  return rep;
}
