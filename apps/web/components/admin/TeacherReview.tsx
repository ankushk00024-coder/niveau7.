"use client";

/**
 * A new teacher's profile waits here until the team has checked it: read it as learners will, then approve it (it goes live and the
 * teacher gets an e-mail) or say what to change (they get the words by e-mail and in their dashboard, and send it again).
 */
import { useState } from "react";
import { Check, Eye, Loader2, PencilLine } from "lucide-react";
import { data } from "@/lib/data";
import { btnGhost, btnPrimary, Card, errorText, inputCls, useToast } from "@/components/admin/control/ui";
import { cn } from "@/lib/cn";
import { fmtAgo } from "@/lib/admin/format";
import type { AdminInstructorDetail } from "@/lib/admin/types";
import { FIELD, missingFor, type TeacherProfile } from "@/lib/instructors/teacher";

export function TeacherReview({ d, edit, dirty, reading, onRead, onChange }: { d: AdminInstructorDetail; edit: boolean; dirty: boolean; reading: boolean; onRead: () => void; onChange: () => Promise<void> }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<null | "yes" | "no">(null);
  const waiting = d.status === "draft" && !!d.review_at;
  if (d.status !== "draft" || (!waiting && !d.review_note)) return null;
  const missing = missingFor({ ...d, services: d.services ?? [] } as unknown as TeacherProfile).map((x) => FIELD[x].en.toLowerCase());
  const answer = async (ok: boolean) => {
    setBusy(ok ? "yes" : "no");
    try {
      await data.admin.teachers!.review(d.id, ok ? { ok, seen: d.updated_at } : { ok, note });
      toast(ok ? "Approved: learners can see this profile now, and the teacher gets an e-mail" : "Sent: the teacher gets your message by e-mail");
      setAsking(false);
      setNote("");
      await onChange();
    } catch (e) {
      const c = (e as Error).message;
      if (c === "conflict" || c === "bad_state") {
        toast(c === "conflict" ? "The teacher changed something since you opened this page. Here is the newest version: check it, then approve." : "Someone on the team has already answered this one.", "error");
        await onChange();
      } else toast(c === "reason_required" ? "Write what they should change first." : (errorText(c) ?? "Not sent"), "error");
    } finally {
      setBusy(null);
    }
  };
  if (!waiting)
    return (
      <Card className="p-4 sm:p-5">
        <div data-testid="review-asked">
          <p className="text-[16px] font-semibold text-navy">You asked for changes</p>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-light p-3 text-[14px] text-navy">{d.review_note}</p>
          <p className="mt-2 text-[13.5px] text-slate-ink">Learners can’t see this profile. You’ll get a notification when the teacher sends it again.</p>
        </div>
      </Card>
    );
  return (
    <Card className="p-4 sm:p-5">
      <div data-testid="review-card">
        <p className="text-[17px] font-semibold text-navy">{d.name} is waiting for your check</p>
        <p className="mt-1 max-w-[70ch] text-[14px] text-slate-ink">Sent {fmtAgo(d.review_at!)}. Learners can’t see this profile until you approve it.</p>
        {d.review_note && <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-light p-3 text-[14px] text-navy"><b className="block text-[13px] text-slate-ink">You had asked them to change</b>{d.review_note}</p>}
        {missing.length > 0 && <p className="mt-3 rounded-xl bg-gold/15 px-3 py-2 text-[13px] text-[#7a5600]">Still needed before you can approve: {missing.join(", ")}.</p>}
        {dirty && <p className="mt-3 text-[13px] text-slate-ink">You changed something yourself. Save it before you approve.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onRead} className={btnGhost} data-testid="review-read"><Eye size={16} /> {reading ? "Back to the details" : "See it as learners will"}</button>
          {edit && (
            <>
              <button type="button" disabled={!!busy} onClick={() => setAsking((x) => !x)} aria-expanded={asking} className={btnGhost} data-testid="review-ask"><PencilLine size={16} /> Ask for changes</button>
              <button type="button" disabled={!!busy || dirty || missing.length > 0} onClick={() => void answer(true)} className={btnPrimary} data-testid="review-approve">
                {busy === "yes" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Approve and publish
              </button>
            </>
          )}
        </div>
        {asking && (
          <div className="mt-4 border-t border-navy/[0.06] pt-4">
            <label className="block text-[13.5px] font-semibold text-navy">
              What should they change?
              <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 2000))} rows={4} autoFocus placeholder="e.g. Please use a photo where we can see your face, and say which exam you teach." className={cn(inputCls, "mt-1.5 h-auto w-full py-2 font-normal")} data-testid="review-note" />
            </label>
            <p className="mt-1.5 text-[13px] text-slate-ink">They get exactly these words by e-mail and see them in their dashboard.</p>
            <button type="button" disabled={!!busy || note.trim().length < 5} onClick={() => void answer(false)} className={cn(btnPrimary, "mt-3")} data-testid="review-send">
              {busy === "no" && <Loader2 size={16} className="animate-spin" />} Send to the teacher
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
