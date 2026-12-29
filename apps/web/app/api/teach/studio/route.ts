/**
 * POST /api/teach/studio — a teacher edits their own profile. Body: { key, op, … }; the key is the signed-in device's (or the private
 * link's). The same rules the screen uses (lib/instructors/teacher.ts) decide here again: contact details, prices, missing parts.
 *   load → TeacherStudio · preview { draft } → the profile as learners will see it · save { draft } · sign { name } · publish (a new profile: sent to the team first) · hide
 *   request { body } · payout { method, details } · upload { kind, image } → { path } · hosting → { url } (Stripe page) · hosting_done { checkout }
 *   marketing { open } → scripts the team sent · video { url, instagram, agree } → their film, sent to the team
 */
import { after } from "next/server";
import { sameOrigin } from "@/lib/auth-keep";
import { readJson } from "@/lib/ai/auth";
import { serverHeaders } from "@/lib/admin/server";
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { paymentsOpen, stripe } from "@/lib/billing/server/stripe";
import { appOrigin, json } from "@/lib/billing/server/user";
import { studioOf, type RawTeacher } from "@/lib/instructors/account";
import { AGREEMENT_VERSION, validSignature } from "@/lib/instructors/agreement";
import { fromCents } from "@/lib/instructors/intro";
import { KEY_RE, keyHash } from "@/lib/instructors/portal";
import { may, refuse } from "@/lib/instructors/server/http";
import { flushTeacherMail } from "@/lib/instructors/server/mail";
import { applyCheckout, isInstructorCheckout, openCheckout, type PayStart } from "@/lib/instructors/server/pay";
import { instagramName, videoLink } from "@/lib/instructors/marketing";
import type { InstructorProfile } from "@/lib/instructors/shared";
import { changesBetween, missingFor, problemsIn, tidy, type TeacherProfile } from "@/lib/instructors/teacher";

export const dynamic = "force-dynamic";

type Body = { key?: string; op?: string; draft?: TeacherProfile; name?: string; body?: string; method?: string; details?: string; image?: string; locale?: string; checkout?: string; open?: boolean; url?: string; instagram?: string | null; agree?: boolean };
const MAX_IMAGE = 1_500_000;

/** A draft from the browser, trimmed to our own shape; null when it isn't a profile at all. */
function clean(d: TeacherProfile | undefined): TeacherProfile | null {
  try {
    return tidy(d!);
  } catch {
    return null;
  }
}

async function save(hash: string, p: TeacherProfile, locale: string | undefined) {
  for (let i = 0; ; i++) {
    const was = await serviceRpc<RawTeacher>("teacher_load", { p_hash: hash });
    // a service the team took off stays off until the team brings it back
    const off = new Set(was.profile.services.filter((s) => s.hidden).map((s) => s.title));
    const next = { ...p, services: p.services.map(({ hidden: _h, ...s }) => (void _h, off.has(s.title) ? { ...s, hidden: true } : s)) };
    if (problemsIn(next).length) throw new Error("profile_problem");
    if ((was.status === "live" || was.review_at) && missingFor(next).length) throw new Error("incomplete");
    try {
      return await serviceRpc("teacher_save", { p_hash: hash, p_seen: was.seen, p: next, p_changes: changesBetween(tidy(was.profile), next), p_locale: locale === "fr" || locale === "en" ? locale : was.locale });
    } catch (e) {
      if (i >= 2 || !String(e).includes("conflict")) throw e; // saved elsewhere in the same second: judge it again
    }
  }
}

async function upload(id: string, image: string): Promise<string> {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image);
  if (!m) throw new Error("validation");
  const raw = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
  if (raw.length < 100 || raw[0] !== 0xff || raw[1] !== 0xd8 || raw[2] !== 0xff) throw new Error("validation"); // a real JPEG, whatever the name says
  if (!(await may("upload", id, 60, 1440))) throw new Error("rate_limited");
  const path = `photos/t/${id}/${crypto.randomUUID()}.jpg`;
  const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/instructor-media/${path}`, {
    method: "POST",
    headers: { ...serverHeaders(), "content-type": "image/jpeg", "cache-control": "31536000" },
    body: new Blob([raw], { type: "image/jpeg" }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`upload_${r.status}`);
  return path;
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const b = await readJson<Body>(req, 2_200_000);
  if (!b?.key || !KEY_RE.test(b.key)) return json({ error: "not_found" }, 404);
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  const hash = await keyHash(b.key);
  const load = () => serviceRpc<RawTeacher>("teacher_load", { p_hash: hash });
  const done = () => {
    after(() => flushTeacherMail());
    return json({ ok: true });
  };
  try {
    switch (b.op) {
      case "load":
        return json(studioOf(await load()));
      case "preview": {
        const d = clean(b.draft);
        if (!d) return json({ error: "validation" }, 400);
        const t = await load();
        const { students_agreed: _a, ...shown } = d;
        void _a;
        const profile: InstructorProfile = {
          ...t.base, ...shown, services: d.services.filter((s) => !s.hidden), from_cents: fromCents(d), status: "live", review_list: t.review_list, my_thread: null, my_demo: null, can_review: false, can_buy: true,
        };
        return json(profile);
      }
      case "save": {
        const d = clean(b.draft);
        if (!d) return json({ error: "validation" }, 400);
        await save(hash, d, b.locale);
        return json({ ok: true }); // the team's e-mail waits until 30 minutes pass without another change
      }
      case "sign":
        if (!validSignature(String(b.name ?? ""))) return json({ error: "bad_name" }, 400);
        await serviceRpc("teacher_sign", { p_hash: hash, p_name: String(b.name).trim().slice(0, 120), p_version: AGREEMENT_VERSION });
        return done();
      case "publish": {
        const t = await load();
        if (t.held) throw new Error("held");
        if (missingFor(t.profile).length) throw new Error("incomplete");
        if (problemsIn(tidy(t.profile)).length) throw new Error("profile_problem");
        await serviceRpc("teacher_publish", { p_hash: hash, p_seen: t.seen, p_version: AGREEMENT_VERSION });
        return done();
      }
      case "hide":
        await serviceRpc("teacher_hide", { p_hash: hash });
        return done();
      case "request":
        await serviceRpc("teacher_request", { p_hash: hash, p_body: String(b.body ?? "").slice(0, 2000) });
        return done();
      case "payout":
        await serviceRpc("teacher_payout", { p_hash: hash, p_method: String(b.method ?? ""), p_details: String(b.details ?? "").slice(0, 400) });
        return done();
      case "marketing":
        return json(await serviceRpc("teacher_marketing", { p_hash: hash, p_open: b.open === true }));
      case "video": {
        const url = videoLink(String(b.url ?? ""));
        const at = instagramName(String(b.instagram ?? ""));
        if (!url || at === null || b.agree !== true) return json({ error: "validation" }, 400);
        await serviceRpc("teacher_marketing_video", { p_hash: hash, p_url: url, p_instagram: at || null });
        return done();
      }
      case "upload":
        if (!b.image || b.image.length > MAX_IMAGE) return json({ error: "too_big" }, 400);
        return json({ path: await upload((await load()).id, b.image) });
      case "hosting": {
        if (!paymentsOpen()) throw new Error("not_available");
        const p = await serviceRpc<PayStart>("instructor_pay_start", { p_kind: "hosting", p_user: null, p: { hash } });
        const back = "/teach/dashboard?tab=earnings";
        return json(await openCheckout(p, { origin: appOrigin(req), locale: b.locale === "fr" ? "fr" : "en", email: p.email, success: `${back}&paid={CHECKOUT_SESSION_ID}`, cancel: back }));
      }
      case "hosting_done": {
        await load();
        if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(b.checkout ?? "")) return json({ error: "not_found" }, 404);
        const s = await stripe().checkout.sessions.retrieve(b.checkout!);
        if (isInstructorCheckout(s)) await applyCheckout(s); // the same step as the webhook, only sooner
        return done();
      }
      default:
        return json({ error: "validation" }, 400);
    }
  } catch (e) {
    return refuse(e, `teacher_${b.op}_failed`);
  }
}
