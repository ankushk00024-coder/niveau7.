/**
 * Instructor marketplace: shared types, labels and pure helpers (browser + server). The contact guard here mirrors
 * private.contact_scan in the database (migration 20261221000100): the database is what enforces it; this copy only warns
 * people BEFORE they send ("contact details stay hidden on Parlé 7"). Keep the two in step (tested in shared.test.ts).
 */

export type InstructorStatus = "draft" | "live" | "paused" | "archived";

export interface InstructorCard {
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
}
export interface InstructorsList {
  live: InstructorCard[];
  interested: boolean;
  unread: number;
}

export type MessageKind = "text" | "session" | "note" | "system";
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
  };
}
export type SessionStatus = "scheduled" | "done" | "cancelled";
export interface ThreadSession {
  id: string;
  title: string;
  starts_at: string;
  minutes: number;
  meet_url: string;
  status: SessionStatus;
}
export interface ThreadNote {
  id: string;
  title: string;
  body: string;
  created_at: string;
}
export interface MiniInstructor {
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
}
export interface PortalLearner {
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
  upcoming: { id: string; thread_id: string; title: string; starts_at: string; minutes: number; meet_url: string; learner: PortalLearner }[];
  reviews: { name: string; rating: number; body: string | null; created_at: string }[];
}
export interface PortalThread {
  id: string;
  status: "open" | "closed";
  learner: PortalLearner;
  messages: ThreadMessage[];
  notes: ThreadNote[] | null;
  sessions: ThreadSession[];
}

/** Public photo URL (bucket instructor-media is public; paths are photos/<uuid>.<ext>). */
export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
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
const PHONE = /\+?\d[\d\s().-]{6,}\d/g;
const APPS = /\b(whats\s?app|watsapp|whatsap|wa\.me|telegram|t\.me|signal app|instagram|insta|snapchat|snap|facebook|messenger|skype|discord|wechat|viber|zoom)\b/gi;
const PAY = /\b(paypal|venmo|upi|gpay|google\s?pay|phonepe|phone\s?pe|paytm|interac|e-?transfer|zelle|cash\s?app|western union|bank transfer|wire transfer|iban|swift code|ifsc|account number)\b/gi;
const HANDLE = /(^|\s)@[A-Za-z0-9_.]{3,}/g;

export function contactScan(input: string): { text: string; reasons: GuardReason[] } {
  let t = input ?? "";
  const reasons: GuardReason[] = [];
  if (new RegExp(EMAIL.source, "i").test(t)) {
    t = t.replace(EMAIL, "•••");
    reasons.push("email");
  }
  let links = 0;
  t = t.replace(LINK, (m) => {
    if (/(^|\/\/|\.)parle7\.com/i.test(m)) return m;
    links++;
    return "•••";
  });
  if (links) reasons.push("link");
  let phones = 0;
  t = t.replace(PHONE, (m) => {
    const digits = m.replace(/\D/g, "").length;
    if (digits >= 9 && !/^\d{4}[-./]\d{1,2}[-./]\d{1,2}/.test(m) && !/^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}/.test(m)) {
      phones++;
      return "•••";
    }
    return m;
  });
  if (phones) reasons.push("phone");
  if (new RegExp(APPS.source, "i").test(t)) {
    t = t.replace(APPS, "•••");
    reasons.push("app");
  }
  if (new RegExp(PAY.source, "i").test(t)) {
    t = t.replace(PAY, "•••");
    reasons.push("payment");
  }
  if (new RegExp(HANDLE.source).test(t)) {
    t = t.replace(HANDLE, "$1•••");
    reasons.push("handle");
  }
  return { text: t, reasons };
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

/** Years label: "8 years teaching" / "8 ans d’enseignement". */
export function yearsLabel(n: number | null | undefined, fr: boolean): string | null {
  if (n == null) return null;
  if (fr) return n <= 1 ? `${n} an d’enseignement` : `${n} ans d’enseignement`;
  return n === 1 ? "1 year teaching" : `${n} years teaching`;
}
