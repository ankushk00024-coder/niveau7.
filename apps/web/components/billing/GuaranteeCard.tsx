"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, Circle, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n, type Bi } from "@/lib/i18n";
import type { GuaranteeKey } from "@/lib/billing/guarantee";
import { cn } from "@/lib/cn";

const LABEL: Record<GuaranteeKey, Bi & { href: string }> = {
  plan: { en: "Exam Pack (12 weeks)", fr: "Forfait Examen (12 semaines)", href: "/app/billing" },
  plan_completion: { en: "Complete at least 80% of your plan’s missions", fr: "Terminer au moins 80 % des missions du plan", href: "/app/plan" },
  mocks: { en: "Finish at least 2 Practice exams", fr: "Terminer au moins 2 examens blancs", href: "/app/mock" },
  official_result: { en: "Upload an official result below your target (verified)", fr: "Téléverser un résultat officiel sous votre cible (vérifié)", href: "/app/results/new" },
};

/** PRD M10 pass guarantee: progress on each condition, then a one-tap free extension. */
export function GuaranteeCard({ onClaimed }: { onClaimed?: () => void }) {
  const { t } = useI18n();
  const [g, setG] = useState<Awaited<ReturnType<typeof data.getGuarantee>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(false);
  useEffect(() => {
    data.getGuarantee().then(setG);
  }, []);
  if (!g) return <div className="h-40 animate-pulse rounded-[24px] bg-white" />;
  return (
    <section className="relative overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="guarantee">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-mint/15 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-lg">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-navy">
            <ShieldCheck size={19} className="text-emerald-600" /> {t({ en: "Pass guarantee", fr: "Garantie de réussite" })}
          </h2>
          <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: `Do the work and still miss your target? We add ${g.extension_weeks} free weeks. No forms, no arguments.`, fr: `Vous faites le travail et ratez quand même votre cible ? Nous ajoutons ${g.extension_weeks} semaines gratuites. Sans formulaire, sans discussion.` })}</p>
        </div>
        <div className="relative h-16 w-16 shrink-0">
          <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
            <circle cx="32" cy="32" r="27" fill="none" stroke="rgba(20,33,61,0.08)" strokeWidth="6" />
            <motion.circle cx="32" cy="32" r="27" fill="none" stroke="#34d399" strokeWidth="6" strokeLinecap="round" strokeDasharray={170} initial={{ strokeDashoffset: 170 }} animate={{ strokeDashoffset: 170 * (1 - g.progress) }} transition={{ duration: 1 }} />
          </svg>
          <span className="absolute inset-0 grid place-items-center font-mono text-[13px] font-semibold text-navy">{g.conditions.filter((c) => c.ok).length}/4</span>
        </div>
      </div>
      <ul className="relative mt-4 grid gap-2 sm:grid-cols-2">
        {g.conditions.map((c, i) => (
          <motion.li key={c.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}>
            <Link href={LABEL[c.key].href} className={cn("flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-[13px] transition", c.ok ? "bg-mint/10" : "bg-light/70 hover:bg-light")}>
              <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", c.ok ? "bg-mint text-white" : "text-slate-ink")}>{c.ok ? <Check size={12} strokeWidth={3} /> : <Circle size={14} />}</span>
              <span>
                <span className="block font-medium text-navy">{t(LABEL[c.key])}</span>
                <span className="text-[11.5px] text-slate-ink">
                  {t({ en: "now", fr: "actuel" })}: {c.key === "plan" ? (c.value === "exam_pack" ? "Exam Pack" : c.value) : c.value}
                </span>
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
      <AnimatePresence mode="wait">
        {claimed || g.claimed ? (
          <motion.p key="c" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="relative mt-4 flex items-center gap-2 rounded-2xl bg-mint/10 px-4 py-3 text-[14px] font-medium text-emerald-800" data-testid="guarantee-claimed">
            <Sparkles size={16} /> {t({ en: `Extension applied — ${g.extension_weeks} more weeks. Let’s get that seven.`, fr: `Prolongation appliquée — ${g.extension_weeks} semaines de plus. Allons chercher ce sept.` })}
          </motion.p>
        ) : g.claimable ? (
          <motion.button
            key="b"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={async () => {
              setBusy(true);
              await data.claimGuarantee();
              setClaimed(true);
              setBusy(false);
              onClaimed?.();
            }}
            disabled={busy}
            className="ring-conic relative mt-4 inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-6 text-[15px] font-semibold text-white"
            data-testid="claim-guarantee"
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} {t({ en: `Claim ${g.extension_weeks} free weeks`, fr: `Obtenir ${g.extension_weeks} semaines gratuites` })}
          </motion.button>
        ) : (
          <p key="n" className="relative mt-3 text-[12px] text-slate-ink">
            {t({ en: "The guarantee unlocks once all four are ticked.", fr: "La garantie se débloque quand les quatre sont cochées." })}
          </p>
        )}
      </AnimatePresence>
    </section>
  );
}
