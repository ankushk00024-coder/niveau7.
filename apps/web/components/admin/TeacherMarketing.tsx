"use client";

/** On an instructor's admin page: their welcome script (read, edit, send) and the video they send back. Nothing reaches the teacher before Send. */
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2, Megaphone, Plus, Save, Send, Trash2 } from "lucide-react";
import { data } from "@/lib/data";
import { Badge, btnGhost, btnPrimary, Card, errorText, inputCls, Skeleton, useToast } from "@/components/admin/control/ui";
import { fmtAgo } from "@/lib/admin/format";
import type { AdminInstructorDetail } from "@/lib/admin/types";
import { seconds, starterScript, tidyScript, type MarketingItem, type MarketingStatus, type Script } from "@/lib/instructors/marketing";
import { cn } from "@/lib/cn";

const STATE: Record<MarketingStatus, [string, "slate" | "navy" | "gold" | "mint"]> = {
  draft: ["Not sent yet", "slate"], sent: ["Sent, waiting for their video", "navy"], received: ["Video received", "gold"], changes: ["You asked for a change", "navy"], accepted: ["Video accepted", "mint"],
};
const box = cn(inputCls, "h-auto w-full py-2 leading-relaxed");

export function TeacherMarketing({ d, edit }: { d: AdminInstructorDetail; edit: boolean }) {
  const api = data.admin.teachers!;
  const toast = useToast();
  const [m, setM] = useState<MarketingItem | null | undefined>(undefined);
  const [s, setS] = useState<Script | null>(null);
  const [busy, setBusy] = useState("");
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const x = await api.marketing(d.id).catch(() => undefined);
    setM(x);
    setS(x?.script ?? null);
  }, [api, d.id]);
  useEffect(() => void load(), [load]);
  if (m === undefined) return <Skeleton className="h-52" />;
  const dirty = !!s && JSON.stringify(s) !== JSON.stringify(m?.script);
  const run = async (what: string, fn: () => Promise<void>, said: string) => {
    setBusy(what);
    try {
      await fn();
      toast(said);
      setSure(false);
      setNote("");
      await load();
    } catch (e) {
      const c = (e as Error).message;
      toast(c === "bad_state" ? "This can’t be done now. The teacher needs an account first, or something changed: refresh the page." : (errorText(c) ?? "Not saved"), "error");
    } finally {
      setBusy("");
    }
  };
  const save = async () => {
    const clean = tidyScript(s!);
    if (!clean.scenes.length) throw new Error("validation");
    await api.marketingSave(d.id, clean);
  };
  const scene = (i: number, x: Partial<Script["scenes"][number]>) => setS({ ...s!, scenes: s!.scenes.map((y, j) => (j === i ? { ...y, ...x } : y)) });
  const spin = (w: string, icon: React.ReactNode) => (busy === w ? <Loader2 size={16} className="animate-spin" /> : icon);
  const first = d.name.split(" ")[0];
  const open = !m || m.status === "draft" || m.status === "sent" || m.status === "changes";
  return (
    <Card className="p-4 sm:p-5">
      <div data-testid="marketing-card">
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex items-center gap-2 text-[17px] font-semibold text-navy"><Megaphone size={17} aria-hidden /> Welcome video</p>
          {m && <Badge tone={STATE[m.status][1]}>{STATE[m.status][0]}</Badge>}
        </div>
        <p className="mt-1 max-w-[70ch] text-[14px] text-slate-ink">
          {!m ? `No script yet. Start one from ${first}’s profile, make it personal, then send it.` : m.status === "draft" ? `Only the team sees this. Read it, change what you like, then send it: ${first} gets an e-mail and finds it under Marketing in their dashboard.` : `Sent ${fmtAgo(m.sent_at!)}${m.seen_at ? `, opened ${fmtAgo(m.seen_at)}` : ", not opened yet"}.`}
        </p>

        {m?.video_url && (
          <div className="mt-4 rounded-xl bg-light p-4 text-[14px] text-navy" data-testid="marketing-video">
            <a href={m.video_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-2 break-all font-semibold underline"><ExternalLink size={15} className="shrink-0" /> Open their video</a>
            <p className="mt-1.5 text-slate-ink">Received {fmtAgo(m.video_at!)}. They agreed that we edit and post it.{m.instagram ? <> Invite <b className="text-navy">@{m.instagram}</b> as collaborator.</> : " They didn’t give an Instagram name."}</p>
            {m.status === "changes" && m.note && <p className="mt-2 whitespace-pre-wrap">You asked: {m.note}</p>}
            {m.status === "received" && edit && (
              <div className="mt-3">
                <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 2000))} rows={2} aria-label="What should they change?" placeholder="Something to change? Write it here. They get these exact words." className={box} data-testid="marketing-note" />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={!!busy || note.trim().length < 5} onClick={() => void run("no", () => api.marketingAnswer(d.id, false, note), `Sent to ${first}`)} className={btnGhost} data-testid="marketing-change">{spin("no", null)} Ask for a change</button>
                  <button type="button" disabled={!!busy} onClick={() => void run("yes", () => api.marketingAnswer(d.id, true, ""), `Accepted. ${first} gets an e-mail`)} className={btnPrimary} data-testid="marketing-accept">{spin("yes", null)} Accept the video</button>
                </div>
              </div>
            )}
          </div>
        )}

        {!s && edit && <button type="button" onClick={() => setS(starterScript(d as unknown as Parameters<typeof starterScript>[0]))} className={cn(btnPrimary, "mt-4")} data-testid="marketing-start"><Plus size={16} /> Start a script</button>}
        {s && (
          <>
            <ol className="mt-4 space-y-3">
              {s.scenes.map((x, i) => (
                <li key={i} className="rounded-xl border border-navy/10 p-3">
                  <textarea value={x.say} onChange={(e) => scene(i, { say: e.target.value.slice(0, 600) })} rows={3} disabled={!edit || !open} aria-label={`Part ${i + 1}: words to say`} className={cn(box, "font-medium")} data-testid="marketing-say" />
                  <div className="mt-2 flex gap-2">
                    <input value={x.show} onChange={(e) => scene(i, { show: e.target.value.slice(0, 200) })} disabled={!edit || !open} aria-label={`Part ${i + 1}: on camera`} placeholder="What to do on camera" className={cn(inputCls, "min-w-0 flex-1")} />
                    {edit && open && s.scenes.length > 1 && <button type="button" onClick={() => setS({ ...s, scenes: s.scenes.filter((_, j) => j !== i) })} aria-label={`Remove part ${i + 1}`} className={cn(btnGhost, "h-11 px-3")}><Trash2 size={16} /></button>}
                  </div>
                </li>
              ))}
            </ol>
            <label className="mt-3 block text-[13px] font-semibold text-navy">
              Text for the post
              <textarea value={s.caption} onChange={(e) => setS({ ...s, caption: e.target.value.slice(0, 1000) })} rows={3} disabled={!edit || !open} className={cn(box, "mt-1 font-normal")} />
            </label>
            <p className="mt-2 text-[13px] text-slate-ink">About {seconds(s)} seconds when read aloud.{m && m.status !== "draft" && open ? ` ${first} sees your changes as soon as you save.` : ""}</p>
            {edit && open && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {s.scenes.length < 10 && <button type="button" onClick={() => setS({ ...s, scenes: [...s.scenes, { say: "", show: "" }] })} className={btnGhost}><Plus size={16} /> Add a part</button>}
                <button type="button" disabled={!!busy || !dirty} onClick={() => void run("save", save, "Script saved")} className={btnGhost} data-testid="marketing-save">{spin("save", <Save size={16} />)} Save the script</button>
                {!sure && <button type="button" disabled={!!busy} onClick={() => setSure(true)} className={m && m.status !== "draft" ? btnGhost : btnPrimary} data-testid="marketing-send"><Send size={16} /> {m && m.status !== "draft" ? "Send it again" : `Send to ${first}`}</button>}
              </div>
            )}
            {sure && (
              <div className="mt-3 rounded-xl bg-light p-4">
                <p className="text-[14px] text-navy">{first} gets an e-mail with this script at {d.email ?? "(no e-mail yet)"}.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={!!busy || !d.email} onClick={() => void run("send", async () => { if (dirty || !m) await save(); await api.marketingSend(d.id); }, `Script sent to ${first}`)} className={btnPrimary} data-testid="marketing-confirm">{spin("send", <Send size={16} />)} Send the e-mail</button>
                  <button type="button" onClick={() => setSure(false)} className={btnGhost}>Not now</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
