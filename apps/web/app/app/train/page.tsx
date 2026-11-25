"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AudioLines, BookHeart, BookOpen, Swords as SwordsIcon, Dna, Ghost, Headphones, Mic, PenLine, Radar, Swords, Trophy } from "lucide-react";
import { ModuleBadge } from "@/components/ui/Coming";
import { useI18n } from "@/lib/i18n";
import { SpotlightCard } from "@/components/fx/Spotlight";

export default function TrainPage() {
  const { t } = useI18n();
  const tiles = [
    { icon: Mic, title: t({ en: "Speak", fr: "Parler" }), sub: "Examiner Twin", body: t({ en: "TEF A/B, TCF T1–T3 with a live AI examiner.", fr: "TEF A/B, TCF T1–T3 avec un examinateur IA." }), m: "", href: "/app/speak", grad: "from-maple to-maple-400", glow: "rgba(255,68,88,0.25)" },
    { icon: PenLine, title: t({ en: "Write", fr: "Écrire" }), sub: "Writing X-Ray", body: t({ en: "Three graders, one Top Fix, a minimal rewrite.", fr: "Trois correcteurs, une correction clé, une réécriture minimale." }), m: "", href: "/app/write", grad: "from-gold to-[#f59e0b]", glow: "rgba(246,196,83,0.25)" },
    { icon: Headphones, title: t({ en: "Listen", fr: "Écouter" }), sub: "Canada Ear", body: t({ en: "Accent ladder: Québec → Acadie → Afrique de l’Ouest.", fr: "Échelle d’accents : Québec → Acadie → Afrique de l’Ouest." }), m: "", href: "/app/listen", grad: "from-teal to-aqua", glow: "rgba(95,212,244,0.25)" },
    { icon: BookOpen, title: t({ en: "Read", fr: "Lire" }), sub: "Reading Speed Lab", body: t({ en: "Timed passages that adapt to your level.", fr: "Des textes chronométrés adaptés à votre niveau." }), m: "", href: "/app/read", grad: "from-navy-600 to-teal-400", glow: "rgba(63,156,207,0.25)" },
    { icon: BookHeart, title: "Canada Life", sub: t({ en: "Story mode", fr: "Mode histoire" }), body: t({ en: "Moncton, Montréal, Ottawa, Sudbury — a story with real exam tasks inside.", fr: "Moncton, Montréal, Ottawa, Sudbury — une histoire avec de vraies tâches d’examen." }), m: "", href: "/app/story", grad: "from-maple to-gold", glow: "rgba(246,196,83,0.25)" },
    { icon: SwordsIcon, title: t({ en: "Duels", fr: "Duels" }), sub: "Examiner Duels", body: t({ en: "Same prompt, same league: argue out loud, judge others, climb the season table.", fr: "Même sujet, même ligue : argumentez à l’oral, jugez les autres, grimpez au classement." }), m: "", href: "/app/duels", grad: "from-gold to-maple", glow: "rgba(246,196,83,0.25)" },
    { icon: AudioLines, title: t({ en: "Shadow", fr: "Répéter" }), sub: "Shadow Studio", body: t({ en: "Nasal vowels, the French R, liaison, u vs ou — record, compare, retry.", fr: "Voyelles nasales, R français, liaison, u ou ou — enregistrez, comparez, réessayez." }), m: "", href: "/app/shadow", grad: "from-[#9b8cff] to-maple-400", glow: "rgba(155,140,255,0.25)" },
    { icon: Dna, title: t({ en: "Genome", fr: "Génome" }), sub: "Error Genome", body: t({ en: "Your recurring errors, reviewed at the right moment.", fr: "Vos erreurs récurrentes, revues au bon moment." }), m: "", href: "/app/genome", grad: "from-[#9b8cff] to-[#c4b5fd]", glow: "rgba(155,140,255,0.25)" },
    { icon: Trophy, title: t({ en: "Mock", fr: "Examen blanc" }), sub: "Boss Mocks", body: t({ en: "The full timed exam — then a debrief that starts with your best moment.", fr: "L’examen complet chronométré — puis un bilan qui commence par votre meilleur moment." }), m: "", href: "/app/mock", grad: "from-ink-800 to-maple", glow: "rgba(200,16,46,0.22)" },
    { icon: Ghost, title: t({ en: "Ghost Run", fr: "Course fantôme" }), sub: "Ghost Run", body: t({ en: "Redo a past task and race the person you were.", fr: "Refaites une tâche et battez votre ancien vous." }), m: "", href: "/app/ghost", grad: "from-[#9b8cff] to-teal", glow: "rgba(155,140,255,0.25)" },
    { icon: Radar, title: t({ en: "Gap Radar", fr: "Radar d’écart" }), sub: "Diagnostic", body: t({ en: "All four skills measured in about 25 minutes.", fr: "Les quatre compétences mesurées en 25 minutes environ." }), m: "", href: "/app/diagnostic", grad: "from-navy to-aqua", glow: "rgba(95,212,244,0.22)" },
    { icon: Swords, title: t({ en: "Armour", fr: "Armure" }), sub: "Argument Armour", body: t({ en: "Claim, reason, example, concession, rebuttal.", fr: "Thèse, raison, exemple, concession, réfutation." }), m: "", href: "/app/armour", grad: "from-mint to-teal", glow: "rgba(52,211,153,0.25)" },
  ];
  return (
    <div>
      <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Train", fr: "Pratique" })}</h1>
      <p className="mt-1 text-slate-ink">{t({ en: "Every activity scores you against the real exam formats.", fr: "Chaque activité vous évalue selon les vrais formats d’examen." })}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((x, i) => (
          <motion.div key={x.sub} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -4 }}>
            <MaybeLink href={(x as { href?: string }).href}>
            <SpotlightCard color={x.glow} className="h-full rounded-[24px] border border-navy/[0.06] bg-white">
              <div className="relative p-6">
                <div className="flex items-start justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${x.grad} text-white shadow-lg`}>
                    <x.icon size={22} />
                  </span>
                  {x.m ? <ModuleBadge m={x.m} /> : <span className="rounded-full bg-mint/15 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-emerald-700">{t({ en: "Open", fr: "Ouvert" })}</span>}
                </div>
                <div className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-ink">{x.sub}</div>
                <div className="mt-1 text-xl font-semibold text-navy">{x.title}</div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-ink">{x.body}</p>
              </div>
            </SpotlightCard>
            </MaybeLink>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function MaybeLink({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? (
    <Link href={href} className="block h-full">
      {children}
    </Link>
  ) : (
    <>{children}</>
  );
}
