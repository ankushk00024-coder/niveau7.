"use client";

/** The teacher's money: what the next payout holds, what is still waiting and why, how they are paid, past payouts, the monthly fee. */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { HOSTING_CENTS, money, monthOf, PAYOUT_WAIT_DAYS, split, type PayStatus } from "@/lib/instructors/money";
import { teacher } from "@/lib/instructors/portal-client";
import type { PortalData } from "@/lib/instructors/shared";
import { PAYOUT_METHOD, type PayoutMethod, type TeacherStudio } from "@/lib/instructors/teacher";
import { fmtWhen } from "./bits";
import { area } from "./studio/fields";

export const PAY_LABEL: Record<PayStatus, { en: string; fr: string }> = {
  awaiting: { en: "Not paid yet", fr: "Pas encore payée" },
  held: { en: "Session to come", fr: "Séance à venir" },
  released: { en: "Done", fr: "Terminée" },
  paid_out: { en: "Paid to you", fr: "Versé" },
  refunded: { en: "Refunded", fr: "Remboursée" },
  disputed: { en: "Problem reported", fr: "Problème signalé" },
};

export function Earnings({ m, s, k, reload }: { m: NonNullable<PortalData["money"]>; s: TeacherStudio | null; k: string; reload: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const [all, setAll] = useState(false);
  const loc = locale === "fr" ? "fr-CA" : "en-CA";
  const day = (x: string) => new Date(x.length === 10 ? `${x}T12:00` : x).toLocaleDateString(loc, { day: "numeric", month: "long" });
  const rows = all ? m.rows : m.rows.slice(0, 6);
  const white = "rounded-[32px] bg-white p-5 sm:p-7";
  const lines = [
    [t({ en: `Finished less than ${PAYOUT_WAIT_DAYS} days ago`, fr: `Terminées depuis moins de ${PAYOUT_WAIT_DAYS} jours` }), m.totals.waiting, "earn-waiting"],
    [t({ en: "Paid by learners, still to teach", fr: "Payé par les apprenants, encore à donner" }), m.totals.held, "earn-held"],
    [t({ en: "Already paid to you", fr: "Déjà versé" }), m.totals.paid_out, "earn-paid"],
  ] as const;
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:items-start" data-testid="earnings">
      <section className="rounded-[32px] bg-ink-900 p-6 text-white sm:p-8 lg:col-span-7">
        <h2 className="text-[20px] font-bold">{t({ en: `Next payout, ${day(m.next_payout)}`, fr: `Prochain versement, le ${day(m.next_payout)}` })}</h2>
        <p className="mt-3 text-[52px] font-bold leading-none tracking-[-0.02em]" data-testid="earn-ready">{money(m.totals.ready, locale)}</p>
        <dl className="mt-7 divide-y divide-white/15 text-[15.5px]">
          {lines.map(([label, cents, tid]) => (
            <div key={tid} className="flex items-baseline justify-between gap-4 py-2.5"><dt className="text-white/80">{label}</dt><dd className="shrink-0 font-bold" data-testid={tid}>{money(cents, locale)}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-[14px] leading-relaxed text-white/75">{t({ en: `These amounts are your share, after Parlé 7’s ${m.commission_pct}%. We pay on the 1st and the 15th, for sessions and course months finished at least ${PAYOUT_WAIT_DAYS} days before.`, fr: `Ces montants sont votre part, après les ${m.commission_pct} % de Parlé 7. Nous payons le 1er et le 15, pour les séances et les mois de cours terminés depuis au moins ${PAYOUT_WAIT_DAYS} jours.` })}</p>
      </section>
      <div className="grid gap-4 lg:col-span-5">
        {s && <PaidHow s={s} k={k} reload={reload} />}
        {s && s.hosting.kind !== "none" && <Hosting s={s} k={k} reload={reload} day={day} />}
      </div>
      <section className={cn(white, s ? "lg:col-span-7" : "lg:col-span-12")}>
        <h2 className="text-[20px] font-bold">{t({ en: "Sales", fr: "Ventes" })}</h2>
        {m.rows.length === 0 ? (
          <p className="mt-2 text-[15px] text-slate-ink">{t({ en: "Nothing sold yet. Sales show here with your share of each.", fr: "Aucune vente pour l’instant. Elles s’affichent ici avec votre part." })}</p>
        ) : (
          <ul className="mt-2 divide-y divide-navy/[0.08]">
            {rows.map((r) => {
              const gone = r.pay.status === "refunded";
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3" data-testid="earn-row">
                  <span className="min-w-0">
                    <span className="block truncate text-[15.5px] font-bold">{r.title}</span>
                    <span className="block text-[14px] text-slate-ink">{r.learner}, {monthOf(r, locale === "fr") ?? (r.unscheduled && r.months ? t({ en: `${r.unscheduled} ${r.unscheduled === 1 ? "month" : "months"} to come`, fr: `${r.unscheduled} mois à venir` }) : r.unscheduled ? t({ en: `${r.unscheduled} ${r.unscheduled === 1 ? "session" : "sessions"} to plan`, fr: `${r.unscheduled} à planifier` }) : fmtWhen(r.starts_at, locale, false))}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={cn("block text-[16px] font-bold", gone && "text-slate-ink line-through")}>{money(split(r.pay.price_cents, r.pay.commission_pct).instructor, locale)}</span>
                    <span className={cn("block text-[13px] font-semibold", r.pay.status === "disputed" ? "text-maple" : "text-slate-ink")}>{r.unscheduled && r.months ? t({ en: "To come", fr: "À venir" }) : r.unscheduled ? t({ en: "To plan", fr: "À planifier" }) : t(PAY_LABEL[r.pay.status])}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {m.rows.length > 6 && <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 h-11 text-[15px] font-bold underline underline-offset-4">{all ? t({ en: "Show fewer", fr: "Afficher moins" }) : t({ en: `Show all ${m.rows.length}`, fr: `Tout afficher (${m.rows.length})` })}</button>}
      </section>
      {s && (
        <section className={cn(white, "lg:col-span-5")}>
          <h2 className="text-[20px] font-bold">{t({ en: "Past payouts", fr: "Versements passés" })}</h2>
          {s.payouts.length === 0 ? <p className="mt-2 text-[15px] text-slate-ink">{t({ en: "None yet.", fr: "Aucun pour l’instant." })}</p> : (
            <ul className="mt-2 divide-y divide-navy/[0.08]">
              {s.payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0"><span className="block text-[15.5px] font-bold">{day(p.at)}</span><span className="block truncate text-[14px] text-slate-ink">{t({ en: `${p.sessions} ${p.sessions === 1 ? "session or course month" : "sessions or course months"}`, fr: `${p.sessions} ${p.sessions <= 1 ? "séance ou mois de cours" : "séances ou mois de cours"}` })}{p.reference ? `, ${p.reference}` : ""}</span></span>
                  <span className="shrink-0 text-[16px] font-bold">{money(p.amount_cents, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function PaidHow({ s, k, reload }: { s: TeacherStudio; k: string; reload: () => Promise<void> }) {
  const { t } = useI18n();
  const [edit, setEdit] = useState(!s.payout);
  const [method, setMethod] = useState<PayoutMethod>(s.payout?.method ?? "interac");
  const [details, setDetails] = useState(s.payout?.details ?? "");
  const [state, setState] = useState<"" | "busy" | "error">("");
  const hold = {
    interac: t({ en: "The e-mail address of your Interac account", fr: "Le courriel de votre compte Interac" }),
    bank: t({ en: "Name on the account, institution, transit and account numbers", fr: "Nom du titulaire, numéros d’institution, de transit et de compte" }),
    other: t({ en: "Tell us how you’d like to be paid", fr: "Dites-nous comment vous souhaitez être payé" }),
  }[method];
  return (
    <section className="rounded-[32px] bg-white p-5 sm:p-7" data-testid="paid-how">
      <h2 className="text-[20px] font-bold">{t({ en: "How we pay you", fr: "Comment nous vous payons" })}</h2>
      {!edit && s.payout ? (
        <>
          <p className="mt-2 text-[15.5px] font-semibold">{t(PAYOUT_METHOD[s.payout.method])}</p>
          <p className="whitespace-pre-wrap break-words text-[15px] text-slate-ink">{s.payout.details}</p>
          <button type="button" onClick={() => setEdit(true)} className="mt-1 h-11 text-[15px] font-bold underline underline-offset-4">{t({ en: "Change", fr: "Modifier" })}</button>
        </>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setState("busy");
            try {
              await teacher!.payout(k, method, details);
              await reload();
              setEdit(false);
              setState("");
            } catch {
              setState("error");
            }
          }}
        >
          <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t({ en: "Way to be paid", fr: "Mode de versement" })}>
            {(Object.keys(PAYOUT_METHOD) as PayoutMethod[]).map((x) => <button key={x} type="button" role="radio" aria-checked={method === x} onClick={() => setMethod(x)} className={cn("h-11 rounded-full px-4 text-[14.5px] font-semibold", method === x ? "bg-ink-900 text-white" : "bg-light hover:bg-navy/[0.08]")}>{t(PAYOUT_METHOD[x])}</button>)}
          </div>
          <textarea value={details} onChange={(e) => setDetails(e.target.value.slice(0, 400))} rows={2} placeholder={hold} aria-label={hold} className={cn(area, "mt-3")} data-testid="payout-details" />
          <p className="mt-1.5 text-[13.5px] text-slate-ink">{INSTRUCTOR_DEMO ? t({ en: "Test site: type something invented, not your real account.", fr: "Site de test : écrivez quelque chose d’inventé, pas votre vrai compte." }) : t({ en: "Only the Parlé 7 team sees this. Never write a password or a card number.", fr: "Seule l’équipe Parlé 7 le voit. N’écrivez jamais de mot de passe ni de numéro de carte." })}</p>
          {state === "error" && <p className="mt-1 text-[14px] font-semibold text-maple" role="alert">{t({ en: "Not saved. Try again.", fr: "Non enregistré. Réessayez." })}</p>}
          <button type="submit" disabled={state === "busy" || details.trim().length < 5} className="mt-3 h-12 rounded-full bg-ink-900 px-7 text-[15px] font-bold text-white disabled:opacity-45" data-testid="payout-save">{t({ en: "Save", fr: "Enregistrer" })}</button>
        </form>
      )}
    </section>
  );
}

function Hosting({ s, k, reload, day }: { s: TeacherStudio; k: string; reload: () => Promise<void>; day: (x: string) => string }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const h = s.hosting;
  const fee = money(HOSTING_CENTS, locale);
  const text =
    h.kind === "founder" ? t({ en: "You’re one of our first five instructors, so you never pay it.", fr: "Vous êtes parmi nos cinq premiers professeurs : vous ne les payez jamais." })
    : h.kind === "free" ? t({ en: `Free until ${day(h.until)}, then ${fee} a month. We’ll remind you a week before.`, fr: `Gratuit jusqu’au ${day(h.until)}, puis ${fee} par mois. Nous vous le rappellerons une semaine avant.` })
    : h.kind === "paid" ? t({ en: `Paid until ${day(h.until)}.`, fr: `Payé jusqu’au ${day(h.until)}.` })
    : h.kind === "due" ? (h.hidden ? t({ en: "Your profile is hidden because the fee hasn’t been paid. Nothing is deleted: it comes back as soon as you pay.", fr: "Votre profil est masqué car les frais ne sont pas payés. Rien n’est supprimé : il revient dès le paiement." }) : t({ en: `${fee} has been due since ${day(h.since)}. Pay within a week to stay visible.`, fr: `${fee} sont dus depuis le ${day(h.since)}. Payez dans la semaine pour rester visible.` })) : "";
  return (
    <section className="rounded-[32px] bg-white p-5 sm:p-7" data-testid="hosting" data-kind={h.kind}>
      <h2 className="text-[20px] font-bold">{t({ en: "Monthly profile fee", fr: "Frais mensuels du profil" })}</h2>
      <p className="mt-2 text-[15.5px] leading-relaxed">{text}</p>
      {(h.kind === "due" || h.kind === "free" || h.kind === "paid") && (
        <button type="button" disabled={busy} onClick={async () => { setBusy(true); await teacher!.payHosting(k).catch(() => {}); await reload(); setBusy(false); }} className={cn("mt-4 inline-flex h-12 items-center gap-2 rounded-full px-7 text-[15px] font-bold disabled:opacity-45", h.kind === "due" ? "bg-maple text-white" : "bg-light")} data-testid="pay-hosting">
          {busy && <Loader2 size={17} className="animate-spin" />} {t({ en: `Pay ${fee} for a month`, fr: `Payer ${fee} pour un mois` })}
        </button>
      )}
    </section>
  );
}
