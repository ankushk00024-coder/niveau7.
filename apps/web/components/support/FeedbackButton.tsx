"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Bug, Check, HelpCircle, Lightbulb, Loader2, MessageCircleHeart, Send, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { Feedback } from "@/lib/types";
import { cn } from "@/lib/cn";

const KINDS: { k: Feedback["kind"]; icon: typeof Bug; en: string; fr: string }[] = [
  { k: "bug", icon: Bug, en: "Something’s broken", fr: "Un problème" },
  { k: "question", icon: HelpCircle, en: "A question", fr: "Une question" },
  { k: "idea", icon: Lightbulb, en: "An idea", fr: "Une idée" },
  { k: "praise", icon: MessageCircleHeart, en: "Something I love", fr: "J’adore" },
];

/** In-app support (PRD Appendix E): goes to the staff support inbox (/admin/feedback). */
export function FeedbackButton({ className, compact }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Feedback["kind"]>("question");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function send() {
    setBusy(true);
    await data.submitFeedback({ kind, message: msg, page: path ?? "" });
    setBusy(false);
    setSent(true);
    setMsg("");
    setTimeout(() => (setOpen(false), setSent(false)), 1600);
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className={cn("inline-flex items-center gap-2", className)} aria-label={t({ en: "Help & feedback", fr: "Aide et commentaires" })} data-testid="feedback-open">
        <HelpCircle size={compact ? 18 : 17} /> {!compact && t({ en: "Help & feedback", fr: "Aide et commentaires" })}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] grid place-items-end bg-ink-900/40 p-3 backdrop-blur-sm sm:place-items-center" onClick={() => setOpen(false)}>
            <motion.div role="dialog" aria-modal="true" aria-label={t({ en: "Help & feedback", fr: "Aide et commentaires" })} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-navy">{t({ en: "How can we help?", fr: "Comment pouvons-nous aider ?" })}</h2>
                <button onClick={() => setOpen(false)} aria-label={t({ en: "Close", fr: "Fermer" })} className="grid h-9 w-9 place-items-center rounded-xl text-slate-ink hover:bg-light">
                  <X size={17} />
                </button>
              </div>
              <AnimatePresence mode="wait">
                {sent ? (
                  <motion.div key="ok" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-8 text-center" data-testid="feedback-sent">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-mint text-white">
                      <Check size={22} />
                    </span>
                    <p className="mt-3 font-medium text-navy">{t({ en: "Thanks — a real person reads every message.", fr: "Merci — une vraie personne lit chaque message." })}</p>
                  </motion.div>
                ) : (
                  <motion.div key="form" className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {KINDS.map((x) => (
                        <button key={x.k} onClick={() => setKind(x.k)} aria-pressed={kind === x.k} className={cn("flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-[13px] font-medium transition", kind === x.k ? "border-navy bg-navy/[0.03] text-navy" : "border-navy/[0.08] text-slate-ink hover:border-navy/25")}>
                          <x.icon size={15} /> {t(x)}
                        </button>
                      ))}
                    </div>
                    <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} maxLength={2000} placeholder={t({ en: "Tell us what happened or what you’d like…", fr: "Dites-nous ce qui s’est passé ou ce que vous aimeriez…" })} aria-label={t({ en: "Your message", fr: "Votre message" })} className="w-full rounded-2xl border border-navy/10 p-3 text-[14px] text-navy outline-none focus:border-teal" />
                    <button onClick={send} disabled={!msg.trim() || busy} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-navy text-[14px] font-semibold text-white disabled:opacity-35" data-testid="feedback-send">
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {t({ en: "Send", fr: "Envoyer" })}
                    </button>
                    <p className="text-[11.5px] text-slate-ink">{t({ en: "We include the page you’re on so we can help faster. Don’t share passwords or card numbers.", fr: "Nous joignons la page affichée pour aider plus vite. Ne partagez ni mot de passe ni numéro de carte." })}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
