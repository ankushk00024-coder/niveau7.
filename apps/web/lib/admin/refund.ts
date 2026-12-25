import { planLabel } from "./format";
import type { RefundReason } from "./types";

export const REFUND_REASON: Record<RefundReason, string> = {
  requested: "They asked for it",
  duplicate: "Charged twice",
  technical: "Something didn't work",
  other: "Other",
};

/** What staff typed ("29", "$29.50", "12,5") in cents; null when it isn't a clear amount. */
export function toCents(text: string): number | null {
  const t = text.trim().replace(/^\$\s*|\s*\$$/g, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t)) return null;
  const [whole, dec = ""] = t.split(".");
  const cents = Number(whole) * 100 + Number(dec.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

/** "Premium · 1 month": the plan without its price, next to an amount that may differ. */
export const planShort = (id: string | null) => planLabel(id).replace(/ · \$.*$/, "");
