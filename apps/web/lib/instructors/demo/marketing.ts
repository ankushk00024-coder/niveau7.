/** Test site: marketing material, in this browser only. */
import { tidyScript, type MarketingItem, type Script } from "../marketing";
import { change, get, inst, owner } from "./store";
import { dashboard, mail, tell } from "./team";

const iso = () => new Date().toISOString();
const fail = (e: string): never => {
  throw new Error(e);
};
const url = () => `${dashboard()}?tab=marketing`;

export const demoMarketing = {
  mine(key: string, open: boolean): MarketingItem[] {
    const id = owner(get(), key).id;
    if (open) change((s) => { const m = s.marketing?.[id]; if (m && m.status !== "draft") m.seen_at ??= iso(); });
    const m = get().marketing?.[id];
    return m && m.status !== "draft" ? [m] : [];
  },
  video: (key: string, video_url: string, instagram: string | null) =>
    change((s) => {
      const i = owner(s, key);
      const m = s.marketing?.[i.id];
      if (!m || m.status === "draft") return fail("not_found");
      Object.assign(m, { status: "received", video_url, instagram, consent_at: iso(), video_at: iso() });
      tell(s, i, "video", { note: `${video_url}${instagram ? ` · Instagram: @${instagram}` : ""}` });
    }),
  load: (id: string): MarketingItem | null => get().marketing?.[id] ?? null,
  save: (id: string, script: Script) =>
    change((s) => {
      const clean = tidyScript(script);
      if (!clean.scenes.length) fail("validation");
      s.marketing ??= {};
      const was = s.marketing[id] as MarketingItem | undefined;
      const fresh: Omit<MarketingItem, "script" | "updated_at"> = { item: "welcome", status: "draft", sent_at: null, seen_at: null, video_url: null, instagram: null, consent_at: null, video_at: null, note: null };
      s.marketing[id] = { ...(was ?? fresh), script: clean, updated_at: iso() };
    }),
  send: (id: string) =>
    change((s) => {
      const i = inst(s, id);
      const m = s.marketing?.[id];
      if (!m) return fail("not_found");
      if (!i.account.password || m.status === "received" || m.status === "accepted") fail("bad_state");
      Object.assign(m, { status: "sent", sent_at: iso(), seen_at: null, note: null });
      mail(s, i, { kind: "marketing", script: m.script, url: url() });
    }),
  answer: (id: string, ok: boolean, note: string) =>
    change((s) => {
      const m = s.marketing?.[id];
      if (m?.status !== "received") return fail("bad_state");
      if (!ok && note.trim().length < 5) fail("reason_required");
      Object.assign(m, { status: ok ? "accepted" : "changes", note: ok ? null : note.trim() });
      mail(s, inst(s, id), ok ? { kind: "video_ok", url: url() } : { kind: "video_fix", note: note.trim(), url: url() });
    }),
};
