/**
 * POST /api/teach/account — a teacher's own account (e-mail + password; separate from learners' sign-in). Same-origin only.
 *   { op: "peek", kind: "i"|"r", token }               → { name, email }   whose link this is ("i" invitation, "r" new password)
 *   { op: "password", kind, token, password }          → { key }           opens the account / sets the new password (link works once)
 *   { op: "sign_in", email, password }                 → { key }           a session key for this device (60 days; only its sha256 is stored)
 *   { op: "forgot", email }                            → { ok }            always the same answer, whoever asks
 *   { op: "sign_out", key }                            → { ok }
 * Limits per address and per network (teacher_try). Passwords are never logged, stored or e-mailed.
 */
import { after } from "next/server";
import { sameOrigin } from "@/lib/auth-keep";
import { readJson } from "@/lib/ai/auth";
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { json } from "@/lib/billing/server/user";
import { KEY_RE, keyHash, newKey } from "@/lib/instructors/portal";
import { may, network, refuse, sha } from "@/lib/instructors/server/http";
import { accountUrl, flushTeacherMail, sendTeacher } from "@/lib/instructors/server/mail";
import { checkPassword, hashPassword } from "@/lib/instructors/server/password";
import { MIN_PASSWORD } from "@/lib/instructors/teacher";

export const dynamic = "force-dynamic";

type Body = { op?: string; kind?: string; token?: string; email?: string; password?: string; key?: string };

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  const b = await readJson<Body>(req, 4000);
  if (!b?.op) return json({ error: "validation" }, 400);
  try {
    const net = await network(req);
    if (b.op === "peek" || b.op === "password") {
      const kind = b.kind === "r" ? "r" : "i";
      if (!KEY_RE.test(b.token ?? "")) return json({ error: "link_expired" }, 400);
      if (!(await may("link", net, 40, 60))) return json({ error: "rate_limited" }, 429);
      const token = await keyHash(b.token!);
      const who = await serviceRpc<{ name: string; email: string }>("teacher_peek", { p_kind: kind, p_token: token });
      if (b.op === "peek") return json(who);
      const password = String(b.password ?? "");
      if (password.length < MIN_PASSWORD || password.length > 200) return json({ error: "validation" }, 400);
      const key = newKey();
      await serviceRpc("teacher_password", { p_kind: kind, p_token: token, p_password: await hashPassword(password), p_key: await keyHash(key) });
      after(() => flushTeacherMail());
      return json({ key });
    }
    const email = String(b.email ?? "").trim().toLowerCase().slice(0, 200);
    if (b.op === "sign_in") {
      const password = String(b.password ?? "");
      if (!email || !password || password.length > 200) return json({ error: "wrong" }, 400);
      if (!(await may("sign_in", await sha(`teach:${email}`), 10, 15)) || !(await may("sign_in_net", net, 40, 15))) return json({ error: "rate_limited" }, 429);
      const a = await serviceRpc<{ id: string; password: string } | null>("teacher_credentials", { p_email: email });
      if (!(await checkPassword(password, a?.password ?? null)) || !a) return json({ error: "wrong" }, 400);
      const key = newKey();
      await serviceRpc("teacher_signed_in", { p_id: a.id, p_key: await keyHash(key) });
      return json({ key });
    }
    if (b.op === "forgot") {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "validation" }, 400);
      if (!(await may("forgot_net", net, 15, 60))) return json({ error: "rate_limited" }, 429);
      // everything that depends on whether the address has an account happens after the answer
      after(async () => {
        if (!(await may("forgot", await sha(`teach:${email}`), 3, 60))) return;
        const a = await serviceRpc<{ id: string; name: string; email: string; locale: string } | null>("teacher_credentials", { p_email: email });
        if (!a) return;
        const token = newKey();
        await serviceRpc("teacher_reset", { p_id: a.id, p_token: await keyHash(token) });
        await sendTeacher(a, { kind: "reset", url: accountUrl("r", token) });
      });
      return json({ ok: true });
    }
    if (b.op === "sign_out") {
      if (KEY_RE.test(b.key ?? "")) await serviceRpc("teacher_sign_out", { p_hash: await keyHash(b.key!) });
      return json({ ok: true });
    }
    return json({ error: "validation" }, 400);
  } catch (e) {
    return refuse(e, "teacher_account_failed");
  }
}
