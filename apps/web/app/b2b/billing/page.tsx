"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { FileText, Info, Printer, Receipt, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatMoney } from "@/lib/billing/guarantee";
import { useOrg } from "@/components/b2b/B2BShell";
import { onBrand } from "@/lib/b2b/cohort";
import type { Invoice } from "@/lib/types";

export default function B2BBillingPage() {
  const { t, locale } = useI18n();
  const { org } = useOrg();
  const [list, setList] = useState<Invoice[] | null>(null);
  const [open, setOpen] = useState<Invoice | null>(null);
  useEffect(() => {
    data.listInvoices().then(setList);
  }, []);
  const money = (c: number) => formatMoney(c, "CAD", locale);
  const monthName = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { month: "long", year: "numeric" });

  return (
    <div className="space-y-5">
      <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Billing", fr: "Facturation" })}</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t({ en: "Seats", fr: "Places" }), value: String(org.seats) },
          { label: t({ en: "Per seat / month", fr: "Par place / mois" }), value: money(org.seat_price_cents) },
          { label: t({ en: "Monthly (before tax)", fr: "Mensuel (avant taxes)" }), value: money(org.seats * org.seat_price_cents) },
        ].map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-2xl border border-navy/[0.06] bg-white p-4">
            <div className="text-[12px] font-medium uppercase tracking-wider text-slate-ink">{k.label}</div>
            <div className="mt-1 font-mono text-[1.6rem] font-semibold text-navy">{k.value}</div>
          </motion.div>
        ))}
      </div>
      <p className="flex items-start gap-2 rounded-2xl bg-light px-4 py-3 text-[12.5px] text-slate-ink">
        <Info size={14} className="mt-0.5 shrink-0" /> {t({ en: "Preview: invoices are drafts. Stripe Billing issues and collects them (with Stripe Tax by province) once payments are connected. Seat price is a placeholder.", fr: "Aperçu : les factures sont des brouillons. Stripe Billing les émettra et les encaissera (taxes par province) une fois les paiements connectés. Prix par place provisoire." })}
      </p>
      <section className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white" data-testid="invoices">
        {!list && <div className="h-32 animate-pulse bg-light" />}
        {list?.map((inv, i) => (
          <motion.button key={inv.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} onClick={() => setOpen(inv)} className="flex w-full items-center gap-3 border-b border-navy/[0.05] px-5 py-3.5 text-left text-[14px] last:border-0 hover:bg-light/50">
            <Receipt size={16} className="text-slate-ink" />
            <span className="flex-1 capitalize text-navy">{monthName(inv.month)}</span>
            <span className="rounded-full bg-navy/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-slate-ink">{t({ en: "draft", fr: "brouillon" })}</span>
            <span className="w-28 text-right font-mono font-semibold text-navy">{money(inv.total_cents)}</span>
          </motion.button>
        ))}
      </section>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-ink-900/50 p-4 backdrop-blur-sm print:static print:bg-white print:p-0" onClick={() => setOpen(null)}>
            <motion.article initial={{ y: 20, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[22px] bg-white print:max-h-none print:rounded-none" role="dialog" aria-label="invoice" data-testid="invoice">
              <header className="flex items-center justify-between px-6 py-5" style={{ background: org.brand_color, color: onBrand(org.brand_color), printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
                <div>
                  <div className="text-[12px] opacity-75">{t({ en: "Draft invoice", fr: "Facture brouillon" })}</div>
                  <div className="text-lg font-semibold capitalize">{monthName(open.month)}</div>
                </div>
                <FileText size={22} />
              </header>
              <div className="space-y-3 px-6 py-5 text-[13.5px]">
                <div className="text-slate-ink">
                  {t({ en: "Billed to", fr: "Facturé à" })} <b className="text-navy">{org.name}</b> · {open.id}
                </div>
                <table className="w-full">
                  <tbody>
                    {open.lines.map((l) => (
                      <tr key={l.label} className="border-t border-navy/[0.06]">
                        <td className="py-2 text-navy">{t({ en: `Niveau 7 seats × ${l.qty}`, fr: `Places Niveau 7 × ${l.qty}` })}</td>
                        <td className="py-2 text-right font-mono">{money(l.amount_cents)}</td>
                      </tr>
                    ))}
                    <tr className="border-t border-navy/[0.06] text-slate-ink">
                      <td className="py-2">{t({ en: "Tax (preview, 13%)", fr: "Taxes (aperçu, 13 %)" })}</td>
                      <td className="py-2 text-right font-mono">{money(open.tax_cents)}</td>
                    </tr>
                    <tr className="border-t-2 border-navy/20 font-semibold text-navy">
                      <td className="py-2">Total</td>
                      <td className="py-2 text-right font-mono">{money(open.total_cents)}</td>
                    </tr>
                  </tbody>
                </table>
                <div className="flex gap-2 print:hidden">
                  <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13px] font-semibold text-white">
                    <Printer size={14} /> {t({ en: "Print / PDF", fr: "Imprimer / PDF" })}
                  </button>
                  <button onClick={() => setOpen(null)} className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-[13px] text-slate-ink hover:bg-light">
                    <X size={14} /> {t({ en: "Close", fr: "Fermer" })}
                  </button>
                </div>
              </div>
            </motion.article>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
