"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useState } from "react";
import { ArrowLeft, BookOpen, Headphones, Loader2, Play } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { McqSkill } from "@/lib/types";

/** Gap Radar part: 8 adaptive questions, exam conditions (one listen, no feedback until the end). */
export function DiagnosticMcqIntro({ skill }: { skill: McqSkill }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const L = skill === "listening";

  async function start() {
    setBusy(true);
    await data.startDiagnostic();
    const s = await data.startMcqSet({ skill, mode: "exam", accent: "mix", speed: 1, noise: false, context: "diagnostic", timeLimitSec: null });
    router.push(`/app/sets/${s.id}`);
  }

  return (
    <div>
      <Link href="/app/diagnostic" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Gap Radar
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white sm:p-10">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/35 blur-3xl" />
        <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative max-w-xl">
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 150, damping: 13 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10">
            {L ? <Headphones className="text-aqua" size={26} /> : <BookOpen className="text-gold" size={26} />}
          </motion.div>
          <h1 className="mt-6 text-[2.2rem] font-semibold leading-[1.04] tracking-[-0.03em]">
            Gap Radar · <span className="font-display font-normal italic text-gold">{L ? t({ en: "listening", fr: "écoute" }) : t({ en: "reading", fr: "lecture" })}</span>
          </h1>
          <p className="mt-3 text-[15.5px] leading-relaxed text-white/65">
            {L
              ? t({ en: "8 short clips across Canadian accents, about 7 minutes. Each clip plays once — like the exam. The questions get harder or easier as you go.", fr: "8 courts extraits avec des accents canadiens, environ 7 minutes. Chaque extrait passe une fois — comme à l’examen. Les questions s’ajustent à votre niveau." })
              : t({ en: "8 questions on everyday and opinion texts, about 6 minutes. No dictionary. The questions adapt to your level after each answer.", fr: "8 questions sur des textes courants et d’opinion, environ 6 minutes. Sans dictionnaire. Les questions s’adaptent à votre niveau après chaque réponse." })}
          </p>
          <ul className="mt-5 space-y-1.5 text-[13.5px] text-white/60">
            <li>• {t({ en: "You’ll see your answers and the transcript at the end.", fr: "Vous verrez vos réponses et la transcription à la fin." })}</li>
            <li>• {t({ en: "It sets your starting point — not a grade.", fr: "C’est un point de départ — pas une note." })}</li>
          </ul>
          <button onClick={start} disabled={busy} className="ring-conic mt-8 inline-flex h-14 items-center gap-2 rounded-2xl bg-white px-7 text-[16px] font-semibold text-ink-900 disabled:opacity-60">
            {busy ? <Loader2 className="animate-spin" size={18} /> : <Play size={17} className="fill-current" />}
            {t({ en: "Start", fr: "Commencer" })}
          </button>
        </div>
      </section>
    </div>
  );
}
