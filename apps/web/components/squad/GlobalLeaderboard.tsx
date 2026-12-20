"use client";

/**
 * Everyone's leaderboard: every real learner who practised at least 5 minutes in the period, ranked by practice time (then
 * sessions). Only a first name + last initial is shown, never an e-mail. Compact layout: your rank + how far the next place is,
 * the top 3 as one row of medals, then everyone else in a short scrolling list (top 3 not repeated). Live: refreshes every 20 s
 * while the page is visible and right away when the tab comes back. "This week" = the last 7 days. Each learner can hide themselves.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Flame, Loader2, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { GlobalBoard, GlobalBoardRow } from "@/lib/data/source";

/** "3 h 05" / "45 min" (short, fits one line on phones) */
export function fmtMinutes(m: number) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, "0")}` : `${h} h`;
}
const MEDAL = ["#F5B82E", "#A9B4C4", "#D08B4E"];
const REFRESH_MS = 20_000;

function initials(name: string) {
  if (!name) return "★";
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Minutes needed to pass the learner just above you (null when you're first or not ranked). */
export function gapToNext(b: GlobalBoard): { minutes: number; rank: number } | null {
  if (!b.me || b.me.rank <= 1) return null;
  const above = b.rows.find((r) => r.rank === b.me!.rank - 1);
  if (!above) return null;
  return { minutes: Math.max(1, above.minutes - b.me.minutes + 1), rank: above.rank };
}

function Avatar({ r, size = 32 }: { r: GlobalBoardRow; size?: number }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-bold text-white", r.me ? "bg-maple-400" : "bg-ink-900/85")}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
      aria-hidden
    >
      {initials(r.name)}
    </span>
  );
}

function TopThree({ rows, fr }: { rows: GlobalBoardRow[]; fr: boolean }) {
  return (
    <ol className="grid grid-cols-3 gap-2 px-3 pt-4 sm:px-4" data-testid="lb-podium">
      {rows.map((r) => (
        <li
          key={r.rank}
          className={cn("relative flex flex-col items-center rounded-2xl border px-1.5 pb-2.5 pt-3 text-center", r.me ? "border-maple-400/40 bg-maple-400/[0.06]" : "border-navy/[0.07] bg-light/50")}
        >
          <span className="absolute -top-2 left-1/2 grid h-5 min-w-5 -translate-x-1/2 place-items-center rounded-full px-1.5 text-[11px] font-bold text-white" style={{ background: MEDAL[r.rank - 1] }}>
            {r.rank}
          </span>
          <span className="rounded-full p-[2px]" style={{ background: MEDAL[r.rank - 1] }}>
            <Avatar r={r} size={r.rank === 1 ? 40 : 34} />
          </span>
          <span className="mt-1.5 w-full truncate text-[13px] font-bold text-navy">{r.me ? (fr ? "Vous" : "You") : r.name}</span>
          <span className="text-[12px] font-semibold tabular-nums text-slate-ink">{fmtMinutes(r.minutes)}</span>
        </li>
      ))}
    </ol>
  );
}

function Row({ r, fr }: { r: GlobalBoardRow; fr: boolean }) {
  return (
    <li className={cn("flex items-center gap-2.5 px-3 py-2 sm:px-4", r.me && "bg-maple-400/[0.07]")} data-me={r.me || undefined}>
      <span className="w-7 shrink-0 text-center text-[13px] font-bold tabular-nums text-slate-ink">{r.rank}</span>
      <Avatar r={r} size={28} />
      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-navy">{r.me ? (r.name ? (fr ? `Vous · ${r.name}` : `You · ${r.name}`) : fr ? "Vous" : "You") : r.name}</span>
      {r.streak > 0 && (
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-maple" title={fr ? "Série" : "Streak"}>
          <Flame size={12} aria-hidden /> {r.streak}
        </span>
      )}
      <span className="hidden w-[78px] shrink-0 text-right text-[12px] tabular-nums text-slate-ink sm:block">
        {r.sessions} {fr ? (r.sessions > 1 ? "séances" : "séance") : r.sessions === 1 ? "session" : "sessions"}
      </span>
      <span className="w-[62px] shrink-0 text-right text-[13.5px] font-bold tabular-nums text-navy">{fmtMinutes(r.minutes)}</span>
    </li>
  );
}

function ago(ms: number, fr: boolean) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 10) return fr ? "à l’instant" : "just now";
  if (s < 60) return fr ? `il y a ${s} s` : `${s}s ago`;
  return fr ? `il y a ${Math.round(s / 60)} min` : `${Math.round(s / 60)} min ago`;
}

export function GlobalLeaderboard() {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const reduce = useReducedMotion();
  const [period, setPeriod] = useState<"week" | "all">("week");
  const [b, setB] = useState<GlobalBoard | null>(null);
  const [err, setErr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [meVisible, setMeVisible] = useState(true);
  const [at, setAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const listRef = useRef<HTMLUListElement>(null);
  const busy = useRef(false);

  const load = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    data
      .leaderboard(period)
      .then((x) => {
        setB(x);
        setErr(false);
        setAt(Date.now());
        setNow(Date.now());
      })
      .catch(() => setErr(true))
      .finally(() => {
        busy.current = false;
      });
  }, [period]);

  // live: every 20 s while visible, and at once when the tab / app comes back
  useEffect(() => {
    setB(null);
    busy.current = false;
    load();
    const tick = () => {
      if (document.visibilityState === "visible") load();
    };
    const id = setInterval(tick, REFRESH_MS);
    const clock = setInterval(() => setNow(Date.now()), 5_000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(id);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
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
    busy.current = false;
    load();
  };

  const top = b?.rows.slice(0, 3) ?? [];
  const rest = b?.rows.slice(3) ?? [];
  const gap = b ? gapToNext(b) : null;
  const meInTop = top.some((r) => r.me);

  return (
    <section className="overflow-hidden rounded-[22px] border border-navy/[0.08] bg-white" data-testid="global-leaderboard">
      {/* header: title, live badge, period switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 sm:px-4">
        <h2 className="flex min-w-0 items-center gap-1.5 text-[16.5px] font-bold text-navy">
          <Trophy size={17} className="shrink-0 text-[#a87900]" aria-hidden />
          <span>{t({ en: "Leaderboard", fr: "Classement" })}</span>
          <span className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E7F6EE] px-2 py-0.5 text-[11px] font-semibold text-[#17734A]" data-testid="lb-live">
            <span className={cn("h-1.5 w-1.5 rounded-full bg-[#1F9D5B]", !reduce && "animate-pulse")} aria-hidden />
            {t({ en: "Live", fr: "En direct" })}
          </span>
        </h2>
        <div className="flex w-full shrink-0 rounded-full bg-light p-0.5 sm:w-auto" role="tablist" aria-label={t({ en: "Period", fr: "Période" })}>
          {(["week", "all"] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              onClick={() => setPeriod(p)}
              className={cn("h-8 flex-1 rounded-full px-3 text-[12.5px] font-bold transition sm:flex-none", period === p ? "bg-ink-900 text-white" : "text-slate-ink")}
            >
              {p === "week" ? t({ en: "This week", fr: "Semaine" }) : t({ en: "All time", fr: "Toujours" })}
            </button>
          ))}
        </div>
      </div>
      <p className="px-3 pt-0.5 text-[12px] text-slate-ink sm:px-4">
        {b
          ? t({
              en: `${b.total} ${b.total === 1 ? "learner" : "learners"} · by practice time · updated ${ago(now - at, false)}`,
              fr: `${b.total} ${b.total === 1 ? "apprenant" : "apprenants"} · par temps de pratique · mis à jour ${ago(now - at, true)}`,
            })
          : t({ en: "Ranked by practice time", fr: "Classés par temps de pratique" })}
      </p>

      {err && !b && <p className="px-4 py-6 text-[14px] text-slate-ink">{t({ en: "The leaderboard couldn’t load. It will try again by itself.", fr: "Le classement n’a pas pu se charger. Il réessaiera tout seul." })}</p>}
      {!b && !err && (
        <div className="grid place-items-center py-12 text-slate-ink">
          <Loader2 className="animate-spin" />
        </div>
      )}

      {b && (
        <>
          {/* your rank + what it takes to move up */}
          {b.me ? (
            <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl bg-ink-900 px-3.5 py-2.5 text-white sm:mx-4" data-testid="lb-mine">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={b.me.rank} initial={reduce ? false : { y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-[24px] font-bold tabular-nums leading-none">
                  #{b.me.rank}
                </motion.span>
              </AnimatePresence>
              <span className="min-w-0 flex-1 text-[12.5px] leading-snug text-white/85">
                <span className="block font-semibold text-white">
                  {t({
                    en: `of ${b.total} · ${fmtMinutes(b.me.minutes)} · ${b.me.sessions} ${b.me.sessions === 1 ? "session" : "sessions"}`,
                    fr: `sur ${b.total} · ${fmtMinutes(b.me.minutes)} · ${b.me.sessions} ${b.me.sessions > 1 ? "séances" : "séance"}`,
                  })}
                </span>
                {gap
                  ? t({ en: `${gap.minutes} more min to pass #${gap.rank} 💪`, fr: `${gap.minutes} min de plus pour dépasser le n° ${gap.rank} 💪` })
                  : t({ en: "You’re first. Keep it up! 🥇", fr: "Vous êtes en tête. Continuez ! 🥇" })}
              </span>
              {b.me.streak > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[13px] font-bold">
                  <Flame size={14} className="text-maple-400" aria-hidden /> {b.me.streak}
                </span>
              )}
            </div>
          ) : (
            !b.hidden && (
              <p className="mx-3 mt-3 rounded-2xl bg-light px-3.5 py-2.5 text-[13px] text-navy sm:mx-4">
                {t({ en: "Practise 5 minutes to get on the board. 💪", fr: "Pratiquez 5 minutes pour entrer au classement. 💪" })}
              </p>
            )
          )}

          {!b.rows.length ? (
            <p className="px-4 py-6 text-center text-[14px] text-slate-ink">{t({ en: "Nobody yet. Practise 5 minutes and take first place! 🥇", fr: "Personne encore. Pratiquez 5 minutes et prenez la première place ! 🥇" })}</p>
          ) : (
            <>
              <TopThree rows={top} fr={fr} />
              {rest.length > 0 && (
                <ul ref={listRef} className="mt-3 max-h-[320px] divide-y divide-navy/[0.05] overflow-y-auto border-t border-navy/[0.06]" data-testid="lb-list">
                  {rest.map((r) => (
                    <Row key={r.rank} r={r} fr={fr} />
                  ))}
                </ul>
              )}
              {b.me && !meInTop && !meVisible && rest.length > 0 && (
                <div className="border-t border-maple-400/25" data-testid="lb-me">
                  <Row r={{ rank: b.me.rank, name: "", minutes: b.me.minutes, sessions: b.me.sessions, streak: b.me.streak, me: true }} fr={fr} />
                </div>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-navy/[0.06] px-3 py-2 text-[11.5px] text-slate-ink sm:px-4">
            <span>{t({ en: "First name + initial only.", fr: "Prénom + initiale seulement." })}</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-navy">
              <input type="checkbox" checked={!b.hidden} disabled={saving} onChange={toggleHidden} className="h-3.5 w-3.5 accent-[#F91D27]" data-testid="lb-show-me" />
              {t({ en: "Show me", fr: "M’afficher" })}
            </label>
          </div>
        </>
      )}
    </section>
  );
}
