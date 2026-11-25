"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";

/** PRD §16: data export (JSON + audio zip) and account deletion (hard delete within 30 days). */
export function YourData() {
  const { t } = useI18n();
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState<string | null>(null);

  async function exportNow() {
    setBusy("export");
    const blob = await data.exportMyData();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `niveau7-export-${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setBusy(null);
  }
  async function deleteNow() {
    setBusy("delete");
    const r = await data.deleteAccount(confirm);
    setDone(r.hard_delete_by.slice(0, 10));
    setTimeout(() => (window.location.href = "/"), 2600);
  }

  return (
    <section className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="your-data">
      <h2 className="text-[15px] font-semibold text-navy">{t({ en: "Your data", fr: "Vos données" })}</h2>
      <p className="text-[12.5px] text-slate-ink">{t({ en: "Download everything we hold about you — profile, attempts, plans, results and your recordings — as a ZIP.", fr: "Téléchargez tout ce que nous détenons à votre sujet — profil, essais, plans, résultats et enregistrements — en ZIP." })}</p>
      <button onClick={exportNow} disabled={busy != null} className="flex w-full items-center justify-center gap-2 rounded-xl border border-navy/10 py-2.5 text-[13.5px] font-medium text-navy transition hover:bg-light" data-testid="export-data">
        {busy === "export" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {t({ en: "Export my data (.zip)", fr: "Exporter mes données (.zip)" })}
      </button>
      <AnimatePresence mode="wait">
        {done ? (
          <motion.p key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-xl bg-mint/10 px-3.5 py-3 text-[13px] text-emerald-800" role="status" data-testid="deleted">
            {t({ en: `Your account is deleted on this device. Everything held on our servers is permanently erased by ${done}.`, fr: `Votre compte est supprimé sur cet appareil. Tout ce qui est sur nos serveurs sera effacé définitivement d’ici le ${done}.` })}
          </motion.p>
        ) : !open ? (
          <button key="ask" onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-maple/20 py-2.5 text-[13.5px] font-medium text-maple transition hover:bg-maple/[0.05]">
            <Trash2 size={15} /> {t({ en: "Delete my account", fr: "Supprimer mon compte" })}
          </button>
        ) : (
          <motion.div key="confirm" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-2.5 overflow-hidden rounded-xl bg-maple/[0.05] p-3.5">
            <p className="flex items-start gap-2 text-[13px] text-maple">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              {t({ en: "This removes your profile, progress, recordings and results. Subscriptions bought in the App Store or Google Play must be cancelled there. Type DELETE to confirm.", fr: "Cela supprime votre profil, vos progrès, vos enregistrements et résultats. Les abonnements App Store ou Google Play doivent être annulés là-bas. Tapez DELETE pour confirmer." })}
            </p>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="type DELETE to confirm" className="h-10 w-full rounded-lg border border-maple/30 bg-white px-3 font-mono text-[14px] outline-none focus:border-maple" />
            <div className="flex gap-2">
              <button onClick={deleteNow} disabled={confirm !== "DELETE" || busy != null} className="inline-flex h-10 items-center gap-2 rounded-lg bg-maple px-4 text-[13px] font-semibold text-white disabled:opacity-35" data-testid="confirm-delete">
                {busy === "delete" && <Loader2 size={14} className="animate-spin" />} {t({ en: "Delete permanently", fr: "Supprimer définitivement" })}
              </button>
              <button onClick={() => (setOpen(false), setConfirm(""))} className="px-3 text-[13px] text-slate-ink">
                {t({ en: "Cancel", fr: "Annuler" })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
