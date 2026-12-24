"use client";

/** Instructor dashboard: what is ready, what is still on hold, what was paid, and how each session's price was shared. */
import { useState } from "react";
import { Landmark, Loader2, Wallet } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { AUTO_RELEASE_HOURS, money, split, type PayStatus } from "@/lib/instructors/money";
import type { PortalData } from "@/lib/instructors/shared";
import { fmtWhen } from "./bits";

export const PAY_LABEL: Record<PayStatus, { en: string; fr: string }> = {
  awaiting: { en: "Not paid yet", fr: "Pas encore payée" },
  held: { en: "On hold", fr: "En attente" },
  released: { en: "Ready", fr: "Prêt" },
  paid_out: { en: "Paid out", fr: "Versé" },
  refunded: { en: "Refunded", fr: "Remboursée" },
  disputed: { en: "Problem reported", fr: "Problème signalé" },
};

export function Earnings({ m, onPayouts }: { m: NonNullable<PortalData["money"]>; onPayouts: () => Promise<void> }) {
  const { t, locale } = useI18n();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const rows = all ? m.rows : m.rows.slice(0, 4);
  return (
    <section className="rounded-[26px] border border-navy/[0.06] bg-white p-5 sm:p-6" data-testid="earnings">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy">
            <Wallet size={18} aria-hidden /> {t({ en: "Your earnings", fr: "Vos revenus" })}
          </h2>
          <p className="mt-2 text-[34px] font-bold leading-none text-navy" data-testid="earn-ready">{money(m.totals.ready, locale)}</p>
          <p className="mt-1.5 text-[13.5px] text-slate-ink">{t({ en: "ready for your next payout", fr: "prêts pour votre prochain versement" })}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-8 gap-y-1 text-[13.5px]">
          <dt className="text-slate-ink">{t({ en: "On hold", fr: "En attente" })}</dt>
          <dd className="text-right font-bold text-navy" data-testid="earn-held">{money(m.totals.held, locale)}</dd>
          <dt className="text-slate-ink">{t({ en: "Already paid to you", fr: "Déjà versé" })}</dt>
          <dd className="text-right font-bold text-navy" data-testid="earn-paid">{money(m.totals.paid_out, locale)}</dd>
          <dt className="text-slate-ink">{t({ en: "Parlé 7 keeps", fr: "Parlé 7 garde" })}</dt>
          <dd className="text-right font-bold text-navy">{m.commission_pct}%</dd>
        </dl>
      </div>
      {m.payouts_ready ? (
        <p className="mt-4 flex items-center gap-2 text-[13px] text-slate-ink">
          <Landmark size={15} aria-hidden /> {t({ en: `Bank account connected. Money is on hold until the learner confirms the session, ${AUTO_RELEASE_HOURS} hours at most.`, fr: `Compte bancaire connecté. L’argent reste en attente jusqu’à la confirmation de l’apprenant, ${AUTO_RELEASE_HOURS} heures au plus.` })}
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-light p-4">
          <p className="min-w-0 flex-1 basis-60 text-[13.5px] text-navy">
            {t({ en: "Connect your bank account to be paid. It’s done once, on Stripe’s secure page.", fr: "Connectez votre compte bancaire pour être payé. Une seule fois, sur la page sécurisée de Stripe." })}
            {INSTRUCTOR_DEMO && <span className="block text-[12.5px] text-slate-ink">{t({ en: "Test site: this connects a pretend account.", fr: "Site de test : un compte fictif est connecté." })}</span>}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onPayouts().catch(() => {});
              setBusy(false);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink-900 px-5 text-[14px] font-bold text-white disabled:opacity-50"
            data-testid="connect-bank"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Landmark size={16} />} {t({ en: "Connect bank account", fr: "Connecter mon compte" })}
          </button>
        </div>
      )}
      {m.rows.length > 0 && (
        <ul className="mt-4 divide-y divide-navy/[0.06] border-t border-navy/[0.06]">
          {rows.map((r) => {
            const s = split(r.pay.price_cents, r.pay.commission_pct);
            const gone = r.pay.status === "refunded";
            return (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3" data-testid="earn-row">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold text-navy">{r.title}</span>
                  <span className="block text-[12.5px] text-slate-ink">
                    {r.learner}, {fmtWhen(r.starts_at, locale, false)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn("block text-[15px] font-bold", gone ? "text-slate-ink line-through" : "text-navy")}>{money(s.instructor, locale)}</span>
                  <span className={cn("block text-[12px] font-semibold", r.pay.status === "disputed" ? "text-maple" : "text-slate-ink")}>
                    {t(PAY_LABEL[r.pay.status])}
                    {!gone && t({ en: ` of ${money(r.pay.price_cents, locale)}`, fr: ` sur ${money(r.pay.price_cents, locale)}` })}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {m.rows.length > 4 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[13.5px] font-bold text-navy underline underline-offset-4">
          {all ? t({ en: "Show fewer", fr: "Afficher moins" }) : t({ en: `Show all ${m.rows.length}`, fr: `Tout afficher (${m.rows.length})` })}
        </button>
      )}
    </section>
  );
}
