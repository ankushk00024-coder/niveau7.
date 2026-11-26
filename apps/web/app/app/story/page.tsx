"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, BookHeart, Check, Clock, Lock, MapPin, Play, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { CITY_LABEL, STORY_CHARACTERS } from "@/lib/story/season1";
import { Portrait } from "@/components/story/Portrait";
import type { EpisodeProgress, EpisodeStatus, StoryEpisode } from "@/lib/types";
import { cn } from "@/lib/cn";

type Row = { episode: StoryEpisode; status: EpisodeStatus; missions_needed: number; progress: EpisodeProgress | null; enabled: boolean };

// stylised west → east positions on the season map (Sudbury, Ottawa, Montréal, Moncton)
const CITY_XY: Record<StoryEpisode["city"], [number, number]> = { sudbury: [70, 120], ottawa: [250, 150], montreal: [370, 110], moncton: [560, 70] };

export default function StoryHubPage() {
  return (
    <Suspense>
      <Hub />
    </Suspense>
  );
}

function Hub() {
  const { t } = useI18n();
  const mission = useSearchParams().get("mission");
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    data.listEpisodes().then(setRows);
  }, []);

  if (!rows) return <div className="h-[600px] animate-pulse rounded-[30px] bg-white" />;
  const enabled = rows[0]?.enabled;
  const current = rows.find((r) => r.status === "in_progress") ?? rows.find((r) => r.status === "unlocked");
  const done = rows.filter((r) => r.status === "completed").length;
  const q = mission ? `?mission=${encodeURIComponent(mission)}` : "";
  const order: StoryEpisode["city"][] = ["moncton", "montreal", "ottawa", "sudbury"];
  const reached = new Set(rows.filter((r) => r.status !== "locked" && r.status !== "coming").map((r) => r.episode.city));

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Practice", fr: "Pratique" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-maple/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-10 h-80 w-80 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              <BookHeart size={14} /> Canada Life · {t({ en: "Season 1", fr: "Saison 1" })}
            </div>
            <h1 className="mt-3 text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              {t({ en: "Twenty letters signed “M.”", fr: "Vingt lettres signées « M. »" })} <span className="font-display font-normal italic text-gold">{t({ en: "One road across Canada.", fr: "Une route à travers le Canada." })}</span>
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
              {t({ en: "An interactive story in French. Your choices change what people remember — and every episode hides real exam tasks.", fr: "Une histoire interactive en français. Vos choix changent ce que les gens retiennent — et chaque épisode cache de vraies tâches d’examen." })}
            </p>
            <div className="mt-5 flex -space-x-2">
              {STORY_CHARACTERS.map((c, i) => (
                <motion.span key={c.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.07 }} title={c.name}>
                  <Portrait c={c} size={40} />
                </motion.span>
              ))}
            </div>
          </div>
          {/* season map */}
          <svg viewBox="0 0 630 200" className="w-full" role="img" aria-label={t({ en: "Season map: Moncton, Montréal, Ottawa, Sudbury", fr: "Carte de la saison : Moncton, Montréal, Ottawa, Sudbury" })}>
            <defs>
              <linearGradient id="route" x1="1" x2="0">
                <stop offset="0" stopColor="#f6c453" />
                <stop offset="1" stopColor="#ff4458" />
              </linearGradient>
            </defs>
            <path d="M560 70 C 480 60, 430 130, 370 110 S 300 170, 250 150 S 130 100, 70 120" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" strokeDasharray="6 8" />
            <motion.path d="M560 70 C 480 60, 430 130, 370 110 S 300 170, 250 150 S 130 100, 70 120" fill="none" stroke="url(#route)" strokeWidth="3.5" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0.08, done / 8 + 0.06) }} transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }} />
            {order.map((city, i) => {
              const [x, y] = CITY_XY[city];
              const on = reached.has(city);
              return (
                <g key={city}>
                  {on && <motion.circle cx={x} cy={y} r="16" fill="rgba(246,196,83,0.18)" animate={{ r: [12, 20, 12] }} transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.3 }} />}
                  <circle cx={x} cy={y} r="7" fill={on ? "#f6c453" : "rgba(255,255,255,0.25)"} stroke="#0a1022" strokeWidth="3" />
                  <text x={x} y={y + 30} textAnchor="middle" fill={on ? "#fff" : "rgba(255,255,255,0.45)"} fontSize="15" fontWeight="600">
                    {CITY_LABEL[city].fr}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {!enabled ? (
        <div className="rounded-[24px] border border-dashed border-navy/15 bg-white p-10 text-center text-navy">{t({ en: "Canada Life is coming soon.", fr: "Canada Life arrive bientôt." })}</div>
      ) : (
        <>
          {current && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Link href={`/app/story/${current.episode.id}${q}`} className="ring-conic flex h-16 w-full items-center justify-center gap-3 rounded-[22px] bg-gradient-to-r from-maple to-maple-400 text-[17px] font-semibold text-white shadow-[0_20px_50px_-20px_rgba(200,16,46,0.9)]">
                <Play size={18} className="fill-current" />
                {current.status === "in_progress" ? t({ en: `Continue episode ${current.episode.number}`, fr: `Reprendre l’épisode ${current.episode.number}` }) : t({ en: `Play episode ${current.episode.number}`, fr: `Jouer l’épisode ${current.episode.number}` })} · {t({ en: current.episode.title_en, fr: current.episode.title_fr })}
              </Link>
            </motion.div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map((r, i) => {
              const e = r.episode;
              const playable = r.status === "unlocked" || r.status === "in_progress" || r.status === "completed";
              const card = (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("group relative h-full overflow-hidden rounded-[22px] border p-5 transition", playable ? "border-navy/[0.07] bg-white hover:-translate-y-0.5 hover:border-navy/20 hover:shadow-[0_20px_40px_-30px_rgba(20,33,61,0.6)]" : "border-dashed border-navy/12 bg-white/60")}>
                  <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-25 blur-2xl" style={{ background: `hsl(${CITY_LABEL[e.city].hue} 80% 55%)` }} aria-hidden />
                  <div className="relative flex items-start gap-4">
                    <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-2xl text-white", r.status === "completed" ? "bg-mint" : playable ? "bg-ink-900" : "bg-navy/15")}>{r.status === "completed" ? <Check size={24} strokeWidth={3} /> : !playable ? <Lock size={20} /> : e.number}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-slate-ink">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} /> {t(CITY_LABEL[e.city])}
                        </span>
                        <span className="inline-flex items-center gap-1 normal-case tracking-normal">
                          <Clock size={11} /> ~{e.minutes} min
                        </span>
                        {r.status === "in_progress" && <span className="rounded-full bg-maple/10 px-2 py-0.5 normal-case tracking-normal text-maple">{t({ en: "in progress", fr: "en cours" })}</span>}
                      </div>
                      <div className="mt-1 text-[17px] font-semibold text-navy">
                        {e.number}. {t({ en: e.title_en, fr: e.title_fr })}
                      </div>
                      <p className="mt-1 text-[13px] leading-relaxed text-slate-ink">{t({ en: e.synopsis_en, fr: e.synopsis_fr })}</p>
                      {r.status === "locked" && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-teal">
                          <Sparkles size={13} />
                          {r.missions_needed > 0 && r.missions_needed < 2
                            ? t({ en: `Complete ${r.missions_needed} more mission to unlock`, fr: `Encore ${r.missions_needed} mission pour débloquer` })
                            : t({ en: "Finish the previous episode, then 2 missions, to unlock", fr: "Terminez l’épisode précédent, puis 2 missions, pour débloquer" })}
                        </p>
                      )}
                      {r.status === "coming" && <p className="mt-2 text-[12.5px] font-medium text-[#7a5300]">{t({ en: "Coming in a season update", fr: "Arrive dans une mise à jour de la saison" })}</p>}
                    </div>
                  </div>
                </motion.div>
              );
              return playable ? (
                <Link key={e.id} href={`/app/story/${e.id}${q}`} className="block h-full" aria-label={`Episode ${e.number}`}>
                  {card}
                </Link>
              ) : (
                <div key={e.id}>{card}</div>
              );
            })}
          </div>
          <p className="text-[12px] text-slate-ink">{t({ en: "Episodes unlock with practice, never with payment. Preview: scenes are written by our story team; the Story Director agent will add in-character replies.", fr: "Les épisodes se débloquent en pratiquant, jamais en payant. Aperçu : les scènes sont écrites par notre équipe ; l’agent Story Director ajoutera des répliques personnalisées." })}</p>
        </>
      )}
    </div>
  );
}
