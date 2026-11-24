"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Check, Ear, Gauge, Headphones, Loader2, Lock, Play, Radio, Repeat, Waves } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ACCENT_LABEL, ACCENT_LADDER } from "@/lib/mcq/bank";
import { RecentSets } from "@/components/mcq/RecentSets";
import { Card, Seg } from "@/components/mcq/Controls";
import type { ListenAccent, McqMode, McqSet } from "@/lib/types";
import { cn } from "@/lib/cn";

type Rung = Awaited<ReturnType<typeof data.getListeningLadder>>[number];

export default function ListenPage() {
  return (
    <Suspense>
      <Listen />
    </Suspense>
  );
}

function Listen() {
  const { t } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const missionId = sp.get("mission");
  const [ladder, setLadder] = useState<Rung[] | null>(null);
  const [sets, setSets] = useState<McqSet[]>([]);
  const [accent, setAccent] = useState<ListenAccent | "mix">((sp.get("accent") as ListenAccent | "mix") ?? "qc");
  const [mode, setMode] = useState<McqMode>("practice");
  const [speed, setSpeed] = useState(1);
  const [noise, setNoise] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    Promise.all([data.getListeningLadder(), data.listMcqSets({ skill: "listening" })]).then(([l, s]) => {
      setLadder(l);
      setSets(s);
      if (!sp.get("accent")) {
        const cur = l.find((r) => r.unlocked && !r.mastered) ?? l.filter((r) => r.unlocked).pop();
        if (cur) setAccent(cur.accent);
      }
    });
  }, [sp]);

  async function start() {
    setStarting(true);
    try {
      const s = await data.startMcqSet({ skill: "listening", mode, accent, speed, noise, context: "practice", missionId });
      router.push(`/app/sets/${s.id}`);
    } catch {
      setStarting(false);
    }
  }

  const rung = (a: ListenAccent | "mix") => ladder?.find((r) => r.accent === a);
  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Train", fr: "Pratique" })}
      </Link>

      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/45 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-16 h-72 w-72 rounded-full bg-aqua/20 blur-3xl" aria-hidden />
        <div className="relative grid gap-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 14 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-teal to-aqua">
              <Headphones size={26} />
            </motion.div>
            <h1 className="mt-5 text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              Canada Ear. <span className="font-display font-normal italic text-aqua">{t({ en: "Every accent you’ll meet.", fr: "Tous les accents que vous rencontrerez." })}</span>
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
              {t({
                en: "Climb the accent ladder from Québec to Acadie to West Africa, then a mix. Each set adapts to your level after every answer.",
                fr: "Montez l’échelle des accents : Québec, Acadie, Afrique de l’Ouest, puis un mélange. Chaque série s’adapte à votre niveau après chaque réponse.",
              })}
            </p>
          </div>
          {/* accent ladder */}
          <div className="relative flex flex-col-reverse gap-2.5">
            {ACCENT_LADDER.map((r, i) => {
              const st = rung(r.accent);
              const locked = st ? !st.unlocked : i > 0;
              const pct = st && st.answered ? Math.round((st.correct / st.answered) * 100) : null;
              const on = accent === r.accent;
              return (
                <motion.button
                  key={r.accent}
                  type="button"
                  disabled={locked}
                  onClick={() => setAccent(r.accent)}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  style={{ marginLeft: `${i * 6}%` }}
                  className={cn("group flex items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition", on ? "bg-white text-ink-900 ring-white" : locked ? "bg-white/[0.03] text-white/40 ring-white/10" : "bg-white/[0.07] text-white ring-white/15 hover:bg-white/[0.12]")}
                  aria-pressed={on}
                >
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl font-mono text-[11px] font-bold", on ? "bg-ink-900 text-aqua" : "bg-white/10")}>{st?.mastered ? <Check size={16} strokeWidth={3} /> : locked ? <Lock size={14} /> : r.flag}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-semibold">{t(r)}</span>
                    <span className={cn("block text-[12px]", on ? "text-ink-900/60" : "text-white/50")}>
                      {locked ? t({ en: "Unlocks at 70% on the rung below", fr: "Débloqué à 70 % sur l’échelon inférieur" }) : st?.mastered ? t({ en: `Mastered · ${pct}%`, fr: `Maîtrisé · ${pct} %` }) : pct != null ? t({ en: `${pct}% over ${st!.answered} answers`, fr: `${pct} % sur ${st!.answered} réponses` }) : t({ en: "Not started", fr: "Pas commencé" })}
                    </span>
                  </span>
                  {pct != null && !locked && (
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-current/10">
                      <motion.span className="block h-full rounded-full bg-gradient-to-r from-teal to-mint" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9 }} />
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card title={t({ en: "Mode", fr: "Mode" })} icon={<Radio size={16} />}>
          <Seg
            value={mode}
            onChange={(v) => setMode(v as McqMode)}
            options={[
              ["practice", t({ en: "Practice", fr: "Pratique" }), t({ en: "Replay, feedback, transcript", fr: "Réécoute, correction, transcription" })],
              ["exam", t({ en: "Exam", fr: "Examen" }), t({ en: "Each clip plays once", fr: "Une seule écoute" })],
            ]}
          />
        </Card>
        <Card title={t({ en: "Speed", fr: "Vitesse" })} icon={<Gauge size={16} />}>
          <Seg
            value={String(speed)}
            onChange={(v) => setSpeed(Number(v))}
            options={[
              ["0.9", "0.9×", t({ en: "Easier", fr: "Plus facile" })],
              ["1", "1.0×", t({ en: "Exam pace", fr: "Rythme réel" })],
              ["1.1", "1.1×", t({ en: "Stretch", fr: "Défi" })],
            ]}
          />
        </Card>
        <Card title={t({ en: "Background", fr: "Fond sonore" })} icon={<Waves size={16} />}>
          <button type="button" onClick={() => setNoise(!noise)} aria-pressed={noise} className={cn("flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition", noise ? "border-teal bg-teal/5" : "border-navy/[0.08] hover:border-navy/20")}>
            <span>
              <span className="block text-[14px] font-semibold text-navy">{t({ en: "Café noise", fr: "Bruit de café" })}</span>
              <span className="block text-[12px] text-slate-ink">{t({ en: "Real life is never silent", fr: "La vraie vie n’est jamais silencieuse" })}</span>
            </span>
            <span className={cn("relative h-6 w-11 rounded-full transition", noise ? "bg-teal" : "bg-navy/15")}>
              <motion.span layout className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", noise ? "right-0.5" : "left-0.5")} />
            </span>
          </button>
        </Card>
      </section>

      <motion.button
        onClick={start}
        disabled={starting || !ladder}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        className="ring-conic flex h-16 w-full items-center justify-center gap-3 rounded-[22px] bg-ink-900 text-[17px] font-semibold text-white shadow-[0_20px_50px_-20px_rgba(42,111,151,0.9)] disabled:opacity-60"
      >
        {starting ? <Loader2 className="animate-spin" /> : <Play size={18} className="fill-current" />}
        {t({ en: `Start a 10-question set · ${t(ACCENT_LABEL[accent])}`, fr: `Lancer une série de 10 questions · ${t(ACCENT_LABEL[accent])}` })}
      </motion.button>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <RecentSets sets={sets} />
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 text-[13px] leading-relaxed text-slate-ink sm:p-6">
          <h3 className="flex items-center gap-2 font-semibold text-navy">
            <Ear size={16} className="text-teal" /> {t({ en: "How it works", fr: "Comment ça marche" })}
          </h3>
          <ul className="mt-3 space-y-2">
            <li className="flex gap-2"><Repeat size={14} className="mt-0.5 shrink-0 text-teal" />{t({ en: "After each answer, we pick the next clip closest to your level (adaptive IRT).", fr: "Après chaque réponse, nous choisissons l’extrait le plus proche de votre niveau (IRT adaptative)." })}</li>
            <li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-teal" />{t({ en: "The transcript appears only after you answer — tap dotted words for a translation.", fr: "La transcription n’apparaît qu’après votre réponse — touchez les mots pointillés pour la traduction." })}</li>
            <li className="flex gap-2"><Headphones size={14} className="mt-0.5 shrink-0 text-teal" />{t({ en: "Preview audio uses your device’s French voices; accent-matched recordings arrive with the speech provider.", fr: "L’aperçu utilise les voix françaises de l’appareil ; les enregistrements par accent arrivent avec le fournisseur vocal." })}</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
