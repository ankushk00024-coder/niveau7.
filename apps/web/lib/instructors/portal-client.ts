/**
 * Instructor dashboard client: the only door is POST /api/teach/portal with the key from the link's #fragment. The key is
 * kept in sessionStorage for this tab (so a refresh works) and never sent anywhere else.
 */
import type { PortalData, PortalThread } from "./shared";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { demoAccount, demoStudio, fingerprint } from "./demo/account";
import { SAMPLE_PASSWORD } from "./demo/seed";
import { demoPortal } from "./demo/store";
import { shrink } from "./image";

export class PortalError extends Error {}

async function call<T>(key: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch("/api/teach/portal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, ...body }) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new PortalError(j.error || `http_${r.status}`);
  return j;
}

const real = {
  load: (key: string) => call<PortalData>(key, { op: "load" }),
  thread: (key: string, thread: string, after = 0) => call<PortalThread>(key, { op: "thread", thread, after }),
  send: (key: string, thread: string, body: string) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "send", body }),
  session: (key: string, thread: string, s: { title: string; starts_at: string; minutes: number; meet_url: string; price_cents?: number; order_id?: string }) => call<{ ok: true }>(key, { op: "act", thread, action: "session", ...s }),
  note: (key: string, thread: string, n: { title: string; body: string }) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "note", ...n }),
  typing: (key: string, thread: string, typing: boolean) => call<{ typing: boolean }>(key, { op: "typing", thread, typing }),
  sessionStatus: (key: string, thread: string, session_id: string, status: "done" | "cancelled" | "scheduled") => call<{ ok: true }>(key, { op: "act", thread, action: "session_status", session_id, status }),
  accept: (key: string, thread: string, session_id: string, meet_url: string) => call<{ ok: true }>(key, { op: "act", thread, action: "demo_accept", session_id, meet_url }),
};

/** Test site: the same calls answered by the sample data in this browser. */
const run = <A extends unknown[], T>(fn: (...a: A) => T) => async (...a: A) => {
  try {
    return fn(...a);
  } catch (e) {
    throw new PortalError((e as Error).message);
  }
};
const demo = (() => {
  return {
    load: run(demoPortal.load), thread: run(demoPortal.thread), send: run(demoPortal.send), session: run(demoPortal.session), note: run(demoPortal.note), sessionStatus: run(demoPortal.sessionStatus), accept: run(demoPortal.accept),
    typing: async () => ({ typing: false }),
  };
})();
export const portal: typeof real = INSTRUCTOR_DEMO ? demo : real;

/**
 * Teachers' own accounts: e-mail and password, their profile, the agreement. Signing in gives the same kind of key as a private
 * link. `null` until the real site has the backend for it; every screen checks this first.
 */
const studio = {
  peek: run(demoAccount.peek),
  setPassword: async (kind: "i" | "r", token: string, email: string, password: string) => run(demoAccount.setPassword)(kind, token, await fingerprint(email, password)),
  signIn: async (email: string, password: string) => run(demoAccount.signIn)(email, await fingerprint(email, password), password === SAMPLE_PASSWORD),
  forgot: run(demoAccount.forgot),
  load: run(demoStudio.load), preview: run(demoStudio.preview), save: run(demoStudio.save), sign: run(demoStudio.sign), publish: run(demoStudio.publish), hide: run(demoStudio.hide),
  request: run(demoStudio.request), payout: run(demoStudio.payout), payHosting: run(demoStudio.payHosting),
  upload: (kind: "photo" | "gallery", file: File) => shrink(file, kind === "photo"),
};
export type TeacherApi = typeof studio;
export const teacher: TeacherApi | null = INSTRUCTOR_DEMO ? studio : null;
