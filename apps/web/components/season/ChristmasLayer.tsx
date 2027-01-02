"use client";

/**
 * "Noël en français" — the Christmas layer on every page of Parlé 7 (public site EN/FR, learner app, staff admin).
 * Mounted once in Providers, loaded lazily (no cost on first paint), only between 1 Dec and 6 Jan.
 *
 *  - snow + twinkling stars (canvas) and a string of lights along the top, everywhere;
 *  - Santa's sleigh crosses the sky now and then — tap Santa: bells, a "Ho ho ho !", and he drops a present that opens
 *    into today's French Christmas word (the advent word);
 *  - word flakes: every so often a big snowflake carrying a French winter word drifts down — catch it (tap) to hear it
 *    and see the English; the 20 words are counted on the device ("6 / 20 caught");
 *  - Santa hat on the Parlé 7 logo (CSS, `html.xmas`), a small ❄ button to switch the decorations off (remembered).
 *
 * Calmer where people concentrate: task screens (questions, exams, lessons, speaking) and the admin keep the lights and a
 * light snowfall only; a teacher's own pages have nothing. Reduced motion: lights and a still sprinkle of stars, nothing moves.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Snowflake, Volume2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { isFocusRoute } from "@/lib/nav";
import { ADVENT, CAUGHT_KEY, decorFor, inSeason, OFF_KEY, readList, SNOW_WORDS, todaysDoor } from "@/lib/season/christmas";
import { sayFr } from "@/components/course/sound";
import { Snow, cheer } from "./Snow";
import { Lights } from "./Lights";
import { GiftArt, SleighArt } from "./SantaArt";
import { jingle } from "./sound";

export const XMAS_TOGGLE = "p7:xmas-toggle";

type Toast = { key: number; emoji: string; fr: string; en: string; extra?: string; hint?: string };

function useOff() {
  const [off, setOff] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        setOff(localStorage.getItem(OFF_KEY) === "1");
      } catch {
        setOff(false);
      }
    };
    read();
    window.addEventListener(XMAS_TOGGLE, read);
    return () => window.removeEventListener(XMAS_TOGGLE, read);
  }, []);
  return off;
}

export function setXmasOff(off: boolean) {
  try {
    if (off) localStorage.setItem(OFF_KEY, "1");
    else localStorage.removeItem(OFF_KEY);
  } catch {}
  window.dispatchEvent(new Event(XMAS_TOGGLE));
}

/* ───────────── Santa's sleigh ───────────── */

function Sleigh({ onGift }: { onGift: (x: number, y: number) => void }) {
  const { t } = useI18n();
  const [run, setRun] = useState(0);
  const [hoho, setHoho] = useState(false);
  const [gift, setGift] = useState<{ x: number; y: number } | null>(null);
  const [lane, setLane] = useState(90);
  const ref = useRef<HTMLButtonElement>(null);
  const tapped = useRef(false);

  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const next = (first: boolean) => {
      id = setTimeout(() => {
        if (document.visibilityState === "visible") {
          setLane(70 + Math.round(Math.random() * Math.min(220, window.innerHeight * 0.25)));
          tapped.current = false;
          setRun((r) => r + 1);
        }
        next(false);
      }, first ? 5000 : 40000 + Math.random() * 35000);
    };
    next(true);
    return () => clearTimeout(id);
  }, []);

  const tap = () => {
    if (tapped.current) return;
    tapped.current = true;
    jingle();
    setHoho(true);
    setTimeout(() => setHoho(false), 1800);
    const r = ref.current?.getBoundingClientRect();
    if (r) {
      setGift({ x: r.left + r.width * 0.12, y: r.top + r.height * 0.5 });
      cheer({ x: r.left + r.width * 0.3, y: r.top + r.height * 0.5 });
    }
  };

  return (
    <>
      <AnimatePresence>
        {run > 0 && (
          <motion.button
            key={run}
            ref={ref}
            type="button"
            onClick={tap}
            aria-label={t({ en: "Santa’s sleigh — tap for a present", fr: "Le traîneau du Père Noël — touchez pour un cadeau" })}
            className="fixed left-0 z-[47] w-[220px] cursor-pointer sm:w-[300px]"
            style={{ top: lane }}
            initial={{ x: -340, y: 0, rotate: -4 }}
            animate={{ x: (typeof window === "undefined" ? 1400 : window.innerWidth) + 40, y: [0, -26, 8, -18, 0], rotate: [-4, 2, -3, 1, -2] }}
            transition={{ duration: 13, ease: "linear", y: { duration: 13, ease: "easeInOut" }, rotate: { duration: 13 } }}
            data-testid="xmas-sleigh"
          >
            <SleighArt className="w-full drop-shadow-[0_6px_10px_rgba(10,26,80,0.25)]" />
            {/* sparkle trail */}
            <span className="xmas-trail" aria-hidden="true" />
            <AnimatePresence>
              {hoho && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.5, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute -top-9 left-[18%] whitespace-nowrap rounded-full bg-white px-3 py-1 text-[14px] font-bold text-maple shadow-md"
                >
                  Ho ho ho ! Joyeux Noël !
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {gift && (
          <motion.button
            key={`${gift.x}-${gift.y}`}
            type="button"
            className="fixed z-[48] h-14 w-14"
            style={{ left: gift.x, top: gift.y }}
            initial={{ y: 0, rotate: 0, scale: 0.6 }}
            animate={{ y: "45vh", rotate: [0, -12, 10, -6, 0], scale: 1 }}
            transition={{ duration: 2.2, ease: [0.3, 0.1, 0.6, 1] }}
            onAnimationComplete={() => {
              const r = { x: gift.x + 28, y: gift.y + window.innerHeight * 0.45 };
              cheer({ ...r, big: true });
              setGift(null);
              onGift(r.x, r.y);
            }}
            aria-label={t({ en: "A present from Santa", fr: "Un cadeau du Père Noël" })}
          >
            <GiftArt className="h-full w-full" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

/* ───────────── catchable word flakes ───────────── */

function WordFlakes({ onCatch }: { onCatch: (w: (typeof SNOW_WORDS)[number], x: number, y: number) => void }) {
  const [flakes, setFlakes] = useState<{ id: number; w: (typeof SNOW_WORDS)[number]; left: number; dur: number }[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    let id: ReturnType<typeof setTimeout>;
    const spawn = (first: boolean) => {
      id = setTimeout(() => {
        if (document.visibilityState === "visible") {
          const caught = (() => {
            try {
              return new Set(readList(localStorage.getItem(CAUGHT_KEY)));
            } catch {
              return new Set<string>();
            }
          })();
          const pool = SNOW_WORDS.filter((w) => !caught.has(w.id));
          const list = pool.length ? pool : SNOW_WORDS;
          const w = list[Math.floor(Math.random() * list.length)];
          seq.current += 1;
          const f = { id: seq.current, w, left: 6 + Math.random() * 78, dur: 16 + Math.random() * 6 };
          setFlakes((xs) => [...xs.slice(-2), f]);
        }
        spawn(false);
      }, first ? 9000 : 22000 + Math.random() * 16000);
    };
    spawn(true);
    return () => clearTimeout(id);
  }, []);

  return (
    <AnimatePresence>
      {flakes.map((f) => (
        <motion.button
          key={f.id}
          type="button"
          className="xmas-wordflake fixed top-0 z-[47] grid place-items-center"
          style={{ left: `${f.left}vw` }}
          initial={{ y: -90, opacity: 0, rotate: -20 }}
          animate={{ y: "105vh", opacity: [0, 1, 1, 1, 0.6], rotate: 20, x: [0, 28, -22, 26, -10] }}
          exit={{ scale: 1.6, opacity: 0, transition: { duration: 0.35 } }}
          transition={{ duration: f.dur, ease: "linear", x: { duration: f.dur, ease: "easeInOut" } }}
          onAnimationComplete={() => setFlakes((xs) => xs.filter((x) => x.id !== f.id))}
          onClick={(e) => {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            setFlakes((xs) => xs.filter((x) => x.id !== f.id));
            onCatch(f.w, r.left + r.width / 2, r.top + r.height / 2);
          }}
          aria-label={`${f.w.fr} — catch the word`}
          data-testid="xmas-wordflake"
        >
          <Snowflake className="absolute h-[74px] w-[74px] text-[#8fb3e6]" strokeWidth={1.4} aria-hidden="true" />
          <span className="relative rounded-full bg-white px-2.5 py-1 text-[13px] font-bold text-ink-900 shadow-[0_4px_14px_-4px_rgba(0,38,84,0.5)] ring-2 ring-maple-400/70">
            {f.w.fr}
          </span>
        </motion.button>
      ))}
    </AnimatePresence>
  );
}

/* ───────────── the toast that teaches ───────────── */

function WordToast({ toast, onClose }: { toast: Toast | null; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(onClose, 9000);
    return () => clearTimeout(id);
  }, [toast, onClose]);
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.key}
          role="status"
          className="fixed inset-x-3 z-[85] mx-auto max-w-[400px]"
          style={{ top: "calc(env(safe-area-inset-top) + 40px)" }}
          initial={{ y: -30, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -20, opacity: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 24 }}
          data-testid="xmas-toast"
        >
          <div className="relative overflow-hidden rounded-[22px] bg-ink-900 p-4 pr-12 text-white shadow-[0_18px_40px_-14px_rgba(0,38,84,0.7)]">
            <span className="xmas-snowcap" aria-hidden="true" />
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-[26px]">{toast.emoji}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[19px] font-bold leading-tight">{toast.fr}</span>
                  <button
                    type="button"
                    onClick={() => void sayFr(toast.fr)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-maple-400 text-white transition hover:bg-maple"
                    aria-label={t({ en: "Listen", fr: "Écouter" })}
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
                <div className="text-[14px] text-white/80">{toast.en}</div>
              </div>
            </div>
            {toast.extra && <p className="mt-2 text-[13px] leading-snug text-white/85">{toast.extra}</p>}
            {toast.hint && <p className="mt-1.5 text-[12.5px] font-semibold text-[#F5B82E]">{toast.hint}</p>}
            <button type="button" onClick={onClose} className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full text-white/70 hover:bg-white/10" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────── the switch ───────────── */

function Toggle({ off, place }: { off: boolean; place: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setXmasOff(!off)}
      className={`fixed z-[48] grid h-10 w-10 place-items-center rounded-full border shadow-sm transition ${off ? "border-navy/15 bg-white text-navy/60" : "border-maple-400/30 bg-white text-maple-400"} ${place}`}
      aria-pressed={!off}
      aria-label={off ? t({ en: "Turn Christmas decorations on", fr: "Activer les décorations de Noël" }) : t({ en: "Turn Christmas decorations off", fr: "Désactiver les décorations de Noël" })}
      title={off ? t({ en: "Snow and lights: off", fr: "Neige et lumières : désactivées" }) : t({ en: "Snow and lights: on", fr: "Neige et lumières : activées" })}
      data-testid="xmas-toggle"
    >
      <Snowflake size={18} className={off ? "" : "xmas-spin"} />
    </button>
  );
}

/* ───────────── the layer ───────────── */

export default function ChristmasLayer() {
  const { t, locale } = useI18n();
  const path = usePathname() ?? "/";
  const off = useOff();
  const reduce = useReducedMotion();
  const [season, setSeason] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("xmas"); // ?xmas=1 previews outside the season (staff/QA)
    setSeason(inSeason(new Date()) || q === "1");
    const on = () => setNarrow(window.innerWidth < 640);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  const active = season && off === false;
  useEffect(() => {
    document.documentElement.classList.toggle("xmas", active);
  }, [active]);

  const closeToast = useCallback(() => setToast(null), []);
  const catchWord = useCallback(
    (w: (typeof SNOW_WORDS)[number], x: number, y: number) => {
      cheer({ x, y });
      void sayFr(w.fr);
      let n = 0;
      try {
        const list = new Set(readList(localStorage.getItem(CAUGHT_KEY)));
        list.add(w.id);
        n = list.size;
        localStorage.setItem(CAUGHT_KEY, JSON.stringify([...list]));
      } catch {}
      setToast({
        key: Date.now(),
        emoji: "❄️",
        fr: w.fr,
        en: w.en,
        hint:
          n >= SNOW_WORDS.length
            ? t({ en: `All ${SNOW_WORDS.length} words caught — bravo, golden snowflake!`, fr: `Les ${SNOW_WORDS.length} mots attrapés — bravo, flocon d’or !` })
            : t({ en: `${n} / ${SNOW_WORDS.length} snow words caught`, fr: `${n} / ${SNOW_WORDS.length} mots de neige attrapés` }),
      });
    },
    [t],
  );
  const giftWord = useCallback(() => {
    const d = todaysDoor(new Date()) ?? 24;
    const a = ADVENT[d - 1];
    void sayFr(a.word);
    setToast({
      key: Date.now(),
      emoji: a.emoji,
      fr: a.word,
      en: a.en,
      extra: locale === "fr" ? a.note.fr : a.note.en,
      hint: t({ en: "Santa’s present: today’s word in the advent calendar", fr: "Le cadeau du Père Noël : le mot du jour du calendrier de l’Avent" }),
    });
  }, [locale, t]);

  if (!season || off === null) return null;

  const admin = path.startsWith("/admin");
  const focus = isFocusRoute(path);
  const { none, calm, lights, button } = decorFor(path, focus);
  if (none) return null;
  const appTabs = path.startsWith("/app") && button;

  return (
    <>
      {active && (
        <>
          <Snow density={calm ? 0.35 : narrow ? 0.7 : 1} still={!!reduce} />
          {lights && <Lights small={narrow} />}
          {!calm && !reduce && <Sleigh onGift={giftWord} />}
          {!calm && !reduce && <WordFlakes onCatch={catchWord} />}
          <WordToast toast={toast} onClose={closeToast} />
        </>
      )}
      {button && (
        <Toggle
          off={!!off}
          place={
            appTabs
              ? "left-3 bottom-[calc(6.6rem+env(safe-area-inset-bottom))] lg:left-auto lg:right-[5.5rem] lg:bottom-6"
              : admin
                ? "right-4 bottom-4"
                : "left-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-4" // above the phone's "Start free" bar
          }
        />
      )}
    </>
  );
}
