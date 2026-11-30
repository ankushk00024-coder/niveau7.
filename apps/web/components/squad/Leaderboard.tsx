"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Crown, Flame } from "lucide-react";
import { SKILL_LABEL } from "@/lib/goals";
import { useI18n } from "@/lib/i18n";
import type { SquadMemberStat } from "@/lib/types";
import { cn } from "@/lib/cn";
import { fmtMinutes, rankMembers } from "@/lib/social/leaderboard";

const AVATAR = ["bg-ink-900", "bg-maple", "bg-navy-600", "bg-[#0f766e]", "bg-[#7c3aed]", "bg-[#b45309]", "bg-[#be185d]", "bg-[#334155]"];

export function Leaderboard({ members, sample }: { members: SquadMemberStat[]; sample?: boolean }) {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const [by, setBy] = useState<"week" | "today">("week");
  const rows = rankMembers(members, by);
  const top = Math.max(1, ...rows.map((m) => (by === "week" ? m.minutes_week : m.minutes_today)));
  const lvl = (n: number) => String(n).replace(".", locale === "fr" ? "," : ".");

  return (
    <section className="overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white" data-testid={sample ? "sample-leaderboard" : "leaderboard"}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/[0.06] px-5 py-4">
        <div className="flex items-center gap-2">
          <h2 className="text-[17px] font-semibold text-navy">{t({ en: "Leaderboard", fr: "Classement" })}</h2>
          {sample && <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[12px] font-semibold text-[#7a5600]">{t({ en: "Example", fr: "Exemple" })}</span>}
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-light p-1" role="radiogroup" aria-label={t({ en: "Rank by", fr: "Classer par" })}>
          {(["week", "today"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={by === k}
              onClick={() => setBy(k)}
              className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition", by === k ? "bg-white text-navy shadow-sm" : "text-slate-ink hover:text-navy")}
            >
              {k === "week" ? t({ en: "This week", fr: "Cette semaine" }) : t({ en: "Today", fr: "Aujourd’hui" })}
            </button>
          ))}
        </div>
      </div>
      <ol className="divide-y divide-navy/[0.06]">
        {rows.map((m, i) => {
          const mins = by === "week" ? m.minutes_week : m.minutes_today;
          return (
            <motion.li
              key={m.user_id}
              layout={!reduce}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              className={cn("grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-5 py-3.5 sm:grid-cols-[2rem_1fr_9rem_auto]", m.is_me && "bg-navy-600/[0.04]")}
              data-testid="leaderboard-row"
            >
              <span className={cn("text-center font-display text-[1.15rem]", i === 0 && mins > 0 ? "text-maple" : "text-slate-ink")}>{i + 1}</span>
              <div className="flex min-w-0 items-center gap-3">
                <span className={cn("relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-[15px] font-semibold text-white", AVATAR[i % AVATAR.length])}>
                  {m.name.slice(0, 1).toUpperCase()}
                  {m.practised_today && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-mint" title={t({ en: "Practised today", fr: "A pratiqué aujourd’hui" })} />}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-[15px] font-semibold text-navy">
                    {m.name}
                    {m.is_me && <span className="rounded-full bg-navy/[0.07] px-2 py-0.5 text-[11.5px] font-semibold text-navy">{t({ en: "You", fr: "Vous" })}</span>}
                    {m.is_owner && <Crown size={13} className="shrink-0 text-gold" aria-label={t({ en: "Squad owner", fr: "Créateur de l’escouade" })} />}
                  </p>
                  <p className="truncate text-[13px] text-slate-ink">
                    {m.level != null ? `NCLC ${lvl(m.level)}` : t({ en: "Level not measured yet", fr: "Niveau pas encore mesuré" })}
                    {m.best_skill && ` · ${t({ en: "best at", fr: "fort en" })} ${t(SKILL_LABEL[m.best_skill]).toLowerCase()}`}
                  </p>
                </div>
              </div>
              <div className="hidden sm:block" aria-hidden>
                <div className="h-2 overflow-hidden rounded-full bg-navy/[0.07]">
                  <motion.div className="h-full rounded-full bg-maple-400/80" initial={{ width: 0 }} animate={{ width: `${(mins / top) * 100}%` }} transition={{ duration: reduce ? 0 : 0.8, ease: [0.16, 1, 0.3, 1] }} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-[15px] font-semibold tabular-nums text-navy">{fmtMinutes(mins)}</p>
                <p className="inline-flex items-center gap-1 text-[12.5px] text-slate-ink">
                  <Flame size={12} className={m.streak > 0 ? "text-maple" : ""} /> {m.streak} {t({ en: m.streak === 1 ? "day" : "days", fr: m.streak > 1 ? "jours" : "jour" })}
                </p>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

/** Sample learners for the free preview (clearly labelled "Example"; never mixed with real members). */
export const SAMPLE_SQUAD: SquadMemberStat[] = [
  { user_id: "s1", name: "Rahul", is_me: false, is_owner: true, level: 7.5, best_skill: "speaking", minutes_today: 128, minutes_week: 584, streak: 12, practised_today: true, updated_at: null },
  { user_id: "s2", name: "Priya", is_me: false, is_owner: false, level: 7, best_skill: "reading", minutes_today: 95, minutes_week: 511, streak: 9, practised_today: true, updated_at: null },
  { user_id: "s3", name: "Émilie", is_me: false, is_owner: false, level: 6.5, best_skill: "listening", minutes_today: 62, minutes_week: 402, streak: 6, practised_today: true, updated_at: null },
  { user_id: "s4", name: "Arjun", is_me: false, is_owner: false, level: 6, best_skill: "writing", minutes_today: 0, minutes_week: 318, streak: 4, practised_today: false, updated_at: null },
  { user_id: "s5", name: "Liam", is_me: false, is_owner: false, level: 5.5, best_skill: "listening", minutes_today: 41, minutes_week: 247, streak: 3, practised_today: true, updated_at: null },
  { user_id: "s6", name: "Simran", is_me: false, is_owner: false, level: 5, best_skill: "reading", minutes_today: 0, minutes_week: 133, streak: 1, practised_today: false, updated_at: null },
];
