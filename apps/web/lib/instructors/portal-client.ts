/**
 * Instructor dashboard client: the only door is POST /api/teach/portal with the key from the link's #fragment. The key is
 * kept in sessionStorage for this tab (so a refresh works) and never sent anywhere else.
 */
import type { PortalData, PortalThread } from "./shared";

export class PortalError extends Error {}

async function call<T>(key: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch("/api/teach/portal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, ...body }) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new PortalError(j.error || `http_${r.status}`);
  return j;
}

export const portal = {
  load: (key: string) => call<PortalData>(key, { op: "load" }),
  thread: (key: string, thread: string, after = 0) => call<PortalThread>(key, { op: "thread", thread, after }),
  send: (key: string, thread: string, body: string) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "send", body }),
  session: (key: string, thread: string, s: { title: string; starts_at: string; minutes: number; meet_url: string }) => call<{ ok: true }>(key, { op: "act", thread, action: "session", ...s }),
  note: (key: string, thread: string, n: { title: string; body: string }) => call<{ ok: true; message: { reasons?: string[] } }>(key, { op: "act", thread, action: "note", ...n }),
  typing: (key: string, thread: string, typing: boolean) => call<{ typing: boolean }>(key, { op: "typing", thread, typing }),
  sessionStatus: (key: string, thread: string, session_id: string, status: "done" | "cancelled" | "scheduled") => call<{ ok: true }>(key, { op: "act", thread, action: "session_status", session_id, status }),
};
