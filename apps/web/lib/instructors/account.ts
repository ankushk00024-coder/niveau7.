/** What the database returns about a teacher's account → what the screens use (pure; server and browser, tested). */
import { AGREEMENT_VERSION } from "./agreement";
import { FOUNDING_TEACHERS, hostingOf, nextPayout, totals, type MoneyRow, type MoneyTotals } from "./money";
import { missingFor, tidy, type Payout, type PayoutMethod, type Review, type Signature, type TeacherAdminInfo, type TeacherProfile, type TeacherRequest, type TeacherStudio } from "./teacher";
import { fromCents } from "./intro";
import type { InstructorCard, InstructorProfile, InstructorStatus } from "./shared";

export interface RawState {
  invited_at: string | null;
  has_account: boolean;
  last_sign_in: string | null;
  held: boolean;
  review_at: string | null;
  review_note: string | null;
  founder: boolean;
  published_at: string | null;
  /** When the free month started; null while nobody pays a monthly fee. */
  fee_from: string | null;
  hosting_paid_until: string | null;
  signature: Signature | null;
  payout: { method: PayoutMethod; details: string } | null;
  payouts: Payout[];
}
export interface RawTeacher extends RawState {
  id: string;
  slug: string;
  email: string | null;
  status: InstructorStatus;
  /** The version of the profile the server read; a save is refused if someone changed it meanwhile. */
  seen: string;
  locale: "en" | "fr";
  profile: TeacherProfile;
  base: InstructorCard;
  review_list: { name: string; rating: number; body: string | null; created_at: string; me: boolean }[];
  founders: number;
  requests: TeacherRequest[];
}

const iso = (s: string | null) => (s ? new Date(s).toISOString() : null);
const hosting = (r: RawState, now?: number) => hostingOf({ published_at: iso(r.fee_from), founder: r.founder, hosting_paid_until: iso(r.hosting_paid_until) }, now);
const review = (r: RawState): Review => ({ at: r.review_at, note: r.review_note });
export const mustSign = (r: Pick<RawState, "signature">) => r.signature?.version !== AGREEMENT_VERSION;

export const studioOf = (r: RawTeacher, now?: number): TeacherStudio => ({
  id: r.id, slug: r.slug, email: r.email, status: r.status, held: r.held, review: review(r), profile: r.profile, missing: missingFor(r.profile), signature: r.signature, must_sign: mustSign(r),
  hosting: hosting(r, now), founding_left: Math.max(0, FOUNDING_TEACHERS - r.founders), requests: r.requests, payout: r.payout, payouts: r.payouts,
  seen: { base: r.base, review_list: r.review_list },
});
/** A draft as learners will see it. */
export function previewOf(seen: NonNullable<TeacherStudio["seen"]>, draft: TeacherProfile): InstructorProfile {
  const { students_agreed: _a, ...shown } = tidy(draft);
  void _a;
  return { ...seen.base, ...shown, services: shown.services.filter((s) => !s.hidden), from_cents: fromCents(shown), status: "live", review_list: seen.review_list, my_thread: null, my_demo: null, can_review: false, can_buy: true };
}
export const adminInfoOf = (r: RawState, now?: number): TeacherAdminInfo => ({
  invited_at: r.invited_at, has_account: r.has_account, last_sign_in: r.last_sign_in, signature: r.signature, must_sign: mustSign(r), held: r.held, review: review(r), founder: r.founder, hosting: hosting(r, now), payout: r.payout, payouts: r.payouts,
});

/** Money lines from the database + the sums every screen shows. */
export const withTotals = <T extends { rows: MoneyRow[] }>(m: T, now?: number): T & { totals: MoneyTotals; next_payout: string } => ({ ...m, totals: totals(m.rows, now), next_payout: nextPayout(now) });
