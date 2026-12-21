/**
 * Instant signals for an instructor chat (Supabase Realtime broadcast, ~50 ms). The channel only carries tiny signals —
 * "new message" and "typing on/off" — never message text: the text is always fetched through the secured RPCs, which check
 * who you are and hide contact details. The channel name uses the thread's random id, known only to its two people.
 * A dedicated, sign-in-free client is used so the instructor dashboard (no account) works the same way.
 * If the live connection can't open, the chat keeps working on its slower polling.
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL, supabaseEnabled } from "@/lib/supabase/client";

let rt: SupabaseClient | null = null;
function client(): SupabaseClient | null {
  if (!supabaseEnabled) return null;
  if (!rt) rt = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "p7-live" } });
  return rt;
}

export type Side = "learner" | "instructor";
export type LiveThread = {
  /** Tell the other side a message was just sent (they fetch it at once). */
  sent: () => void;
  /** Tell the other side whether I'm typing. */
  typing: (on: boolean) => void;
  /** Tell the other side I've seen their messages up to this id. */
  read: (id: number) => void;
  /** True while the live connection is open. */
  connected: () => boolean;
  close: () => void;
};

export function joinThread(
  threadId: string,
  me: Side,
  on: { message: () => void; typing: (on: boolean) => void; read?: (id: number) => void; status?: (connected: boolean) => void },
): LiveThread {
  const c = client();
  let ch: RealtimeChannel | null = null;
  let open = false;
  if (c) {
    ch = c.channel(`ithread:${threadId}`, { config: { broadcast: { self: false, ack: false } } });
    ch.on("broadcast", { event: "msg" }, (p) => {
      if ((p.payload as { from?: string })?.from !== me) on.message();
    });
    ch.on("broadcast", { event: "typing" }, (p) => {
      const pl = p.payload as { from?: string; on?: boolean };
      if (pl?.from !== me) on.typing(!!pl?.on);
    });
    ch.on("broadcast", { event: "read" }, (p) => {
      const pl = p.payload as { from?: string; id?: number };
      if (pl?.from !== me && typeof pl?.id === "number") on.read?.(pl.id);
    });
    ch.subscribe((s) => {
      open = s === "SUBSCRIBED";
      on.status?.(open);
    });
  }
  const send = (event: string, payload: Record<string, unknown>) => {
    if (ch && open) void ch.send({ type: "broadcast", event, payload: { ...payload, from: me } }).catch(() => {});
  };
  return {
    sent: () => send("msg", {}),
    typing: (v) => send("typing", { on: v }),
    read: (id) => send("read", { id }),
    connected: () => open,
    close: () => {
      if (ch && c) void c.removeChannel(ch);
      ch = null;
      open = false;
    },
  };
}
