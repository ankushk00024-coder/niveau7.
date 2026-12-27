"use client";

/** A paid service in the conversation: what was bought, how many sessions are left to plan, and how to stop. */
import { useState } from "react";
import { Loader2, ReceiptText } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { money, split } from "@/lib/instructors/money";
import type { ThreadOrder } from "@/lib/instructors/shared";
import { Sheet } from "./SessionCard";

export function OrderCard({ o, side, otherName, mine, onStop }: { o: ThreadOrder; side: "learner" | "instructor"; otherName: string; mine?: boolean; onStop?: (id: string) => Promise<void> }) {
  const { t, locale } = useI18n();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const back = money(o.refundable_cents, locale);
  const learner = side === "learner";
  const left =
    o.status !== "active"
      ? o.refund_cents
        ? t({ en: `Stopped. ${money(o.refund_cents, locale)} goes back to ${learner ? "your" : "the learner’s"} card.`, fr: `Arrêté. ${money(o.refund_cents, locale)} sont remboursés sur ${learner ? "votre carte" : "la carte de l’apprenant"}.` })
        : t({ en: "Stopped", fr: "Arrêté" })
      : o.left === 0
        ? t({ en: "Every session is planned or done", fr: "Toutes les séances sont planifiées ou terminées" })
        : learner
          ? t({ en: `${o.left} of ${o.sessions} ${o.sessions === 1 ? "session" : "sessions"} left to plan. Tell ${otherName} when you’re free.`, fr: `${o.left} sur ${o.sessions} à planifier. Dites à ${otherName} quand vous êtes libre.` })
          : t({ en: `${o.left} of ${o.sessions} left to plan with “Schedule session”. You receive ${money(split(o.price_cents, o.commission_pct).instructor, locale)} in total.`, fr: `${o.left} sur ${o.sessions} à planifier avec « Planifier une séance ». Vous recevez ${money(split(o.price_cents, o.commission_pct).instructor, locale)} au total.` });
  const stop = async () => {
    setBusy(true);
    setErr(false);
    try {
      await onStop!(o.id);
      setAsk(false);
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={cn("w-full max-w-[340px] rounded-2xl border p-3.5", mine ? "border-ink-900 bg-ink-900 text-white" : "border-navy/[0.08] bg-white text-navy")} data-testid="order-card" data-status={o.status}>
      <p className="flex items-center gap-2 text-[12px] font-semibold opacity-80">
        <ReceiptText size={14} aria-hidden /> {learner ? t({ en: "Paid. Parlé 7 holds the money.", fr: "Payé. Parlé 7 garde l’argent." }) : t({ en: "New sale. Parlé 7 holds the money.", fr: "Nouvelle vente. Parlé 7 garde l’argent." })}
      </p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <p className="text-[15px] font-bold leading-snug">{o.title}</p>
        <p className="shrink-0 text-[17px] font-bold leading-tight">{money(o.price_cents, locale)}</p>
      </div>
      <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold leading-snug", mine ? "bg-white/10 text-white/90" : "bg-light text-slate-ink")}>{left}</p>
      {learner && onStop && o.status === "active" && o.refundable_cents > 0 && (
        <button type="button" onClick={() => setAsk(true)} className="mt-2 py-1 text-[13px] font-semibold underline underline-offset-4 opacity-90" data-testid="order-stop">
          {t({ en: `Stop and get ${back} back`, fr: `Arrêter et récupérer ${back}` })}
        </button>
      )}
      {ask && (
        <Sheet title={t({ en: "Stop this service?", fr: "Arrêter ce service ?" })} onClose={() => setAsk(false)}>
          <p className="mt-3 text-[15px] leading-relaxed">
            {t({ en: `${back} goes back to your card: everything not planned yet. Sessions already planned stay in your calendar; cancel them one by one if you need to.`, fr: `${back} reviennent sur votre carte : tout ce qui n’est pas encore planifié. Les séances déjà planifiées restent prévues ; annulez-les une par une si besoin.` })}
          </p>
          {err && <p className="mt-3 text-[13px] font-semibold text-maple" role="alert">{t({ en: "That didn’t work. Nothing changed. Try again.", fr: "Cela n’a pas fonctionné. Rien n’a changé. Réessayez." })}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAsk(false)} className="h-12 rounded-full bg-light text-[15px] font-bold">{t({ en: "Keep it", fr: "Garder" })}</button>
            <button type="button" disabled={busy} onClick={() => void stop()} className="grid h-12 place-items-center rounded-full bg-maple text-[15px] font-bold text-white disabled:opacity-50" data-testid="order-stop-yes">
              {busy ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Stop and refund", fr: "Arrêter et rembourser" })}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
