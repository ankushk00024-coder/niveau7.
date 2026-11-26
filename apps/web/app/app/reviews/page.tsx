"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarClock, Check, GraduationCap, Info, Loader2, Mic, PenLine, ShieldCheck, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { formatPrice } from "@/components/billing/Paywall";
import { EXAM_NAME, REVIEW_STATUS_STYLE, reviewStatusLabel, Toggle } from "@/components/trust/bits";
import type { HumanReview, Mock, TrustSettings } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function ReviewsPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [mine, setMine] = useState<HumanReview[] | null>(null);
  const [mocks, setMocks] = useState<Mock[]>([]);
  const [settings, setSettings] = useState<TrustSettings | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [gold, setGold] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([data.listMyReviews(), data.listReviewableMocks(), data.getTrustSettings()]).then(([r, m, s]) => {
      setMine(r);
      setMocks(m);
      setSettings(s);
      setPick(m[0]?.id ?? null);
    });
  }, []);

  async function book() {
    if (!pick) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await data.bookHumanReview(pick, gold);
      router.push(`/app/reviews/${r.id}`);
    } catch (e) {
      setErr((e as Error).message === "UNAVAILABLE" ? t({ en: "Human reviews are paused right now.", fr: "Les corrections humaines sont en pause." }) : t({ en: "Couldn’t book this review — try again.", fr: "Réservation impossible — réessayez." }));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -left-16 -top-24 h-80 w-80 rounded-full bg-teal/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-maple/25 blur-3xl" aria-hidden />
        <div className="relative max-w-2xl">
          <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-teal to-aqua">
            <GraduationCap size={26} />
          </motion.div>
          <h1 className="mt-5 text-[2.2rem] font-semibold leading-[1.04] tracking-[-0.03em]">
            {t({ en: "A certified examiner,", fr: "Un examinateur certifié," })} <span className="font-display font-normal italic text-aqua">{t({ en: "beside the AI.", fr: "à côté de l’IA." })}</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/65">{t({ en: "Book a human review of a practice exam. A certified TEF/TCF examiner marks your writing and speaking blind — without seeing our score — and leaves comments. You see both side by side.", fr: "Réservez une correction humaine d’un examen blanc. Un examinateur TEF/TCF certifié note votre écrit et votre oral à l’aveugle — sans voir notre score — et laisse des commentaires. Vous voyez les deux côte à côte." })}</p>
          {settings && (
            <div className="mt-5 flex flex-wrap gap-2 text-[13px]">
              <span className="rounded-full bg-white/10 px-3 py-1.5">{formatPrice(settings.review_price_cents, locale)} {t({ en: "per mock", fr: "par examen blanc" })}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                <CalendarClock size={13} /> {t({ en: `Back within ${settings.review_turnaround_days} days`, fr: `Retour sous ${settings.review_turnaround_days} jours` })}
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6" data-testid="book-review">
          <h2 className="font-semibold text-navy">{t({ en: "Book a review", fr: "Réserver une correction" })}</h2>
          {!mine ? (
            <div className="mt-4 h-32 animate-pulse rounded-2xl bg-light" />
          ) : !settings?.reviews_enabled ? (
            <p className="mt-3 text-[14px] text-slate-ink">{t({ en: "Human reviews are paused right now.", fr: "Les corrections humaines sont en pause pour le moment." })}</p>
          ) : mocks.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-light/70 px-5 py-6 text-center">
              <Trophy className="mx-auto text-gold" />
              <p className="mt-2 text-[14px] text-navy">{t({ en: "Finish a practice exam with writing and speaking first.", fr: "Terminez d’abord un examen blanc avec écrit et oral." })}</p>
              <Link href="/app/mock" className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-teal">
                {t({ en: "Go to Practice exams", fr: "Aller aux examens blancs" })} <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-4 space-y-2" role="radiogroup" aria-label="mock">
                {mocks.map((m) => (
                  <button key={m.id} role="radio" aria-checked={pick === m.id} onClick={() => setPick(m.id)} className={cn("flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition", pick === m.id ? "border-navy bg-navy/[0.03]" : "border-navy/[0.08] hover:border-navy/25")}>
                    <span className={cn("grid h-5 w-5 place-items-center rounded-full border-2", pick === m.id ? "border-navy bg-navy text-white" : "border-navy/20")}>{pick === m.id && <Check size={11} strokeWidth={3} />}</span>
                    <span className="flex-1">
                      <span className="block text-[14px] font-semibold text-navy">
                        {EXAM_NAME[m.exam]} · {t({ en: "Practice exam", fr: "Examen blanc" })}
                      </span>
                      <span className="block text-[12.5px] text-slate-ink">{formatDate(m.finished_at!, locale)}</span>
                    </span>
                    <span className="flex gap-1">
                      {m.sections.some((s) => s.skill === "writing" && s.ref_id) && <PenLine size={15} className="text-[#b98a12]" />}
                      {m.sections.some((s) => s.skill === "speaking" && s.ref_id) && <Mic size={15} className="text-maple" />}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <Toggle on={gold} onChange={setGold} label={t({ en: "Add my answers to the gold set", fr: "Ajouter mes réponses au jeu de référence" })} hint={t({ en: "Anonymised. Helps us check the AI against real examiners.", fr: "Anonymisé. Nous aide à comparer l’IA aux vrais examinateurs." })} testId="consent-gold" />
              </div>
              {err && <p className="mt-3 text-[13px] text-maple">{err}</p>}
              <button onClick={book} disabled={!pick || busy} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-navy text-[15px] font-semibold text-white disabled:opacity-35 sm:w-auto sm:px-6" data-testid="book-button">
                {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} {t({ en: "Book for", fr: "Réserver pour" })} {settings && formatPrice(settings.review_price_cents, locale)}
              </button>
              <p className="mt-2 flex items-start gap-1.5 text-[12px] text-slate-ink">
                <Info size={13} className="mt-0.5 shrink-0" /> {t({ en: "Preview checkout: no payment is taken and no card details are collected.", fr: "Paiement en aperçu : aucun montant n’est prélevé et aucune carte n’est demandée." })}
              </p>
            </>
          )}
        </section>

        <section className="h-fit rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h2 className="font-semibold text-navy">{t({ en: "Your reviews", fr: "Vos corrections" })}</h2>
          <div className="mt-3 space-y-2">
            <AnimatePresence>
              {mine?.length === 0 && <p className="text-[13.5px] text-slate-ink">{t({ en: "None yet.", fr: "Aucune pour l’instant." })}</p>}
              {mine?.map((r, i) => (
                <motion.div key={r.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Link href={`/app/reviews/${r.id}`} className="flex items-center justify-between rounded-2xl bg-light/60 px-4 py-3 text-[13.5px] text-navy hover:bg-light">
                    <span>
                      <span className="block font-medium">{EXAM_NAME[r.exam]}</span>
                      <span className="block text-[12px] text-slate-ink">{formatDate(r.created_at, locale)}</span>
                    </span>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", REVIEW_STATUS_STYLE[r.status])}>{reviewStatusLabel(r.status, t)}</span>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}

