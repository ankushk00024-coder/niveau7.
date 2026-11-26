"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { use, useEffect, useState } from "react";
import { ArrowLeft, BarChart3, HeartHandshake, Loader2, Mic } from "lucide-react";
import { data } from "@/lib/data";
import { Paywall } from "@/components/billing/Paywall";
import { useI18n } from "@/lib/i18n";
import { SPEAKING_BLUEPRINTS } from "@/lib/speaking/content";
import type { SpeakingSession } from "@/lib/types";
import { cn } from "@/lib/cn";

/** End of a private (no-score) or abandoned session. */
export default function SessionSummary({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [s, setS] = useState<SpeakingSession | null | undefined>(undefined);
  const [scoring, setScoring] = useState(false);
  const [paywall, setPaywall] = useState(false);
  useEffect(() => {
    data.getSpeakingSession(id).then(setS);
  }, [id]);

  if (s === undefined) return <div className="h-80 animate-pulse rounded-[28px] bg-white" />;
  if (!s) return <p className="text-navy">{t({ en: "Session not found.", fr: "Séance introuvable." })}</p>;
  const bp = SPEAKING_BLUEPRINTS.find((b) => b.id === s.blueprint_id);
  const learnerTurns = s.turns.filter((x) => x.speaker === "learner");

  async function scoreIt() {
    setScoring(true);
    try {
      const r = await data.completeSpeaking(id, { score: true });
      if (r.attempt) router.push(`/app/attempts/${r.attempt.id}`);
      else setScoring(false);
    } catch (e) {
      setScoring(false);
      if ((e as Error).message === "ENTITLEMENT_REQUIRED") setPaywall(true);
    }
  }

  return (
    <div className="space-y-5">
      <Paywall open={paywall} trigger="weekly_limit" onClose={() => setPaywall(false)} onUnlocked={scoreIt} />
      <Link href="/app/speak" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> AI examiner
      </Link>
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white sm:p-10">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-mint/30 blur-3xl" />
        <div className="relative">
          <motion.div initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-mint text-white">
            <HeartHandshake size={26} />
          </motion.div>
          <h1 className="mt-5 text-[2rem] font-semibold tracking-[-0.03em]">
            {learnerTurns.length
              ? t({ en: "Nice work. That counted.", fr: "Beau travail. Ça compte." })
              : t({ en: "No problem — come back any time.", fr: "Aucun souci — revenez quand vous voulez." })}
          </h1>
          <p className="mt-2 max-w-lg text-[15px] text-white/65">
            {learnerTurns.length
              ? t({ en: `You spoke ${learnerTurns.length} time${learnerTurns.length > 1 ? "s" : ""} with no score attached. This stays private.`, fr: `Vous avez pris la parole ${learnerTurns.length} fois, sans note. Cela reste privé.` })
              : t({ en: "Starting is the hardest part. Calm practice is gentler if you want to warm up.", fr: "Commencer, c’est le plus dur. Le pratique sans stress est plus doux pour vous échauffer." })}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {learnerTurns.length > 0 && (
              <button onClick={scoreIt} disabled={scoring} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-ink-900">
                {scoring ? <Loader2 size={16} className="animate-spin" /> : <BarChart3 size={16} />} {t({ en: "Score it anyway", fr: "Obtenir une note quand même" })}
              </button>
            )}
            <Link href={`/app/speak/${s.blueprint_id}?mode=confidence`} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-3 text-[14px] font-medium text-white">
              <Mic size={16} /> {t({ en: "Practise again", fr: "Recommencer" })}
            </Link>
          </div>
        </div>
      </motion.section>
      {s.turns.length > 1 && (
        <section className="rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
          <h2 className="text-[14px] font-semibold text-navy">
            {bp?.name} · {t({ en: "transcript", fr: "transcription" })}
          </h2>
          <div className="mt-4 flex flex-col gap-2.5">
            {s.turns.map((turn) => (
              <div key={turn.idx} className={cn("max-w-[85%] rounded-2xl px-4 py-2.5 text-[14.5px]", turn.speaker === "examiner" ? "self-start bg-light text-navy" : "self-end bg-navy text-white")}>
                {turn.text}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
