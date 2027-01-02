/** Sample people for the instructor test site. All invented, with drawn portraits; the test site says so on screen. */
import type { AdminInstructor, AdminInstructorApplication } from "@/lib/admin/types";
import type { DemoOutcome, MessageKind, SessionStatus } from "../shared";
import type { DayHours } from "../intro";
import { DEFAULT_COMMISSION_PCT, type SessionPay } from "../money";
import { AGREEMENT_VERSION } from "../agreement";
import type { Block, Locale } from "@/lib/email/templates";
import type { MarketingItem } from "../marketing";
import type { Change, ExtraSection, GalleryImage, Payout, PayoutMethod, SharedReview, Signature, TeacherEventKind, TeacherRequest } from "../teacher";

export type DemoInstructor = Omit<AdminInstructor, "stats" | "gallery" | "sections" | "shared_reviews" | "students_agreed"> & {
  gallery: GalleryImage[]; sections: ExtraSection[]; shared_reviews: SharedReview[]; students_agreed: boolean;
  founder: boolean; signature: Signature | null; held: boolean; hosting_paid_until: string | null; hosting_reminded: string | null; payout: { method: PayoutMethod; details: string } | null;
  /** The teacher's sign-in. Only a fingerprint of the password is kept, even here. */
  account: { invited_at: string | null; invite: string | null; password: string | null; reset: string | null; reset_at: string | null; last_sign_in: string | null; reminded: boolean };
  locale: Locale;
  review_at?: string | null; review_note?: string | null;
};
export interface DemoOrder { id: string; thread_id: string; title: string; price_cents: number; commission_pct: number; minutes: number; sessions: number; /** Sold by the month: "sessions" is the number of months. */ monthly?: boolean; status: "active" | "refunded"; refund_cents?: number; paid_at: string; ref?: string; questions?: string; asked_for?: string }
export interface DemoEvent { id: string; instructor_id: string; kind: TeacherEventKind; at: string; updated_at: string; read: boolean; changes: Change[]; note: string | null; request_id?: string; mail_id?: string }
export interface DemoMail { id: string; to: string; name: string | null; locale: Locale; block: Block; at: string }
export interface DemoLearner { id: string; name: string; exam: string | null; exam_date: string | null; timezone?: string }
export interface DemoThread { id: string; instructor_id: string; learner_id: string; status: "open" | "closed"; created_at: string; seen: { learner: number; instructor: number } }
export interface DemoMessage { id: number; thread_id: string; sender: "learner" | "instructor" | "system"; kind: MessageKind; body: string; raw?: string; flagged: boolean; reasons: string[]; reviewed?: boolean; created_at: string; session_id?: string; note_id?: string; order_id?: string }
export interface DemoSession { id: string; thread_id: string; title: string; starts_at: string; minutes: number; meet_url: string; status: SessionStatus; pay?: SessionPay; demo?: boolean; outcome?: DemoOutcome; outcome_at?: string; order_id?: string; /** Not a call: month n of a course, with its part of the price. */ month?: number }
export interface DemoNote { id: string; thread_id: string; title: string; body: string; created_at: string }
export interface DemoReview { instructor_id: string; learner_id: string; name: string; rating: number; body: string | null; created_at: string; hidden: boolean }
export interface DemoState {
  v: number;
  commission_pct: number;
  interested: boolean;
  next: number;
  learners: DemoLearner[];
  instructors: DemoInstructor[];
  applications: AdminInstructorApplication[];
  threads: DemoThread[];
  messages: DemoMessage[];
  sessions: DemoSession[];
  notes: DemoNote[];
  reviews: DemoReview[];
  orders: DemoOrder[];
  events: DemoEvent[];
  requests: (TeacherRequest & { instructor_id: string })[];
  payouts: Payout[];
  mail: DemoMail[];
  marketing?: Record<string, MarketingItem>;
}

export const VERSION = 3;
export const NO_ACCOUNT: DemoInstructor["account"] = { invited_at: null, invite: null, password: null, reset: null, reset_at: null, last_sign_in: null, reminded: false };
/** Fingerprint of the sample teachers' password ("parle7test"), so the sign-in page can be tried at once. */
export const SAMPLE_PASSWORD = "parle7test";
export const ME = "00000000-0000-4000-8000-0000000000aa"; // the learner the tester plays
const H = 3600_000;
const week = (days: number[], from: string, to: string): DayHours[] => days.map((day) => ({ day, from, to }));
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function seed(now = Date.now()): DemoState {
  const ago = (h: number) => new Date(now - h * H).toISOString();
  const base = {
    phone: null, resume_path: null, internal_notes: null, application_id: null, has_portal: true, portal_sent_at: ago(200), portal_sent_to: null, portal_opened_at: ago(3), portal_opens: 12,
    published_at: ago(200), created_at: ago(240), updated_at: ago(30), intro_video_url: null, status: "live" as const, commission_pct: null,
    gallery: [], sections: [], shared_reviews: [], students_agreed: true, founder: true, held: false, hosting_paid_until: null, hosting_reminded: null, locale: "en" as const, payout: { method: "interac" as const, details: "camille@example.com" },
    signature: { name: "Sample Teacher", version: AGREEMENT_VERSION, at: ago(201) }, account: { ...NO_ACCOUNT, invited_at: ago(240), password: SAMPLE_PASSWORD, last_sign_in: ago(3) },
  };
  const instructors: DemoInstructor[] = [
    {
      ...base, id: uid(1), slug: "camille-sample", featured: true, name: "Camille Dufour", headline: "TEF Canada speaking coach for busy adults", photo_path: "/demo/camille.svg", email: "camille@example.com",
      bio: "I help adults speak French with confidence for TEF Canada. We practise real exam situations, I note every mistake that costs you points, and you leave each session with a short list to work on.\n\nMost of my learners study after work, so sessions are focused and practical.",
      years_teaching: 9, learners_taught: 120, languages: ["French", "English", "Hindi"], specialties: ["Speaking", "Pronunciation", "Conversation"], levels: ["A2", "B1", "B2"], exams: ["TEF Canada"], formats: ["One-on-one", "Speaking practice", "Mock exam review"],
      highlights: ["Full speaking mock in every first session", "Written feedback the same day"], country: "Canada", city: "Montréal", timezone: "America/Toronto",
      teaching_style: "You speak for at least 70% of the session. I correct what matters for your score first and leave the rest for later.", availability: "Weekday evenings and Saturday mornings (Toronto time)",
      qualifications: [{ title: "DAEFLE, teaching French as a foreign language", issuer: "Sample school", year: "2016" }, { title: "Bachelor’s in Linguistics", issuer: "Sample school", year: "2014" }],
      results: [{ label: "A2 to B2 in 7 months", detail: "One learner, two sessions a week (sample)" }, { label: "NCLC 7 in speaking", detail: "TEF Canada, second try (sample)" }], hourly_cents: 4500,
      hours: [...week([1, 2, 3, 4, 5], "18:00", "21:00"), ...week([6], "09:00", "12:00")],
      sections: [{ title: "My 8-week TEF plan", body: "Weeks 1 to 3: section A, asking the right questions. Weeks 4 to 6: section B, arguing without notes. Weeks 7 and 8: full mocks, one every session.\n\nYou get the plan after the demo, adapted to your exam date. (sample)" }],
      shared_reviews: [{ name: "Former student, Montréal", body: "She made me speak from the first minute. By the exam, section B felt like a chat with a friend. (sample)" }],
      services: [
        { title: "TEF speaking session", detail: "Sections A and B, with corrections as you speak", minutes: 60, price_cents: 4500, kind: "one_on_one" },
        { title: "8-week TEF programme", detail: "One session a week, homework corrected in between", minutes: 60, price_cents: 32000, kind: "one_on_one", sessions: 8 },
        { title: "Full speaking mock", detail: "Real timing, then feedback in writing the same day", minutes: 45, price_cents: 3900 },
        { title: "Saturday speaking group", detail: "Up to six learners, a new topic every week", minutes: 60, price_cents: 1800, kind: "group", when: "Saturdays at 10 am, Toronto time" },
        { title: "Section B on video", detail: "Twelve short lessons to watch at your own pace", minutes: 60, price_cents: 0, kind: "recorded" },
      ],
    },
    {
      ...base, id: uid(2), slug: "karim-sample", featured: false, name: "Karim Belhadj", headline: "TCF Canada, all three speaking tasks", photo_path: "/demo/karim.svg", email: "karim@example.com",
      bio: "I teach TCF Canada step by step: first the shape of each task, then vocabulary you can reuse, then timed practice. Patient with beginners, demanding close to the exam.",
      years_teaching: 6, learners_taught: 75, languages: ["French", "English", "Arabic"], specialties: ["Speaking", "Listening"], levels: ["A1", "A2", "B1"], exams: ["TCF Canada", "TEF Canada"], formats: ["One-on-one", "Small group"],
      highlights: ["Every task explained in plain English first"], country: "Canada", city: "Ottawa", timezone: "America/Toronto", teaching_style: "Short explanations, lots of examples, then your turn.", availability: "Tuesday to Friday, 5 to 9 pm (Toronto time)",
      qualifications: [{ title: "Master’s in French teaching", issuer: "Sample school", year: "2019" }], results: [], hourly_cents: 3800,
      hours: week([2, 3, 4, 5], "17:00", "21:00"),
      services: [
        { title: "TCF speaking, all three tasks", detail: "One task at a time, then all of them in a row", minutes: 60, price_cents: 3800 },
        { title: "Listening clinic", detail: "Hard questions, slowed down and explained", minutes: 45, price_cents: 2900 },
        { title: "Small group", detail: "Up to four learners at your level, price per person", minutes: 60, price_cents: 1800 },
      ],
    },
    {
      ...base, id: uid(3), slug: "aminata-sample", featured: false, name: "Aminata Sow", headline: "Writing that earns points: letters, articles, opinions", photo_path: "/demo/aminata.svg", email: "aminata@example.com",
      bio: "Send me your text before the session. We go through it together line by line, and you rewrite the weak parts with me.",
      years_teaching: 11, learners_taught: 200, languages: ["French", "English"], specialties: ["Writing", "Grammar"], levels: ["B1", "B2", "C1"], exams: ["TEF Canada", "TCF Canada"], formats: ["Writing feedback", "One-on-one"],
      highlights: [], country: "Canada", city: "Québec", timezone: "America/Toronto", teaching_style: "We correct your own texts, never a textbook’s.", availability: "Mornings and weekends (Toronto time)",
      qualifications: [{ title: "Secondary school French teacher", issuer: "Sample school", year: "2013" }], results: [], hourly_cents: 5000,
      hours: [...week([1, 2, 3, 4, 5], "08:00", "12:00"), ...week([6, 0], "10:00", "16:00")],
      services: [
        { title: "Live correction of your text", detail: "Line by line, and you rewrite the weak parts", minutes: 60, price_cents: 5000 },
        { title: "Written feedback", detail: "One exam text, corrected and explained on a call", minutes: 30, price_cents: 2500 },
        { title: "Grammar that costs points", detail: "The three mistakes you repeat most", minutes: 45, price_cents: 3700 },
      ],
    },
    {
      ...base, id: uid(4), slug: "luc-sample", featured: false, name: "Luc Tremblay", headline: "French from zero, calmly", photo_path: "/demo/luc.svg", email: "luc@example.com",
      bio: "Never spoken French? Perfect. We start with sounds and small sentences, and you speak from the first five minutes.",
      years_teaching: 14, learners_taught: 90, languages: ["French", "English"], specialties: ["Beginners", "Québécois French"], levels: ["A1", "A2"], exams: [], formats: ["One-on-one"],
      highlights: [], country: "Canada", city: "Trois-Rivières", timezone: "America/Toronto", teaching_style: "Slow, friendly, and we laugh a lot.", availability: "Every day, 8 am to 2 pm (Toronto time)",
      qualifications: [], results: [], hourly_cents: 3200,
      hours: week([1, 2, 3, 4, 5, 6, 0], "08:00", "14:00"),
    },
  ];
  const learners: DemoLearner[] = [
    { id: ME, name: "Test Learner", exam: "TEF_CANADA", exam_date: new Date(now + 120 * 24 * H).toISOString().slice(0, 10) },
    { id: uid(51), name: "Priya S.", timezone: "America/Vancouver", exam: "TEF_CANADA", exam_date: new Date(now + 60 * 24 * H).toISOString().slice(0, 10) },
    { id: uid(52), name: "Daniel O.", timezone: "America/Toronto", exam: "TCF_CANADA", exam_date: null },
  ];
  const t1 = uid(101);
  const t2 = uid(102);
  const pay = (status: SessionPay["status"], price_cents: number, h: number): SessionPay => ({ price_cents, commission_pct: DEFAULT_COMMISSION_PCT, status, paid_at: ago(h + 40), released_at: status === "held" ? null : ago(h - 1) });
  const sessions: DemoSession[] = [
    { id: uid(201), thread_id: t1, title: "TEF speaking: section A practice", starts_at: ago(500), minutes: 60, meet_url: "https://meet.google.com/abc-defg-hij", status: "done", pay: pay("paid_out", 4500, 500) },
    { id: uid(202), thread_id: t1, title: "Section B: convince your friend", starts_at: ago(190), minutes: 60, meet_url: "https://meet.google.com/abc-defg-hij", status: "done", pay: pay("released", 4500, 190) },
    { id: uid(203), thread_id: t2, title: "TCF task 2: ask for information", starts_at: new Date(Math.ceil(now / H) * H + 47 * H).toISOString(), minutes: 45, meet_url: "https://meet.google.com/xyz-abcd-efg", status: "scheduled", pay: { ...pay("held", 2900, 0), paid_at: ago(5) } },
  ];
  let id = 1;
  const m = (thread_id: string, sender: DemoMessage["sender"], h: number, body: string, x: Partial<DemoMessage> = {}): DemoMessage => ({ id: id++, thread_id, sender, kind: "text", body, flagged: false, reasons: [], created_at: ago(h), ...x });
  const notes: DemoNote[] = [{ id: uid(301), thread_id: t1, title: "Your 5 key connectors", body: "1. En revanche\n2. Par conséquent\n3. D’ailleurs\n4. Certes…, mais…\n5. Quant à…\n\nUse at least three of them in your next section B.", created_at: ago(168) }];
  const messages: DemoMessage[] = [
    m(t1, "system", 200, "connected", { kind: "system" }),
    m(t1, "learner", 200, "Bonjour Camille! My TEF is in two months and section B scares me."),
    m(t1, "instructor", 198, "Bonjour Priya ! Don’t worry, we’ll start with section A and build up."),
    m(t1, "instructor", 197, sessions[0].title, { kind: "session", session_id: sessions[0].id }),
    m(t1, "instructor", 168, notes[0].title, { kind: "note", note_id: notes[0].id }),
    m(t1, "instructor", 100, sessions[1].title, { kind: "session", session_id: sessions[1].id }),
    m(t1, "learner", 47, "That session helped a lot, merci !"),
    m(t2, "system", 8, "connected", { kind: "system" }),
    m(t2, "learner", 8, "Hi, I need help with TCF task 2. Do you have time this week?"),
    m(t2, "instructor", 6, sessions[2].title, { kind: "session", session_id: sessions[2].id }),
    m(t2, "learner", 5, "Paid! Is it easier if you message me at •••?", { raw: "Paid! Is it easier if you message me at 416 555 0199?", flagged: true, reasons: ["phone"] }),
  ];
  return {
    v: VERSION, commission_pct: DEFAULT_COMMISSION_PCT, interested: false, next: 1000, orders: [], events: [], requests: [], mail: [],
    payouts: [{ id: uid(501), instructor_id: uid(1), amount_cents: 4050, at: ago(120), reference: "Interac, sample", sessions: 1 }], learners, instructors, messages, sessions, notes,
    threads: [
      { id: t1, instructor_id: uid(1), learner_id: uid(51), status: "open", created_at: ago(200), seen: { learner: 99, instructor: 6 } },
      { id: t2, instructor_id: uid(2), learner_id: uid(52), status: "open", created_at: ago(8), seen: { learner: 99, instructor: 99 } },
    ],
    reviews: [
      { instructor_id: uid(1), learner_id: uid(51), name: "Priya S.", rating: 5, body: "Clear and kind. I finally know how to answer section B. (sample)", created_at: ago(45), hidden: false },
      { instructor_id: uid(1), learner_id: uid(52), name: "Daniel O.", rating: 5, body: "I talk far more than Camille does, which is the point. My list of mistakes gets shorter every week. (sample)", created_at: ago(400), hidden: false },
      { instructor_id: uid(1), learner_id: uid(53), name: "Mehak G.", rating: 4, body: "The mock felt like the real exam. I would like more morning times. (sample)", created_at: ago(900), hidden: false },
      { instructor_id: uid(3), learner_id: uid(52), name: "Daniel O.", rating: 4, body: "Very precise corrections. (sample)", created_at: ago(300), hidden: false },
    ],
    applications: [
      {
        id: uid(401), status: "submitted", name: "Hélène Marchand", email: "helene@example.com", country: "Canada", website: null, locale: "en",
        experience: "Eight years teaching French to newcomers in Toronto, mostly TEF Canada and TCF Canada preparation.", qualifications: "DALF C2, certificate in teaching French as a second language.",
        evidence_links: ["https://example.com/helene-certificate"], offer_type: "one_on_one", offer_other: null, offer_title: "Listening clinic for TCF Canada", offer_description: "One-on-one sessions on the hardest listening questions, with a plan for the week after.",
        reviewer_email: null, decision_reason: null, history: [], instructor_id: null, created_at: ago(20), updated_at: ago(20),
      },
    ],
  };
}
