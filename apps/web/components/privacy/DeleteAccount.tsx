"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";

/** Account deletion (PRD §16: hard delete within 30 days). Type DELETE to confirm. */
export function DeleteAccount() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function deleteNow() {
    setBusy(true);
    const r = await data.deleteAccount(confirm);
    setDone(r.hard_delete_by.slice(0, 10));
    setTimeout(() => (window.location.href = "/"), 2600);
  }

  return (
    <section data-testid="your-data">
      <AnimatePresence mode="wait">
        {done ? (
          <motion.p key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl bg-mint/10 px-4 py-3.5 text-[14px] text-emerald-800" role="status" data-testid="deleted">
            {t({ en: `Your account is deleted. Everything on our servers is permanently erased by ${done}.`, fr: `Votre compte est supprimé. Tout ce qui est sur nos serveurs sera effacé définitivement d’ici le ${done}.` })}
          </motion.p>
        ) : !open ? (
          <button key="ask" onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[14.5px] font-semibold text-maple transition hover:bg-maple/[0.06]">
            <Trash2 size={16} /> {t({ en: "Delete my account", fr: "Supprimer mon compte" })}
          </button>
        ) : (
          <motion.div key="confirm" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3 overflow-hidden rounded-2xl border border-maple/25 bg-white p-4">
            <p className="flex items-start gap-2 text-[14px] text-maple">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {t({
                en: "This removes your profile, progress, recordings and results, and can’t be undone. Cancel any Premium subscription first in Plan and billing. Type DELETE to confirm.",
                fr: "Cela supprime votre profil, vos progrès, vos enregistrements et résultats, sans retour possible. Annulez d’abord tout abonnement Premium dans Forfait et paiement. Tapez DELETE pour confirmer.",
              })}
            </p>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="type DELETE to confirm" className="h-11 w-full rounded-xl border border-maple/30 bg-white px-3 font-mono text-[15px] outline-none focus:border-maple" />
            <div className="flex gap-2">
              <button onClick={deleteNow} disabled={confirm !== "DELETE" || busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-maple px-5 text-[14px] font-semibold text-white disabled:opacity-35" data-testid="confirm-delete">
                {busy && <Loader2 size={15} className="animate-spin" />} {t({ en: "Delete permanently", fr: "Supprimer définitivement" })}
              </button>
              <button onClick={() => (setOpen(false), setConfirm(""))} className="px-3 text-[14px] text-slate-ink">
                {t({ en: "Cancel", fr: "Annuler" })}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
