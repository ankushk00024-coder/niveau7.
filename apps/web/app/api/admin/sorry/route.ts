/**
 * POST /api/admin/sorry { user } — two free months for a learner who rated us 1 or 2 stars, once per person. Someone paying monthly gets
 * their next two payments at $0 in Stripe; everyone else gets complimentary access. Then an e-mail, a phone notification and an in-app
 * message ask what went wrong. The database checks the permission and the rating first and remembers who gave it.
 */
import { after } from "next/server";
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { giveTwoFreeMonths } from "@/lib/billing/server/service";
import { render } from "@/lib/email/templates";
import { deliver } from "@/lib/engage/server/campaigns";
import { engagePush } from "@/lib/engage/messages";

export const maxDuration = 60;
type Start = { subscription: string | null; ending: boolean; email: string | null; name: string | null; locale: string | null; timezone: string };

export async function POST(req: Request) {
  const b = await readJson<{ user?: string }>(req, 1000);
  if (!/^[0-9a-f-]{36}$/i.test(b?.user ?? "")) return json({ error: "validation" }, 400);
  const g = await requirePerm(req, "premium.grant");
  if (g instanceof Response) return g;
  const s = await rpcAs<Start>(g.headers, "admin_sorry_start", { p_user: b!.user });
  if (!s.ok) return json({ error: ["not_low_rating", "already_given", "forbidden"].find((k) => s.error.includes(k)) ?? "admin_failed" }, 400);
  try {
    const how = s.data.subscription && !s.data.ending ? "payments" : "access";
    const until = how === "payments" ? (await giveTwoFreeMonths(b!.user!, s.data.subscription!)).until : null;
    const done = await serviceRpc<{ event: number; until: string }>("sorry_finish", { p_user: b!.user, p_how: how, p_until: until });
    const to = { event: done.event, user_id: b!.user!, email: s.data.email, push: true, name: s.data.name, locale: s.data.locale };
    after(() => deliver(to, (v) => render("sorry_gift", { ...v, how, date: done.until, timezone: s.data.timezone }), (l) => engagePush("msg_sorry", l, {})));
    return json({ how, until: done.until });
  } catch (e) {
    blog("error", "two_free_months_failed", { user: b!.user, error: errText(e) });
    return json({ error: errText(e).includes("not_a_monthly_plan") ? "not_a_monthly_plan" : "billing_failed" }, 502);
  }
}
