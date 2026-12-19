"use client";

/**
 * A paying learner turned auto-renew off: ask once a day (on calm pages) why, with one tap per reason and an optional note.
 * "Keep my subscription" opens Billing, where renewal can be switched back on before the period ends.
 * The answer goes to staff (Admin → Growth → Cancellations); no e-mail or name is sent anywhere else.
 */
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { HeartCrack, Loader2, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { CancelReason } from "@/lib/data/source";

const SEEN = "p7.cancelask.session";
const REASONS: { id: CancelReason; en: string; fr: string }[] = [
  { id: "too_expensive", en: "Too expensive", fr: "Trop cher" },
  { id: "not_using", en: "I don’t use it enough", fr: "Je ne l’utilise pas assez" },
  { id: "exam_done", en: "My exam is done", fr: "Mon examen est passé" },
  { id: "missing_feature", en: "Something I need is missing", fr: "Il manque quelque chose" },
  { id: "quality", en: "Scores or feedback not good enough", fr: "Notes ou corrections pas assez bonnes" },
  { id: "technical", en: "Technical problems", fr: "Problèmes techniques" },
  { id: "switching", en: "I’m using something else", fr: "J’utilise autre chose" },
  { id: "other", en: "Other", fr: "Autre" },
];

export function CancelAsk() {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SEEN)) return;
      sessionStorage.setItem(SEEN, "1");
    } catch {}
    const id = setTimeout(() => {
      void data
        .cancelAskState()
        .then((s) => {
          if (!s.ask || document.querySelector('[role="dialog"]')) return;
          setEndsAt(s.ends_at ?? null);
          setOpen(true);
        })
        .catch(() => {});
    }, 3000);
    return () => clearTimeout(id);
  }, []);

  const date = endsAt ? new Date(endsAt).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "long" }) : null;
  const later = () => {
    void data.cancelAskDismiss().catch(() => {});
    setOpen(false);
  };
  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setErr(false);
    try {
      await data.cancelFeedback(reason, note.trim() || null);
      setDone(true);
    } catch {
      setErr(true);
    }
    setBusy(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[82] flex items-end justify-center bg-ink/45 p-3 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="cancel-ask">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-ask-title"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="relative max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-[26px] bg-white p-6 shadow-xl"
          >
            <button type="button" onClick={done ? () => setOpen(false) : later} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-slate-ink hover:bg-light" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={18} />
            </button>
            {done ? (
              <>
                <h2 id="cancel-ask-title" className="pr-8 text-[20px] font-bold text-navy">{t({ en: "Thank you for telling us", fr: "Merci de nous l’avoir dit" })}</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-ink">
                  {t({
                    en: `Our team reads every answer. You keep everything until ${date ?? "the end of your paid period"}, and you can switch renewal back on in Billing any time before then.`,
                    fr: `Notre équipe lit chaque réponse. Vous gardez tout jusqu’au ${date ?? "terme de la période payée"} et pouvez réactiver le renouvellement dans Facturation d’ici là.`,
                  })}
                </p>
                <Link href="/app/billing" onClick={() => setOpen(false)} className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl bg-ink-900 text-[15.5px] font-bold text-white">
                  {t({ en: "Keep my subscription", fr: "Garder mon abonnement" })}
                </Link>
              </>
            ) : (
              <>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-maple-400 text-white">
                  <HeartCrack size={22} />
                </span>
                <h2 id="cancel-ask-title" className="mt-4 pr-8 text-[20px] font-bold leading-tight text-navy">
                  {t({ en: "Sorry to see you go. What made you turn off renewal?", fr: "Dommage de vous voir partir. Pourquoi avoir arrêté le renouvellement ?" })}
                </h2>
                <p className="mt-1.5 text-[14px] text-slate-ink">
                  {date
                    ? t({ en: `Your Premium stays on until ${date}. One tap helps us fix what didn’t work.`, fr: `Votre Premium reste actif jusqu’au ${date}. Un geste nous aide à corriger ce qui n’a pas marché.` })
                    : t({ en: "One tap helps us fix what didn’t work.", fr: "Un geste nous aide à corriger ce qui n’a pas marché." })}
                </p>
                <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t({ en: "Reason", fr: "Raison" })}>
                  {REASONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={reason === r.id}
                      onClick={() => setReason(r.id)}
                      className={cn("rounded-full border-2 px-3.5 py-2 text-[14px] font-semibold transition", reason === r.id ? "border-maple-400 bg-maple-400/10 text-navy" : "border-navy/10 text-slate-ink hover:border-navy/30")}
                    >
                      {locale === "fr" ? r.fr : r.en}
                    </button>
                  ))}
                </div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 1500))}
                  rows={3}
                  placeholder={t({ en: "Anything else? (optional)", fr: "Autre chose ? (facultatif)" })}
                  className="mt-3 w-full rounded-2xl border border-navy/15 p-3 text-[16px] outline-none focus:border-navy/40"
                />
                {err && <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">{t({ en: "That didn’t send. Try again.", fr: "L’envoi a échoué. Réessayez." })}</p>}
                <div className="mt-4 grid gap-2">
                  <button type="button" disabled={!reason || busy} onClick={send} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-maple-400 text-[16px] font-bold text-white disabled:opacity-50">
                    {busy && <Loader2 size={16} className="animate-spin" />}
                    {t({ en: "Send", fr: "Envoyer" })}
                  </button>
                  <Link href="/app/billing" onClick={later} className="inline-flex h-12 items-center justify-center rounded-2xl bg-light text-[15px] font-bold text-navy">
                    {t({ en: "Keep my subscription instead", fr: "Finalement, garder mon abonnement" })}
                  </Link>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
