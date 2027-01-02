/**
 * Instructor dashboard client: the only door is POST /api/teach/portal with the key from the link's #fragment. The key is
 * kept in sessionStorage for this tab (so a refresh works) and never sent anywhere else.
 */
import type { PortalData, PortalThread } from "./shared";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { demoAccount, demoStudio, fingerprint } from "./demo/account";
import { SAMPLE_PASSWORD } from "./demo/seed";
import { demoMarketing } from "./demo/marketing";
import { demoPortal } from "./demo/store";
import type { MarketingItem } from "./marketing";
import { shrink } from "./image";
import { portrait } from "@/lib/instructors/portrait";

/** The photo gets the same background and crop as every other teacher's; gallery pictures stay whole. */
const picture = async (kind: "photo" | "gallery", file: File) => (kind === "photo" ? (await portrait(file)).image : shrink(file, false));

export class PortalError extends Error {}

/** A request on a bad line ends by itself (a picture gets longer), so a button never turns for ever. */
async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), body.op === "upload" ? 90_000 : 30_000);
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: stop.signal }).finally(() => clearTimeout(timer));
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new PortalError(j.error || `http_${r.status}`);
  return j;
}
const call = <T,>(key: string, body: Record<string, unknown>) => post<T>("/api/teach/portal", { key, ...body });

const real = {
  load: (key: string) => call<PortalData>(key, { op: "load" }),
  thread: (key: string, thread: string, after = 0) => call<PortalThread>(key, { op: "thread", thread, after }),
  send: (key: string, thread: string, body: string) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "send", body }),
  session: (key: string, thread: string, s: { title: string; starts_at: string; minutes: number; meet_url: string; price_cents?: number; order_id?: string }) => call<{ ok: true }>(key, { op: "act", thread, action: "session", ...s }),
  note: (key: string, thread: string, n: { title: string; body: string }) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "note", ...n }),
  typing: (key: string, thread: string, typing: boolean) => call<{ typing: boolean }>(key, { op: "typing", thread, typing }),
  sessionStatus: (key: string, thread: string, session_id: string, status: "done" | "cancelled" | "came" | "missed" | "undo") => call<{ ok: true }>(key, { op: "act", thread, action: "session_status", session_id, status }),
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
 * link. Two implementations: the test site keeps everything in this browser, the real one talks to /api/teach/account and /studio.
 */
const testStudio = {
  peek: run(demoAccount.peek),
  setPassword: async (kind: "i" | "r", token: string, email: string, password: string) => run(demoAccount.setPassword)(kind, token, await fingerprint(email, password)),
  signIn: async (email: string, password: string) => run(demoAccount.signIn)(email, await fingerprint(email, password), password === SAMPLE_PASSWORD),
  forgot: run(demoAccount.forgot),
  load: run(demoStudio.load), save: run(demoStudio.save), sign: run(demoStudio.sign), publish: run(demoStudio.publish), hide: run(demoStudio.hide),
  request: run(demoStudio.request), payout: run(demoStudio.payout), payHosting: run(demoStudio.payHosting),
  upload: (_key: string, kind: "photo" | "gallery", file: File) => picture(kind, file),
  marketing: run(demoMarketing.mine), sendVideo: run(demoMarketing.video),
};
export type TeacherApi = typeof testStudio;

const account = <T,>(body: Record<string, unknown>) => post<T>("/api/teach/account", body);
const studio = <T,>(key: string, op: string, body: Record<string, unknown> = {}) => post<T>("/api/teach/studio", { key, op, ...body });
/** The language the teacher uses the dashboard in: their e-mails follow it. */
const locale = () => document.documentElement.lang.slice(0, 2);
const realStudio: TeacherApi = {
  peek: (kind, token) => account({ op: "peek", kind, token }),
  setPassword: (kind, token, _email, password) => account({ op: "password", kind, token, password }),
  signIn: (email, password) => account({ op: "sign_in", email, password }),
  forgot: async (email) => void (await account({ op: "forgot", email })),
  load: (key) => studio(key, "load"),
  save: async (key, draft) => void (await studio(key, "save", { draft, locale: locale() })),
  sign: async (key, name) => void (await studio(key, "sign", { name })),
  publish: async (key) => void (await studio(key, "publish")),
  hide: async (key) => void (await studio(key, "hide")),
  request: async (key, body) => void (await studio(key, "request", { body })),
  payout: async (key, method, details) => void (await studio(key, "payout", { method, details })),
  payHosting: async (key) => {
    window.location.assign((await studio<{ url: string }>(key, "hosting", { locale: locale() })).url);
    await new Promise(() => {}); // the card page is opening: the button keeps turning until this page is gone
  },
  /** open = the teacher is looking at it, so it no longer counts as new */
  marketing: (key, open) => studio<MarketingItem[]>(key, "marketing", { open }),
  sendVideo: async (key, url, instagram) => void (await studio(key, "video", { url, instagram, agree: true })),
  upload: async (key, kind, file) => (await studio<{ path: string }>(key, "upload", { image: await picture(kind, file) })).path,
};
export const teacher: TeacherApi = INSTRUCTOR_DEMO ? testStudio : realStudio;
/** Back from the card page: the fee is applied now instead of when Stripe's message arrives. */
export const hostingPaid = (key: string, checkout: string) => studio(key, "hosting_done", { checkout });
/** Closes this device's session on the server too. */
export const signOut = (key: string) => (INSTRUCTOR_DEMO ? Promise.resolve() : account({ op: "sign_out", key }).then(() => undefined, () => undefined));
