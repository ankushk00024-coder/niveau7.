/**
 * POST /api/admin/referrals — creator + promo code changes that need Stripe (staff JWT; permission checked in the database).
 *   { action: "create", creator: {name, slug, bio?, handle?, email?, notes?}, code: CodeInput-without-creator_id }
 *        → creator saved, code stored as pending, coupon + promotion code created in Stripe, code switched on
 *   { action: "add_code", code: CodeInput }         → a new code for an existing creator
 *   { action: "status", code_id, status }            → pause / resume / end (mirrored in Stripe, reverted if Stripe refuses)
 * Editing a creator's details needs no Stripe and goes straight to admin_creator_save from the browser.
 */
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { dashboardUrl, keyHash, newKey } from "@/lib/referral/portal";
import { createInStripe, setStripeActive, syncCodes, type CodeRow } from "@/lib/referral/server";
import { cleanCode, validateCode, type CodeInput } from "@/lib/referral/shared";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN = ["no_email", "bad_email", "bad_commission", "name_required", "bad_slug", "slug_taken", "bad_code", "code_taken", "bad_discount", "bad_duration", "bad_dates", "locked", "not_found", "rate_limited", "forbidden"];
const known = (e: string) => KNOWN.find((k) => e.includes(k)) ?? (e.includes("permission") ? "forbidden" : "failed");

type Body = {
  action?: string;
  creator_id?: string;
  email?: string;
  locale?: string;
  commission?: string;
  creator?: Record<string, unknown>;
  code?: Partial<CodeInput>;
  code_id?: string;
  status?: string;
};

function codeInput(c: Partial<CodeInput> | undefined, creatorId: string): CodeInput {
  return {
    creator_id: creatorId,
    code: cleanCode(String(c?.code ?? "")),
    discount_type: c?.discount_type === "amount" ? "amount" : "percent",
    percent_off: c?.percent_off == null ? null : Number(c.percent_off),
    amount_off_cents: c?.amount_off_cents == null ? null : Math.round(Number(c.amount_off_cents)),
    applies_to: c?.applies_to === "premium" || c?.applies_to === "pro" ? c.applies_to : "both",
    duration: c?.duration === "repeating" || c?.duration === "forever" ? c.duration : "once",
    duration_months: c?.duration === "repeating" ? Number(c?.duration_months ?? 1) : null,
    starts_at: c?.starts_at || null,
    expires_at: c?.expires_at || null,
    max_redemptions: c?.max_redemptions == null || (c.max_redemptions as unknown) === "" ? null : Number(c.max_redemptions),
    first_time_only: c?.first_time_only !== false,
  };
}

async function makeCode(headers: Record<string, string>, input: CodeInput) {
  const bad = validateCode(input);
  if (bad) return json({ error: bad }, 400);
  const row = await rpcAs<CodeRow>(headers, "admin_referral_code_create", { p: input });
  if (!row.ok) return json({ error: known(row.error) }, 400);
  const made = await createInStripe(row.data);
  if (!made.ok) return json({ error: made.error, code_id: row.data.id }, 502);
  return null;
}

export async function POST(req: Request) {
  const b = await readJson<Body>(req, 8000);
  if (!b) return json({ error: "validation" }, 400);
  const g = await requirePerm(req, "premium.grant");
  if (g instanceof Response) return g;

  if (b.action === "create" || b.action === "add_code") {
    if (!stripeConfigured()) return json({ error: "stripe_not_configured" }, 503);
    let creatorId = String(b.code?.creator_id ?? "");
    // check the code first, so a bad discount doesn't leave a creator without a code
    const pre = validateCode(codeInput(b.code, "00000000-0000-0000-0000-000000000000"));
    if (pre) return json({ error: pre }, 400);
    if (b.action === "create") {
      const saved = await rpcAs<string>(g.headers, "admin_creator_save", { p: { ...b.creator, id: null } });
      if (!saved.ok) return json({ error: known(saved.error) }, 400);
      creatorId = saved.data;
    } else if (!UUID.test(creatorId)) return json({ error: "validation" }, 400);
    const failed = await makeCode(g.headers, codeInput(b.code, creatorId));
    if (failed) {
      const body = (await failed.json()) as Record<string, unknown>;
      return json({ ...body, creator_id: creatorId }, failed.status);
    }
    return json({ ok: true, creator_id: creatorId });
  }

  if (b.action === "status") {
    if (!b.code_id || !UUID.test(b.code_id) || !["active", "paused", "ended"].includes(b.status ?? "")) return json({ error: "validation" }, 400);
    const r = await rpcAs<{ promotion_code: string | null; previous: string }>(g.headers, "admin_referral_code_status", { p_id: b.code_id, p_status: b.status });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    if (r.data.promotion_code && stripeConfigured()) {
      try {
        // pause/end switch it off now; resume goes through the sync, which leaves a code that hasn't started yet off
        if (b.status === "active") {
          const s = await syncCodes();
          if (s.failed) throw new Error("sync_failed");
        } else await setStripeActive(b.code_id, r.data.promotion_code, false);
      } catch (e) {
        blog("error", "referral_status_stripe_failed", { code: b.code_id, error: errText(e) });
        await serviceRpc("referral_code_status_revert", { p_id: b.code_id, p_status: r.data.previous }).catch(() => {});
        return json({ error: "stripe_failed" }, 502);
      }
    }
    return json({ ok: true });
  }

  // ── creator dashboard: send by e-mail, copy the link, or switch it off ──
  if (b.action === "portal_send" || b.action === "portal_link" || b.action === "portal_revoke") {
    const id = String(b.creator_id ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    if (b.action === "portal_revoke") {
      const r = await rpcAs(g.headers, "admin_creator_portal_revoke", { p_id: id });
      return r.ok ? json({ ok: true }) : json({ error: known(r.error) }, 400);
    }
    const send = b.action === "portal_send";
    const to = send ? String(b.email ?? "").trim().toLowerCase() : null;
    if (send && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to ?? "")) return json({ error: "no_email" }, 400);
    if (send && !emailConfigured()) return json({ error: "email_not_configured" }, 503);
    const key = newKey();
    const r = await rpcAs<{ name: string; email: string | null }>(g.headers, "admin_creator_portal_issue", { p_id: id, p_hash: await keyHash(key), p_sent_to: to });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    const link = dashboardUrl(appUrl(), key);
    if (!send) return json({ ok: true, link });
    const commission = typeof b.commission === "string" ? b.commission.slice(0, 80) : null;
    const mail = render("creator_dashboard", { locale: b.locale === "fr" ? "fr" : "en", name: r.data.name, appUrl: appUrl(), url: link, commission });
    const sent = await sendEmail({ email: to!, name: r.data.name }, mail, "creator_dashboard");
    if (!sent.ok) {
      blog("error", "creator_dashboard_email_failed", { creator: id, error: sent.error ?? "" });
      return json({ error: "email_failed", link }, 502);
    }
    return json({ ok: true, sent_to: to });
  }

  return json({ error: "validation" }, 400);
}
