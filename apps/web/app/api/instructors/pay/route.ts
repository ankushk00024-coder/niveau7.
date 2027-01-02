/**
 * POST /api/instructors/pay — a signed-in learner and an instructor's services. Body: { op, … }
 *   buy { instructor, title, price_cents, questions?, asked_for? } → { url }   a service, paid at once (Stripe Checkout into Parlé 7's account);
 *     an exam advisor gets the learner's questions and the time they would like with the sale
 *   session { session }                    → { url }     a session with its own price
 *   confirm { checkout }                   → { thread }  back from Stripe: applies the payment if the webhook hasn't yet
 *   demo { instructor, starts_at }         → { thread }  a free first call at one of the open times
 *   act { session, action: cancel|confirm|report, detail? } · stop { order }   → { ok }   refunds are sent right after
 */
import { after } from "next/server";
import { readJson } from "@/lib/ai/auth";
import { billingDbConfigured, serviceRpc, userRpc } from "@/lib/billing/server/db";
import { customerFor } from "@/lib/billing/server/service";
import { paymentsOpen, stripe } from "@/lib/billing/server/stripe";
import { appOrigin, json, requireUser } from "@/lib/billing/server/user";
import { openSlots, QUESTIONS_MAX, type DayHours } from "@/lib/instructors/intro";
import { refuse } from "@/lib/instructors/server/http";
import { flushTeacherMail } from "@/lib/instructors/server/mail";
import { applyCheckout, isInstructorCheckout, openCheckout, sendInstructorRefunds, type PayStart } from "@/lib/instructors/server/pay";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Body = { op?: string; instructor?: string; title?: string; price_cents?: number; session?: string; checkout?: string; starts_at?: string; action?: string; detail?: string; order?: string; questions?: string; asked_for?: string; minutes?: number; locale?: string };

const openTimes = (id: string) => serviceRpc<{ hours: DayHours[]; timezone: string | null; busy: { starts_at: string; minutes: number }[] } | null>("instructor_open_times", { p_instructor: id });

export async function POST(req: Request) {
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  const b = await readJson<Body>(req, 12_000);
  const id = b?.instructor ?? b?.session ?? b?.order;
  if (!b?.op || (b.op !== "confirm" && !UUID.test(id ?? ""))) return json({ error: "validation" }, 400);
  const settle = () => after(async () => {
    await sendInstructorRefunds();
    await flushTeacherMail();
  });
  try {
    switch (b.op) {
      case "buy":
      case "session": {
        if (!paymentsOpen()) throw new Error("not_available");
        const booking: { questions?: string; asked_for?: string } = {};
        if (b.op === "buy") {
          if (typeof b.questions === "string" && b.questions.trim()) booking.questions = b.questions.trim().slice(0, QUESTIONS_MAX);
          if (b.asked_for) {
            const t = await openTimes(b.instructor!);
            const at = new Date(b.asked_for);
            const length = Math.min(Math.max(Math.round(Number(b.minutes)) || 60, 15), 480);
            if (!t || Number.isNaN(at.getTime())) return json({ error: "validation" }, 400);
            if (!openSlots(t.hours, t.timezone, t.busy, Date.now(), length).includes(at.toISOString())) throw new Error("slot_taken");
            booking.asked_for = at.toISOString();
          }
        }
        const p = await serviceRpc<PayStart>("instructor_pay_start", {
          p_kind: b.op === "buy" ? "order" : "session",
          p_user: user.id,
          p: b.op === "buy" ? { instructor: b.instructor, title: String(b.title ?? ""), price_cents: Math.round(Number(b.price_cents)) || 0, ...booking } : { session: b.session },
        });
        const back = p.thread ? `/app/instructors/messages?t=${p.thread}` : `/app/instructors/${p.slug}`;
        return json(
          await openCheckout(p, {
            origin: appOrigin(req), locale: b.locale === "fr" ? "fr" : "en", user: user.id, customer: await customerFor(user.id, user.email),
            success: "/app/instructors/messages?paid={CHECKOUT_SESSION_ID}", cancel: back,
          }),
        );
      }
      case "confirm": {
        if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(b.checkout ?? "")) return json({ error: "not_found" }, 404);
        const s = await stripe().checkout.sessions.retrieve(b.checkout!);
        if (!isInstructorCheckout(s) || s.client_reference_id !== user.id) return json({ error: "not_found" }, 404);
        const r = await applyCheckout(s);
        if (!r) return json({ error: "not_paid" }, 409);
        settle();
        return json({ thread: r.thread });
      }
      case "demo": {
        const t = await openTimes(b.instructor!);
        const at = new Date(b.starts_at ?? "");
        if (!t || Number.isNaN(at.getTime())) return json({ error: "validation" }, 400);
        if (!openSlots(t.hours, t.timezone, t.busy).includes(at.toISOString())) throw new Error("slot_taken");
        const booked = await serviceRpc("instructor_demo_book", { p_user: user.id, p_instructor: b.instructor, p_starts: at.toISOString() });
        after(() => flushTeacherMail()); // the teacher hears about it at once
        return json(booked);
      }
      case "act":
        await userRpc(user.token, "learner_session_act", { p_session: b.session, p_action: String(b.action ?? ""), p_detail: b.detail ? String(b.detail).slice(0, 1000) : null });
        settle();
        return json({ ok: true });
      case "stop":
        await userRpc(user.token, "learner_order_stop", { p_order: b.order });
        settle();
        return json({ ok: true });
      default:
        return json({ error: "validation" }, 400);
    }
  } catch (e) {
    return refuse(e, `instructor_${b.op}_failed`);
  }
}
