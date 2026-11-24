"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight, Ghost } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ACCENT_LABEL } from "@/lib/mcq/bank";
import type { McqSet } from "@/lib/types";

export function RecentSets({ sets }: { sets: McqSet[] }) {
  const { t, locale } = useI18n();
  const done = sets.filter((s) => s.finished_at && s.result && s.result.total > 0).slice(0, 6);
  if (!done.length) return null;
  return (
    <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
      <h3 className="font-semibold text-navy">{t({ en: "Recent sets", fr: "Séries récentes" })}</h3>
      <div className="mt-3 divide-y divide-navy/[0.06]">
        {done.map((s, i) => (
          <motion.div key={s.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
            <Link href={`/app/sets/${s.id}`} className="flex items-center gap-3 py-3 text-[13.5px] hover:text-teal">
              <span className="font-display w-12 text-2xl leading-none text-navy">{s.result!.nclc.toFixed(1)}</span>
              <span className="min-w-0 flex-1 text-slate-ink">
                {s.result!.correct}/{s.result!.total} · {s.accent ? `${t(ACCENT_LABEL[s.accent])} · ` : ""}
                {s.mode === "exam" ? t({ en: "exam", fr: "examen" }) : t({ en: "practice", fr: "pratique" })}
                {s.result!.wpm ? ` · ${s.result!.wpm} ${t({ en: "wpm", fr: "mots/min" })}` : ""}
                {s.ghost_of && (
                  <span className="ml-2 inline-flex items-center gap-1 text-[#6d5dfc]">
                    <Ghost size={12} /> ghost
                  </span>
                )}
              </span>
              <span className="text-[12px] text-slate-ink">{new Date(s.started_at).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", day: "numeric" })}</span>
              <ChevronRight size={15} className="text-slate-ink" />
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
