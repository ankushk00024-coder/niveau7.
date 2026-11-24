"use client";

import { motion } from "motion/react";
import { Users } from "lucide-react";
import { ModuleBadge } from "@/components/ui/Coming";
import { useI18n } from "@/lib/i18n";

export default function SquadPage() {
  const { t } = useI18n();
  const colors = ["#ff4458", "#5fd4f4", "#f6c453", "#34d399", "#9b8cff", "#3f9ccf"];
  return (
    <div>
      <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Squad", fr: "Escouade" })}</h1>
      <section className="grain relative mt-6 isolate overflow-hidden rounded-[28px] bg-ink-900 px-6 py-14 text-center text-white">
        <div className="relative mx-auto h-48 w-48">
          {colors.map((c, i) => {
            const a = (i / colors.length) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink-900"
                style={{ background: c }}
                initial={{ x: 0, y: 0, opacity: 0 }}
                animate={{ x: Math.cos(a) * 78, y: Math.sin(a) * 78, opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 120, damping: 14 }}
              />
            );
          })}
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: "linear" }} className="absolute inset-4 rounded-full border border-dashed border-white/15" />
          <div className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/10">
            <Users size={26} />
          </div>
        </div>
        <h2 className="mt-8 text-2xl font-semibold">{t({ en: "Solo for now", fr: "En solo pour l’instant" })}</h2>
        <p className="mx-auto mt-2 max-w-md text-[14.5px] text-white/60">
          {t({ en: "We’ll match you with 4–6 people sitting the same exam within two weeks of you.", fr: "Nous vous jumellerons avec 4 à 6 personnes passant le même examen à deux semaines près." })}
        </p>
        <ModuleBadge m="M7" dark className="mt-5" />
      </section>
    </div>
  );
}
