"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Clock, Eye, Loader2, Play, Search, Timer, Zap } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { RecentSets } from "@/components/mcq/RecentSets";
import { Card, Seg } from "@/components/mcq/Controls";
import type { McqMode, McqSet } from "@/lib/types";

export default function ReadPage() {
  return (
    <Suspense>
      <Read />
    </Suspense>
  );
}

function Read() {
  const { t } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const missionId = sp.get("mission");
  const [mode, setMode] = useState<McqMode>(sp.get("timed") === "1" ? "exam" : "practice");
  const [sets, setSets] = useState<McqSet[] | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    data.listMcqSets({ skill: "reading" }).then(setSets);
  }, []);

  const done = (sets ?? []).filter((s) => s.result && s.result.total > 0);
  const lastWpm = done.find((s) => s.result!.wpm)?.result!.wpm ?? null;
  const avgSec = done.length ? Math.round(done.slice(0, 5).reduce((a, s) => a + s.result!.avg_ms, 0) / Math.min(5, done.length) / 1000) : null;

  async function start() {
    setStarting(true);
    try {
      const s = await data.startMcqSet({ skill: "reading", mode, context: "practice", missionId });
      router.push(`/app/sets/${s.id}`);
    } catch {
      setStarting(false);
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Train", fr: "Pratique" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-navy-600/80 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-16 h-72 w-72 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <motion.div initial={{ rotate: -20, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-navy-600 to-teal-400">
              <BookOpen size={26} />
            </motion.div>
            <h1 className="mt-5 text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              Reading Speed Lab. <span className="font-display font-normal italic text-gold">{t({ en: "Read like the clock is real.", fr: "Lisez comme si le chrono était réel." })}</span>
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
              {t({ en: "Notices, emails, articles and opinion pieces from level 4 to 10. We time every question and coach your skimming and inference.", fr: "Avis, courriels, articles et textes d’opinion du niveau 4 au 10. Chaque question est chronométrée, et nous vous coachons sur le survol et l’inférence." })}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {[
              { icon: Zap, v: lastWpm != null ? `${lastWpm}` : "—", l: t({ en: "words/min (last)", fr: "mots/min (dernier)" }) },
              { icon: Clock, v: avgSec != null ? `${avgSec}s` : "—", l: t({ en: "per question", fr: "par question" }) },
              { icon: BookOpen, v: `${done.length}`, l: t({ en: "sets done", fr: "séries faites" }) },
            ].map((x, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.07 }} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                <x.icon size={16} className="text-gold" />
                <div className="mt-3 font-display text-3xl leading-none">{x.v}</div>
                <div className="mt-1 text-[11px] text-white/55">{x.l}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <Card title={t({ en: "Mode", fr: "Mode" })} icon={<Timer size={16} />}>
          <Seg
            value={mode}
            onChange={(v) => setMode(v as McqMode)}
            options={[
              ["practice", t({ en: "Practice", fr: "Pratique" }), t({ en: "Feedback after each question", fr: "Correction après chaque question" })],
              ["exam", t({ en: "Timed", fr: "Chronométré" }), t({ en: "15 min for 10 questions", fr: "15 min pour 10 questions" })],
            ]}
          />
        </Card>
        <Card title={t({ en: "Strategy of the day", fr: "Stratégie du jour" })} icon={<Search size={16} />}>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl bg-light/70 p-3 text-[13px] text-navy">
              <div className="flex items-center gap-1.5 font-semibold">
                <Eye size={14} className="text-teal" /> {t({ en: "Skim first", fr: "Survolez d’abord" })}
              </div>
              <p className="mt-1 text-slate-ink">{t({ en: "Title, first line, last line — then the question.", fr: "Titre, première et dernière ligne — puis la question." })}</p>
            </div>
            <div className="rounded-2xl bg-light/70 p-3 text-[13px] text-navy">
              <div className="flex items-center gap-1.5 font-semibold">
                <Search size={14} className="text-teal" /> {t({ en: "Infer, don’t match", fr: "Inférez, ne copiez pas" })}
              </div>
              <p className="mt-1 text-slate-ink">{t({ en: "Right answers paraphrase; traps copy words.", fr: "Les bonnes réponses reformulent ; les pièges copient." })}</p>
            </div>
          </div>
        </Card>
      </section>

      <motion.button onClick={start} disabled={starting || !sets} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} className="ring-conic flex h-16 w-full items-center justify-center gap-3 rounded-[22px] bg-ink-900 text-[17px] font-semibold text-white shadow-[0_20px_50px_-20px_rgba(20,33,61,0.9)] disabled:opacity-60">
        {starting ? <Loader2 className="animate-spin" /> : <Play size={18} className="fill-current" />}
        {mode === "exam" ? t({ en: "Start a timed set", fr: "Lancer une série chronométrée" }) : t({ en: "Start a 10-question set", fr: "Lancer une série de 10 questions" })}
      </motion.button>

      <RecentSets sets={sets ?? []} />
    </div>
  );
}
