"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { use, useEffect, useState } from "react";
import { ArrowLeft, CloudOff, Radar } from "lucide-react";
import { ScoringPipeline } from "@/components/writing/ScoringPipeline";
import { ResultView } from "@/components/writing/ResultView";
import { SpeakingResultView } from "@/components/speaking/SpeakingResultView";
import { Paywall } from "@/components/billing/Paywall";
import { useAuth } from "@/lib/auth";
import { Crown } from "lucide-react";
import { data } from "@/lib/data";
import { useAttempt } from "@/lib/useAttempt";
import { useActiveGoal } from "@/lib/useGoal";
import { useI18n } from "@/lib/i18n";
import type { TaskBlueprint } from "@/lib/types";

export default function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const attempt = useAttempt(id);
  const { goal } = useActiveGoal();
  const [bp, setBp] = useState<TaskBlueprint | null>(null);
  const [paywall, setPaywall] = useState(false);
  const { entitlement } = useAuth();

  useEffect(() => {
    if (attempt?.blueprint_id && attempt.skill === "writing") data.listBlueprints("writing").then((l) => setBp(l.find((b) => b.id === attempt.blueprint_id) ?? null));
  }, [attempt?.blueprint_id]);

  if (attempt === undefined) return <div className="h-[420px] animate-pulse rounded-[28px] bg-white" />;
  if (attempt === null)
    return (
      <div className="rounded-[24px] border border-navy/[0.07] bg-white p-10 text-center">
        <p className="text-navy">{t({ en: "We couldn’t find that text.", fr: "Texte introuvable." })}</p>
        <Link href="/app/train" className="mt-4 inline-block text-[14px] font-medium text-teal hover:underline">
          {t({ en: "Back to Train", fr: "Retour à Pratique" })}
        </Link>
      </div>
    );

  const pending = attempt.status === "queued" || attempt.status === "processing" || attempt.status === "draft";
  const speaking = attempt.skill === "speaking";
  const target = goal?.target_nclc?.[attempt.skill] ?? 7;
  const back = speaking ? { href: "/app/speak/exam", label: "AI examiner" } : { href: "/app/write", label: "Writing feedback" };

  return (
    <div>
      <Link href={back.href} className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {back.label}
      </Link>
      <Paywall open={paywall} trigger="diagnostic_result" onClose={() => setPaywall(false)} />
      <AnimatePresence mode="wait">
        {pending ? (
          <motion.div key="p" exit={{ opacity: 0, scale: 0.98, filter: "blur(8px)" }} transition={{ duration: 0.4 }}>
            <ScoringPipeline createdAt={attempt.created_at} text={attempt.response_text} kind={speaking ? "speaking" : "writing"} />
          </motion.div>
        ) : attempt.status === "failed" ? (
          <motion.div key="f" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[28px] border border-navy/[0.07] bg-white p-10 text-center">
            <CloudOff className="mx-auto text-slate-ink" size={32} />
            <h2 className="mt-4 text-xl font-semibold text-navy">{t({ en: "Your answer is saved; we’ll score it shortly.", fr: "Votre réponse est enregistrée ; nous la noterons bientôt." })}</h2>
            <p className="mt-2 text-[14px] text-slate-ink">{t({ en: "Scoring is temporarily unavailable. You don’t need to do anything.", fr: "La notation est momentanément indisponible. Vous n’avez rien à faire." })}</p>
          </motion.div>
        ) : (
          <motion.div key="r" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            {attempt.context === "diagnostic" && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-gold/25 px-5 py-4">
                <span className="flex items-center gap-2.5 text-[14.5px] font-medium text-navy">
                  <Radar size={18} className="text-amber-600" />
                  {speaking
                    ? t({ en: "Level test · speaking done — your Level meter has another bar.", fr: "Test de niveau · oral terminé — votre jauge a une barre de plus." })
                    : t({ en: "Level test · writing done — your Level meter just lit up.", fr: "Test de niveau · écrit terminé — votre jauge vient de s’allumer." })}
                </span>
                <span className="text-[12.5px] text-slate-ink">{t({ en: "Listening and reading parts come next.", fr: "L’écoute et la lecture suivront." })}</span>
              </motion.div>
            )}
            {speaking ? <SpeakingResultView attempt={attempt} target={target} /> : <ResultView attempt={attempt} blueprint={bp} target={target} />}
            {attempt.context === "diagnostic" && (entitlement?.tier ?? "free") === "free" && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="mt-5 flex flex-col justify-between gap-4 rounded-[24px] border border-gold/40 bg-gold/15 p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold text-ink-900">
                    <Crown size={20} />
                  </span>
                  <div>
                    <div className="font-semibold text-navy">{t({ en: "Want the full path to 7?", fr: "Le chemin complet vers le 7 ?" })}</div>
                    <p className="text-[13.5px] text-slate-ink">{t({ en: "Writing practice stays free. Premium ($29 a month) opens speaking and every other feature without limits; Pro ($59) adds full mock tests and PDF packs.", fr: "L’écrit reste gratuit. Premium (29 $ par mois) ouvre l’oral et toutes les autres fonctions sans limite ; Pro (59 $) ajoute les examens blancs complets et les recueils PDF." })}</p>
                  </div>
                </div>
                <button onClick={() => setPaywall(true)} className="shrink-0 rounded-xl bg-navy px-4 py-2.5 text-[13.5px] font-semibold text-white">
                  {t({ en: "See plans", fr: "Voir les forfaits" })}
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
