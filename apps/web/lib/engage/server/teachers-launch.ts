/**
 * "Your French teachers are here": to every learner, once, when the first teachers are live (server only). Names, photos and prices are read
 * from the live profiles at the moment of sending. Goes out in batches, people who tapped "Notify me" first; each call takes the next ones.
 */
import { serviceRest } from "@/lib/billing/server/db";
import { appUrl } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { engagePush } from "@/lib/engage/messages";
import { isAdvisor, photoUrl } from "@/lib/instructors/shared";
import { activeLearners, all, broadcast } from "./broadcast";

const BUCKET = "teachers_launch";
export const BATCH = 200;
/**
 * The business's street or PO box address, required at the bottom of promotional e-mails (Canada's anti-spam law).
 * Empty = nothing can be sent. An e-mail address is not enough.
 */
export const MAILING_ADDRESS = "";

type Service = { kind?: string | null; hidden?: boolean; price_cents?: number };
type Row = { slug: string; name: string; headline: string | null; photo_path: string | null; services: Service[] | null; hours: unknown[] | null; formats: string[] | null };
export type LaunchTeacher = { name: string; headline: string; photo: string | null; from_cents: number | null; url: string };

/** Same rule as the directory's "from" price: visible, priced, not a recorded course. */
export function fromCents(services: Service[] | null): number | null {
  const p = (services ?? []).filter((s) => !s.hidden && s.kind !== "recorded" && Number(s.price_cents) > 0).map((s) => Number(s.price_cents));
  return p.length ? Math.min(...p) : null;
}

export async function launchTeachers(): Promise<{ teachers: LaunchTeacher[]; demo: boolean }> {
  const rows = await serviceRest<Row[]>("rest/v1/instructors?select=slug,name,headline,photo_path,services,hours,formats&status=eq.live&order=published_at.asc.nullslast&limit=6");
  return {
    teachers: rows.map((r) => ({ name: r.name, headline: r.headline ?? "", photo: photoUrl(r.photo_path), from_cents: fromCents(r.services), url: `${appUrl()}/app/instructors/${r.slug}` })),
    demo: rows.some((r) => !!r.hours?.length && !isAdvisor({ formats: r.formats ?? [] })), // free demos are booked in a teacher's weekly hours
  };
}

export async function teachersLaunch(send: boolean, address = MAILING_ADDRESS) {
  const [{ teachers, demo }, learners, done, waiting] = await Promise.all([
    launchTeachers(),
    activeLearners(),
    all<{ user_id: string }>(`notifications?select=user_id&bucket=eq.${BUCKET}&order=id`),
    all<{ user_id: string }>("instructor_interest?select=user_id&order=user_id"),
  ]);
  const had = new Set(done.map((r) => r.user_id));
  const asked = new Set(waiting.map((r) => r.user_id));
  const todo = learners.filter((p) => !had.has(p.id)).sort((a, b) => Number(asked.has(b.id)) - Number(asked.has(a.id)));
  const mail = (v: { locale: "en" | "fr"; name: string | null; appUrl: string; stopUrl?: string | null }) => render("teachers_launch", { ...v, teachers, demo, address });
  const rep = { teachers: teachers.map((x) => x.name), people: learners.length, waiting: todo.length };
  if (!send) return { ...rep, preview: { en: mail({ locale: "en", name: null, appUrl: appUrl() }), fr: mail({ locale: "fr", name: null, appUrl: appUrl() }) } };
  if (!teachers.length) return { ...rep, error: "no_live_teacher" as const };
  if (!address) return { ...rep, error: "address_missing" as const };
  const batch = todo.slice(0, BATCH);
  const again = learners.filter((p) => had.has(p.id)); // their failed e-mails are tried again; nothing else is repeated
  const sent = await broadcast([...batch, ...again], { bucket: BUCKET, idText: (id) => `teachers-launch:${id}`, push: (l, name) => engagePush("msg_teachers", l, { name }), mail });
  return { ...rep, waiting: todo.length - batch.length, ...sent };
}
