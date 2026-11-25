"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AudioLines, BookHeart, BookOpen, Check, Dna, Ear, Lock, Mic, PenLine, Play, Swords, Trophy, Zap } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { hrefFor, MISSION_LABEL } from "@/lib/plan/orchestrator";
import { TEMPLATES } from "@/lib/plan/planner";
import { SKILL_LABEL } from "@/lib/goals";
import { ACCENT_LABEL } from "@/lib/mcq/bank";
import type { Mission, MissionType, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

export const MISSION_ICON: Record<MissionType, typeof Mic> = {
  examiner_session: Mic,
  xray: PenLine,
  armour_drill: Swords,
  genome_review: Dna,
  listening_set: Ear,
  reading_set: BookOpen,
  mock: Trophy,
  shadowing: AudioLines,
  story_episode: BookHeart,
  draw_challenge: Zap,
};
export const MISSION_TINT: Record<MissionType, string> = {
  examiner_session: "from-maple to-maple-400",
  xray: "from-gold to-[#f59e0b]",
  armour_drill: "from-mint to-teal",
  genome_review: "from-[#9b8cff] to-[#c4b5fd]",
  listening_set: "from-teal to-aqua",
  reading_set: "from-navy-600 to-teal-400",
  mock: "from-ink-800 to-navy-600",
  shadowing: "from-maple-400 to-gold",
  story_episode: "from-navy-600 to-maple",
  draw_challenge: "from-gold to-maple",
};
const AVAILABLE = new Set<MissionType>(["examiner_session", "xray", "armour_drill", "genome_review", "listening_set", "reading_set", "mock", "draw_challenge", "shadowing", "story_episode"]);

export function MissionCard({ m, weakest, i = 0, compact = false }: { m: Mission; weakest: Skill | null; i?: number; compact?: boolean }) {
  const { t } = useI18n();
  const Icon = MISSION_ICON[m.type];
  const done = m.status === "done";
  const open = AVAILABLE.has(m.type);
  const isWeak = !!m.target_skill && m.target_skill === weakest;
  const body = (
    <div className={cn("group relative flex items-center gap-3.5 rounded-2xl border p-3.5 transition", done ? "border-mint/30 bg-mint/[0.06]" : open ? "border-navy/[0.07] bg-white hover:border-navy/25 hover:shadow-[0_10px_30px_-20px_rgba(20,33,61,0.6)]" : "border-dashed border-navy/12 bg-white/60")}>
      <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm", done ? "from-mint to-emerald-500" : MISSION_TINT[m.type], !open && !done && "opacity-50")}>
        {done ? <Check size={20} strokeWidth={3} /> : <Icon size={19} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className={cn("text-[14.5px] font-semibold", done ? "text-navy/55 line-through decoration-mint" : "text-navy")}>{t(MISSION_LABEL[m.type])}</span>
          {isWeak && !done && <span className="rounded-full bg-maple/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-maple">{t({ en: "weakest link", fr: "maillon faible" })}</span>}
        </div>
        {!compact && (
          <div className="mt-0.5 truncate text-[12.5px] text-slate-ink">
            {m.target_skill ? t(SKILL_LABEL[m.target_skill]) : t({ en: "All skills", fr: "Toutes compétences" })}
            {m.payload.blueprint_id ? ` · ${m.payload.blueprint_id.replace(/_/g, " ")}` : ""}
            {m.payload.accent ? ` · ${t(ACCENT_LABEL[m.payload.accent as keyof typeof ACCENT_LABEL] ?? { en: m.payload.accent, fr: m.payload.accent })}` : ""}
            {m.payload.timed ? ` · ${t({ en: "timed", fr: "chronométré" })}` : ""}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-mono text-[12px] tabular-nums text-slate-ink">{done && m.effort_minutes != null ? `${m.effort_minutes}′` : `${m.est_minutes}′`}</span>
        {!done && open && (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-white transition-transform group-hover:scale-110">
            <Play size={13} className="fill-white" />
          </span>
        )}
        {!open && !done && (
          <span className="inline-flex items-center gap-1 rounded-full bg-navy/[0.05] px-2 py-0.5 text-[10.5px] font-semibold text-navy/55">
            <Lock size={10} /> {TEMPLATES[m.type].module}
          </span>
        )}
      </div>
    </div>
  );
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
      {open && !done ? (
        <Link
          href={hrefFor(m)}
          onClick={() => {
            data.setActiveMission(m.id);
            data.track({ name: "mission_started", props: { type: m.type, minutes: m.est_minutes } });
          }}
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </motion.div>
  );
}
