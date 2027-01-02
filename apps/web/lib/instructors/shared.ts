/**
 * Instructor marketplace: shared types, labels and pure helpers (browser + server). The contact guard here mirrors
 * private.contact_scan in the database (migration 20261221000100): the database is what enforces it; this copy only warns
 * people BEFORE they send ("contact details stay hidden on Parlé 7"). Keep the two in step (tested in shared.test.ts).
 */

import type { DayHours, Service } from "./intro";
import type { MoneyRow, MoneyTotals, PayStatus, SessionPay } from "./money";
import type { ExtraSection, GalleryImage, SharedReview } from "./teacher";

export type InstructorStatus = "draft" | "live" | "paused" | "archived";

export interface InstructorCard {
  timezone?: string | null;
  id: string;
  slug: string;
  name: string;
  headline: string | null;
  photo_path: string | null;
  years_teaching: number | null;
  learners_taught: number | null;
  languages: string[];
  specialties: string[];
  levels: string[];
  exams: string[];
  formats: string[];
  country: string | null;
  city: string | null;
  featured: boolean;
  /** Draft shown to staff only, so the team can try it before publishing. */
  preview?: boolean;
  highlights: string[];
  rating: number | null;
  reviews: number;
  learners: number;
  /** Hourly rate in cents (CAD). Absent until session payments are switched on. */
  hourly_cents?: number | null;
  /** Lowest price among their services ("from $X"). */
  from_cents?: number | null;
}
export interface Qualification {
  title: string;
  issuer?: string | null;
  year?: string | null;
}
export interface ResultItem {
  label: string;
  detail?: string | null;
}
export interface InstructorProfile extends InstructorCard {
  bio: string | null;
  teaching_style: string | null;
  availability: string | null;
  intro_video_url: string | null;
  qualifications: Qualification[];
  results: ResultItem[];
  timezone: string | null;
  status: InstructorStatus;
  review_list: { name: string; rating: number; body: string | null; created_at: string; me: boolean }[];
  my_thread: string | null;
  can_review: boolean;
  /** What they offer, with prices, and their weekly hours (absent until session payments are switched on). */
  services?: Service[] | null;
  hours?: DayHours[] | null;
  /** Pictures, own sections and student reviews the teacher added themselves (labelled as theirs). */
  gallery?: GalleryImage[];
  sections?: ExtraSection[];
  shared_reviews?: SharedReview[];
  /** Services can be paid for from the profile. */
  can_buy?: boolean;
  /** Free times for a demo call (absent = no demo booking here yet). */
  demo_slots?: string[];
  /** An exam advisor gives no demo: a session is booked directly, away from these times. */
  taken?: { starts_at: string; minutes: number }[];
  /** My demo with this instructor: waiting for them, or confirmed. */
  my_demo?: { starts_at: string; confirmed: boolean; over: boolean } | null;
}
export interface InstructorsList {
  live: InstructorCard[];
  interested: boolean;
  unread: number;
}

export type MessageKind = "text" | "session" | "note" | "system" | "order";
/** A month of a course that has started, or starts within 24 hours. */
export interface CourseMonth {
  id: string;
  n: number;
  starts_at: string;
  ends_at: string;
  status: PayStatus;
}
/** A service a learner paid for; its sessions are scheduled one by one in the conversation. */
export interface ThreadOrder {
  id: string;
  title: string;
  price_cents: number;
  commission_pct: number;
  minutes: number;
  sessions: number;
  left: number;
  status: "active" | "refunded";
  refund_cents?: number;
  /** What the learner gets back by stopping now. */
  refundable_cents: number;
  paid_at: string;
  /** What the learner wrote when booking an exam advisor, and the time they asked for (the first session, until it is planned). */
  questions?: string;
  asked_for?: string;
  /** Only for a course sold by the month: "sessions" is then its number of months, "left" those that haven't started. */
  months?: CourseMonth[];
}
/** The month being taught now, if any. */
export const monthNow = (o: Pick<ThreadOrder, "months">, now = Date.now()) => o.months?.find((m) => m.status !== "refunded" && new Date(m.starts_at).getTime() <= now && now < new Date(m.ends_at).getTime());
/** The instructor can plan sessions: some are left, or the course still runs. */
export const canPlan = (o: ThreadOrder, now = Date.now()) => (o.months ? o.status === "active" ? o.left > 0 || o.months.some((m) => now < new Date(m.ends_at).getTime()) : !!monthNow(o, now) : o.status === "active" && o.left > 0);
export interface ThreadMessage {
  id: number;
  sender: "learner" | "instructor" | "system";
  kind: MessageKind;
  body: string;
  flagged: boolean;
  created_at: string;
  data: {
    session_id?: string;
    note_id?: string;
    title?: string;
    body?: string;
    starts_at?: string;
    minutes?: number;
    meet_url?: string;
    status?: SessionStatus;
    pay?: SessionPay;
    demo?: boolean;
    outcome?: DemoOutcome;
    outcome_at?: string;
    order_id?: string;
    order?: ThreadOrder;
  };
}
/** How a demo ended: they came, nobody showed up, the teacher never confirmed it, or called it off. */
export type DemoOutcome = "came" | "missed" | "unconfirmed" | "called_off";
export const DEMO_UNDO_MS = 5 * 60_000; // then the learner is told
/** The teacher can say whether the learner came: a confirmed demo, from 5 minutes after the start, not answered yet. */
export const demoToAnswer = (s: { demo?: boolean; meet_url?: string; status: SessionStatus; outcome?: DemoOutcome; starts_at: string }, now = Date.now()) =>
  !!s.demo && !!s.meet_url && s.status === "scheduled" && !s.outcome && now >= new Date(s.starts_at).getTime() + 5 * 60_000;
export type SessionStatus = "scheduled" | "done" | "cancelled";
export interface ThreadSession {
  id: string;
  title: string;
  starts_at: string;
  minutes: number;
  meet_url: string;
  status: SessionStatus;
  /** Present when the session is paid through Parlé 7. The learner gets the Meet link only once it is paid. */
  pay?: SessionPay;
  /** A free first call the learner asked for. No Meet link yet = the instructor still has to confirm it. */
  demo?: boolean;
  outcome?: DemoOutcome;
  outcome_at?: string;
  /** Part of a service that was paid at once. */
  order_id?: string;
}
export interface ThreadNote {
  id: string;
  title: string;
  body: string;
  created_at: string;
}
export interface MiniInstructor {
  timezone?: string | null;
  id: string;
  slug: string;
  name: string;
  photo_path: string | null;
  headline: string | null;
  status: InstructorStatus;
}
export interface LearnerThreadSummary {
  id: string;
  status: "open" | "closed";
  unread: number;
  last_message_at: string;
  instructor: MiniInstructor;
  last: { sender: string; kind: MessageKind; body: string } | null;
  next_session: { id: string; title: string; starts_at: string; minutes: number; meet_url: string } | null;
}
export interface LearnerThread {
  id: string;
  status: "open" | "closed";
  instructor: MiniInstructor;
  messages: ThreadMessage[];
  notes: ThreadNote[] | null;
  sessions: ThreadSession[];
  orders?: ThreadOrder[];
}
export interface PortalLearner {
  /** Only used to say what their clock shows at a session’s time; the place is never shown. */
  timezone?: string | null;
  name: string;
  exam: string | null;
  exam_date: string | null;
  since: string;
}
export interface PortalThreadSummary {
  id: string;
  status: "open" | "closed";
  unread: number;
  last_message_at: string;
  created_at: string;
  learner: PortalLearner;
  last: { sender: string; kind: MessageKind; body: string } | null;
}
export interface PortalData {
  profile: InstructorCard & { status: InstructorStatus; bio: string | null; availability: string | null; timezone: string | null };
  stats: { learners: number; new_7d: number; unread: number; sessions_upcoming: number; sessions_done: number; notes: number; flags: number };
  threads: PortalThreadSummary[];
  upcoming: { id: string; thread_id: string; title: string; starts_at: string; minutes: number; meet_url: string; demo?: boolean; learner: PortalLearner }[];
  /** Demos that took place and still need the teacher's answer, or were answered a moment ago. */
  demos?: (ThreadSession & { thread_id: string; learner: PortalLearner })[];
  reviews: { name: string; rating: number; body: string | null; created_at: string }[];
  /** Earnings (absent until session payments are switched on). */
  money?: { commission_pct: number; next_payout: string; totals: MoneyTotals; rows: MoneyRow[] };
}
export interface PortalThread {
  id: string;
  status: "open" | "closed";
  learner: PortalLearner;
  messages: ThreadMessage[];
  notes: ThreadNote[] | null;
  sessions: ThreadSession[];
  orders?: ThreadOrder[];
}

/** Public photo URL (bucket instructor-media is public; paths are photos/<uuid>.<ext>). */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("/") || path.startsWith("data:")) return path; // test site: sample portraits and photos picked on this device
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  return base ? `${base}/storage/v1/object/public/instructor-media/${path}` : null;
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

/** Google Meet code check: accepts "abc-defg-hij", "meet.google.com/abc-defg-hij" or the full https link. */
export function normalizeMeet(input: string): string | null {
  const s = input.trim().toLowerCase().replace(/\?.*$/, "");
  const m = s.match(/^(?:https?:\/\/)?(?:meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})\/?$/);
  return m ? `https://meet.google.com/${m[1]}` : null;
}

/** Session "Join" opens 15 minutes before the start and closes when it ends. */
export function sessionWindow(s: { starts_at: string; minutes: number; status?: string }, now = Date.now()): "soon" | "open" | "past" | "cancelled" {
  if (s.status === "cancelled") return "cancelled";
  const start = new Date(s.starts_at).getTime();
  const end = start + s.minutes * 60_000;
  if (now > end) return "past";
  if (now >= start - 15 * 60_000) return "open";
  return "soon";
}

// ── contact guard (mirror of private.contact_scan) ─────────────────────────────────────────────────────────────────────
export type GuardReason = "email" | "link" | "phone" | "app" | "payment" | "handle";
const EMAIL = /[A-Za-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[A-Za-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[A-Za-z]{2,}/gi;
const LINK = /((https?:\/\/|www\.)[^\s]+|\b[a-z0-9-]{2,}\.(com|ca|in|net|org|io|me|co|app|link|ly|gg|fr|be|ch|us|uk|info|biz|xyz|site|online)\b(\/[^\s]*)?)/gi;
const APPS = /\b(whats\s?app|watsapp|whatsap|wa\.me|telegram|t\.me|signal app|instagram|insta|snapchat|snap|facebook|messenger|skype|discord|wechat|viber|zoom)\b/gi;
const PAY = /\b(paypal|venmo|upi|gpay|google\s?pay|phonepe|phone\s?pe|paytm|interac|e-?transfer|zelle|cash\s?app|western union|bank transfer|wire transfer|iban|swift code|ifsc|account number)\b/gi;
const HANDLE = /(^|\s)@[A-Za-z0-9_.]{3,}/g;

// Written-out tricks people use to slip a contact past a filter.
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/g;
const SPELLED_EMAIL = /[A-Za-z0-9._%+-]+\s*(?:@|\(at\)|\[at\]|\bat\b|\barobase\b|\bchez\b)\s*(?:gmail|googlemail|yahoo|hotmail|outlook|icloud|proton(?:mail)?|rediffmail)\b(?:\s*(?:\.|dot|point|\(dot\)|\[dot\])\s*[A-Za-z]{2,})?/gi;
const MAIL_NAME = /\b(?:g\s?mail|hotmail|yahoo\s?mail|outlook\.com|icloud|proton\s?mail|rediffmail)\b/gi;
const SPACED_APP = /\b(?:w\W{0,2}h\W{0,2}a\W{0,2}t\W{0,2}s?\W{0,2}a\W{0,2}p{1,2}|t\W{0,2}e\W{0,2}l\W{0,2}e\W{0,2}g\W{0,2}r\W{0,2}a\W{0,2}m|i\W{0,2}n\W{0,2}s\W{0,2}t\W{0,2}a\W{0,2}g\W{0,2}r\W{0,2}a\W{0,2}m)\b/gi;
const DIGIT_WORDS: Record<string, number> = {
  zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  zéro: 0, un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, sept: 7, huit: 8, neuf: 9,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7, aath: 8, nau: 9,
};
const NUMBER_TOKEN = `(?:${Object.keys(DIGIT_WORDS).sort((a, b) => b.length - a.length).join("|")}|double|triple|\\d+)`;
const NUMBER_RUN = new RegExp(`(?<![\\p{L}\\d])${NUMBER_TOKEN}(?:[\\s,.;:\\-–/*_|+()]{1,3}${NUMBER_TOKEN}){5,}(?![\\p{L}\\d])`, "giu");
const DATE_OR_TIME = /\b(?:\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[-./]\d{1,2}[-./]\d{2,4})\b/g;

/** Digits of other scripts (९८७, ٩٨٧, ９８７) → 0-9, one character for one character. */
function plainDigits(s: string): string {
  return s.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0a66-\u0a6f\u0ae6-\u0aef\uff10-\uff19]/g, (c) => {
    const n = c.charCodeAt(0);
    const base = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0xff10].find((b) => n >= b && n <= b + 9)!;
    return String(n - base);
  });
}
/** A run of written numbers → its digits ("nine eight double seven" → 9877). */
function spokenDigits(run: string): string {
  let out = "";
  let times = 1;
  for (const w of run.toLowerCase().match(/[\p{L}]+|\d+/gu) ?? []) {
    if (w === "double" || w === "triple") {
      times = w === "double" ? 2 : 3;
      continue;
    }
    out += (/^\d/.test(w) ? w : String(DIGIT_WORDS[w] ?? "")).repeat(times);
    times = 1;
  }
  return out;
}
/** Counting out loud ("un deux trois quatre…") is a French lesson, not a phone number. */
const isCounting = (d: string) => "01234567890123456789".includes(d) || "98765432109876543210".includes(d);

export function contactScan(input: string): { text: string; reasons: GuardReason[] } {
  let t = plainDigits((input ?? "").replace(INVISIBLE, ""));
  if (!t.trim()) return { text: input ?? "", reasons: [] };
  const reasons: GuardReason[] = [];
  const add = (r: GuardReason) => {
    if (!reasons.includes(r)) reasons.push(r);
  };
  const hide = (re: RegExp, r: GuardReason, by = "•••") => {
    const next = t.replace(new RegExp(re.source, re.flags), by);
    if (next !== t) {
      t = next;
      add(r);
    }
  };
  hide(EMAIL, "email");
  hide(SPELLED_EMAIL, "email");
  hide(MAIL_NAME, "email");
  t = t.replace(LINK, (m) => {
    if (/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)*parle7\.com(?:[/?#]|$)/i.test(m)) return m;
    add("link");
    return "•••";
  });
  t = t.replace(/\+?\d[\d\s().\-*/_|~]{6,}\d/g, (m) => {
    if (m.replace(DATE_OR_TIME, " ").replace(/\D/g, "").length < 9) return m;
    add("phone");
    return "•••";
  });
  t = t.replace(NUMBER_RUN, (m) => {
    if (!/\p{L}/u.test(m)) return m;
    const d = spokenDigits(m);
    if (d.length < 8 || isCounting(d)) return m;
    add("phone");
    return "•••";
  });
  hide(APPS, "app");
  hide(SPACED_APP, "app");
  hide(PAY, "payment");
  hide(HANDLE, "handle", "$1•••");
  return { text: t, reasons };
}

/** Is this message mostly a piece of a number ("987", "then 65432")? */
const pieceOf = (s: string) => {
  const d = plainDigits(s.replace(INVISIBLE, "")).replace(DATE_OR_TIME, " ");
  const digits = d.replace(/\D/g, "");
  return digits.length >= 2 && d.replace(/[^\p{L}]/gu, "").length <= 6 && !/[$€₹%:]/.test(d) ? digits : "";
};
/** A phone number sent in pieces over several messages: how many of the previous ones (newest last) belong to it, with this one. */
export function splitNumber(previous: string[], body: string): number {
  let digits = pieceOf(body);
  if (!digits) return 0;
  let used = 0;
  for (let i = previous.length - 1; i >= 0; i--) {
    const p = pieceOf(previous[i]);
    if (!p) break;
    digits = p + digits;
    used++;
  }
  return used > 0 && digits.length >= 9 ? used : 0;
}

export const REASON_TEXT: Record<GuardReason, { en: string; fr: string }> = {
  email: { en: "an e-mail address", fr: "une adresse courriel" },
  link: { en: "a link to another site", fr: "un lien vers un autre site" },
  phone: { en: "a phone number", fr: "un numéro de téléphone" },
  app: { en: "another messaging or video app", fr: "une autre appli de messagerie ou de vidéo" },
  payment: { en: "a payment outside Parlé 7", fr: "un paiement hors de Parlé 7" },
  handle: { en: "a social media handle", fr: "un pseudo de réseau social" },
};

// ── profile options (admin form chips; free text is allowed too) ───────────────────────────────────────────────────────
export const SPECIALTY_OPTIONS = [
  "TEF Canada",
  "TCF Canada",
  "Speaking",
  "Writing",
  "Listening",
  "Reading",
  "Pronunciation",
  "Grammar",
  "Beginners",
  "Conversation",
  "Business French",
  "Québécois French",
];
export const LEVEL_OPTIONS = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const EXAM_OPTIONS = ["TEF Canada", "TCF Canada", "DELF", "DALF", "TCF Québec", "TEFAQ"];
export const FORMAT_OPTIONS = ["One-on-one", "Small group", "Writing feedback", "Speaking practice", "Mock exam review", "Course"];
export const LANGUAGE_OPTIONS = ["French", "English", "Hindi", "Punjabi", "Gujarati", "Tamil", "Urdu", "Arabic", "Spanish", "Portuguese"];

/**
 * Someone who gives exam advice and doesn't teach (Jatin, 27 Dec). Kept as one of their formats, so nothing new is stored; their
 * years of teaching are saved as 0 (publishing needs a number) and never shown.
 */
export const ADVISOR = "Exam advisor";
export const ADVISOR_LABEL = { en: "Exam advisor", fr: "Conseil pour l’examen" };
export const isAdvisor = (p: { formats?: string[] | null }) => !!p.formats?.includes(ADVISOR);
export const asAdvisor = (on: boolean, formats: string[]) => ({
  formats: on ? [ADVISOR, ...formats.filter((x) => x !== ADVISOR)] : formats.filter((x) => x !== ADVISOR),
  years_teaching: on ? 0 : null,
});
/** The small label on a card: what they are, or how long they have taught. */
export const roleLabel = (p: { formats?: string[] | null; years_teaching: number | null }, fr: boolean) => (isAdvisor(p) ? ADVISOR_LABEL[fr ? "fr" : "en"] : yearsLabel(p.years_teaching, fr));

/** Years label: "8 years teaching" / "8 ans d’enseignement". */
export function yearsLabel(n: number | null | undefined, fr: boolean): string | null {
  if (n == null) return null;
  if (fr) return n <= 1 ? `${n} an d’enseignement` : `${n} ans d’enseignement`;
  return n === 1 ? "1 year teaching" : `${n} years teaching`;
}
