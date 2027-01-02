/**
 * A teacher's own account: what they can edit, what is needed to publish, what is never allowed on a profile, and the record of
 * changes the team receives. Pure and tested; the browser uses it to help, the backend uses it to decide.
 */
import { introVideo } from "./video";
import { cleanHours, clock, comingSoon, MAX_SESSIONS, monthsIn, SERVICE_KINDS, serviceLine, sessionsIn, type DayHours, type Service } from "./intro";
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, money, type Hosting } from "./money";
import { contactScan, type GuardReason, type InstructorCard, type InstructorProfile, type InstructorStatus, type Qualification, type ResultItem } from "./shared";
import { knownZone, zoneName } from "./zones";

export interface GalleryImage { path: string; caption?: string | null }
export interface ExtraSection { title: string; body: string }
export interface SharedReview { name: string; body: string }

/** Everything a teacher edits themselves. */
export interface TeacherProfile {
  name: string;
  headline: string | null;
  photo_path: string | null;
  bio: string | null;
  teaching_style: string | null;
  years_teaching: number | null;
  learners_taught: number | null;
  country: string | null;
  city: string | null;
  timezone: string | null;
  intro_video_url: string | null;
  languages: string[];
  specialties: string[];
  levels: string[];
  exams: string[];
  formats: string[];
  highlights: string[];
  qualifications: Qualification[];
  results: ResultItem[];
  gallery: GalleryImage[];
  sections: ExtraSection[];
  shared_reviews: SharedReview[];
  /** "My students agreed that I share their reviews and results." */
  students_agreed: boolean;
  services: Service[];
  hours: DayHours[];
  availability: string | null;
}
export type TeacherField = keyof TeacherProfile;
type L = { en: string; fr: string };
export const FIELD: Record<TeacherField, L> = {
  name: { en: "Name", fr: "Nom" },
  headline: { en: "Headline", fr: "Titre" },
  photo_path: { en: "Photo", fr: "Photo" },
  bio: { en: "About", fr: "À propos" },
  teaching_style: { en: "How I teach", fr: "Ma façon d’enseigner" },
  years_teaching: { en: "Years teaching", fr: "Années d’enseignement" },
  learners_taught: { en: "Learners taught", fr: "Apprenants formés" },
  country: { en: "Country", fr: "Pays" },
  city: { en: "City", fr: "Ville" },
  timezone: { en: "Time zone", fr: "Fuseau horaire" },
  intro_video_url: { en: "Video", fr: "Vidéo" },
  languages: { en: "Languages", fr: "Langues" },
  specialties: { en: "Specialties", fr: "Spécialités" },
  levels: { en: "Levels", fr: "Niveaux" },
  exams: { en: "Exams", fr: "Examens" },
  formats: { en: "Formats", fr: "Formats" },
  highlights: { en: "Highlights", fr: "Points forts" },
  qualifications: { en: "Qualifications", fr: "Diplômes" },
  results: { en: "Results", fr: "Résultats" },
  gallery: { en: "Images", fr: "Images" },
  sections: { en: "Your own sections", fr: "Vos sections" },
  shared_reviews: { en: "Student reviews", fr: "Avis d’élèves" },
  students_agreed: { en: "Students’ agreement", fr: "Accord des élèves" },
  services: { en: "Services and prices", fr: "Services et prix" },
  hours: { en: "Availability", fr: "Disponibilités" },
  availability: { en: "Note about availability", fr: "Précision sur les disponibilités" },
};
export const FIELDS = Object.keys(FIELD) as TeacherField[];
export const LIMITS = { services: 12, gallery: 6, sections: 6, shared_reviews: 12, results: 10, qualifications: 10, highlights: 6 };

const text = (s: string | null | undefined, max: number) => (s ?? "").trim().slice(0, max) || null;
const list = (x: string[], max = 14) => [...new Set(x.map((s) => s.trim().slice(0, 60)).filter(Boolean))].slice(0, max);

/** Trims, drops empty rows and keeps every limit, so what is stored is what is shown. */
export function tidy(p: TeacherProfile): TeacherProfile {
  const int = (n: number | null, max: number) => (n == null || !Number.isFinite(n) ? null : Math.min(max, Math.max(0, Math.round(n))));
  return {
    name: p.name.trim().slice(0, 80),
    headline: text(p.headline, 140),
    photo_path: p.photo_path || null,
    bio: text(p.bio, 4000),
    teaching_style: text(p.teaching_style, 2000),
    years_teaching: int(p.years_teaching, 60),
    learners_taught: int(p.learners_taught, 100_000),
    country: text(p.country, 60),
    city: text(p.city, 60),
    timezone: knownZone(p.timezone),
    intro_video_url: text(p.intro_video_url, 300),
    languages: list(p.languages),
    specialties: list(p.specialties),
    levels: list(p.levels),
    exams: list(p.exams),
    formats: list(p.formats),
    highlights: list(p.highlights.map((h) => h.slice(0, 60)), LIMITS.highlights),
    qualifications: p.qualifications.filter((q) => q.title.trim()).slice(0, LIMITS.qualifications).map((q) => ({ title: q.title.trim().slice(0, 200), issuer: text(q.issuer, 120), year: text(q.year, 12) })),
    results: p.results.filter((r) => r.label.trim()).slice(0, LIMITS.results).map((r) => ({ label: r.label.trim().slice(0, 120), detail: text(r.detail, 200) })),
    gallery: p.gallery.filter((g) => g.path).slice(0, LIMITS.gallery).map((g) => ({ path: g.path, caption: text(g.caption, 120) })),
    sections: p.sections.filter((s) => s.title.trim() && s.body.trim()).slice(0, LIMITS.sections).map((s) => ({ title: s.title.trim().slice(0, 80), body: s.body.trim().slice(0, 2000) })),
    shared_reviews: p.shared_reviews.filter((r) => r.name.trim() && r.body.trim()).slice(0, LIMITS.shared_reviews).map((r) => ({ name: r.name.trim().slice(0, 60), body: r.body.trim().slice(0, 600) })),
    students_agreed: !!p.students_agreed,
    services: p.services
      .filter((s) => s.title.trim() || s.price_cents > 0)
      .slice(0, LIMITS.services)
      .map((s) => ({
        title: s.title.trim().slice(0, 80), detail: text(s.detail, 200), kind: s.kind && s.kind in SERVICE_KINDS ? s.kind : "one_on_one", kind_name: s.kind === "other" ? text(s.kind_name, 40) : null,
        minutes: Math.min(600, Math.max(0, Math.round(s.minutes || 0))), price_cents: Math.max(0, Math.round(s.price_cents || 0)), ...(monthsIn(s) && !comingSoon(s) ? { months: monthsIn(s) } : { sessions: Math.min(MAX_SESSIONS, sessionsIn(s)) }),
        when: s.kind === "group" || s.kind === "live" || (monthsIn(s) && !comingSoon(s)) ? text(s.when, 100) : null, ...(s.hidden ? { hidden: true } : {}),
      })),
    hours: cleanHours(p.hours),
    availability: text(p.availability, 600),
  };
}

export type Problem = { field: TeacherField; why: "missing" | "contact" | "video" | "price" | "minutes" | "kind" | "agreed"; reasons?: GuardReason[]; item?: string };

/** Things that can't be saved at all: contact details, other links, impossible prices, reviews without the students' agreement. */
export function problemsIn(p: TeacherProfile): Problem[] {
  const out: Problem[] = [];
  if (p.name.trim().length < 2) out.push({ field: "name", why: "missing" });
  const scan = (field: TeacherField, ...texts: (string | null | undefined)[]) => {
    for (const x of texts) {
      const r = contactScan(x ?? "").reasons;
      if (r.length) return void out.push({ field, why: "contact", reasons: r, item: (x ?? "").slice(0, 60) });
    }
  };
  scan("name", p.name);
  scan("headline", p.headline);
  scan("bio", p.bio);
  scan("teaching_style", p.teaching_style);
  scan("availability", p.availability);
  scan("city", p.city);
  for (const f of ["languages", "specialties", "levels", "exams", "formats", "highlights"] as const) scan(f, ...p[f]);
  scan("qualifications", ...p.qualifications.flatMap((q) => [q.title, q.issuer]));
  scan("results", ...p.results.flatMap((r) => [r.label, r.detail]));
  scan("gallery", ...p.gallery.map((g) => g.caption));
  scan("sections", ...p.sections.flatMap((s) => [s.title, s.body]));
  scan("shared_reviews", ...p.shared_reviews.flatMap((r) => [r.name, r.body]));
  scan("services", ...p.services.flatMap((s) => [s.title, s.detail, s.when, s.kind_name]));
  if (p.intro_video_url && !introVideo(p.intro_video_url)) out.push({ field: "intro_video_url", why: "video" });
  for (const s of p.services) {
    const item = s.title.trim() || undefined;
    if (!item) out.push({ field: "services", why: "missing" });
    if (s.kind === "other" && !s.kind_name?.trim()) out.push({ field: "services", why: "kind", item });
    if (comingSoon(s)) continue;
    if (s.price_cents < MIN_PRICE_CENTS || s.price_cents > MAX_PRICE_CENTS) out.push({ field: "services", why: "price", item });
    if (s.minutes < 15 || s.minutes > 600) out.push({ field: "services", why: "minutes", item });
  }
  if ((p.shared_reviews.length > 0 || p.results.length > 0) && !p.students_agreed) out.push({ field: "students_agreed", why: "agreed" });
  return out;
}

/** What a profile still needs before learners can see it. */
export function missingFor(p: TeacherProfile): TeacherField[] {
  const m: TeacherField[] = [];
  if (!p.photo_path) m.push("photo_path");
  if (!p.headline?.trim()) m.push("headline");
  if ((p.bio?.trim().length ?? 0) < 60) m.push("bio");
  if (p.years_teaching == null) m.push("years_teaching");
  if (!p.services.some((s) => !s.hidden && !comingSoon(s) && s.title.trim() && s.price_cents > 0)) m.push("services");
  if (p.hours?.length && !knownZone(p.timezone)) m.push("timezone");
  return m;
}

export interface Change { field: TeacherField; from: string; to: string }
const NONE = "(empty)";
/** A field's value in words, for the team (English). Pictures are counted, never copied. */
export function say(f: TeacherField, p: TeacherProfile): string {
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const lines = (x: string[]) => x.join("\n");
  const v: string = (() => {
    switch (f) {
      case "timezone": return p.timezone ? zoneName(p.timezone, false) : "";
      case "photo_path": return p.photo_path ? "Photo added" : "";
      case "gallery": return p.gallery.length ? `${p.gallery.length} ${p.gallery.length === 1 ? "image" : "images"}${p.gallery.some((g) => g.caption) ? `: ${p.gallery.map((g) => g.caption).filter(Boolean).join(", ")}` : ""}` : "";
      case "students_agreed": return p.students_agreed ? "Yes" : "No";
      case "qualifications": return lines(p.qualifications.map((q) => [q.title, q.issuer, q.year].filter(Boolean).join(", ")));
      case "results": return lines(p.results.map((r) => [r.label, r.detail].filter(Boolean).join(": ")));
      case "sections": return lines(p.sections.map((s) => `${s.title}: ${s.body}`));
      case "shared_reviews": return lines(p.shared_reviews.map((r) => `${r.name}: ${r.body}`));
      case "services": return lines(p.services.map((s) => `${s.title}: ${comingSoon(s) ? "coming soon" : money(s.price_cents, "en")} (${serviceLine(s, false)})${s.when ? `, ${s.when}` : ""}${s.detail ? `. ${s.detail}` : ""}`));
      case "hours": return lines([1, 2, 3, 4, 5, 6, 0].flatMap((d) => p.hours.filter((h) => h.day === d).map((h) => `${DAYS[d]} ${clock(h.from, false)} to ${clock(h.to, false)}`)));
      default: {
        const x = p[f] as string | number | string[] | null;
        return x == null ? "" : Array.isArray(x) ? x.join(", ") : String(x);
      }
    }
  })();
  return v || NONE;
}
/** Which fields changed, with the old and the new value. */
export function changesBetween(a: TeacherProfile, b: TeacherProfile): Change[] {
  return FIELDS.filter((f) => JSON.stringify(a[f] ?? null) !== JSON.stringify(b[f] ?? null)).map((field) => {
    const from = say(field, a);
    const to = say(field, b);
    return { field, from, to: to === from && (field === "photo_path" || field === "gallery") ? (field === "photo_path" ? "New photo" : `${to} (changed)`) : to };
  });
}
/** Several saves close together become one message: first "before", last "after"; a field put back as it was disappears. */
export function mergeChanges(older: Change[], newer: Change[]): Change[] {
  const m = new Map(older.map((c) => [c.field, c]));
  for (const c of newer) m.set(c.field, { ...c, from: m.get(c.field)?.from ?? c.from });
  return [...m.values()].filter((c) => c.from !== c.to);
}
export const GROUP_MINUTES = 30;

export type PayoutMethod = "interac" | "bank" | "other";
export const PAYOUT_METHOD: Record<PayoutMethod, L> = {
  interac: { en: "Interac e-Transfer", fr: "Virement Interac" },
  bank: { en: "Bank transfer", fr: "Virement bancaire" },
  other: { en: "Another way", fr: "Autre moyen" },
};
export interface Payout { id: string; instructor_id: string; amount_cents: number; at: string; reference: string | null; sessions: number }
export interface TeacherRequest { id: string; body: string; created_at: string; done: boolean; answer: string | null }
export interface Signature { name: string; version: string; at: string }

/** A new profile is checked by the team before learners see it. `at` = sent, waiting for the answer; `note` = what the team asked to change. */
export interface Review { at: string | null; note: string | null }

/** What the dashboard loads for the signed-in teacher. */
export interface TeacherStudio {
  id: string;
  slug: string;
  email: string | null;
  status: InstructorStatus;
  /** Paused by the Parlé 7 team: only the team can bring it back. */
  held: boolean;
  review: Review;
  profile: TeacherProfile;
  missing: TeacherField[];
  signature: Signature | null;
  must_sign: boolean;
  hosting: Hosting;
  founding_left: number;
  requests: TeacherRequest[];
  payout: { method: PayoutMethod; details: string } | null;
  payouts: Payout[];
  /** What learners see besides the profile itself: with it the preview opens at once, without asking the server. */
  seen?: { base: InstructorCard; review_list: InstructorProfile["review_list"] };
}
export type TeacherEventKind = "account" | "signed" | "review" | "published" | "changed" | "hidden" | "shown" | "request" | "sale" | "hosting" | "money" | "video" | "demo";
/** How an update reads to the team, after the teacher's name. */
export const TEAM_TITLE: Record<TeacherEventKind, string> = {
  account: "created their account", signed: "signed the agreement", review: "sent their profile for your check", published: "published their profile", changed: "changed their profile", hidden: "hid their profile", shown: "showed their profile again", request: "asked for something", sale: "sold a service", hosting: "paid the hosting fee", money: "a payment needs a look", video: "sent their marketing video", demo: "a demo needs a look",
};
/** One line of the team's Updates list. */
export interface TeacherEvent {
  id: string;
  instructor_id: string;
  instructor: string;
  photo_path: string | null;
  kind: TeacherEventKind;
  at: string;
  updated_at: string;
  read: boolean;
  changes: Change[];
  note: string | null;
  request?: TeacherRequest;
}
/** What staff see about a teacher's account. */
export interface TeacherAdminInfo {
  invited_at: string | null;
  has_account: boolean;
  last_sign_in: string | null;
  signature: Signature | null;
  must_sign: boolean;
  held: boolean;
  review: Review;
  founder: boolean;
  hosting: Hosting;
  payout: { method: PayoutMethod; details: string } | null;
  payouts: Payout[];
}
export const MIN_PASSWORD = 8;
