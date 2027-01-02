"use client";

/**
 * "Did they come?" after a demo call: two big buttons and nothing to write. A no-show is e-mailed to the learner five minutes later, which
 * leaves the teacher time to take it back; the Parlé 7 team sees it in Admin → Instructors → Demos.
 */
import { useEffect, useState } from "react";
import { Loader2, Undo2, UserCheck, UserX } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { SessionAction } from "@/lib/instructors/money";
import { DEMO_UNDO_MS, demoToAnswer, type ThreadSession } from "@/lib/instructors/shared";

export function DemoAnswer({ s, name, dark, onAct }: { s: Pick<ThreadSession, "demo" | "meet_url" | "status" | "outcome" | "outcome_at" | "starts_at">; name: string; dark?: boolean; onAct?: (a: SessionAction) => Promise<void> }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<SessionAction | null>(null);
  const [err, setErr] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000); // the buttons appear, and Undo goes away, without a reload
    return () => clearInterval(id);
  }, []);
  const act = async (a: SessionAction) => {
    setBusy(a);
    setErr(false);
    try {
      await onAct?.(a);
    } catch {
      setErr(true);
    } finally {
      setBusy(null);
    }
  };
  const ask = demoToAnswer(s, now) && !!onAct;
  const answered = s.outcome === "came" || s.outcome === "missed";
  if (!ask && !answered) return null;
  const undo = answered && !!onAct && !!s.outcome_at && now - new Date(s.outcome_at).getTime() < DEMO_UNDO_MS;
  return (
    <div className="mt-3" data-testid="demo-answer">
      {ask ? (
        <>
          <p className="text-[14.5px] font-bold">{t({ en: `Did ${name} come?`, fr: `La démo avec ${name} a-t-elle eu lieu ?` })}</p>
          <div className="mt-2 grid grid-cols-[2fr_3fr] gap-2">
            <button type="button" disabled={!!busy} onClick={() => void act("came")} className={cn("flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-[14.5px] font-bold disabled:opacity-50", dark ? "bg-white text-navy" : "bg-ink-900 text-white")} data-testid="demo-came">
              {busy === "came" ? <Loader2 size={17} className="animate-spin" /> : <><UserCheck size={17} aria-hidden /> {t({ en: "Yes", fr: "Oui" })}</>}
            </button>
            <button type="button" disabled={!!busy} onClick={() => void act("missed")} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-maple px-2 text-[14.5px] font-bold text-white disabled:opacity-50" data-testid="demo-missed">
              {busy === "missed" ? <Loader2 size={17} className="animate-spin" /> : <><UserX size={17} className="shrink-0" aria-hidden /> {t({ en: "Didn’t show up", fr: "Absent" })}</>}
            </button>
          </div>
        </>
      ) : (
        <div className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold leading-snug", dark ? "bg-white/10 text-white/90" : "bg-light text-slate-ink")} role="status">
          <span className="flex-1" data-testid="demo-answered">
            {s.outcome === "came"
              ? t({ en: "Demo done. Thanks for telling us.", fr: "Démo faite. Merci de nous l’avoir dit." })
              : undo
                ? t({ en: `Reported. We’ll e-mail ${name} in a few minutes and our team sees it.`, fr: `C’est signalé. Nous écrirons à ${name} dans quelques minutes et notre équipe le voit.` })
                : t({ en: `${name} didn’t come. We e-mailed them.`, fr: `${name} n’a pas rejoint la démo. Nous lui avons écrit.` })}
          </span>
          {undo && (
            <button type="button" disabled={!!busy} onClick={() => void act("undo")} className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold", dark ? "text-white" : "text-navy")} data-testid="demo-undo">
              {busy === "undo" ? <Loader2 size={15} className="animate-spin" /> : <Undo2 size={15} aria-hidden />} {t({ en: "Undo", fr: "Annuler" })}
            </button>
          )}
        </div>
      )}
      {err && <p className={cn("mt-1.5 text-[12.5px] font-semibold", dark ? "text-white" : "text-maple")} role="alert">{t({ en: "That didn’t work. Try again.", fr: "Cela n’a pas fonctionné. Réessayez." })}</p>}
    </div>
  );
}
