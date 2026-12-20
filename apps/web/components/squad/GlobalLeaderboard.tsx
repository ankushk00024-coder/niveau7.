"use client";

/**
 * Everyone's leaderboard (brand look, inspired by game-style podium boards): a French Blue panel with the period tabs, your place
 * and a podium (1 in the middle, tallest, Signal Red; 2 and 3 on the sides), then a white sheet with everyone else as rounded rows.
 * A floating "You #19 ↓" pill jumps to your row while it's out of view. Ranked by practice time (then sessions); only a first name +
 * last initial is shown, never an e-mail. Live: refreshes every 20 s while visible and right away when the tab comes back. Learners
 * can hide themselves. Brand rules: French Blue / Signal Red / white, no gradients or glows; small red text uses #D3121C.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, Clock3, Crown, Flame, Loader2, Trophy } from "lucide-react";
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
const MEDAL = ["#F5B82E", "#C9D2DE", "#D99A62"];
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

function Avatar({ r, size = 40, ring }: { r: GlobalBoardRow; size?: number; ring?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-bold text-white", r.me ? "bg-maple-400" : "bg-[#1B4A86]")}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }}
      aria-hidden
    >
      {initials(r.name)}
    </span>
  );
}

/** 2 · 1 · 3 podium on the blue panel. */
function Podium({ rows, fr }: { rows: GlobalBoardRow[]; fr: boolean }) {
  const reduce = useReducedMotion();
  const order = [rows[1], rows[0], rows[2]];
  const height = { 1: 112, 2: 84, 3: 66 } as Record<number, number>;
  return (
    <div className="mt-4 grid grid-cols-3 items-end gap-2 px-1 sm:gap-3" data-testid="lb-podium">
      {order.map((r, i) =>
        r ? (
          <div key={r.rank} className="flex min-w-0 flex-col items-center">
            {r.rank === 1 && <Crown size={22} className="mb-0.5 text-[#F5B82E]" fill="#F5B82E" aria-hidden />}
            <Avatar r={r} size={r.rank === 1 ? 56 : 46} ring={MEDAL[r.rank - 1]} />
            <span className="mt-1.5 w-full truncate text-center text-[13.5px] font-bold text-white">{r.me ? (fr ? "Vous" : "You") : r.name}</span>
            <motion.div
              className={cn("relative mt-4 flex w-full flex-col items-center rounded-t-2xl pt-5", r.rank === 1 ? "bg-maple-400" : "bg-[#1B4A86]")}
              initial={reduce ? false : { height: 0 }}
              animate={{ height: height[r.rank] }}
              transition={{ delay: reduce ? 0 : 0.1 + i * 0.08, type: "spring", stiffness: 170, damping: 22 }}
            >
              <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold tabular-nums text-navy shadow-sm">
                <Clock3 size={11} className="text-maple" aria-hidden />
                {fmtMinutes(r.minutes)}
              </span>
              <span className="text-[34px] font-bold leading-none text-white sm:text-[40px]">{r.rank}</span>
            </motion.div>
          </div>
        ) : (
          <div key={`empty-${i}`} />
        ),
      )}
    </div>
  );
}

function Row({ r, fr }: { r: GlobalBoardRow; fr: boolean }) {
  return (
    <li
      className={cn("flex items-center gap-3 rounded-2xl border px-3 py-2.5", r.me ? "border-maple-400/50 bg-maple-400/[0.06]" : "border-navy/[0.06] bg-white")}
      data-me={r.me || undefined}
    >
      <span className="w-7 shrink-0 text-center text-[14px] font-bold tabular-nums text-slate-ink">{String(r.rank).padStart(2, "0")}</span>
      <Avatar r={r} size={38} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-bold text-navy">{r.me ? (r.name ? (fr ? `Vous · ${r.name}` : `You · ${r.name}`) : fr ? "Vous" : "You") : r.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
          <span className="rounded-full bg-light px-2 py-0.5 font-semibold">
            {r.sessions} {fr ? (r.sessions > 1 ? "séances" : "séance") : r.sessions === 1 ? "session" : "sessions"}
          </span>
          {r.streak > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-maple-400/[0.08] px-2 py-0.5 font-semibold text-maple">
              <Flame size={11} aria-hidden /> {r.streak}
            </span>
          )}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-[14.5px] font-bold tabular-nums text-navy">
        {fmtMinutes(r.minutes)}
        <Clock3 size={14} className="text-maple" aria-hidden />
      </span>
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
  const listRef = useRef<HTMLOListElement>(null);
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

  // the "You #19" pill shows while your own row is scrolled out of view
  useEffect(() => {
    const el = listRef.current?.querySelector("[data-me]");
    if (!el || !listRef.current) return setMeVisible(false);
    const io = new IntersectionObserver(([e]) => setMeVisible(e.isIntersecting), { root: listRef.current, threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, [b]);

  const jumpToMe = () => listRef.current?.querySelector("[data-me]")?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });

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
  const meInList = !!b?.me && b.me.rank > 3 && rest.some((r) => r.me);

  return (
    <section className="overflow-hidden rounded-[26px] border border-navy/[0.08] bg-light" data-testid="global-leaderboard">
      {/* blue panel: title, live, tabs, your place, podium */}
      <div className="bg-ink-900 px-3 pb-0 pt-4 text-white sm:px-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[18px] font-bold">
            <Trophy size={18} className="text-[#F5B82E]" aria-hidden /> {t({ en: "Leaderboard", fr: "Classement" })}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11.5px] font-semibold" data-testid="lb-live" title={at ? ago(now - at, fr) : undefined}>
            <span className={cn("h-1.5 w-1.5 rounded-full bg-[#3DDC84]", !reduce && "animate-pulse")} aria-hidden />
            {t({ en: "Live", fr: "En direct" })}
          </span>
        </div>

        <div className="mt-3 flex rounded-full bg-white/10 p-1" role="tablist" aria-label={t({ en: "Period", fr: "Période" })}>
          {(["week", "all"] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={period === p}
              onClick={() => setPeriod(p)}
              className={cn("h-9 flex-1 rounded-full text-[13.5px] font-bold transition", period === p ? "bg-white text-navy" : "text-white/75 hover:text-white")}
            >
              {p === "week" ? t({ en: "This week", fr: "Cette semaine" }) : t({ en: "All time", fr: "Depuis le début" })}
            </button>
          ))}
        </div>

        {b?.me ? (
          <p className="mt-3 text-center text-[13px] text-white/85" data-testid="lb-mine">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.b key={b.me.rank} className="inline-block text-white" initial={reduce ? false : { y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                {t({ en: `You’re #${b.me.rank} of ${b.total}`, fr: `Vous êtes n° ${b.me.rank} sur ${b.total}` })}
              </motion.b>
            </AnimatePresence>
            {" · "}
            {gap
              ? t({ en: `${gap.minutes} more min to pass #${gap.rank} 💪`, fr: `${gap.minutes} min de plus pour dépasser le n° ${gap.rank} 💪` })
              : t({ en: "you’re first, keep it up! 🥇", fr: "vous êtes en tête, continuez ! 🥇" })}
          </p>
        ) : (
          b &&
          !b.hidden && (
            <p className="mt-3 text-center text-[13px] text-white/85">{t({ en: "Practise 5 minutes to get on the board 💪", fr: "Pratiquez 5 minutes pour entrer au classement 💪" })}</p>
          )
        )}

        {b && top.length > 0 ? (
          <Podium rows={top} fr={fr} />
        ) : (
          <div className="grid h-40 place-items-center text-white/70">
            {err ? (
              <p className="px-4 text-center text-[14px]">{t({ en: "The leaderboard couldn’t load. It will try again by itself.", fr: "Le classement n’a pas pu se charger. Il réessaiera tout seul." })}</p>
            ) : b ? (
              <p className="px-4 text-center text-[14px]">{t({ en: "Nobody yet. Practise 5 minutes and take first place! 🥇", fr: "Personne encore. Pratiquez 5 minutes et prenez la première place ! 🥇" })}</p>
            ) : (
              <Loader2 className="animate-spin" />
            )}
          </div>
        )}
      </div>

      {/* white sheet: everyone else */}
      {b && (
        <div className="relative -mt-3 rounded-t-[24px] bg-light px-3 pb-2 pt-4 sm:px-4">
          <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-navy/15" aria-hidden />
          {rest.length > 0 ? (
            <ol ref={listRef} className="max-h-[380px] space-y-2 overflow-y-auto pb-1" data-testid="lb-list">
              {rest.map((r) => (
                <Row key={r.rank} r={r} fr={fr} />
              ))}
            </ol>
          ) : (
            top.length > 0 && <p className="py-3 text-center text-[13px] text-slate-ink">{t({ en: "Only the top 3 so far. Your turn next!", fr: "Seulement le top 3 pour l’instant. À vous !" })}</p>
          )}

          <AnimatePresence>
            {meInList && !meVisible && b.me && (
              <motion.button
                type="button"
                onClick={jumpToMe}
                data-testid="lb-me"
                initial={reduce ? false : { y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 12, opacity: 0 }}
                className="absolute bottom-14 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-navy/10 bg-white py-1.5 pl-1.5 pr-3 shadow-lg"
              >
                <Avatar r={{ rank: b.me.rank, name: "", minutes: b.me.minutes, sessions: b.me.sessions, streak: b.me.streak, me: true }} size={30} />
                <span className="text-left leading-tight">
                  <span className="block text-[13px] font-bold text-navy">{t({ en: "You", fr: "Vous" })}</span>
                  <span className="block text-[11.5px] font-semibold text-slate-ink">#{b.me.rank}</span>
                </span>
                <ArrowDown size={16} className="text-navy" aria-hidden />
              </motion.button>
            )}
          </AnimatePresence>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-navy/[0.06] px-1 pt-2 text-[11.5px] text-slate-ink">
            <span>
              {t({
                en: `${b.total} ${b.total === 1 ? "learner" : "learners"} · by practice time · ${ago(now - at, false)}`,
                fr: `${b.total} ${b.total === 1 ? "apprenant" : "apprenants"} · par temps de pratique · ${ago(now - at, true)}`,
              })}
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-navy">
              <input type="checkbox" checked={!b.hidden} disabled={saving} onChange={toggleHidden} className="h-3.5 w-3.5 accent-[#F91D27]" data-testid="lb-show-me" />
              {t({ en: "Show me (first name + initial)", fr: "M’afficher (prénom + initiale)" })}
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
