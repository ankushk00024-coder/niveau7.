"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Ear, BookOpen, Mic, PenLine, Radar } from "lucide-react";
import { WritingEditor } from "@/components/writing/Editor";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { ContentItem, TaskBlueprint } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function WritingDiagnosticPage() {
  const { t } = useI18n();
  const [started, setStarted] = useState(false);
  const [item, setItem] = useState<ContentItem | null>(null);
  const [bp, setBp] = useState<TaskBlueprint | null>(null);

  useEffect(() => {
    data.getDiagnosticItem().then(async (it) => {
      setItem(it);
      const list = await data.listBlueprints("writing");
      setBp(list.find((b) => b.id === it.blueprint_id) ?? null);
    });
  }, []);

  const parts = [
    { icon: PenLine, label: t({ en: "Writing", fr: "Écrit" }), min: "10 min", on: true },
    { icon: Mic, label: t({ en: "Speaking", fr: "Oral" }), min: "3 min" },
    { icon: Ear, label: t({ en: "Listening", fr: "Écoute" }), min: t({ en: "8 clips", fr: "8 extraits" }) },
    { icon: BookOpen, label: t({ en: "Reading", fr: "Lecture" }), min: t({ en: "8 questions", fr: "8 questions" }) },
  ];

  return (
    <div>
      <Link href="/app/diagnostic" className="mb-5 inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Level test
      </Link>
      <AnimatePresence mode="wait">
        {!started ? (
          <motion.section key="intro" exit={{ opacity: 0, y: -12 }} className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white sm:p-10">
            <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-aqua/25 blur-3xl" />
            <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-maple/30 blur-3xl" />
            <div className="relative">
              <motion.div initial={{ rotate: -90, scale: 0.5, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 14 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-white/10">
                <Radar className="text-aqua" size={28} />
              </motion.div>
              <h1 className="mt-6 text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.03em]">
                Level test · <span className="font-display font-normal italic text-gold">{t({ en: "writing", fr: "écrit" })}</span>
              </h1>
              <p className="mt-3 max-w-lg text-[15.5px] leading-relaxed text-white/65">
                {t({
                  en: "One short message, about 10 minutes. No dictionary, no spell-check — just show us how you write today. It sets your starting point, not a grade.",
                  fr: "Un court message, environ 10 minutes. Sans dictionnaire ni correcteur — montrez-nous simplement comment vous écrivez aujourd’hui. C’est un point de départ, pas une note.",
                })}
              </p>
              <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {parts.map((p, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.07 }} className={cn("rounded-2xl p-4 ring-1", p.on ? "bg-white/10 ring-white/25" : "bg-white/[0.03] ring-white/10")}>
                    <p.icon size={18} className={p.on ? "text-gold" : "text-white/35"} />
                    <div className={cn("mt-2 text-[14px] font-medium", p.on ? "text-white" : "text-white/45")}>{p.label}</div>
                    <div className="text-[11.5px] text-white/40">{p.min}</div>
                  </motion.div>
                ))}
              </div>
              <button
                onClick={() => setStarted(true)}
                disabled={!item || !bp}
                className="ring-conic group mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-ink-900 transition hover:scale-[1.02] disabled:opacity-50"
              >
                {t({ en: "Start writing", fr: "Commencer" })} <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </motion.section>
        ) : (
          item &&
          bp && (
            <motion.div key="ed" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <WritingEditor blueprint={bp} item={item} context="diagnostic" headerExtra={<span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase text-gold">Level test</span>} />
            </motion.div>
          )
        )}
      </AnimatePresence>
    </div>
  );
}
