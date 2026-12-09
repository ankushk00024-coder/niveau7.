"use client";

import { Badge } from "@/components/admin/control/ui";
import type { AdminCodeRow } from "@/lib/admin/types";
import { discountShort, durationText, plansText, type CodeState } from "@/lib/referral/shared";

export const STATE: Record<CodeState, { label: string; tone: "mint" | "gold" | "slate" | "maple" | "navy" }> = {
  active: { label: "Active", tone: "mint" },
  scheduled: { label: "Starts later", tone: "navy" },
  paused: { label: "Paused", tone: "gold" },
  expired: { label: "Expired", tone: "slate" },
  used_up: { label: "Limit reached", tone: "slate" },
  ended: { label: "Ended", tone: "slate" },
  pending: { label: "Setting up", tone: "navy" },
  error: { label: "Stripe error", tone: "maple" },
};

export function StateBadge({ state }: { state: CodeState }) {
  const s = STATE[state] ?? STATE.active;
  return (
    <Badge tone={s.tone}>
      {state === "active" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden />}
      {s.label}
    </Badge>
  );
}

/** "20% off · Premium and Pro · on the first payment". */
export function offerLine(c: Pick<AdminCodeRow, "discount_type" | "percent_off" | "amount_off_cents" | "currency" | "applies_to" | "duration" | "duration_months">) {
  return `${discountShort(c)} · ${plansText(c.applies_to)} · ${durationText(c)}`;
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  // a stable colour per creator from the brand palette (no gradients)
  const palette = ["#002654", "#1f4e9e", "#0f766e", "#6d4fc2", "#c48a00", "#D3121C"];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: palette[h % palette.length], fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}
