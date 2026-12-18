"use client";

/**
 * "Le calendrier de l'Avent" — 24 doors, one French Christmas word a day (1–24 Dec, the learner's own date), each with
 * audio, an example sentence and something true about Christmas in France or Québec. Free for everyone, no account data:
 * opened doors are remembered on the device. Today's door wiggles; a door flips open in 3D with a burst of stars.
 */
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Gift, Lock, Volume2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { ADVENT, ADVENT_KEY, daysToChristmas, doorOpen, inSeason, readList, todaysDoor, type AdventWord } from "@/lib/season/christmas";
import { cheer } from "@/lib/season/cheer";
import { sayFr } from "@/components/course/sound";
import { GiftArt, SleighArt } from "./SantaArt";
import { jingle } from "./sound";

const DOOR_COLORS = ["bg-maple-400 text-white", "bg-white text-ink-900", "bg-[#1b8a4b] text-white", "bg-[#F5B82E] text-ink-900", "bg-ink-900 text-white ring-1 ring-white/20"];
// a pleasing, non-sequential arrangement like a real calendar
const ORDER = [7, 18, 3, 22, 12, 1, 15, 24, 9, 5, 20, 14, 2, 11, 17, 23, 6, 19, 10, 4, 21, 13, 8, 16];

function useOpened() {
  const [opened, setOpened] = useState<Set<number>>(new Set());
  useEffect(() => {
    try {
      setOpened(new Set(readList(localStorage.getItem(ADVENT_KEY)).map(Number)));
    } catch {}
  }, []);
  const open = (d: number) =>
    setOpened((s) => {
      const n = new Set(s).add(d);
      try {
        localStorage.setItem(ADVENT_KEY, JSON.stringify([...n]));
      } catch {}
      return n;
    });
  return { opened, open };
}

function WordCard({ w, onClose }: { w: AdventWord; onClose: () => void }) {
  const { t, locale } = useI18n();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[88] flex items-center justify-center bg-ink/60 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="advent-word"
        className="relative w-full max-w-[420px] overflow-hidden rounded-[28px] bg-white text-center shadow-xl"
        initial={{ rotateY: 90, scale: 0.8 }}
        animate={{ rotateY: 0, scale: 1 }}
        exit={{ rotateY: -90, opacity: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 20 }}
        style={{ transformPerspective: 900 }}
        data-testid="advent-card"
      >
        <div className="xmas-ribbon h-3" aria-hidden="true" />
        <button type="button" onClick={onClose} className="absolute right-3 top-5 grid h-10 w-10 place-items-center rounded-full text-slate-ink hover:bg-light" aria-label={t({ en: "Close", fr: "Fermer" })}>
          <X size={18} />
        </button>
        <div className="px-6 pb-6 pt-5">
          <div className="text-[13px] font-bold text-maple">{t({ en: `Door ${w.day} · ${w.day} December`, fr: `Porte ${w.day} · ${w.day} décembre` })}</div>
          <div className="xmas-float mx-auto mt-3 text-[64px] leading-none" aria-hidden="true">{w.emoji}</div>
          <div className="mt-3 flex items-center justify-center gap-2">
            <h2 id="advent-word" className="text-[28px] font-bold text-navy">{w.word}</h2>
            <button type="button" onClick={() => void sayFr(w.word)} className="grid h-10 w-10 place-items-center rounded-full bg-maple-400 text-white transition hover:bg-maple" aria-label={t({ en: "Listen", fr: "Écouter" })} data-testid="advent-listen">
              <Volume2 size={18} />
            </button>
          </div>
          <div className="text-[16px] text-slate-ink">{w.en}</div>
          <button type="button" onClick={() => void sayFr(w.example, true)} className="mt-4 block w-full rounded-2xl bg-light px-4 py-3 text-left transition hover:bg-navy/[0.06]">
            <span className="flex items-start gap-2 text-[15.5px] font-semibold text-navy">
              <Volume2 size={15} className="mt-1 shrink-0 text-maple-400" />
              {w.example}
            </span>
            <span className="mt-0.5 block pl-6 text-[13.5px] text-slate-ink">{w.exampleEn}</span>
          </button>
          <p className="mt-3 text-left text-[14px] leading-relaxed text-slate-ink">
            <span className="font-bold text-navy">{t({ en: "Did you know? ", fr: "Le saviez-vous ? " })}</span>
            {locale === "fr" ? w.note.fr : w.note.en}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function AdventCalendar() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [now, setNow] = useState<Date | null>(null);
  const { opened, open } = useOpened();
  const [show, setShow] = useState<AdventWord | null>(null);
  useEffect(() => setNow(new Date()), []);
  const today = now ? todaysDoor(now) : null;
  const left = now ? daysToChristmas(now) : null;
  const doors = useMemo(() => ORDER.map((d) => ADVENT[d - 1]), []);

  const tap = (w: AdventWord, el: HTMLElement) => {
    if (!now || !doorOpen(w.day, now)) return;
    const r = el.getBoundingClientRect();
    if (!opened.has(w.day)) {
      jingle();
      cheer({ x: r.left + r.width / 2, y: r.top + r.height / 2, big: true });
      open(w.day);
    }
    void sayFr(w.word);
    setShow(w);
  };

  return (
    <div className="space-y-5" data-testid="advent">
      <section className="relative overflow-hidden rounded-[30px] bg-ink-900 px-5 pb-6 pt-8 text-white sm:px-8">
        <span className="xmas-snowcap" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[2rem] font-bold leading-tight tracking-[-0.02em] sm:text-[2.5rem]">{t({ en: "The French advent calendar", fr: "Le calendrier de l’Avent" })}</h1>
            <p className="mt-2 max-w-[520px] text-[15px] leading-relaxed text-white/80">
              {t({ en: "One door a day until Christmas: a French word you’ll really use, its sound, a sentence and a true story from France or Québec.", fr: "Une porte par jour jusqu’à Noël : un mot français utile, sa prononciation, une phrase et une vraie histoire de France ou du Québec." })}
            </p>
          </div>
          <div className="rounded-2xl bg-white/10 px-4 py-3 text-center">
            <div className="text-[2.2rem] font-bold leading-none">{left === null ? "🎄" : left === 0 ? "🎁" : left}</div>
            <div className="mt-1 text-[12.5px] text-white/80">
              {left === null ? t({ en: "Joyeux Noël !", fr: "Joyeux Noël !" }) : left === 0 ? t({ en: "It’s Christmas!", fr: "C’est Noël !" }) : t({ en: left === 1 ? "day to Christmas" : "days to Christmas", fr: left === 1 ? "jour avant Noël" : "jours avant Noël" })}
            </div>
          </div>
        </div>
        <SleighArt className={cn("pointer-events-none mt-4 w-[260px] opacity-95 sm:w-[340px]", !reduce && "xmas-float")} />
        <div className="mt-2 text-[13px] font-semibold text-[#F5B82E]">
          {t({ en: `${opened.size} of 24 doors opened`, fr: `${opened.size} portes ouvertes sur 24` })}
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 sm:gap-3" role="list">
        {doors.map((w, i) => {
          const can = !!now && doorOpen(w.day, now);
          const isToday = today === w.day;
          const done = opened.has(w.day);
          return (
            <motion.button
              role="listitem"
              type="button"
              key={w.day}
              onClick={(e) => tap(w, e.currentTarget)}
              disabled={!can}
              initial={reduce ? false : { opacity: 0, y: 14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduce ? 0 : i * 0.025, type: "spring", stiffness: 300, damping: 24 }}
              whileHover={can && !reduce ? { y: -4, rotate: i % 2 ? 2 : -2 } : undefined}
              whileTap={can ? { scale: 0.94 } : undefined}
              className={cn(
                "relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-2xl border-2 text-center transition",
                done ? "border-[#F5B82E] bg-white text-ink-900" : DOOR_COLORS[i % DOOR_COLORS.length],
                !done && "border-transparent",
                isToday && !done && "xmas-wiggle ring-4 ring-[#F5B82E]",
                !can && "opacity-55",
              )}
              aria-label={can ? t({ en: `Door ${w.day}${done ? `: ${w.word}` : ""}`, fr: `Porte ${w.day}${done ? ` : ${w.word}` : ""}` }) : t({ en: `Door ${w.day}, opens on ${w.day} December`, fr: `Porte ${w.day}, s’ouvre le ${w.day} décembre` })}
              data-testid={`advent-door-${w.day}`}
            >
              {done ? (
                <>
                  <span className="text-[26px] leading-none sm:text-[30px]" aria-hidden="true">{w.emoji}</span>
                  <span className="mt-1 line-clamp-2 px-1 text-[11px] font-bold leading-tight sm:text-[12.5px]">{w.word}</span>
                </>
              ) : (
                <>
                  <span className="text-[26px] font-bold leading-none sm:text-[32px]">{w.day}</span>
                  {can ? (
                    isToday ? <Gift size={16} className="mt-1 opacity-90" aria-hidden="true" /> : <span className="mt-1 text-[10.5px] font-semibold opacity-80">{t({ en: "Open", fr: "Ouvrir" })}</span>
                  ) : (
                    <Lock size={13} className="mt-1 opacity-70" aria-hidden="true" />
                  )}
                </>
              )}
              <span className="xmas-snowcap" aria-hidden="true" />
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>{show && <WordCard key={show.day} w={show} onClose={() => setShow(null)} />}</AnimatePresence>
    </div>
  );
}

/** Dashboard card: today's door + a mini sleigh. Only in season (and the `?xmas=1` preview). */
export function AdventCard() {
  const { t } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  const [preview, setPreview] = useState(false);
  const { opened } = useOpened();
  useEffect(() => {
    setNow(new Date());
    setPreview(new URLSearchParams(window.location.search).get("xmas") === "1");
  }, []);
  if (!now || (!inSeason(now) && !preview)) return null;
  const today = todaysDoor(now);
  const left = daysToChristmas(now);
  const doneToday = today !== null && opened.has(today);

  return (
    <Link href="/app/advent" className="group relative block overflow-hidden rounded-[26px] bg-ink-900 p-5 text-white transition hover:-translate-y-0.5 sm:p-6" data-testid="advent-home">
      <span className="xmas-snowcap" aria-hidden="true" />
      <div className="relative flex items-center gap-4">
        <span className={cn("grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-maple-400", !doneToday && "xmas-wiggle")}>
          <GiftArt className="h-11 w-11" color="#ffffff" ribbon="#F5B82E" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-[#F5B82E]">
            {left === null ? t({ en: "Joyeux Noël !", fr: "Joyeux Noël !" }) : left === 0 ? t({ en: "C’est Noël !", fr: "C’est Noël !" }) : t({ en: `${left} ${left === 1 ? "day" : "days"} to Christmas`, fr: `${left} ${left === 1 ? "jour" : "jours"} avant Noël` })}
          </div>
          <h2 className="mt-0.5 text-[19px] font-bold leading-tight sm:text-[21px]">
            {today === null
              ? t({ en: "Catch up on the advent calendar", fr: "Rattrapez le calendrier de l’Avent" })
              : doneToday
                ? t({ en: `Door ${today} is open — see you tomorrow`, fr: `La porte ${today} est ouverte — à demain` })
                : t({ en: `Open door ${today}: today’s French Christmas word`, fr: `Ouvrez la porte ${today} : le mot de Noël du jour` })}
          </h2>
          <p className="mt-1 text-[13.5px] text-white/75">{t({ en: `${opened.size} of 24 words collected · catch the words falling in the snow too`, fr: `${opened.size} mots sur 24 · attrapez aussi les mots qui tombent dans la neige` })}</p>
        </div>
        <SleighArt className="hidden w-[170px] shrink-0 sm:block xmas-float" />
      </div>
    </Link>
  );
}
