/**
 * PRD M10 B2B console logic (pure, unit-tested): what a consultant may see about a client (consent scopes,
 * enforced again by RLS on `org_id` in production), cohort roll-ups, seats, invites, invoices and the
 * white-label colour contrast check.
 */
import { readiness as readinessOf, READY } from "@/lib/core/readiness";
import type { Skill } from "@/lib/types";

export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

/** What the learner lets their consultant see. Writing samples are off unless the learner turns them on. */
export interface ShareScope {
  levels: boolean;
  readiness: boolean;
  activity: boolean;
  samples: boolean;
}
export const DEFAULT_SCOPE: ShareScope = { levels: true, readiness: true, activity: true, samples: false };

export interface ClientSnapshot {
  id: string;
  name: string;
  exam: "TEF_CANADA" | "TCF_CANADA";
  exam_date: string | null;
  target: number;
  levels: Partial<Record<Skill, { mean: number; sd: number }>> | null;
  readiness: number | null;
  last_active: string | null;
  minutes_7d: number | null;
  samples: { id: string; skill: Skill; excerpt: string; nclc: number; at: string }[] | null;
  scope: ShareScope;
  joined_at: string;
  /** preview: generated sample clients, labelled in the UI */
  sample: boolean;
}

/** Remove everything the client hasn't agreed to share. */
export function redact(c: ClientSnapshot): ClientSnapshot {
  return {
    ...c,
    levels: c.scope.levels ? c.levels : null,
    readiness: c.scope.readiness ? c.readiness : null,
    last_active: c.scope.activity ? c.last_active : null,
    minutes_7d: c.scope.activity ? c.minutes_7d : null,
    samples: c.scope.samples ? c.samples : null,
  };
}

/** Readiness from levels when all four skills are known (PRD §10.3, independence v1). */
export function clientReadiness(levels: Partial<Record<Skill, { mean: number; sd: number }>> | null, target: number): number | null {
  if (!levels || !SKILLS.every((s) => levels[s])) return null;
  return readinessOf(levels as Record<Skill, { mean: number; sd: number }>, target);
}

export type Activity = "active" | "slipping" | "inactive" | "hidden";
export function activityStatus(lastActive: string | null, now = Date.now()): Activity {
  if (!lastActive) return "hidden";
  const days = (now - new Date(lastActive).getTime()) / 864e5;
  return days <= 3 ? "active" : days <= 10 ? "slipping" : "inactive";
}

export function weakestSkill(levels: ClientSnapshot["levels"]): Skill | null {
  if (!levels) return null;
  const known = SKILLS.filter((s) => levels[s]);
  return known.length ? known.sort((a, b) => levels[a]!.mean - levels[b]!.mean)[0] : null;
}

export function cohortSummary(clients: ClientSnapshot[], now = Date.now()) {
  const r = clients.map((c) => c.readiness).filter((x): x is number => x != null);
  return {
    n: clients.length,
    with_readiness: r.length,
    avg_readiness: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null,
    ready: r.filter((x) => x >= READY).length,
    close: r.filter((x) => x >= 0.6 && x < READY).length,
    not_yet: r.filter((x) => x < 0.6).length,
    active: clients.filter((c) => activityStatus(c.last_active, now) === "active").length,
    needs_attention: clients.filter((c) => activityStatus(c.last_active, now) === "inactive" || (c.readiness != null && c.readiness < 0.6 && c.exam_date != null && new Date(c.exam_date).getTime() - now < 28 * 864e5)).length,
  };
}

export function seatUsage(seats: number, clients: number, pendingInvites: number) {
  const used = clients + pendingInvites;
  return { used, free: Math.max(0, seats - used), full: used >= seats };
}

/** URL-safe invite token (magic link). */
export function inviteToken(rand: () => number = Math.random, len = 22): string {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < len; i++) s += A[Math.floor(rand() * A.length)];
  return s;
}

export function validEmail(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
}

/** Monthly seat invoice (preview of what Stripe Billing will issue). Tax rate comes from Stripe Tax in production. */
export function invoiceFor(seatsBilled: number, seatPriceCents: number, taxRate: number, month: string) {
  const subtotal = seatsBilled * seatPriceCents;
  const tax = Math.round(subtotal * taxRate);
  return {
    month,
    lines: [{ label: `Seats × ${seatsBilled}`, qty: seatsBilled, unit_cents: seatPriceCents, amount_cents: subtotal }],
    subtotal_cents: subtotal,
    tax_cents: tax,
    total_cents: subtotal + tax,
  };
}

export function isHex(c: string) {
  return /^#[0-9a-fA-F]{6}$/.test(c);
}
/** WCAG relative luminance contrast ratio between two hex colours. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Text colour that stays readable on the brand colour (white or navy). */
export function onBrand(hex: string) {
  return contrast(hex, "#ffffff") >= contrast(hex, "#14213d") ? "#ffffff" : "#14213d";
}
