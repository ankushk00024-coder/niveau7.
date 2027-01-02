"use client";

/**
 * A live session: title, local time, length and "Join on Google Meet" from 15 minutes before. When the session is paid through
 * Parlé 7 (s.pay) the card also carries the money: pay to confirm, cancel, "did it happen?", refunds. The learner's copy has no
 * Meet link until it is paid (the backend withholds it).
 */
import { useEffect, useRef, useState } from "react";
import { CalendarClock, CheckCircle2, CreditCard, ExternalLink, Loader2, ShieldCheck, Video, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { DemoAnswer } from "@/components/instructors/DemoAnswer";
import { AUTO_RELEASE_HOURS, FREE_CANCEL_HOURS, money, refundOnCancel, split, type SessionAction } from "@/lib/instructors/money";
import { demoToAnswer, normalizeMeet, sessionWindow, type ThreadSession } from "@/lib/instructors/shared";
import { inZone, myZone, otherClock } from "@/lib/instructors/zones";

type S = Pick<ThreadSession, "title" | "starts_at" | "minutes" | "meet_url" | "status" | "pay" | "demo" | "outcome" | "outcome_at"> & { order_id?: string };

export function SessionCard({ s, mine, side = "learner", otherName = "", otherZone, onAct }: { s: S; mine?: boolean; side?: "learner" | "instructor"; otherName?: string; otherZone?: string | null; onAct?: (a: SessionAction, detail?: string) => Promise<void> }) {
  const { t, locale } = useI18n();
  const [sheet, setSheet] = useState<null | "pay" | "cancel" | "report">(null);
  const [busy, setBusy] = useState<SessionAction | null>(null);
  const [err, setErr] = useState(false);
  const w = sessionWindow(s);
  const when = inZone(s.starts_at, myZone(), locale === "fr");
  const theirs = otherName ? otherClock(s.starts_at, myZone(), otherZone, locale === "fr") : null;
  const pay = s.pay;
  const course = !pay && !s.demo && !!s.order_id; // one class of a course that is paid by the month
  const asked = !!s.demo && !s.meet_url; // a demo call the instructor still has to confirm
  const learner = side === "learner";
  const act = async (a: SessionAction, detail?: string) => {
    setBusy(a);
    setErr(false);
    try {
      await onAct?.(a, detail);
      setSheet(null);
    } catch {
      setErr(true);
    } finally {
      setBusy(null);
    }
  };
  const over = w === "past";
  const unpaid = pay?.status === "awaiting";
  const share = pay ? split(pay.price_cents, pay.commission_pct) : null;
  const quiet = mine ? "bg-white/10 text-white/80" : "bg-light text-slate-ink";
  const plain = cn("h-10 flex-1 rounded-xl text-[13px] font-bold transition disabled:opacity-50", mine ? "bg-white/10 text-white hover:bg-white/20" : "bg-light text-navy hover:bg-navy/[0.08]");

  const joinable = !unpaid && !asked && s.status === "scheduled" && !over;
  const note: string | null = !pay
    ? asked && over
      ? t({ en: "Never confirmed, so it didn’t go ahead", fr: "Jamais confirmée, donc annulée" })
      : !learner && s.demo && (s.outcome === "came" || s.outcome === "missed" || demoToAnswer(s))
      ? null // DemoAnswer says it
      : over || s.status === "done"
      ? t({ en: "Session finished", fr: "Séance terminée" })
      : null
    : pay.status === "refunded"
      ? learner
        ? t({ en: `Cancelled. ${money(pay.refund_cents ?? pay.price_cents, locale)} refunded to your card.`, fr: `Annulée. ${money(pay.refund_cents ?? pay.price_cents, locale)} remboursés sur votre carte.` })
        : t({ en: "Cancelled. The learner was refunded.", fr: "Annulée. L’apprenant a été remboursé." })
      : s.status === "cancelled"
        ? unpaid
          ? t({ en: "Cancelled before payment", fr: "Annulée avant le paiement" })
          : learner
            ? t({ en: `Cancelled less than ${FREE_CANCEL_HOURS} hours before: not refunded`, fr: `Annulée moins de ${FREE_CANCEL_HOURS} heures avant : non remboursée` })
            : t({ en: `Late cancellation: you keep ${money(share!.instructor, locale)}`, fr: `Annulation tardive : vous gardez ${money(share!.instructor, locale)}` })
        : pay.status === "disputed"
          ? learner
            ? t({ en: "Thanks for telling us. The money stays on hold while our team looks into it.", fr: "Merci de nous l’avoir dit. L’argent reste bloqué pendant que notre équipe vérifie." })
            : t({ en: "The learner reported a problem. Our team is looking into it; the money is on hold.", fr: "L’apprenant a signalé un problème. Notre équipe vérifie ; l’argent est bloqué." })
          : pay.status === "released" || pay.status === "paid_out"
            ? learner
              ? t({ en: "Session finished", fr: "Séance terminée" })
              : pay.status === "paid_out"
                ? t({ en: `Finished. ${money(share!.instructor, locale)} paid out.`, fr: `Terminée. ${money(share!.instructor, locale)} versés.` })
                : t({ en: `Finished. ${money(share!.instructor, locale)} ready for your next payout.`, fr: `Terminée. ${money(share!.instructor, locale)} prêts pour votre prochain versement.` })
            : unpaid && over
              ? t({ en: "Never paid, so it didn’t go ahead", fr: "Jamais payée, donc annulée" })
              : null;

  return (
    <div className={cn("w-full max-w-[340px] overflow-hidden rounded-2xl border", mine ? "border-ink-900 bg-ink-900 text-white" : "border-navy/[0.08] bg-white text-navy")} data-testid="session-card" data-pay={pay?.status}>
      <div className="flex items-center gap-2 px-3.5 pt-3 text-[12px] font-semibold opacity-80">
        <Video size={14} aria-hidden /> {s.demo ? t({ en: "Free demo on Google Meet", fr: "Démo gratuite sur Google Meet" }) : t({ en: "Live session on Google Meet", fr: "Séance en direct sur Google Meet" })}
      </div>
      <div className="px-3.5 pb-3.5 pt-1">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[15px] font-bold leading-snug">{s.demo ? t({ en: "Demo call", fr: "Appel de démo" }) : s.title}</p>
          {pay && <p className="shrink-0 text-[17px] font-bold leading-tight" data-testid="session-card-price">{money(pay.price_cents, locale)}</p>}
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-[13px] opacity-85">
          <CalendarClock size={14} className="shrink-0" aria-hidden /> {when}, {s.minutes} min
        </p>
        {theirs && s.status === "scheduled" && !over && <p className="mt-0.5 pl-5 text-[13px] opacity-85" data-testid="other-clock">{t({ en: `${theirs} for ${otherName}`, fr: `${theirs} pour ${otherName}` })}</p>}

        {!pay && s.status === "cancelled" && (learner || s.outcome !== "missed") && (
          <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-center text-[13px] font-semibold", quiet)} data-testid="session-cancelled">
            {s.outcome === "missed"
              ? t({ en: "You missed this demo. You can book another time.", fr: "Vous avez manqué cette démo. Vous pouvez choisir une autre heure." })
              : s.outcome === "unconfirmed"
                ? t({ en: "Not confirmed in time, so it was cancelled", fr: "Pas confirmée à temps, donc annulée" })
                : t({ en: "Cancelled", fr: "Annulée" })}
          </p>
        )}
        {note && !(!pay && s.status === "cancelled") && (
          <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold leading-snug", quiet)} data-testid="session-note">
            {note}
          </p>
        )}

        {/* not paid yet */}
        {unpaid && s.status === "scheduled" && !over &&
          (learner ? (
            onAct && (
              <>
                <button type="button" onClick={() => setSheet("pay")} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-maple px-3 text-[14.5px] font-bold text-white transition hover:bg-[#b00f17]" data-testid="session-pay">
                  <CreditCard size={16} aria-hidden /> {t({ en: `Pay ${money(pay!.price_cents, locale)} to confirm`, fr: `Payer ${money(pay!.price_cents, locale)} pour confirmer` })}
                </button>
                <p className="mt-2 text-center text-[12px] text-slate-ink">{t({ en: "Your Google Meet link opens once it’s paid.", fr: "Votre lien Google Meet s’ouvre après le paiement." })}</p>
              </>
            )
          ) : (
            <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold", quiet)}>{t({ en: `Waiting for ${otherName || "the learner"} to pay. You’ll receive ${money(share!.instructor, locale)}.`, fr: `En attente du paiement de ${otherName || "l’apprenant"}. Vous recevrez ${money(share!.instructor, locale)}.` })}</p>
          ))}

        {/* demo asked for, not confirmed yet */}
        {asked && s.status === "scheduled" && !over &&
          (learner ? (
            <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold leading-snug", quiet)} data-testid="demo-waiting">{t({ en: `Waiting for ${otherName} to confirm. Your Google Meet link will appear here.`, fr: `En attente de la confirmation de ${otherName}. Votre lien Google Meet apparaîtra ici.` })}</p>
          ) : (
            onAct && <AcceptDemo busy={busy === "accept"} failed={err} onAccept={(m) => act("accept", m)} />
          ))}

        {/* confirmed */}
        {joinable && (
          <>
            {pay && (
              <p className={cn("mt-2 flex items-center gap-1.5 text-[12.5px] font-semibold", mine ? "text-white/85" : "text-[#0b7a5a]")}>
                <CheckCircle2 size={14} aria-hidden /> {learner ? t({ en: "Paid and confirmed", fr: "Payée et confirmée" }) : t({ en: `Paid. ${money(share!.instructor, locale)} is yours after the session.`, fr: `Payée. ${money(share!.instructor, locale)} pour vous après la séance.` })}
              </p>
            )}
            {w === "open" ? (
              <a href={s.meet_url} target="_blank" rel="noreferrer" className="mt-2.5 flex h-11 items-center justify-center gap-2 rounded-xl bg-maple text-[14.5px] font-bold text-white transition hover:bg-[#b00f17]" data-testid="session-join">
                {t({ en: "Join on Google Meet", fr: "Rejoindre sur Google Meet" })} <ExternalLink size={14} aria-hidden />
              </a>
            ) : (
              <p className={cn("mt-2.5 flex min-h-10 items-center justify-center rounded-xl px-3 text-[13.5px] font-bold", quiet)}>{t({ en: "The link opens 15 min before", fr: "Le lien s’ouvre 15 min avant" })}</p>
            )}
          </>
        )}

        {/* a demo that started: did the learner come? */}
        {!learner && s.demo && <DemoAnswer s={s} name={otherName || t({ en: "the learner", fr: "l’apprenant" })} dark={mine} onAct={onAct} />}

        {/* finished: the learner says whether it happened */}
        {pay?.status === "held" && over && s.status !== "cancelled" &&
          (learner ? (
            onAct && (
              <div className="mt-3">
                <p className="text-[13.5px] font-bold">{t({ en: "Did the session happen?", fr: "La séance a-t-elle eu lieu ?" })}</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={!!busy} onClick={() => void act("confirm")} className="flex h-10 flex-1 items-center justify-center rounded-xl bg-ink-900 text-[13px] font-bold text-white disabled:opacity-50" data-testid="session-confirm">
                    {busy === "confirm" ? <Loader2 size={15} className="animate-spin" /> : t({ en: "Yes, it did", fr: "Oui" })}
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => setSheet("report")} className={plain} data-testid="session-report">
                    {t({ en: "There was a problem", fr: "Il y a eu un problème" })}
                  </button>
                </div>
                <p className="mt-2 text-[12px] text-slate-ink">{t({ en: `No answer in ${AUTO_RELEASE_HOURS} hours? We take it as a yes and pay ${otherName}.`, fr: `Sans réponse sous ${AUTO_RELEASE_HOURS} heures, nous considérons que oui et payons ${otherName}.` })}</p>
              </div>
            )
          ) : (
            <p className={cn("mt-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold leading-snug", quiet)}>{t({ en: `Finished. ${money(share!.instructor, locale)} is released when the learner confirms, or by itself after ${AUTO_RELEASE_HOURS} hours.`, fr: `Terminée. ${money(share!.instructor, locale)} seront libérés dès que l’apprenant confirme, ou après ${AUTO_RELEASE_HOURS} heures.` })}</p>
          ))}

        {/* cancel (both), or the older free sessions' two buttons */}
        {onAct && s.status === "scheduled" && !over && (
          <div className="mt-2 flex gap-2">
            {!pay && !s.demo && !course && (
              <button type="button" disabled={!!busy} onClick={() => void act("done")} className={plain}>
                {t({ en: "Mark done", fr: "Marquer terminée" })}
              </button>
            )}
            <button type="button" disabled={!!busy} onClick={() => (pay || course ? setSheet("cancel") : void act("cancel"))} className={cn("h-9 flex-1 rounded-xl text-[12.5px] font-semibold underline-offset-2 hover:underline", mine ? "text-white/75" : "text-slate-ink")} data-testid="session-cancel">
              {learner && unpaid ? t({ en: "No thanks", fr: "Non merci" }) : s.demo ? (learner ? t({ en: "Cancel demo", fr: "Annuler la démo" }) : t({ en: "I can’t make it", fr: "Je ne peux pas" })) : t({ en: "Cancel session", fr: "Annuler la séance" })}
            </button>
          </div>
        )}
        {err && !sheet && !(asked && !learner) && <p className={cn("mt-2 text-[12.5px] font-semibold", mine ? "text-white" : "text-maple")} role="alert">{t({ en: "That didn’t work. Try again.", fr: "Cela n’a pas fonctionné. Réessayez." })}</p>}
      </div>

      {sheet === "pay" && pay && <PaySheet
          heading={t({ en: "Confirm your session", fr: "Confirmer votre séance" })}
          title={s.title}
          line={t({ en: `With ${otherName}, ${when}, ${s.minutes} min`, fr: `Avec ${otherName}, ${when}, ${s.minutes} min` })}
          promise={t({
            en: `Parlé 7 holds your money until the session is done. Full refund until ${FREE_CANCEL_HOURS} hours before, or any time if ${otherName} cancels.`,
            fr: `Parlé 7 garde votre argent jusqu’à la fin de la séance. Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant, ou à tout moment si ${otherName} annule.`,
          })}
          price={pay.price_cents}
          busy={busy === "pay"}
          err={err ? t({ en: "The payment didn’t go through. You weren’t charged. Try again.", fr: "Le paiement n’a pas abouti. Rien n’a été débité. Réessayez." }) : null}
          onClose={() => setSheet(null)}
          onPay={() => act("pay")}
        />}
      {sheet === "cancel" && (pay || course) && (
        <Sheet title={t({ en: "Cancel this session?", fr: "Annuler cette séance ?" })} onClose={() => setSheet(null)}>
          <p className="mt-2 text-[14.5px] leading-relaxed text-navy" data-testid="cancel-text">
            {!pay
              ? t({ en: `The course goes on and its price stays the same. Agree on another time with ${otherName || "the learner"} in your messages.`, fr: `Le cours continue et son prix ne change pas. Convenez d’un autre horaire avec ${otherName || "l’apprenant"} dans vos messages.` })
              : unpaid
              ? t({ en: "Nothing has been paid, so nothing is charged.", fr: "Rien n’a été payé, donc rien n’est facturé." })
              : refundOnCancel({ price_cents: pay.price_cents, starts_at: s.starts_at }, side) > 0
                ? learner
                  ? t({ en: `You get the full ${money(pay.price_cents, locale)} back.`, fr: `Vous récupérez la totalité, soit ${money(pay.price_cents, locale)}.` })
                  : t({ en: `The learner gets the full ${money(pay.price_cents, locale)} back and you aren’t paid for this session.`, fr: `L’apprenant récupère la totalité (${money(pay.price_cents, locale)}) et cette séance ne vous est pas payée.` })
                : t({ en: `It starts in less than ${FREE_CANCEL_HOURS} hours, so it can’t be refunded. Ask ${otherName} about another time first.`, fr: `Elle commence dans moins de ${FREE_CANCEL_HOURS} heures : elle n’est plus remboursable. Demandez d’abord un autre horaire à ${otherName}.` })}
          </p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => setSheet(null)} className="h-12 flex-1 rounded-full bg-light text-[15px] font-bold text-navy">{t({ en: "Keep it", fr: "La garder" })}</button>
            <button type="button" disabled={!!busy} onClick={() => void act("cancel")} className="h-12 flex-1 rounded-full bg-maple text-[15px] font-bold text-white disabled:opacity-50" data-testid="cancel-yes">
              {t({ en: "Cancel session", fr: "Annuler la séance" })}
            </button>
          </div>
        </Sheet>
      )}
      {sheet === "report" && <ReportSheet busy={busy === "report"} err={err} onClose={() => setSheet(null)} onSend={(x) => act("report", x)} />}
    </div>
  );
}

export function Sheet({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    box.current?.focus();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
      before?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/50 text-navy sm:place-items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div ref={box} tabIndex={-1} className={cn("max-h-[92dvh] w-full overflow-y-auto rounded-t-[32px] bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] outline-none sm:rounded-[32px]", wide ? "sm:max-w-3xl sm:p-9" : "sm:max-w-md sm:p-6")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <p className={cn("font-bold", wide ? "text-[28px] leading-tight" : "text-[19px]")}>{title}</p>
          <button type="button" onClick={onClose} aria-label={t({ en: "Close", fr: "Fermer" })} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-light">
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Checks what is being bought before Stripe's page: a single session, or a whole service. */
export function PaySheet({ heading, title, line, promise, price, busy, err, onClose, onPay, children }: { children?: React.ReactNode; heading: string; title: string; line: string; promise: string; price: number; busy: boolean; err: string | null; onClose: () => void; onPay: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const [declined, setDeclined] = useState(false);
  return (
    <Sheet title={heading} onClose={onClose}>
      {children}
      <div className="mt-4 rounded-2xl bg-light p-4">
        <p className="text-[15.5px] font-bold">{title}</p>
        <p className="mt-0.5 text-[13.5px] text-slate-ink">
          {line}
        </p>
        <p className="mt-3 flex items-baseline justify-between border-t border-navy/10 pt-3 text-[14px] font-semibold">
          {t({ en: "Total (CAD)", fr: "Total (CAD)" })} <span className="text-[24px] font-bold">{money(price, locale)}</span>
        </p>
      </div>
      <p className="mt-4 flex items-start gap-2.5 text-[13.5px] leading-relaxed">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#0b7a5a]" aria-hidden />
        {promise}
      </p>
      {(declined || err) && (
        <p className="mt-3 rounded-xl bg-maple/[0.07] px-3 py-2 text-[13px] font-semibold text-maple" role="alert" data-testid="pay-declined">
          {declined ? t({ en: "Your card was declined. You weren’t charged. Try another card.", fr: "Votre carte a été refusée. Rien n’a été débité. Essayez une autre carte." }) : err}
        </p>
      )}
      <button type="button" disabled={busy} onClick={() => (setDeclined(false), void onPay())} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple text-[15.5px] font-bold text-white disabled:opacity-50" data-testid="pay-now">
        {busy ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} />} {t({ en: `Pay ${money(price, locale)}`, fr: `Payer ${money(price, locale)}` })}
      </button>
      {INSTRUCTOR_DEMO && (
        <div className="mt-3 rounded-2xl border border-dashed border-navy/20 p-3 text-[12.5px] text-slate-ink">
          {t({ en: "Test site: no card is asked for and no money moves. On the real site, Stripe’s secure card page opens here.", fr: "Site de test : aucune carte demandée, aucun argent ne bouge. Sur le vrai site, la page de paiement sécurisée de Stripe s’ouvre ici." })}{" "}
          <button type="button" onClick={() => setDeclined(true)} className="font-bold text-navy underline" data-testid="pay-decline">
            {t({ en: "Try a declined card", fr: "Essayer une carte refusée" })}
          </button>
        </div>
      )}
    </Sheet>
  );
}

export function ReportSheet({ month, busy, err, onClose, onSend }: { month?: boolean; busy: boolean; err: boolean; onClose: () => void; onSend: (x: string) => Promise<void> }) {
  const { t } = useI18n();
  const options = month ? [
    t({ en: "The classes didn’t take place", fr: "Les cours n’ont pas eu lieu" }),
    t({ en: "There were fewer classes than agreed", fr: "Il y a eu moins de cours que prévu" }),
    t({ en: "The course isn’t what was described", fr: "Le cours ne correspond pas à la description" }),
    t({ en: "Something else", fr: "Autre chose" }),
  ] : [
    t({ en: "The instructor didn’t come", fr: "Le professeur n’est pas venu" }),
    t({ en: "It was much shorter than planned", fr: "Elle a été bien plus courte que prévu" }),
    t({ en: "Sound or connection didn’t work", fr: "Le son ou la connexion ne marchait pas" }),
    t({ en: "Something else", fr: "Autre chose" }),
  ];
  const [what, setWhat] = useState<string | null>(null);
  const [more, setMore] = useState("");
  return (
    <Sheet title={t({ en: "What went wrong?", fr: "Que s’est-il passé ?" })} onClose={onClose}>
      <div className="mt-4 space-y-2" role="radiogroup">
        {options.map((o) => (
          <button key={o} type="button" role="radio" aria-checked={what === o} onClick={() => setWhat(o)} className={cn("block w-full rounded-2xl px-4 py-3 text-left text-[14.5px] font-semibold transition", what === o ? "bg-ink-900 text-white" : "bg-light hover:bg-navy/[0.07]")}>
            {o}
          </button>
        ))}
      </div>
      <textarea value={more} onChange={(e) => setMore(e.target.value.slice(0, 900))} rows={3} placeholder={t({ en: "Tell us more (optional)", fr: "Dites-nous en plus (facultatif)" })} className="mt-3 w-full resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] outline-none focus:border-navy-600" />
      {err && <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">{t({ en: "Not sent. Try again.", fr: "Non envoyé. Réessayez." })}</p>}
      <button type="button" disabled={busy || !what} onClick={() => void onSend([what, more.trim()].filter(Boolean).join(": "))} className="mt-3 h-12 w-full rounded-full bg-maple text-[15px] font-bold text-white disabled:opacity-50" data-testid="report-send">
        {t({ en: "Tell the Parlé 7 team", fr: "Prévenir l’équipe Parlé 7" })}
      </button>
      <p className="mt-2 text-center text-[12.5px] text-slate-ink">{t({ en: "The money stays on hold until we’ve looked into it.", fr: "L’argent reste bloqué jusqu’à ce que nous ayons vérifié." })}</p>
    </Sheet>
  );
}

/** The instructor confirms a demo by pasting its Google Meet link. */
function AcceptDemo({ busy, failed, onAccept }: { busy: boolean; failed: boolean; onAccept: (meet: string) => Promise<void> }) {
  const { t } = useI18n();
  const [link, setLink] = useState("");
  const ok = normalizeMeet(link);
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) void onAccept(ok);
      }}
    >
      <label className="block text-[13px] font-semibold">
        {t({ en: "Google Meet link", fr: "Lien Google Meet" })}
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="abc-defg-hij" className="mt-1 h-11 w-full rounded-xl border border-navy/12 bg-light px-3 text-[16px] text-navy outline-none focus:border-navy-600" data-testid="demo-meet" />
      </label>
      <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[12.5px] font-semibold text-navy-600 underline underline-offset-2">
        {t({ en: "Create a link on Google Meet", fr: "Créer un lien sur Google Meet" })}
      </a>
      {((link.trim().length > 11 && !ok) || failed) && <p className="mt-1.5 text-[12.5px] font-semibold text-maple" role="alert">{failed ? t({ en: "That didn’t work. Try again.", fr: "Cela n’a pas fonctionné. Réessayez." }) : t({ en: "It should look like meet.google.com/abc-defg-hij", fr: "Il doit ressembler à meet.google.com/abc-defg-hij" })}</p>}
      <button type="submit" disabled={busy || !ok} className="mt-2.5 flex h-11 w-full items-center justify-center rounded-xl bg-maple text-[14.5px] font-bold text-white disabled:opacity-50" data-testid="demo-accept">
        {busy ? <Loader2 size={16} className="animate-spin" /> : t({ en: "Confirm demo", fr: "Confirmer la démo" })}
      </button>
    </form>
  );
}
