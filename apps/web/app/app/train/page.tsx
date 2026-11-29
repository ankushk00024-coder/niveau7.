"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Lock, AudioLines, BookHeart, BookOpen, Dna, Ghost, Headphones, Mic, PenLine, Radar, Swords, Trophy, Users } from "lucide-react";
import { useI18n, type Bi } from "@/lib/i18n";
import { featureForPath, isFree } from "@/lib/billing/features";
import { useBilling } from "@/lib/billing/useBilling";

type Tile = { icon: typeof Mic; title: Bi; line: Bi; href: string; grad: string };

const SKILLS: Tile[] = [
  { icon: Mic, title: { en: "Speak", fr: "Parler" }, line: { en: "With an AI examiner", fr: "Avec un examinateur IA" }, href: "/app/speak", grad: "bg-maple" },
  { icon: PenLine, title: { en: "Write", fr: "Écrire" }, line: { en: "Get it corrected", fr: "Corrigé pour vous" }, href: "/app/write", grad: "bg-gold" },
  { icon: Headphones, title: { en: "Listen", fr: "Écouter" }, line: { en: "Real Canadian accents", fr: "Vrais accents canadiens" }, href: "/app/listen", grad: "bg-teal" },
  { icon: BookOpen, title: { en: "Read", fr: "Lire" }, line: { en: "Timed, at your level", fr: "Chronométré, à votre niveau" }, href: "/app/read", grad: "bg-navy-600" },
];

const MORE: Tile[] = [
  { icon: Trophy, title: { en: "Practice exam", fr: "Examen blanc" }, line: { en: "Full timed test", fr: "Test complet chronométré" }, href: "/app/mock", grad: "bg-ink-800" },
  { icon: Radar, title: { en: "Level test", fr: "Test de niveau" }, line: { en: "All 4 skills · 25 min", fr: "4 compétences · 25 min" }, href: "/app/diagnostic", grad: "bg-navy" },
  { icon: Dna, title: { en: "Repeat mistakes", fr: "Erreurs fréquentes" }, line: { en: "2-minute reviews", fr: "Révisions de 2 min" }, href: "/app/genome", grad: "bg-teal-400" },
  { icon: AudioLines, title: { en: "Pronunciation", fr: "Prononciation" }, line: { en: "Repeat after me", fr: "Répétez après moi" }, href: "/app/shadow", grad: "bg-teal-400" },
  { icon: Swords, title: { en: "Opinion practice", fr: "Défendre une opinion" }, line: { en: "Build a strong argument", fr: "Construire un bon argument" }, href: "/app/armour", grad: "bg-mint" },
  { icon: Ghost, title: { en: "Beat your score", fr: "Battre votre score" }, line: { en: "Redo a past task", fr: "Refaire une tâche" }, href: "/app/ghost", grad: "bg-teal-400" },
  { icon: BookHeart, title: { en: "Story mode", fr: "Mode histoire" }, line: { en: "Canada Life episodes", fr: "Épisodes Canada Life" }, href: "/app/story", grad: "bg-maple" },
  { icon: Users, title: { en: "Duels", fr: "Duels" }, line: { en: "Argue against others", fr: "Face à d’autres" }, href: "/app/duels", grad: "bg-gold" },
];

export default function TrainPage() {
  const { t } = useI18n();
  const { billing } = useBilling();
  // free learners see which tiles are Premium before they tap
  const premium = (href: string) => {
    const f = featureForPath(href);
    return !!billing && !billing.has_access && !!f && !isFree(f);
  };
  const Badge = () => (
    <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-ink-900 px-2 py-0.5 text-[11.5px] font-bold text-white" data-testid="premium-badge">
      <Lock size={11} aria-hidden /> Premium
    </span>
  );
  return (
    <div>
      <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Practice", fr: "Pratique" })}</h1>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SKILLS.map((x, i) => (
          <motion.div key={x.href} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -3 }}>
            <Link href={x.href} className="flex h-full items-center gap-3 rounded-[20px] border border-navy/[0.06] bg-white p-4 transition hover:border-navy/20">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${x.grad} text-white shadow-md`}>
                <x.icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-navy">{t(x.title)}</span>
                <span className="block truncate text-[12.5px] text-slate-ink">{t(x.line)}</span>
              </span>
              {premium(x.href) && <Badge />}
            </Link>
          </motion.div>
        ))}
      </div>

      <h2 className="mb-3 mt-8 text-[13px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "More", fr: "Plus" })}</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {MORE.map((x, i) => (
          <motion.div key={x.href} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.03 }}>
            <Link href={x.href} className="group flex items-center gap-3 rounded-2xl border border-navy/[0.06] bg-white px-4 py-3 transition hover:border-navy/20">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${x.grad} text-white`}>
                <x.icon size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-semibold text-navy">{t(x.title)}</span>
                <span className="block truncate text-[12.5px] text-slate-ink">{t(x.line)}</span>
              </span>
              {premium(x.href) ? <Badge /> : <ArrowRight size={15} className="shrink-0 text-slate-ink transition-transform group-hover:translate-x-0.5" />}
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
