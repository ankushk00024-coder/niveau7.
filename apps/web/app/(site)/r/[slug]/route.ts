/**
 * GET /r/<slug>[?s=<source>] — a creator's tracking link. Counts the click (one per visitor per day; bots and link previews
 * are not counted), remembers the creator for 30 days (`p7_ref`, read by the app to credit the creator after sign-in) and
 * opens the site, which shows the creator's offer. An unknown or archived link still opens the site, without an offer.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { cleanSource, REF_COOKIE, REF_DAYS, SLUG_RE, VISITOR_COOKIE } from "@/lib/referral/shared";

export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|slack|embedly|curl|wget|python|headless|lighthouse/i;

function cookie(name: string, value: string, days: number, httpOnly: boolean) {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${days * 86400}; SameSite=Lax; Secure${httpOnly ? "; HttpOnly" : ""}`;
}

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await ctx.params;
  const slug = decodeURIComponent(raw).toLowerCase();
  const url = new URL(req.url);
  const source = cleanSource(url.searchParams.get("s") ?? url.searchParams.get("utm_source"));
  const home = new URL("/", url);
  const headers = new Headers({ "cache-control": "no-store", "referrer-policy": "strict-origin-when-cross-origin" });
  if (!SLUG_RE.test(slug)) {
    headers.set("location", home.toString());
    return new Response(null, { status: 302, headers });
  }

  const ua = req.headers.get("user-agent") ?? "";
  const bot = !ua || BOT.test(ua);
  const jar = req.headers.get("cookie") ?? "";
  let visitor = /(?:^|;\s*)p7_vid=([A-Za-z0-9_-]{8,64})/.exec(jar)?.[1] ?? "";
  if (!visitor) visitor = crypto.randomUUID().replace(/-/g, "");

  let known = false;
  if (billingDbConfigured()) {
    let referrer: string | null = null;
    try {
      const r = req.headers.get("referer");
      referrer = r ? new URL(r).host.slice(0, 120) : null;
    } catch {}
    try {
      const r = await serviceRpc<{ slug: string } | null>("referral_click", { p_slug: slug, p_visitor: bot ? "" : visitor, p_source: source || null, p_referrer: referrer });
      known = !!r?.slug;
    } catch (e) {
      blog("error", "referral_click_failed", { slug, error: errText(e) });
      known = true; // keep the referral even if counting failed
    }
  }

  if (known) {
    home.searchParams.set("ref", slug);
    headers.append("set-cookie", cookie(REF_COOKIE, `${slug}|${source}`, REF_DAYS, false));
    if (!bot) headers.append("set-cookie", cookie(VISITOR_COOKIE, visitor, 365, true));
  }
  headers.set("location", home.pathname + home.search);
  return new Response(null, { status: 302, headers });
}
