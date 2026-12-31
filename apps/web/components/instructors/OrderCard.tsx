"use client";

/** A paid service in the conversation: what was bought, what is left of it (sessions to plan, or months), a problem to report, and how to stop. */
import { useState } from "react";
import { Loader2, ReceiptText } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { money, split } from "@/lib/instructors/money";
import { inZone, myZone } from "@/lib/instructors/zones";
import { monthNow, type ThreadOrder } from "@/lib/instructors/shared";
import { ReportSheet, Sheet } from "./SessionCard";

export function OrderCard({ o, side, otherName, mine, onStop, onReport }: { o: ThreadOrder; side: "learner" | "instructor"; otherName: string; mine?: boolean; onStop?: (id: string) => Promise<void>; onReport?: (monthId: string, detail: string) => Promise<void> }) {
  const { t, locale } = useI18n();
  const [ask, setAsk] = useState(false);
  const [report, setReport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const back = money(o.refundable_cents, locale);
  const learner = side === "learner";
  const day = (x: string) => new Date(x).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "long" });
  const now = monthNow(o);
  const all = money(split(o.price_cents, o.commission_pct).instructor, locale);
  const next = o.months?.find((m) => new Date(m.starts_at).getTime() > Date.now());
  const trouble = o.months?.find((m) => m.status === "disputed");
  // the running month, or one that ended less than 48 hours ago, can be reported
  const reportable = o.months?.filter((m) => m.status === "held" && new Date(m.starts_at).getTime() <= Date.now())[0];
  const month: string | null = !o.months
    ? null
    : trouble
      ? learner
        ? t({ en: `You reported a problem with month ${trouble.n}. The money stays on hold while our team looks into it.`, fr: `Vous avez signalé un problème pour le mois ${trouble.n}. L’argent reste bloqué pendant que notre équipe vérifie.` })
        : t({ en: `The learner reported a problem with month ${trouble.n}. The money is on hold while our team looks into it.`, fr: `L’apprenant a signalé un problème pour le mois ${trouble.n}. L’argent est bloqué pendant que notre équipe vérifie.` })
      : now
        ? t({ en: `Month ${now.n} of ${o.sessions}, until ${day(now.ends_at)}.`, fr: `Mois ${now.n} sur ${o.sessions}, jusqu’au ${day(now.ends_at)}.` })
        : next
          ? t({ en: `${o.sessions}-month course. Month ${next.n} starts on ${day(next.starts_at)}.`, fr: `Cours de ${o.sessions} mois. Le mois ${next.n} commence le ${day(next.starts_at)}.` })
          : o.months.length === 0
            ? learner
              ? t({ en: `${o.sessions}-month course. It starts with your first session: tell ${otherName} when you’re free.`, fr: `Cours de ${o.sessions} mois. Il commence avec votre première séance : dites à ${otherName} quand vous êtes libre.` })
              : t({ en: `${o.sessions}-month course. It starts with the first session you plan with “Schedule session”.`, fr: `Cours de ${o.sessions} mois. Il commence avec la première séance que vous planifiez avec « Planifier une séance ».` })
            : t({ en: "The course is finished", fr: "Le cours est terminé" });
  const left =
    o.status !== "active"
      ? o.refund_cents
        ? t({ en: `Stopped. ${money(o.refund_cents, locale)} goes back to ${learner ? "your" : "the learner’s"} card.`, fr: `Arrêté. ${money(o.refund_cents, locale)} sont remboursés sur ${learner ? "votre carte" : "la carte de l’apprenant"}.` })
        : t({ en: "Stopped", fr: "Arrêté" })
      : month
        ? learner || o.left + (now || next ? 1 : 0) === 0
          ? month
          : `${month} ${t({ en: `You receive ${all} in total, in monthly parts.`, fr: `Vous recevez ${all} au total, en parts mensuelles.` })}`
      : o.left === 0
        ? t({ en: "Every session is planned or done", fr: "Toutes les séances sont planifiées ou terminées" })
        : o.asked_for && o.left === o.sessions && new Date(o.asked_for).getTime() > Date.now()
          ? learner
            ? t({ en: `You asked for ${inZone(o.asked_for, myZone(), false)}. ${otherName} confirms it here with your Google Meet link, or suggests another time.`, fr: `Heure demandée : ${inZone(o.asked_for, myZone(), true)}. ${otherName} la confirme ici avec votre lien Google Meet, ou propose une autre heure.` })
            : t({ en: `They asked for ${inZone(o.asked_for, myZone(), false)}. Confirm it with “Schedule session”. You receive ${all}${o.sessions > 1 ? " in total" : ""}.`, fr: `Heure demandée : ${inZone(o.asked_for, myZone(), true)}. Confirmez-la avec « Planifier une séance ». Vous recevez ${all}${o.sessions > 1 ? " au total" : ""}.` })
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
      {o.questions && (
        <div className="mt-3" data-testid="order-questions">
          <p className="text-[13px] font-bold">{learner ? t({ en: "Your questions", fr: "Vos questions" }) : t({ en: "Questions to solve", fr: "Questions à régler" })}</p>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed">{o.questions}</p>
        </div>
      )}
      {learner && onStop && o.status === "active" && o.refundable_cents > 0 && (
        <button type="button" onClick={() => setAsk(true)} className="mt-2 py-1 text-[13px] font-semibold underline underline-offset-4 opacity-90" data-testid="order-stop">
          {t({ en: `Stop and get ${back} back`, fr: `Arrêter et récupérer ${back}` })}
        </button>
      )}
      {learner && onReport && reportable && !trouble && (
        <button type="button" onClick={() => setReport(true)} className="mt-1 block py-1 text-[13px] font-semibold underline underline-offset-4 opacity-90" data-testid="month-report">
          {t({ en: `Report a problem with month ${reportable.n}`, fr: `Signaler un problème pour le mois ${reportable.n}` })}
        </button>
      )}
      {report && reportable && (
        <ReportSheet
          month
          busy={busy}
          err={err}
          onClose={() => setReport(false)}
          onSend={async (x) => {
            setBusy(true);
            setErr(false);
            try {
              await onReport!(reportable.id, x);
              setReport(false);
            } catch {
              setErr(true);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      {ask && (
        <Sheet title={t({ en: "Stop this service?", fr: "Arrêter ce service ?" })} onClose={() => setAsk(false)}>
          <p className="mt-3 text-[15px] leading-relaxed">
            {o.months ? t({ en: `${back} goes back to your card: ${o.months.length ? "every month that hasn’t started" : "the full price"}. ${now ? `Month ${now.n} goes on until ${day(now.ends_at)}.` : ""}`, fr: `${back} reviennent sur votre carte : ${o.months.length ? "tous les mois non commencés" : "le prix complet"}. ${now ? `Le mois ${now.n} continue jusqu’au ${day(now.ends_at)}.` : ""}` }) : t({ en: `${back} goes back to your card: everything not planned yet. Sessions already planned stay in your calendar; cancel them one by one if you need to.`, fr: `${back} reviennent sur votre carte : tout ce qui n’est pas encore planifié. Les séances déjà planifiées restent prévues ; annulez-les une par une si besoin.` })}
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
