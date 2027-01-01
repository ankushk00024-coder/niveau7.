/**
 * Creator referrals: pure helpers shared by the admin panel, the learner banner and the server (no I/O).
 *   link   https://www.parle7.com/r/<slug>[?s=<source>]  → click counted, visitor remembered for 30 days
 *   code   SARAH20 → a real Stripe promotion code (applied automatically for people who came through the link,
 *          or typed by anyone at checkout)
 */

export const SITE = "https://www.parle7.com";
export const REF_COOKIE = "p7_ref"; // "<slug>|<source>" — readable by the app so it can attach the referral after sign-in
export const VISITOR_COOKIE = "p7_vid"; // random id, only to count unique visitors per day (HttpOnly)
export const REF_DAYS = 30;

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const CODE_RE = /^[A-Z0-9]{3,20}$/;
export const SOURCE_RE = /^[a-zA-Z0-9_-]{1,40}$/;

export type DiscountType = "percent" | "amount";
export type AppliesTo = "premium" | "pro" | "both";
export type Duration = "once" | "repeating" | "forever";
export type CodeStatus = "pending" | "active" | "paused" | "ended" | "error";
export type CodeState = CodeStatus | "scheduled" | "expired" | "used_up";

export type Offer = {
  creator: string;
  code: string;
  discount_type: DiscountType;
  percent_off: number | null;
  amount_off_cents: number | null;
  currency: string;
  applies_to: AppliesTo;
  duration: Duration;
  duration_months: number | null;
  expires_at: string | null;
  first_time_only: boolean;
};

export type CodeInput = {
  creator_id: string;
  code: string;
  discount_type: DiscountType;
  percent_off?: number | null;
  amount_off_cents?: number | null;
  applies_to: AppliesTo;
  duration: Duration;
  duration_months?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
  max_redemptions?: number | null;
  first_time_only: boolean;
};

/** "Sarah Tremblay" → "sarah-tremblay" (accents dropped, 3–40 chars). */
export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** A code people can say out loud: first name (or handle) + the discount, e.g. "SARAH20". */
export function suggestCode(name: string, discount: { type: DiscountType; value: number | null }): string {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/^@/, "")
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)[0]
    ?.slice(0, 12) ?? "PARLE";
  const n = discount.value && discount.value > 0 ? Math.round(discount.type === "amount" ? discount.value : discount.value) : 0;
  return cleanCode(`${base}${n || ""}`.slice(0, 20)).padEnd(3, "7");
}

export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
export const cleanSource = (s: string | null | undefined) => (s ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);

export function linkFor(slug: string, source?: string | null, base = SITE): string {
  const s = cleanSource(source);
  return `${base}/r/${slug}${s ? `?s=${encodeURIComponent(s)}` : ""}`;
}

/** The ready-made source links shown under a creator's link. */
export const SOURCES: { id: string; label: string }[] = [
  { id: "insta", label: "Instagram" },
  { id: "yt", label: "YouTube" },
  { id: "tiktok", label: "TikTok" },
  { id: "wa", label: "WhatsApp" },
];

const money = (cents: number, currency = "cad") => {
  const v = cents / 100;
  return `$${Number.isInteger(v) ? v : v.toFixed(2)}${currency.toLowerCase() === "cad" ? " CAD" : ` ${currency.toUpperCase()}`}`;
};

/** "20% off" / "$10 CAD off". */
export function discountShort(o: Pick<Offer, "discount_type" | "percent_off" | "amount_off_cents" | "currency">, fr = false): string {
  if (o.discount_type === "percent") {
    const p = Number(o.percent_off ?? 0);
    return fr ? `${p} % de rabais` : `${p}% off`;
  }
  if (fr) {
    const v = (o.amount_off_cents ?? 0) / 100;
    return `${Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")} $ CA de rabais`;
  }
  return `${money(o.amount_off_cents ?? 0, o.currency)} off`;
}

/** "for the first month" / "for 3 months" / "every month". */
export function durationText(o: Pick<Offer, "duration" | "duration_months">, fr = false): string {
  if (o.duration === "forever") return fr ? "à chaque paiement" : "on every payment";
  if (o.duration === "repeating") {
    const m = o.duration_months ?? 1;
    return fr ? `pendant ${m} mois` : `for ${m} month${m === 1 ? "" : "s"}`;
  }
  return fr ? "sur le premier paiement" : "on the first payment";
}

export function plansText(a: AppliesTo, fr = false): string {
  if (a === "premium") return "Premium";
  if (a === "pro") return "Pro";
  return fr ? "Premium et Pro" : "Premium and Pro";
}

/** One sentence for the learner: "20% off Premium and Pro on the first payment". */
export function offerSentence(o: Offer, fr = false): string {
  return `${discountShort(o, fr)} ${fr ? "sur" : "on"} ${plansText(o.applies_to, fr)}, ${durationText(o, fr)}`;
}

/** Said beside every creator offer: longer plans are already cheaper, so the code is for monthly payment. */
export const MONTHLY_ONLY = { en: "For monthly payment. Longer plans already cost less.", fr: "Pour le paiement mensuel. Les durées plus longues coûtent déjà moins." };

/** Stripe's own label for the coupon (shown on checkout and invoices), ≤ 40 chars. */
export function couponName(code: string, o: Pick<Offer, "discount_type" | "percent_off" | "amount_off_cents" | "currency">): string {
  return `${code} · ${discountShort(o)}`.slice(0, 40);
}

/** Validates a new code before anything is sent (same rules as the database). Returns an error key or null. */
export function validateCode(c: CodeInput, now = Date.now()): string | null {
  if (!CODE_RE.test(c.code)) return "bad_code";
  if (c.discount_type === "percent") {
    const p = Number(c.percent_off);
    if (!Number.isFinite(p) || p <= 0 || p > 100) return "bad_discount";
  } else if (c.discount_type === "amount") {
    const a = Number(c.amount_off_cents);
    if (!Number.isInteger(a) || a < 100 || a > 100000) return "bad_discount";
  } else return "bad_discount";
  if (!["once", "repeating", "forever"].includes(c.duration)) return "bad_duration";
  if (c.duration === "repeating" && !(Number(c.duration_months) >= 1 && Number(c.duration_months) <= 24)) return "bad_duration";
  const st = c.starts_at ? Date.parse(c.starts_at) : now;
  if (c.expires_at && !(Date.parse(c.expires_at) > Math.max(st, now))) return "bad_dates";
  if (c.max_redemptions != null && !(Number.isInteger(c.max_redemptions) && c.max_redemptions >= 1 && c.max_redemptions <= 100000)) return "bad_limit";
  return null;
}

/** Plain-English messages for every error key the API can return (admin is English-only). */
export const ERRORS: Record<string, string> = {
  name_required: "Add the creator's name (at least 2 letters).",
  bad_slug: "The link name can use lower-case letters, numbers and dashes (3–40).",
  slug_taken: "That link name is already used by another creator.",
  bad_code: "The code can use capital letters and numbers only (3–20).",
  code_taken: "That code is already in use. Pick another one.",
  bad_discount: "Enter a discount between 1% and 100%, or between $1 and $1,000.",
  bad_duration: "Pick how long the discount lasts (1–24 months when repeating).",
  bad_dates: "The end date must be after the start date and in the future.",
  bad_limit: "The use limit must be a whole number from 1.",
  stripe_failed: "Stripe refused the code. Nothing was charged; try again or change the details.",
  stripe_not_configured: "Payments aren't set up on this server, so the code can't be created in Stripe.",
  locked: "This code can't be changed any more.",
  forbidden: "You don't have permission to manage creators.",
  rate_limited: "Too many changes in a short time. Wait a minute.",
  not_found: "That creator or code no longer exists.",
  no_email: "Add the creator's e-mail first (Edit), then send the link.",
  bad_email: "That e-mail address doesn't look right.",
  bad_commission: "Enter a commission between 0% and 100%, or between $0 and $1,000 per paying learner.",
  email_not_configured: "E-mail isn't set up on this server, so the link can't be sent. Copy it instead.",
  email_failed: "The e-mail couldn't be sent. The new link is below; copy it and send it yourself.",
};

export const errorText = (k: string | null | undefined) => (k && ERRORS[k]) || "Something went wrong. Try again.";

/** Conversion as a whole-number percent, or "—" when there's nothing to divide by. */
export function pct(n: number, of: number): string {
  if (!of) return "—";
  const v = (n / of) * 100;
  return `${v >= 10 || v === 0 ? Math.round(v) : v.toFixed(1)}%`;
}

/** Parses the p7_ref cookie value "<slug>|<source>". */
export function parseRefCookie(v: string | null | undefined): { slug: string; source: string | null } | null {
  if (!v) return null;
  const [slug, source] = decodeURIComponent(v).split("|");
  if (!slug || !SLUG_RE.test(slug)) return null;
  const s = cleanSource(source);
  return { slug, source: s || null };
}

// ── creator dashboard (what a creator sees about themselves; never anyone's name or e-mail) ──

export type CommissionType = "percent" | "flat";

/** A creator's own dashboard: counts and their own earnings — never revenue, sales, amounts paid, plans or their percentage. */
export interface CreatorPortal {
  creator: { name: string; handle: string | null; slug: string; status: string; since: string };
  stats: { clicks: number; visitors: number; signups: number; joined: number; paid: number; code_uses: number; updated_at: string };
  /** What they earned with us in total (null = no commission agreed); `each_cents` when it is a fixed amount per paying learner. */
  earnings?: { total_cents: number; each_cents: number | null } | null;
  codes: (Pick<Offer, "code" | "discount_type" | "percent_off" | "amount_off_cents" | "currency" | "applies_to" | "duration" | "duration_months" | "expires_at" | "first_time_only"> & {
    state: CodeState;
    uses: number;
    max_redemptions: number | null;
    starts_at: string;
    created_at: string;
  })[];
  daily: { day: string; clicks: number; signups: number; paid: number }[];
  sources: { source: string; clicks: number }[];
  joins: { day: string; via: "link" | "code"; source: string | null; new_account: boolean; paying: boolean }[];
}

/** "$20 CAD" / "10,50 $ CA" */
export function cad(cents: number, fr = false): string {
  const whole = cents % 100 === 0;
  const n = (cents / 100).toLocaleString(fr ? "fr-CA" : "en-CA", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return fr ? `${n} $ CA` : `$${n} CAD`;
}

/** "20% of what your learners pay" / "$10 CAD per paying learner" (null when no commission is set). */
export function commissionText(c: { type: CommissionType | null; percent: number | null; flat_cents: number | null }, fr = false): string | null {
  if (c.type === "percent" && c.percent != null) return fr ? `${Number(c.percent)} % de ce que paient vos apprenants` : `${Number(c.percent)}% of what your learners pay`;
  if (c.type === "flat" && c.flat_cents != null) return fr ? `${cad(c.flat_cents, true)} par apprenant qui paie` : `${cad(c.flat_cents)} per paying learner`;
  return null;
}

/** Key from the dashboard link's #k=… fragment. */
export function keyFromHash(hash: string): string | null {
  const m = /(?:^#|&)k=([A-Za-z0-9_-]{43})(?:&|$)/.exec(hash);
  return m ? m[1] : null;
}
