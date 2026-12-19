"use client";

/**
 * Everyone's leaderboard: every real learner who practised at least 5 minutes in the period, ranked by practice time (then
 * sessions). Only a first name + last initial is shown, never an e-mail. Top 3 on a podium, everyone else in a scrolling list,
 * your own row highlighted and pinned at the bottom when it's off screen. "This week" = the last 7 days. Each learner can
 * hide themselves ("Show me on the leaderboard").
 */
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Crown, Flame, Loader2, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { GlobalBoard, GlobalBoardRow } from "@/lib/data/source";

/** "3 h 12 min" / "45 min" */
export function fmtMinutes(m: number, fr: boolean) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
const MEDAL = ["#F5B82E", "#B8C2D1", "#D08B4E"];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function Podium({ rows, fr }: { rows: GlobalBoardRow[]; fr: boolean }) {
  const reduce = useReducedMotion();
  const order = [rows[1], rows[0], rows[2]].filter(Boolean) as GlobalBoardRow[];
  return (
    <div className="flex items-end justify-center gap-2 px-2 pt-6 sm:gap-4" data-testid="lb-podium">
      {order.map((r) => {
        const first = r.rank === 1;
        const h = first ? "h-28" : r.rank === 2 ? "h-20" : "h-14";
        return (
          <motion.div
            key={r.rank}
            className="flex w-[31%] max-w-[150px] flex-col items-center"
            initial={reduce ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: reduce ? 0 : (3 - r.rank) * 0.12, type: "spring", stiffness: 260, damping: 22 }}
          >
            {first && <Crown size={22} className="mb-1 text-[#F5B82E]" aria-hidden />}
            <span
              className={cn("grid place-items-center rounded-full font-bold text-white ring-4", first ? "h-16 w-16 text-[20px]" : "h-12 w-12 text-[16px]", r.me ? "bg-maple-400" : "bg-ink-900")}
              style={{ ["--tw-ring-color" as string]: MEDAL[r.rank - 1] }}
            >
              {initials(r.name)}
            </span>
            <span className="mt-1.5 max-w-full truncate text-[14px] font-bold text-navy">{r.me ? (fr ? "Vous" : "You") : r.name}</span>
            <span className="text-[12.5px] font-semibold text-slate-ink">{fmtMinutes(r.minutes, fr)}</span>
            <div className={cn("mt-2 flex w-full items-start justify-center rounded-t-2xl pt-2 text-[22px] font-bold text-white", h)} style={{ background: MEDAL[r.rank - 1] }}>
              {r.rank}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function Row({ r, fr }: { r: GlobalBoardRow; fr: boolean }) {
  return (
    <li className={cn("flex items-center gap-3 px-4 py-3", r.me && "bg-maple-400/[0.08]")} data-me={r.me || undefined}>
      <span className={cn("w-8 shrink-0 text-center text-[15px] font-bold tabular-nums", r.rank <= 3 ? "text-[#a87900]" : "text-slate-ink")}>{r.rank}</span>
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-bold text-white", r.me ? "bg-maple-400" : "bg-ink-900/85")}>{initials(r.name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold text-navy">
          {r.me ? (fr ? `Vous · ${r.name}` : `You · ${r.name}`) : r.name}
        </span>
        <span className="block text-[12.5px] text-slate-ink">
          {r.sessions} {fr ? (r.sessions > 1 ? "séances" : "séance") : r.sessions === 1 ? "session" : "sessions"}
          {r.streak > 0 && (
            <span className="ml-2 inline-flex items-center gap-0.5 text-maple">
              <Flame size={12} aria-hidden /> {r.streak}
            </span>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right text-[15px] font-bold tabular-nums text-navy">{fmtMinutes(r.minutes, fr)}</span>
    </li>
  );
}

export function GlobalLeaderboard() {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const [period, setPeriod] = useState<"week" | "all">("week");
  const [b, setB] = useState<GlobalBoard | null>(null);
  const [err, setErr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meVisible, setMeVisible] = useState(true);
  const listRef = useRef<HTMLUListElement>(null);

  const load = useCallback(() => {
    setErr(false);
    data
      .leaderboard(period)
      .then(setB)
      .catch(() => setErr(true));
  }, [period]);
  useEffect(() => {
    setB(null);
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [load]);

  // pin "your rank" at the bottom while your own row is scrolled out of view
  useEffect(() => {
    const el = listRef.current?.querySelector("[data-me]");
    if (!el || !listRef.current) return setMeVisible(false);
    const io = new IntersectionObserver(([e]) => setMeVisible(e.isIntersecting), { root: listRef.current, threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [b]);

  const toggleHidden = async () => {
    if (!b) return;
    setSaving(true);
    await data.leaderboardHide(!b.hidden).catch(() => {});
    setSaving(false);
    load();
  };

  const top = b?.rows.slice(0, 3) ?? [];
  const rest = b?.rows.slice(3) ?? [];

  return (
    <section className="overflow-hidden rounded-[24px] border border-navy/[0.08] bg-white" data-testid="global-leaderboard">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/[0.06] px-4 py-4 sm:px-5">
        <div>
          <h2 className="flex items-center gap-2 text-[19px] font-bold text-navy">
            <Trophy size={19} className="text-[#a87900]" aria-hidden /> {t({ en: "Leaderboard", fr: "Classement" })}
          </h2>
          <p className="text-[13px] text-slate-ink">
            {b
              ? t({ en: `${b.total} ${b.total === 1 ? "learner" : "learners"} practising · ranked by practice time`, fr: `${b.total} ${b.total === 1 ? "apprenant actif" : "apprenants actifs"} · classés par temps de pratique` })
              : t({ en: "Ranked by practice time", fr: "Classés par temps de pratique" })}
          </p>
        </div>
        <div className="flex rounded-full bg-light p-1" role="tablist" aria-label={t({ en: "Period", fr: "Période" })}>
          {(["week", "all"] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              onClick={() => setPeriod(p)}
              className={cn("h-9 rounded-full px-4 text-[14px] font-bold transition", period === p ? "bg-ink-900 text-white" : "text-slate-ink")}
            >
              {p === "week" ? t({ en: "This week", fr: "Cette semaine" }) : t({ en: "All time", fr: "Depuis le début" })}
            </button>
          ))}
        </div>
      </div>

      {err && <p className="px-5 py-6 text-[14px] text-slate-ink">{t({ en: "The leaderboard couldn’t load. Try again in a moment.", fr: "Le classement n’a pas pu se charger. Réessayez dans un instant." })}</p>}
      {!b && !err && (
        <div className="grid place-items-center py-16 text-slate-ink">
          <Loader2 className="animate-spin" />
        </div>
      )}
      {b && !b.rows.length && <p className="px-5 py-8 text-center text-[14.5px] text-slate-ink">{t({ en: "Nobody yet this week. Practise 5 minutes and take first place! 🥇", fr: "Personne encore cette semaine. Pratiquez 5 minutes et prenez la première place ! 🥇" })}</p>}
      {b && b.rows.length > 0 && (
        <>
          <Podium rows={top} fr={fr} />
          <ul ref={listRef} className="max-h-[440px] divide-y divide-navy/[0.06] overflow-y-auto border-t border-navy/[0.06]" data-testid="lb-list">
            {[...top, ...rest].map((r) => (
              <Row key={r.rank} r={r} fr={fr} />
            ))}
          </ul>
          {b.me && !meVisible && (
            <div className="border-t-2 border-maple-400/30 bg-maple-400/[0.06]" data-testid="lb-me">
              <Row r={{ rank: b.me.rank, name: fr ? "votre place" : "your place", minutes: b.me.minutes, sessions: b.me.sessions, streak: b.me.streak, me: true }} fr={fr} />
            </div>
          )}
          {!b.me && !b.hidden && (
            <p className="border-t border-navy/[0.06] px-5 py-3 text-[13.5px] text-slate-ink">
              {t({ en: "Practise at least 5 minutes to appear on the leaderboard. 💪", fr: "Pratiquez au moins 5 minutes pour apparaître au classement. 💪" })}
            </p>
          )}
        </>
      )}
      {b && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/[0.06] px-5 py-3 text-[13px] text-slate-ink">
          <span>{t({ en: "Only your first name and last initial are shown.", fr: "Seuls votre prénom et l’initiale de votre nom sont affichés." })}</span>
          <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-navy">
            <input type="checkbox" checked={!b.hidden} disabled={saving} onChange={toggleHidden} className="h-4 w-4 accent-[#F91D27]" data-testid="lb-show-me" />
            {t({ en: "Show me on the leaderboard", fr: "M’afficher au classement" })}
          </label>
        </div>
      )}
    </section>
  );
}
