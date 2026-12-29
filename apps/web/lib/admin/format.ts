/** Formatting + date-range helpers for the admin console (pure, tested). */
import { formatPrice, PLANS, termLabel } from "@/lib/billing/catalog";

export type RangeKey = "today" | "7d" | "30d" | "90d" | "year" | "custom";
export const RANGE_LABEL: Record<RangeKey, string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", year: "This year", custom: "Custom" };

export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Inclusive [from, to] in local calendar days. */
export function rangeFor(key: RangeKey, now = new Date(), custom?: { from: string; to: string }): { from: string; to: string } {
  const to = isoDay(now);
  const back = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return isoDay(d);
  };
  switch (key) {
    case "today":
      return { from: to, to };
    case "7d":
      return { from: back(6), to };
    case "90d":
      return { from: back(89), to };
    case "year":
      return { from: `${now.getFullYear()}-01-01`, to };
    case "custom":
      if (custom && custom.from <= custom.to) return custom;
      return { from: back(29), to };
    default:
      return { from: back(29), to };
  }
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return s === 0 ? "0 min" : "< 1 min";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, "0")}`;
}
export function fmtHours(seconds: number, digits = 1): string {
  return `${(seconds / 3600).toFixed(digits).replace(/\.0+$/, "")} h`;
}

export function fmtMoney(minor: number, currency = "cad"): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: minor % 100 === 0 ? 0 : 2 }).format(minor / 100);
}

export function fmtNum(n: number | null | undefined): string {
  return n == null ? "—" : new Intl.NumberFormat("en-CA").format(n);
}

export function fmtDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(+d)) return "—";
  return d.toLocaleString("en-CA", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
}

/** "3 min ago", "yesterday", "12 days ago" … */
export function fmtAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function pct(part: number, whole: number, digits = 1): string {
  if (!whole) return "—";
  return `${((part / whole) * 100).toFixed(digits).replace(/\.0$/, "")}%`;
}

export const PLAN_LABEL: Record<string, string> = {
  pro_paid: "Pro (paid)",
  pro_comp: "Pro (complimentary)",
  premium_paid: "Premium (paid)",
  premium_comp: "Premium (complimentary)",
  premium_other: "Premium (B2B / guarantee)",
  premium_monthly: "Premium $29",
  pro_monthly: "Pro $59",
  premium_complimentary: "Premium (complimentary)",
  pro_complimentary: "Pro (complimentary)",
  expired: "Expired",
  free: "Free",
};
/** "Premium · 6 months · $174" for a Stripe plan id; complimentary / unknown ids keep a plain name. */
export function planLabel(id: string | null | undefined): string {
  if (!id) return "—";
  const plan = (PLANS as Record<string, (typeof PLANS)[keyof typeof PLANS]>)[id];
  if (!plan) return PLAN_LABEL[id] ?? id;
  return `${plan.tier === "pro" ? "Pro" : "Premium"} · ${termLabel(plan.months, "en")} · ${formatPrice(plan.amount, "cad", "en")}`;
}

export const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  support: "Support",
  content_editor: "Content editor",
  examiner: "Examiner",
  learner: "Learner",
  b2b_admin: "B2B admin",
};
export const ACTION_LABEL: Record<string, string> = {
  "refund.create": "Sent a refund",
  "money.save": "Saved a cost or income",
  "money.delete": "Removed a cost or income",
  "money.fix": "Corrected an automatic amount",
  "money.budget": "Changed the budget",
  "money.creator_paid": "Wrote down a payment to a creator",
  "money.creator_unpaid": "Removed a payment to a creator",
  "premium.grant": "Granted complimentary Premium",
  "premium.revoke": "Revoked complimentary Premium",
  "account.suspend": "Suspended account",
  "account.deactivate": "Deactivated account",
  "account.restore": "Restored account",
  "account.delete": "Permanently deleted account",
  "admin.role": "Changed staff role",
  "admin.provision": "Provisioned super admin (server)",
};
export function durationLabel(days: number | null): string {
  if (days == null) return "Lifetime";
  if (days === 30) return "1 month";
  if (days === 90) return "3 months";
  if (days === 180) return "6 months";
  if (days === 365) return "12 months";
  return `${days} days`;
}

export const NOTIF_LABEL: Record<"registration" | "purchase" | "cancellation" | "payment_failed" | "suspension" | "premium_grant" | "unusual_activity" | "review" | "instructor", string> = {
  registration: "New registrations",
  purchase: "New Premium purchases",
  cancellation: "Subscription cancellations",
  payment_failed: "Failed payments",
  suspension: "Suspensions and deactivations",
  premium_grant: "Complimentary Premium granted",
  unusual_activity: "Unusual account activity",
  review: "New learner reviews",
  instructor: "Instructors: to check, published, changed, sold, asked",
};
