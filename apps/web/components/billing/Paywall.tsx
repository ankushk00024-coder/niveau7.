"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, Crown, FlaskConical, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n, type Bi } from "@/lib/i18n";
import type { PaywallTrigger, Product, ProductId } from "@/lib/types";
import { cn } from "@/lib/cn";
import { currencyFor, formatMoney, type Currency } from "@/lib/billing/guarantee";

export function formatPrice(cents: number, locale: "en" | "fr", currency: Currency = "CAD") {
  return formatMoney(cents, currency, locale);
}

export const PLAN_FEATURES: Record<ProductId, Bi[]> = {
  sprint_monthly: [
    { en: "Unlimited scored writing and speaking", fr: "Écrit et oral notés en illimité" },
    { en: "Daily plan that re-plans after every attempt", fr: "Plan quotidien recalculé après chaque essai" },
    { en: "Higher daily AI budget for feedback", fr: "Budget IA quotidien plus élevé" },
    { en: "Cancel any time", fr: "Annulable à tout moment" },
  ],
  exam_pack_12w: [
    { en: "Everything in Sprint, for 12 weeks", fr: "Tout Sprint, pendant 12 semaines" },
    { en: "Practice exams and readiness (as they open)", fr: "Examens blancs et préparation (dès leur ouverture)" },
    { en: "Largest AI budget for exam season", fr: "Le plus gros budget IA pour la période d’examen" },
    { en: "One payment, no renewal", fr: "Un seul paiement, sans renouvellement" },
  ],
};

const COPY: Record<PaywallTrigger, { title: Bi; sub: Bi }> = {
  weekly_limit: {
    title: { en: "That’s your 3 free scored attempts this week", fr: "Vos 3 essais notés gratuits de la semaine sont utilisés" },
    sub: { en: "They reset on Monday. Genome reviews, Armour drills and private Calm practice practice stay free and unlimited.", fr: "Ils reviennent lundi. Les révisions du génome, l’Armure et le pratique sans stress privé restent gratuits et illimités." },
  },
  diagnostic_result: {
    title: { en: "Your starting point is in. Want the full path to 7?", fr: "Votre point de départ est prêt. Le chemin complet vers le 7 ?" },
    sub: { en: "Unlimited scored practice on your weakest skill, re-planned after every attempt.", fr: "Pratique notée illimitée sur votre point faible, replanifiée après chaque essai." },
  },
  mock: {
    title: { en: "A Practice exam needs 2 scored tasks", fr: "Un examen blanc demande 2 tâches notées" },
    sub: { en: "The writing and speaking sections are scored like real attempts, and this week’s free ones are used. Listening and reading practice stays free and unlimited.", fr: "Les sections écrite et orale sont notées comme de vrais essais, et vos essais gratuits de la semaine sont utilisés. L’écoute et la lecture restent gratuites et illimitées." },
  },
  manual: {
    title: { en: "Choose your plan", fr: "Choisissez votre forfait" },
    sub: { en: "Same plan on web, iPhone and Android.", fr: "Le même forfait sur le web, iPhone et Android." },
  },
};

export function Paywall({ open, trigger, onClose, onUnlocked }: { open: boolean; trigger: PaywallTrigger; onClose: () => void; onUnlocked?: () => void }) {
  const { t, locale } = useI18n();
  const { refresh, profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [sel, setSel] = useState<ProductId>("exam_pack_12w");
  const [busy, setBusy] = useState<"buy" | "restore" | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      data.getPricing(currencyFor(profile?.country)).then(setProducts);
      setDone(null);
      setNote(null);
      data.track({ name: "paywall_viewed", props: { trigger } });
    }
  }, [open, trigger]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, busy, onClose]);

  async function buy() {
    setBusy("buy");
    const e = await data.checkout(sel, "web");
    await refresh();
    setBusy(null);
    setDone(e.tier === "exam_pack" ? t({ en: "Exam Pack", fr: "Forfait Examen" }) : "Sprint");
    data.track({ name: "purchase_completed", props: { tier: e.tier, source: e.source } });
  }
  async function restore() {
    setBusy("restore");
    const e = await data.restorePurchases();
    await refresh();
    setBusy(null);
    if (e.tier !== "free") setDone(e.tier === "exam_pack" ? t({ en: "Exam Pack", fr: "Forfait Examen" }) : "Sprint");
    else setNote(t({ en: "No active purchase found for this account.", fr: "Aucun achat actif trouvé pour ce compte." }));
  }

  const copy = COPY[trigger];
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && onClose()} className="fixed inset-0 z-[80] bg-ink-950/60 backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t(copy.title)}
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
            className="fixed inset-x-3 bottom-3 top-auto z-[81] mx-auto max-h-[92dvh] max-w-2xl overflow-y-auto rounded-[28px] bg-paper shadow-2xl sm:inset-x-6 sm:top-[6vh] sm:bottom-auto"
          >
            <div className="grain relative isolate overflow-hidden rounded-t-[28px] bg-ink-900 px-6 pb-7 pt-6 text-white sm:px-8">
              <div className="absolute -right-16 -top-20 h-60 w-60 rounded-full bg-gold/30 blur-3xl" />
              <div className="absolute -bottom-24 left-0 h-56 w-56 rounded-full bg-maple/30 blur-3xl" />
              <button onClick={onClose} disabled={!!busy} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/20" aria-label={t({ en: "Not now", fr: "Plus tard" })}>
                <X size={16} />
              </button>
              <div className="relative">
                <Crown className="text-gold" size={26} />
                <h2 className="mt-3 max-w-md text-[1.6rem] font-semibold leading-tight tracking-[-0.02em]">{done ? t({ en: `You’re on ${done}.`, fr: `Vous êtes sur ${done}.` }) : t(copy.title)}</h2>
                <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-white/65">{done ? t({ en: "Everything is unlocked on web, iPhone and Android.", fr: "Tout est débloqué sur le web, iPhone et Android." }) : t(copy.sub)}</p>
              </div>
            </div>

            {done ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 12 }} className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-mint to-teal text-white shadow-[0_20px_50px_-15px_rgba(52,211,153,0.9)]">
                  <Check size={38} strokeWidth={3} />
                </motion.span>
                <button
                  onClick={() => {
                    onUnlocked?.();
                    onClose();
                  }}
                  className="mt-8 rounded-xl bg-navy px-6 py-3 text-[14.5px] font-semibold text-white"
                >
                  {t({ en: "Keep going", fr: "Continuer" })}
                </button>
              </div>
            ) : (
              <div className="space-y-4 p-5 sm:p-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  {products.map((p) => {
                    const on = sel === p.id;
                    const best = p.id === "exam_pack_12w";
                    return (
                      <button
                        key={p.id}
                        onClick={() => setSel(p.id)}
                        aria-pressed={on}
                        className={cn("relative rounded-2xl border-2 bg-white p-5 text-left transition", on ? "border-navy shadow-[0_14px_34px_-18px_rgba(20,33,61,0.7)]" : "border-navy/[0.08] hover:border-navy/25")}
                      >
                        {best && <span className="absolute -top-2.5 right-4 rounded-full bg-gold px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-ink-900">{t({ en: "Best for exam season", fr: "Idéal avant l’examen" })}</span>}
                        <div className="flex items-baseline justify-between">
                          <span className="text-[15px] font-semibold text-navy">{t({ en: p.name_en, fr: p.name_fr })}</span>
                          <span className={cn("grid h-5 w-5 place-items-center rounded-full border-2", on ? "border-navy bg-navy" : "border-navy/20")}>{on && <Check size={11} className="text-white" strokeWidth={3} />}</span>
                        </div>
                        <div className="mt-2 font-display text-[2.2rem] leading-none text-navy">{formatPrice(p.price_cents, locale, p.currency)}</div>
                        <div className="text-[12.5px] text-slate-ink">{t({ en: p.period_en, fr: p.period_fr })}</div>
                        <ul className="mt-4 space-y-1.5">
                          {PLAN_FEATURES[p.id].map((f, i) => (
                            <li key={i} className="flex gap-2 text-[13px] text-navy">
                              <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" /> {t(f)}
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>
                <motion.button whileTap={{ scale: 0.98 }} onClick={buy} disabled={!!busy || !products.length} className="ring-conic flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-maple text-[15.5px] font-semibold text-white shadow-[0_16px_36px_-14px_rgba(200,16,46,0.8)] transition hover:bg-maple-400 disabled:opacity-60">
                  {busy === "buy" ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={17} />} {t({ en: "Continue to checkout", fr: "Passer au paiement" })}
                </motion.button>
                <p className="flex items-start gap-2 rounded-xl bg-gold/10 px-3.5 py-2.5 text-[12px] leading-relaxed text-navy">
                  <FlaskConical size={14} className="mt-0.5 shrink-0 text-amber-600" />
                  {t({
                    en: "Preview mode: no payment is taken and no card details are asked for. In the live app this opens Stripe Checkout (web) or the App Store / Google Play.",
                    fr: "Mode aperçu : aucun paiement n’est effectué et aucune carte n’est demandée. En production, cela ouvre Stripe Checkout (web) ou l’App Store / Google Play.",
                  })}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <button onClick={restore} disabled={!!busy} className="inline-flex items-center gap-1.5 text-slate-ink hover:text-navy">
                    {busy === "restore" ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} {t({ en: "Restore purchases", fr: "Restaurer les achats" })}
                  </button>
                  <button onClick={onClose} disabled={!!busy} className="font-medium text-navy hover:underline">
                    {t({ en: "Not now", fr: "Plus tard" })}
                  </button>
                </div>
                {note && <p className="text-[12.5px] text-slate-ink">{note}</p>}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
