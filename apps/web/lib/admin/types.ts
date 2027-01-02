import type { TeacherRow } from "@/lib/engage/server/campaigns";
import type { AdminMoney, MoneyInput } from "./money";
import type { AdminClient, AdminClientDetail, ClientFields } from "@/lib/clients/shared";
import type { AppliesTo, CodeInput, CommissionType, CodeState, CodeStatus, DiscountType, Duration } from "@/lib/referral/shared";
/** Shapes returned by the admin_* database functions (see supabase/migrations/20261201000400_admin_center.sql). */
import type { ModuleKey } from "./modules";

export type AdminRole = "super_admin" | "admin" | "support" | "content_editor" | "examiner" | "learner" | "b2b_admin";
import type { MoneyRow, MoneyTotals } from "@/lib/instructors/money";

export type AdminPerm =
  | "users.view" | "users.activity" | "users.manage" | "users.delete" | "premium.grant" | "premium.revoke" | "subs.view" | "subs.finance" | "subs.refund"
  | "analytics.view" | "analytics.export" | "audit.view" | "admins.manage" | "settings.manage" | "notifications.view";

export interface AdminMe {
  id: string;
  role: AdminRole;
  perms: AdminPerm[];
  blocked: boolean;
  email: string;
  name: string | null;
  avatar: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  recent: { id: number; action: string; target_email: string | null; target_user_id: string | null; reason: string | null; created_at: string }[];
}

export type AccountStatus = "active" | "suspended" | "deactivated";
export type PlanStatus = "pro_paid" | "pro_comp" | "premium_paid" | "premium_comp" | "premium_other" | "expired" | "free";

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  role: AdminRole;
  avatar: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  status: AccountStatus;
  plan: PlanStatus;
  hours: number;
  sessions: number;
  last_active: string | null;
  exams: number;
  expiry: string | null;
  /** browsers seen (null = never reported); installed = Parlé 7 is on a home screen / dock */
  app: { installed: boolean; devices: number; os: string; browser: string; model: string | null } | null;
  /** browsers/phones registered for notifications (0 = notifications off) */
  push?: number;
  /** auto-pay turned off (still has access until ends_at) or cancelled (paid subscription ended, not paying again) */
  cancel?: CancelState | null;
}
export interface CancelState {
  state: "autopay_off" | "cancelled";
  sub: string;
  plan: string | null;
  live: boolean;
  /** when auto-pay was turned off / when the subscription ended */
  at: string | null;
  ends_at?: string | null;
  turned_off_at?: string | null;
}
export interface AdminCancellation {
  user_id: string;
  name: string | null;
  email: string | null;
  plan_now: PlanStatus;
  cancel: CancelState;
  at: string | null;
  reason: { reason: string; details: string | null } | null;
  messages: number;
  paid: number;
}
// ── instructor marketplace (staff) ──
export interface AdminInstructorStats {
  learners: number;
  active_7d: number;
  messages: number;
  sessions: number;
  notes: number;
  flags: number;
  flags_open: number;
  unanswered: number;
  rating: number | null;
  reviews: number;
}
export interface AdminInstructor {
  id: string;
  slug: string;
  status: "draft" | "live" | "paused" | "archived";
  featured: boolean;
  name: string;
  headline: string | null;
  photo_path: string | null;
  bio: string | null;
  years_teaching: number | null;
  learners_taught: number | null;
  languages: string[];
  specialties: string[];
  levels: string[];
  exams: string[];
  formats: string[];
  highlights: string[];
  country: string | null;
  city: string | null;
  timezone: string | null;
  teaching_style: string | null;
  availability: string | null;
  intro_video_url: string | null;
  qualifications: { title: string; issuer?: string | null; year?: string | null }[];
  results: { label: string; detail?: string | null }[];
  email: string | null;
  phone: string | null;
  resume_path: string | null;
  internal_notes: string | null;
  application_id: string | null;
  /** Hourly rate in cents and own commission (null = the general one). Absent until session payments are switched on. */
  hourly_cents?: number | null;
  commission_pct?: number | null;
  services?: import("@/lib/instructors/intro").Service[] | null;
  hours?: import("@/lib/instructors/intro").DayHours[] | null;
  gallery?: import("@/lib/instructors/teacher").GalleryImage[];
  sections?: import("@/lib/instructors/teacher").ExtraSection[];
  shared_reviews?: import("@/lib/instructors/teacher").SharedReview[];
  students_agreed?: boolean;
  has_portal: boolean;
  portal_sent_at: string | null;
  portal_sent_to: string | null;
  portal_opened_at: string | null;
  portal_opens: number;
  published_at: string | null;
  /** Sent by the teacher, waiting for the team; and what the team last asked to change. */
  review_at?: string | null;
  review_note?: string | null;
  created_at: string;
  updated_at: string;
  stats: AdminInstructorStats;
}
export interface AdminInstructorDetail extends AdminInstructor {
  threads: {
    id: string;
    learner_id: string;
    learner_name: string | null;
    learner_email: string | null;
    status: string;
    created_at: string;
    last_message_at: string;
    instructor_unread: number;
    messages: number;
    from_learner: number;
    from_instructor: number;
    sessions: number;
    notes: number;
    flags: number;
  }[];
  flags: { message_id: number; thread_id: string; sender: "learner" | "instructor"; reasons: string[]; excerpt: string; reviewed: boolean; created_at: string }[];
  sessions: { id: string; thread_id: string; title: string; starts_at: string; minutes: number; status: string; learner_name: string | null }[];
  review_list: { learner_id: string; name: string | null; rating: number; body: string | null; hidden: boolean; created_at: string }[];
}
/** Someone who tapped "Notify me" for the French teachers. */
export interface TeacherWaitlistRow {
  user_id: string;
  name: string | null;
  email: string;
  avatar: string | null;
  role: string;
  plan: AdminUserRow["plan"];
  at: string;
  /** NCLC; level_measured false = only the starting guess from sign-up. */
  level: number | null;
  level_measured: boolean;
}
export interface AdminInstructorsOverview {
  instructors: AdminInstructor[];
  applications: { open: number; new: number };
  interest: number;
  flags_open: number;
  threads: number;
  sessions_week: number;
  /** Teacher updates the team hasn't read. */
  updates?: number;
}
export interface AdminInstructorMoney {
  commission_pct: number;
  /** Since when learners can pay; null = switched off. */
  payments_on_at: string | null;
  refunds_waiting: number;
  refunds_failed: number;
  totals: MoneyTotals;
  rows: MoneyRow[];
  instructors: { id: string; name: string; photo_path: string | null; commission_pct: number | null; totals: MoneyTotals; payout: { method: import("@/lib/instructors/teacher").PayoutMethod; details: string } | null }[];
  next_payout: string;
  payouts: (import("@/lib/instructors/teacher").Payout & { instructor: string })[];
}
export type ApplicationStatus = "submitted" | "in_review" | "needs_info" | "approved" | "declined";
export interface AdminInstructorApplication {
  id: string;
  status: ApplicationStatus;
  name: string;
  email: string;
  country: string;
  website: string | null;
  experience: string;
  qualifications: string;
  evidence_links: string[];
  offer_type: "course" | "one_on_one" | "other";
  offer_other: string | null;
  offer_title: string;
  offer_description: string;
  locale: "en" | "fr";
  reviewer_email: string | null;
  decision_reason: string | null;
  history: { at: string; status: string; by?: string; reason?: string | null }[];
  instructor_id: string | null;
  created_at: string;
  updated_at: string;
}
export type InstructorSaveInput = Partial<Omit<AdminInstructor, "stats" | "has_portal" | "created_at" | "updated_at" | "review_at" | "review_note" | "published_at" | "portal_sent_at" | "portal_sent_to" | "portal_opened_at" | "portal_opens">> & { name: string };

export interface AdminDevice {
  id: string;
  os: string;
  browser: string;
  form: "phone" | "tablet" | "desktop";
  method: string;
  browser_version: number | null;
  model: string | null;
  installed: boolean;
  installed_at: string | null;
  opens: number;
  first_seen: string;
  last_seen: string;
}
export type UserFilter = "all" | "free" | "premium" | "pro" | "active" | "inactive" | "suspended" | "recent" | "expired" | "staff" | "app" | "no_app" | "push_on" | "push_off" | "autopay_off" | "cancelled" | "cancelled_any";
export type UserSort = "created" | "hours" | "last_active" | "expiry" | "exams";

export interface Grant {
  id: string;
  type: "subscription" | "one_time" | "manual";
  product_id: string | null;
  status: "active" | "expired" | "revoked";
  starts_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  revoke_reason: string | null;
  created_at: string;
  reason: string | null;
  granted_by: string | null;
  revoked_by: string | null;
  active: boolean;
}
export interface SubscriptionRow {
  id: string;
  stripe_subscription_id: string;
  stripe_customer_id: string;
  plan_id: string | null;
  status: string;
  currency: string | null;
  interval: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  ended_at: string | null;
  livemode: boolean;
  created_at: string;
}
export interface PaymentRow {
  id: string;
  amount: number;
  refunded: number | null;
  currency: string;
  status: string;
  type: string | null;
  paid_at: string | null;
  created_at: string;
  failure: string | null;
  disputed: boolean;
  invoice: string | null;
  livemode: boolean;
}
export interface SuspensionRow {
  id: string;
  kind: "suspension" | "deactivation";
  reason: string;
  notes: string | null;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
  created_by: string | null;
  lifted_at: string | null;
  lifted_by: string | null;
  lift_reason: string | null;
}
export interface GoalRow {
  id: string;
  goal: string;
  exam: string | null;
  target_nclc: Record<string, number>;
  exam_date: string | null;
  exam_booked: boolean;
  hours_per_week: number;
  french_estimate: string | null;
  is_active: boolean;
  created_at: string;
}
export interface AdminUserDetail {
  profile: {
    id: string;
    name: string | null;
    email: string;
    role: AdminRole;
    l1: string | null;
    country: string | null;
    province: string | null;
    timezone: string;
    ui_locale: string | null;
    birth_year: number | null;
    created_at: string;
    last_sign_in_at: string | null;
    email_confirmed_at: string | null;
    provider: string | null;
    providers: string[] | null;
    avatar: string | null;
    consents: { voice: boolean; research: boolean; marketing: boolean };
  };
  status: AccountStatus;
  plan: PlanStatus;
  block: SuspensionRow | null;
  last_active: string | null;
  goals: GoalRow[];
  levels: { skill: string; nclc_mean: number; nclc_sd: number; source: string; updated_at: string }[];
  level_history: { skill: string; mean: number; at: string }[];
  opens: { last_30d: number; sign_ins_30d: number; days_30d: number };
  entitlement: { tier: string; source: string | null; expires_at: string | null; will_renew: boolean } | null;
  grants: Grant[];
  subscriptions: SubscriptionRow[];
  payments: PaymentRow[] | null;
  refunds: { amount: number; currency: string; status: string; reason: string | null; created_at: string }[] | null;
  customer_id: string | null;
  suspensions: SuspensionRow[];
  audit: { id: number; action: string; admin_email: string | null; reason: string | null; created_at: string }[];
  squad: { name: string; members: number; owner: boolean } | null;
  translations: number | null;
}

export interface SessionRow {
  id: string;
  module: ModuleKey;
  day: string;
  started_at: string;
  ended_at: string;
  seconds: number;
}
export interface ResultRow {
  id: string;
  kind: "practice" | "exam" | "diagnostic";
  module: ModuleKey;
  skill: string | null;
  exam: string | null;
  score: number | null;
  correct: number | null;
  total: number | null;
  duration_s: number | null;
  completed: boolean;
  at: string;
  day: string;
}
export interface AdminUserActivity {
  tz: string;
  from: string;
  to: string;
  today: string;
  sessions: SessionRow[];
  days: { day: string; seconds: number; sessions: number }[];
  results: ResultRow[];
  totals: { seconds: number; sessions: number; first: string | null; last: string | null };
}

export interface SeriesPoint {
  day: string;
  [k: string]: number | string | null;
}
export interface AdminOverview {
  from: string;
  to: string;
  tz: string;
  series: SeriesPoint[];
  users: {
    total: number; dau: number; wau: number; mau: number; active_in_range: number; new_today: number; new_week: number; new_in_range: number;
    premium: number; free: number; paid: number; complimentary: number; suspended: number; deactivated: number; deleted: number;
  };
  revenue: {
    currency: string; in_range: number; in_range_test: number; all_time: number; all_time_test: number; mrr: number; mrr_test: number;
    cancellations: number; failed_payments: number; ever_paid: number;
  };
  learning: {
    seconds_all: number; seconds_range: number; sessions_range: number; practice_range: number; exams_range: number; exams_all: number;
    avg_exam_score: number | null; retention_7d: number | null;
    modules: { module: ModuleKey; seconds: number; users: number; sessions: number }[];
    activities: { module: ModuleKey; kind: string; n: number }[];
  };
}
export interface AdminLearning {
  from: string;
  to: string;
  series: SeriesPoint[];
  modules: { module: ModuleKey; seconds: number; learners: number; sessions: number; completions: number; avg_score: number | null }[];
  completions: { module: ModuleKey; kind: string; n: number; done: number }[];
  totals: { seconds: number; sessions: number; learners: number; dau: number; wau: number; mau: number };
  streaks: { learners: number; with_streak: number; avg_current: number | null; best: number; buckets: Record<string, number> } | null;
  cohorts: { week: string; size: number; w1: number; w2: number; w4: number }[];
}
export interface AdminExams {
  from: string;
  to: string;
  goals: { exam: string | null; goal: string; n: number }[];
  exam_months: { month: string; n: number }[];
  by_module: { module: ModuleKey; kind: string; skill: string | null; n: number; avg: number | null; best: number | null }[];
  series: SeriesPoint[];
  prep_seconds: number;
  totals: { attempts: number; learners: number; avg: number | null };
}
export interface AdminSubscriptions {
  stats: {
    paying: number; paying_live: number; complimentary: number; active: number; past_due: number; cancelling: number; cancelled: number; expired: number;
    failed_payments_30d: number; mrr: number | null; mrr_test: number | null; users: number; ever_paid: number;
    by_plan: { plan: string | null; subs: number; revenue: number; livemode: boolean }[] | null;
  };
  rows: {
    source: "stripe" | "complimentary"; id: string; user_id: string | null; email: string | null; plan_id: string | null; status: string; ends_at: string | null;
    cancel_at_period_end: boolean; created_at: string; livemode: boolean; ref: string; customer: string | null; reason: string | null;
    /** money received for this subscription so far (cents, refunds deducted); null without the finance permission */
    paid_total?: number | null;
  }[];
  expiring: { source: "stripe" | "complimentary"; user_id: string; email: string; ends_at: string }[];
}
export interface AuditRow {
  id: number;
  admin_id: string | null;
  admin_email: string | null;
  admin_role: string | null;
  action: string;
  target_user_id: string | null;
  target_email: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  ref: string | null;
  meta: { ip?: string; ua?: string };
  created_at: string;
}
export interface StaffRow {
  id: string;
  name: string | null;
  email: string;
  role: AdminRole;
  rank: number;
  created_at: string;
  last_sign_in_at: string | null;
  avatar: string | null;
  status: AccountStatus;
  last_action: string | null;
}
export type AdminNotificationKind = "registration" | "purchase" | "cancellation" | "payment_failed" | "suspension" | "premium_grant" | "unusual_activity" | "review" | "instructor";

/** Learner reviews (rating out of 5 + suggestion), with who wrote them. */
export interface AdminReviewRow {
  id: string;
  user_id: string;
  name: string | null;
  email: string | null;
  rating: number;
  comment: string | null;
  source: "popup" | "email" | "profile";
  platform: string | null;
  locale: string | null;
  active_days: number | null;
  streak: number | null;
  start_mode: "zero" | "some" | null;
  created_at: string;
  updated_at: string;
}
export interface AdminReviews {
  stats: { count: number; avg: number | null; with_comment: number; last_7d: number; dist: number[]; asked: number; emailed: number };
  total: number;
  rows: AdminReviewRow[];
}

/** "French from zero" progress per learner. */
export type BeginnerFilter = "all" | "zero" | "in_progress" | "completed" | "not_started" | "inactive";
export interface AdminBeginnerRow {
  user_id: string;
  display_name: string | null;
  email: string | null;
  start_mode: "zero" | "some" | null;
  joined: string;
  done: number;
  lessons: string[] | null;
  passed: boolean;
  final_score: number | null;
  accuracy: number | null;
  attempts: number;
  first_at: string | null;
  last_at: string | null;
  streak: number | null;
}
export interface AdminBeginners {
  stats: { learners: number; from_zero: number; in_progress: number; completed: number; not_started: number; avg_done: number | null; active_7d: number; by_unit: number[] | null };
  total: number;
  rows: AdminBeginnerRow[];
}
export interface AdminNotification {
  id: number;
  kind: AdminNotificationKind;
  user_id: string | null;
  title: string;
  body: string | null;
  data: Record<string, unknown>;
  created_at: string;
  read: boolean;
}
export interface FoundUser {
  id: string;
  name: string | null;
  email: string;
  status: AccountStatus;
  plan: PlanStatus;
  avatar: string | null;
}

export interface RefundPayment {
  id: string;
  paid_at: string;
  amount: number;
  refunded: number;
  /** cents that can still go back */
  refundable: number;
  currency: string;
  status: string;
  plan: string | null;
  livemode: boolean;
  disputed: boolean;
  /** pays for the current period: refunding all of it ends the plan */
  latest: boolean;
  /** auto-pay is on for its subscription */
  renews: boolean;
}
export interface RefundPerson {
  id: string;
  name: string | null;
  email: string;
  avatar: string | null;
  joined: string;
  payments: RefundPayment[];
}
export type RefundReason = "requested" | "duplicate" | "technical" | "other";
export interface RefundRow {
  id: string;
  at: string;
  user_id: string | null;
  email: string | null;
  name: string | null;
  amount: number;
  currency: string;
  status: string;
  reason: RefundReason | null;
  note: string | null;
  error: string | null;
  /** staff e-mail; null = made inside Stripe */
  by: string | null;
  plan: string | null;
  paid: number | null;
  livemode: boolean;
  ref: string | null;
  payment_ref: string | null;
  email_status: "pending" | "sent" | "skipped" | "failed" | null;
}
export interface AdminRefunds {
  stats: { total: number; count: number; people: number; last_30d: number; revenue: number };
  rows: RefundRow[];
}
export interface RefundInput {
  id: string;
  payment_id: string;
  amount: number;
  reason: RefundReason;
  note: string;
  stop_autopay: boolean;
}
export interface RefundResult {
  status: string;
  refund: string;
  plan: "ended" | "autopay_off" | "unchanged" | "check_stripe";
}

export interface AdminApi {
  refundPeople(q: string | null): Promise<RefundPerson[]>;
  refunds(limit: number, offset: number): Promise<AdminRefunds>;
  refund(r: RefundInput): Promise<RefundResult>;
  me(): Promise<AdminMe>;
  overview(from: string, to: string, tz: string): Promise<AdminOverview>;
  learning(from: string, to: string, tz: string): Promise<AdminLearning>;
  exams(from: string, to: string, tz: string): Promise<AdminExams>;
  users(q: { search?: string; filter?: UserFilter; sort?: UserSort; dir?: "asc" | "desc"; limit?: number; offset?: number }): Promise<{ total: number; rows: AdminUserRow[] }>;
  findUser(q: string): Promise<FoundUser[]>;
  userDetail(id: string): Promise<AdminUserDetail>;
  growth(segment: EngageSegment | null, limit: number): Promise<AdminGrowth>;
  loyalty(): Promise<AdminLoyalty>;
  loyaltySet(enabled: boolean, address: string): Promise<void>;
  campaigns(): Promise<AdminCampaigns>;
  campaignsSet(p: { new_year?: boolean; remind?: boolean; checkout?: boolean; teachers?: boolean; teacher_emails?: number }): Promise<void>;
  /** Two free months after a 1 or 2 star rating, by learner id. */
  sorryGifts(): Promise<Record<string, { at: string; how: "payments" | "access"; until: string }>>;
  sorryGive(user: string): Promise<{ how: "payments" | "access"; until: string }>;
  cancellations(): Promise<AdminCancellation[]>;
  instructors(): Promise<AdminInstructorsOverview>;
  teacherWaitlist(): Promise<TeacherWaitlistRow[]>;
  instructor(id: string): Promise<AdminInstructorDetail | null>;
  instructorSave(p: InstructorSaveInput): Promise<{ id: string; slug: string }>;
  instructorStatus(id: string, status: AdminInstructor["status"]): Promise<void>;
  /** Uploads a photo (public) or résumé (private) and returns its storage path. */
  instructorUpload(kind: "photo" | "gallery" | "resume", file: File): Promise<string>;
  /** 5-minute signed link to a private résumé. */
  instructorResumeUrl(path: string): Promise<string>;
  instructorPortalSend(id: string, email: string): Promise<{ sent_to: string }>;
  instructorPortalLink(id: string): Promise<{ link: string }>;
  instructorPortalRevoke(id: string): Promise<void>;
  instructorFlagReviewed(messageId: number): Promise<void>;
  instructorReviewHide(instructorId: string, learnerId: string, hidden: boolean): Promise<void>;
  instructorApplications(status: "open" | "all" | ApplicationStatus): Promise<AdminInstructorApplication[]>;
  instructorDecide(applicationId: string, status: "in_review" | "needs_info" | "approved" | "declined", reason: string, notify: boolean): Promise<{ emailed: boolean }>;
  instructorFromApplication(applicationId: string): Promise<{ id: string }>;
  /** Session payments; absent until they are switched on. */
  instructorMoney?: {
    load(): Promise<AdminInstructorMoney>;
    setCommission(pct: number): Promise<void>;
    settle(sessionId: string, how: "refund" | "release"): Promise<void>;
    /** The team paid this teacher outside the site: marks everything that is due as paid and e-mails them. */
    /** `amount` = what the team saw and sent, in cents: refused if it has changed since. */
    payOut(instructorId: string, reference: string, amount: number): Promise<void>;
    /** Super admins: lets learners pay, or stops it. */
    setOpen(on: boolean): Promise<void>;
  };
  /** Teachers' own accounts; absent until they are switched on. */
  teachers?: {
    info(id: string): Promise<import("@/lib/instructors/teacher").TeacherAdminInfo>;
    invite(id: string): Promise<{ sent_to: string }>;
    /** The answer to a new profile. Approving names the version that was read (`updated_at`): refused if the teacher changed it since. */
    review(id: string, x: { ok: boolean; note?: string; seen?: string }): Promise<void>;
    setFounder(id: string, on: boolean): Promise<void>;
    events(): Promise<import("@/lib/instructors/teacher").TeacherEvent[]>;
    markRead(ids: string[]): Promise<void>;
    answer(requestId: string, text: string): Promise<void>;
    /** Every free demo call, newest first; and a correction when the teacher’s answer was wrong. */
    demos(): Promise<import("@/lib/instructors/demos").AdminDemo[]>;
    demoSet(id: string, outcome: "came" | "missed"): Promise<void>;
    /** Marketing material: the welcome script (null = not written yet) and the video that came back. */
    marketing(id: string): Promise<import("@/lib/instructors/marketing").MarketingItem | null>;
    marketingSave(id: string, script: import("@/lib/instructors/marketing").Script): Promise<void>;
    marketingSend(id: string): Promise<void>;
    marketingAnswer(id: string, ok: boolean, note: string): Promise<void>;
  };
  userEngagement(id: string): Promise<AdminUserEngagement>;
  squads(): Promise<AdminSquadRow[]>;
  squad(id: string): Promise<AdminSquad>;
  userDevices(id: string): Promise<{ devices: AdminDevice[]; reminded_at: string | null; push_devices: number }>;
  userActivity(id: string, from?: string | null, to?: string | null): Promise<AdminUserActivity>;
  subscriptions(status: "all" | "paid" | "complimentary" | "cancelled" | "failed", limit: number, offset: number): Promise<AdminSubscriptions>;
  audit(q: { adminId?: string | null; userId?: string | null; action?: string | null; from?: string | null; to?: string | null; limit?: number; offset?: number }): Promise<{ total: number; rows: AuditRow[]; admins: { id: string | null; email: string | null }[] }>;
  staff(): Promise<StaffRow[]>;
  grantPremium(userId: string, days: number | null, startsAt: string | null, reason: string, plan?: "premium" | "pro"): Promise<{ id: string; starts_at: string; expires_at: string | null }>;
  revokeGrant(grantId: string, reason: string): Promise<void>;
  suspend(userId: string, kind: "suspension" | "deactivation", reason: string, notes: string | null, startsAt: string | null, endsAt: string | null): Promise<{ id: string; ban_synced: boolean }>;
  lift(userId: string, reason: string): Promise<{ ban_synced: boolean }>;
  deleteAccount(userId: string, confirmEmail: string, reason: string): Promise<{ files_deleted: number }>;
  /** Sends one test push to every device registered to the account; devices = how many are registered. */
  testPush(userId: string): Promise<{ sent: number; failed: number; devices: number }>;
  setRole(userId: string, role: AdminRole, reason: string): Promise<void>;
  notifications(limit: number): Promise<{ unread: number; kinds: AdminNotificationKind[]; rows: AdminNotification[] }>;
  markNotificationsRead(ids: number[] | null): Promise<void>;
  setNotificationPrefs(kinds: AdminNotificationKind[]): Promise<void>;
  reviews(rating: number | null, limit: number, offset: number): Promise<AdminReviews>;
  beginners(filter: BeginnerFilter, search: string | null, limit: number, offset: number): Promise<AdminBeginners>;
  product(tz: string): Promise<AdminProduct>;
  creators(): Promise<AdminCreators>;
  netRevenue(from: string | null, to: string | null, tz: string): Promise<AdminNetRevenue>;
  /** Money in, money out and budgets of one month (null = this month). */
  money(month: string | null): Promise<AdminMoney>;
  moneySave(line: MoneyInput): Promise<string>;
  /** from = a month: a repeating line stops there, earlier months stay. */
  moneyDelete(id: string, from: string | null): Promise<void>;
  /** cents = what an automatic line should be; null = back to the automatic number. */
  moneyFix(month: string, key: string, cents: number | null, note: string | null): Promise<void>;
  moneyBudget(month: string, budgets: Record<string, number>): Promise<void>;
  moneyCreatorPaid(creatorId: string, cents: number, on: string, note: string | null): Promise<void>;
  moneyCreatorUnpaid(id: string): Promise<void>;
  creator(id: string): Promise<AdminCreatorDetail>;
  /** New creator + first code (Stripe coupon + promotion code made by the server). */
  createCreator(creator: CreatorFields, code: Omit<CodeInput, "creator_id">): Promise<{ creator_id: string }>;
  saveCreator(creator: CreatorFields & { id: string; status?: "active" | "paused" | "archived" }): Promise<void>;
  addCode(code: CodeInput): Promise<void>;
  setCodeStatus(codeId: string, status: "active" | "paused" | "ended"): Promise<void>;
  /** Creator dashboard: e-mail a new private link, or just make one to copy, or switch access off. */
  portalSend(creatorId: string, email: string, commission: string | null): Promise<{ sent_to: string }>;
  portalLink(creatorId: string): Promise<{ link: string }>;
  portalRevoke(creatorId: string): Promise<void>;
  /** B2B clients: their admin panel link + summary numbers (typed by staff or fetched from the client platform's stats link). */
  clients(): Promise<AdminClient[]>;
  client(id: string): Promise<AdminClientDetail>;
  saveClient(fields: ClientFields): Promise<{ id: string }>;
  clientNumbers(id: string, users: number, paying: number, active7d: number, note: string | null): Promise<void>;
  /** Fetches the client's live numbers now; `error_text` explains a failure in plain words. */
  refreshClient(id: string): Promise<{ ok: boolean; error_text?: string }>;
}

// ── Creators (referral links + promo codes) ──

export interface CreatorFields {
  name: string;
  slug: string;
  bio?: string | null;
  handle?: string | null;
  email?: string | null;
  notes?: string | null;
  commission_type?: CommissionType | null;
  commission_percent?: number | null;
  commission_flat_cents?: number | null;
}

export interface CreatorStats {
  clicks: number;
  visitors: number;
  signups: number;
  joined: number;
  paid: number;
  revenue: number;
  discount_given: number;
  code_uses: number;
  last_activity: string | null;
}

export interface AdminCodeRow {
  id: string;
  creator_id: string;
  code: string;
  discount_type: DiscountType;
  percent_off: number | null;
  amount_off_cents: number | null;
  currency: string;
  applies_to: AppliesTo;
  duration: Duration;
  duration_months: number | null;
  starts_at: string;
  expires_at: string | null;
  max_redemptions: number | null;
  first_time_only: boolean;
  status: CodeStatus;
  state: CodeState;
  livemode: boolean | null;
  last_error: string | null;
  uses: number;
  discount_given: number;
  created_at: string;
}

export interface AdminCreatorRow {
  id: string;
  name: string;
  slug: string;
  handle: string | null;
  status: "active" | "paused" | "archived";
  created_at: string;
  code: AdminCodeRow | null;
  stats: CreatorStats;
}

/** Money in cents. bonus = the referral bonus promised to creators so far; net = revenue - bonus. */
export interface MoneySplit {
  revenue: number;
  bonus: number;
  net: number;
}
export interface AdminNetRevenue {
  range: MoneySplit;
  all_time: MoneySplit;
  series: { day: string; net: number }[];
  creators: { id: string; bonus: number; net: number }[];
  /** creators who bring in money but have no bonus set */
  not_set: number;
}

export interface AdminCreators {
  creators: AdminCreatorRow[];
  totals: { creators: number; clicks: number; signups: number; paid: number; revenue: number; discount_given: number };
}

export interface AdminCreatorLearner {
  user_id: string;
  name: string | null;
  email: string | null;
  joined_at: string;
  account_created: string | null;
  via: "link" | "code";
  source: string | null;
  new_account: boolean;
  code: string | null;
  plan_status: string | null;
  plan_id: string | null;
  subscription_status: string | null;
  paid_total: number;
  discount: number;
  first_paid_at: string | null;
}

export interface AdminCreatorDetail {
  creator: CreatorFields & {
    id: string;
    status: "active" | "paused" | "archived";
    created_at: string;
    updated_at: string;
    portal_active: boolean;
    portal_sent_at: string | null;
    portal_sent_to: string | null;
    portal_seen_at: string | null;
    portal_views: number;
  };
  stats: CreatorStats;
  /** commission earned so far in cents (null = no commission set) */
  commission: number | null;
  codes: AdminCodeRow[];
  daily: { day: string; clicks: number; signups: number; paid: number }[];
  sources: { source: string; clicks: number }[];
  learners: AdminCreatorLearner[];
}

/** /admin/product — plans, daily free uses, vocabulary, full mocks, PDF packs, AI use today. */
export interface AdminProduct {
  plans: { free: number; premium_paid: number; premium_comp: number; pro_paid: number; pro_comp: number };
  subs: Partial<Record<"premium" | "pro" | "premium_test" | "pro_test", { count: number; mrr: number }>>;
  free_use: { today: Record<string, number>; week_learners: number };
  vocab: { learners: number; words: number; strong: number; due_now: number; sessions_7d: number; decks: { deck: string; learners: number; words: number }[] };
  mocks: { finished_30d: number; learners_30d: number; avg_score_30d: number | null; ai_batches_today: number; ai_batches_30d: number };
  pdfs: { published: number; drafts: number; opens: number; top: { title: string; opens: number; published: boolean }[] };
  ai_today: Record<string, number>;
}

/* ── engagement intelligence ── */
export type EngageSegment = "light" | "regular" | "heavy" | "power" | "dormant" | "paying";
export interface EngageProfile {
  segment: EngageSegment;
  score: number;
  free_sessions: number;
  practice_sessions: number;
  free_minutes_today: number;
  minutes_today: number;
  minutes_7d: number;
  active_days_14: number;
  premium_views: number;
  paid_feature_tries: number;
  last_active: string | null;
  idle_days: number;
  tier: "free" | "premium" | "pro";
  installed: boolean;
  cancelling: boolean;
}
export interface EngageEvent {
  kind: string;
  data: Record<string, unknown>;
  created_at: string;
}
/** Admin → Growth: the $11 thank-you price for warm and hot free learners. Money in cents; revenue null without finance access. */
export interface AdminLoyalty {
  enabled: boolean;
  price: number;
  full: number;
  months: number;
  days: number;
  address: string | null;
  hot: number;
  warm: number;
  offered: number;
  seen: number;
  open: number;
  paid: number;
  revenue: number | null;
  people: { id: string; name: string | null; email: string; score: number; at: string; expires_at: string; seen_at: string | null; paid_at: string | null; result: Record<string, unknown> | null }[];
}
/** Admin → Growth: messages staff switch on. Dates are plain days. */
export interface AdminCampaigns {
  address: string | null;
  full: number;
  new_year: { on: boolean; price: number; months: number; starts: string; ends: string; waiting: number; told: number; seen: number; paid: number };
  remind: { on: boolean; price: number; months: number; waiting: number; sent: number; paid: number };
  /** missing on a database without it yet */
  checkout?: { on: boolean; waiting: number; sent: number; paid: number };
  teachers: { on: boolean; starts: string; emails: number; learners: number; list: (TeacherRow & { id: string; day: string | null; app: number; opened: number; mailed: number })[] };
}
export interface AdminGrowth {
  rules: Record<string, unknown>;
  segments: Partial<Record<EngageSegment, number>>;
  events_7d: Record<string, number>;
  events_today: Record<string, number>;
  pauses_active: number;
  people: (EngageProfile & { id: string; name: string | null; email: string; joined: string })[];
  cancellations: { user_id: string; name: string | null; email: string; reason: string; details: string | null; created_at: string }[];
  cancelling_now: number;
  reasons: Record<string, number>;
}
export interface AdminUserEngagement extends EngageProfile {
  events: EngageEvent[];
  cancel_feedback: { reason: string; details: string | null; created_at: string }[];
  squad: { id: string; name: string; owner: boolean } | null;
}
export interface AdminSquadRow {
  id: string;
  name: string;
  exam: string | null;
  created_at: string;
  max_members: number;
  owner_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_plan: string;
  members: number;
  minutes_week: number;
  last_active: string | null;
}
export interface AdminSquad {
  id: string;
  name: string;
  exam: string | null;
  created_at: string;
  max_members: number;
  owner_id: string | null;
  members: {
    user_id: string;
    name: string | null;
    email: string;
    plan: string;
    owner: boolean;
    joined_at: string;
    show_levels: boolean;
    level: number | null;
    best_skill: string | null;
    minutes_today: number | null;
    minutes_week: number | null;
    streak: number | null;
    last_active: string | null;
  }[];
}
