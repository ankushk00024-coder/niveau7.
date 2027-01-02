/**
 * POST /api/teach/portal — the instructor dashboard's only door. Body: { key, op, ... } where key is the 43-char key from the
 * #fragment of their private link (hashed here, never stored). Ops:
 *   { op: "load" }                                  → profile, stats, conversations, upcoming sessions, reviews
 *   { op: "thread", thread, after? }                → one conversation (marks it read)
 *   { op: "act", thread, action: "send", body }      → message (contact details hidden by the database)
 *   { op: "act", thread, action: "session", title, starts_at, minutes, meet_url }   → Google Meet session card
 *   { op: "act", thread, action: "note", title, body }                              → shared note
 *   { op: "act", thread, action: "session_status", session_id, status }              → done | cancelled (a paid session is refunded);
 *                                                                                      a demo: came | missed (the learner is e-mailed 5 minutes later) | undo
 *   { op: "act", thread, action: "demo_accept", session_id, meet_url }              → confirms a free demo call
 * The learner gets a push (at most once every 3 minutes per conversation). Unknown/switched-off keys → 404.
 */
import { after } from "next/server";
import { readJson } from "@/lib/ai/auth";
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { json } from "@/lib/billing/server/user";
import { withTotals } from "@/lib/instructors/account";
import type { MoneyRow } from "@/lib/instructors/money";
import { KEY_RE, keyHash } from "@/lib/instructors/portal";
import { refuse } from "@/lib/instructors/server/http";
import { flushDemoMail } from "@/lib/instructors/server/demo-mail";
import { sendInstructorRefunds } from "@/lib/instructors/server/pay";
import { pushToUser } from "@/lib/push/server/send";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Body = { key?: string; op?: string; thread?: string; after?: number; action?: string; [k: string]: unknown };

function out(d: unknown, status = 200) {
  return new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

export async function POST(req: Request) {
  const b = await readJson<Body>(req, 30_000);
  if (!b?.key || !KEY_RE.test(b.key)) return json({ error: "not_found" }, 404);
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  const hash = await keyHash(b.key);
  try {
    if (b.op === "load") {
      const d = await serviceRpc<{ money?: { commission_pct: number; rows: MoneyRow[] } } | null>("instructor_portal", { p_hash: hash });
      return d ? out(d.money ? { ...d, money: withTotals(d.money) } : d) : json({ error: "not_found" }, 404);
    }
    if (!b.thread || !UUID.test(b.thread)) return json({ error: "validation" }, 400);
    if (b.op === "thread") {
      const after = Number.isFinite(Number(b.after)) ? Math.max(0, Math.floor(Number(b.after))) : 0;
      const d = await serviceRpc<Record<string, unknown> | null>("instructor_portal_thread", { p_hash: hash, p_thread: b.thread, p_after: after });
      return d ? out(d) : json({ error: "not_found" }, 404);
    }
    if (b.op === "typing") {
      const r = await serviceRpc<boolean>("instructor_portal_typing", { p_hash: hash, p_thread: b.thread, p_typing: b.typing === true });
      return out({ typing: r === true });
    }
    if (b.op === "act") {
      const action = String(b.action ?? "");
      const p: Record<string, unknown> = { action };
      if (action === "send") p.body = String(b.body ?? "").slice(0, 4000);
      else if (action === "session") {
        p.title = String(b.title ?? "").slice(0, 120);
        p.starts_at = String(b.starts_at ?? "");
        p.minutes = Number(b.minutes ?? 60);
        p.meet_url = String(b.meet_url ?? "").slice(0, 200);
        if (b.price_cents != null) p.price_cents = Math.round(Number(b.price_cents)) || 0;
        if (b.order_id != null) {
          if (!UUID.test(String(b.order_id))) return json({ error: "validation" }, 400);
          p.order_id = b.order_id;
        }
      } else if (action === "note") {
        p.title = String(b.title ?? "").slice(0, 120);
        p.body = String(b.body ?? "").slice(0, 20000);
      } else if (action === "session_status") {
        if (!UUID.test(String(b.session_id ?? ""))) return json({ error: "validation" }, 400);
        p.session_id = b.session_id;
        p.status = String(b.status ?? "");
      } else if (action === "demo_accept") {
        if (!UUID.test(String(b.session_id ?? ""))) return json({ error: "validation" }, 400);
        p.session_id = b.session_id;
        p.meet_url = String(b.meet_url ?? "").slice(0, 200);
      } else return json({ error: "validation" }, 400);
      const r = await serviceRpc<{ message: unknown; learner_id: string; instructor_name: string; notify: boolean; kind: string }>("instructor_portal_act", {
        p_hash: hash,
        p_thread: b.thread,
        p,
      });
      if (r?.notify && r.learner_id) {
        const first = (r.instructor_name ?? "").split(/\s+/)[0] || "Your instructor";
        const cancelled = action === "session_status";
        const title = cancelled ? `📅 ${first} cancelled a session` : action === "demo_accept" ? `📅 ${first} confirmed your demo call` : action === "session" ? `📅 ${first} scheduled a live session` : action === "note" ? `📝 ${first} shared notes with you` : `💬 ${first} replied`;
        const body =
          cancelled
            ? "Open Parlé 7 to choose another time. A paid session is given back."
            : action === "session" || action === "demo_accept"
            ? "Open Parlé 7 to see the time and join on Google Meet."
            : action === "note"
              ? "Your notes are saved in your conversation on Parlé 7."
              : String(p.body ?? "").replace(/\s+/g, " ").slice(0, 110);
        await pushToUser(r.learner_id, { title, body, url: `/app/instructors/messages?t=${b.thread}`, tag: `instr-${b.thread}` });
      }
      if (action === "session_status" && p.status === "cancelled")
        after(async () => {
          await sendInstructorRefunds();
          await flushDemoMail();
        });
      if (action === "demo_accept") after(() => flushDemoMail());
      return out({ ok: true, message: r?.message ?? null });
    }
    return json({ error: "validation" }, 400);
  } catch (e) {
    return refuse(e, "instructor_portal_failed");
  }
}
