"use client";

/**
 * "Put Parlé 7 on your home screen" — on the dashboard.
 *  - <InstallCard/>: a card with a small looping animation (tap → menu → the Parlé 7 icon lands on the home screen),
 *    "Show me how" and, where the browser allows it (Chrome/Edge/Samsung), a one-tap "Install".
 *  - <InstallCoach/>: the guide over the page. A big red-and-blue arrow bounces toward the browser's own button (it sits
 *    just outside the page: bottom right for iPhone Safari 26, bottom middle for older iPhones, top right for Chrome…),
 *    with a "Tap here" tag, the steps in the words the person will see, and the same animation. Opens by itself once a
 *    day on the dashboard (not after "Not now" for 7 days, never over another pop-up), from the card, or from
 *    `/app?install=1` (the reminder e-mail).
 * Nothing shows when the app is already opened from the home screen, or when the browser can't install (Firefox desktop).
 * Reduced motion: no bouncing, the animation shows its last frame.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
  AppWindow,
  Check,
  Ellipsis,
  EllipsisVertical,
  ExternalLink,
  Loader2,
  Menu,
  MonitorDown,
  PanelBottom,
  Plus,
  Share,
  SquarePlus,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { canGuide, type ArrowSpot, type DeviceInfo } from "@/lib/install/device";
import { placeName, STEPS, type Glyph } from "@/lib/install/steps";
import { canOneTap, INSTALL_OPEN, INSTALLED, KEYS, oneTapInstall, onInstallChange, snooze, snoozed, thisDevice } from "@/lib/install/client";

const RED = "#F91D27";
const BLUE = "#002654";

function useDevice() {
  const [d, setD] = useState<DeviceInfo | null>(null);
  const [oneTap, setOneTap] = useState(false);
  useEffect(() => {
    const read = () => {
      setD(thisDevice());
      setOneTap(canOneTap());
    };
    read();
    const off = onInstallChange(read);
    window.addEventListener(INSTALLED, read);
    return () => {
      off();
      window.removeEventListener(INSTALLED, read);
    };
  }, []);
  return { d, oneTap };
}

export function GlyphIcon({ g, size = 18 }: { g: Glyph; size?: number }) {
  const p = { size, strokeWidth: 2.2 };
  switch (g) {
    case "share":
      return <Share {...p} />;
    case "dots":
      return <Ellipsis {...p} />;
    case "dots-v":
      return <EllipsisVertical {...p} />;
    case "menu":
      return <Menu {...p} />;
    case "add-home":
      return <SquarePlus {...p} />;
    case "add":
      return <Plus {...p} />;
    case "install":
      return <MonitorDown {...p} />;
    case "dock":
      return <PanelBottom {...p} />;
    case "browser":
      return <ExternalLink {...p} />;
    case "check":
      return <Check {...p} />;
  }
}

/* ───────────────────────── the little animation ───────────────────────── */

/** 0 = tap the browser button · 1 = the menu opens, "Add to Home Screen" is tapped · 2 = Parlé 7 lands on the home screen */
function useStage(play: boolean, len = 3, ms = 2200) {
  const reduce = useReducedMotion();
  const [s, setS] = useState(reduce ? len - 1 : 0);
  useEffect(() => {
    if (reduce || !play) return;
    const id = setInterval(() => setS((x) => (x + 1) % len), ms);
    return () => clearInterval(id);
  }, [reduce, play, len, ms]);
  return reduce ? len - 1 : s;
}

function Finger({ x, y, show }: { x: string; y: string; show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          key={`${x}${y}`}
          className="pointer-events-none absolute z-20"
          style={{ left: x, top: y }}
          initial={{ opacity: 0, scale: 1.6 }}
          animate={{ opacity: 1, scale: [1.6, 1, 1, 1.25, 1] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, times: [0, 0.35, 0.6, 0.75, 1] }}
        >
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-maple-400 bg-maple-400/25" />
          <motion.span
            className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-maple-400"
            initial={{ scale: 1, opacity: 0.9 }}
            animate={{ scale: 2.4, opacity: 0 }}
            transition={{ duration: 0.9, delay: 0.55, repeat: 1 }}
          />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Where the browser's button sits on the mock screen (matches the real one). */
function buttonPos(spot: ArrowSpot): { x: string; y: string; top: boolean } {
  switch (spot) {
    case "bottom-right":
      return { x: "84%", y: "92%", top: false };
    case "bottom-center":
      return { x: "50%", y: "92%", top: false };
    case "top-center":
      return { x: "50%", y: "7%", top: true };
    default:
      return { x: "86%", y: "7%", top: true };
  }
}

export function InstallAnimation({ d, play = true, className }: { d: DeviceInfo; play?: boolean; className?: string }) {
  const { t } = useI18n();
  const stage = useStage(play);
  const desktop = d.form === "desktop";
  const pos = buttonPos(d.spot);
  const first = STEPS[d.method as keyof typeof STEPS]?.[0]?.glyph ?? "share";
  const label = d.method === "mac_safari" ? t({ en: "Add to Dock", fr: "Ajouter au Dock" }) : desktop ? t({ en: "Install Parlé 7", fr: "Installer Parlé 7" }) : t({ en: "Add to Home Screen", fr: "Sur l’écran d’accueil" });

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative shrink-0 overflow-hidden border-[5px] border-ink-900 bg-white",
        desktop ? "h-[118px] w-[176px] rounded-[14px]" : "h-[196px] w-[104px] rounded-[22px]",
        className,
      )}
    >
      {/* browser bar with the button */}
      <div className={cn("absolute inset-x-0 z-10 flex h-[16px] items-center gap-1 bg-light px-1.5", pos.top ? "top-0" : "bottom-0")}>
        <span className="h-[7px] flex-1 rounded-full bg-white" />
      </div>
      <motion.span
        className="absolute z-10 grid h-[15px] w-[15px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[5px] text-ink-900"
        style={{ left: pos.x, top: pos.y }}
        animate={stage === 0 ? { backgroundColor: ["rgba(249,29,39,0)", "rgba(249,29,39,0.22)", "rgba(249,29,39,0)"] } : { backgroundColor: "rgba(249,29,39,0)" }}
        transition={{ duration: 1.1 }}
      >
        <GlyphIcon g={first} size={10} />
      </motion.span>

      {/* page or home screen */}
      <AnimatePresence mode="wait">
        {stage < 2 ? (
          <motion.div key="page" className={cn("absolute inset-x-0 space-y-1.5 p-2", pos.top ? "top-[18px]" : "top-1")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <img src="/icons/icon-192.png" alt="" className="h-5 w-5 rounded-md" />
            <span className="block h-1.5 w-4/5 rounded-full bg-ink-900/80" />
            <span className="block h-1.5 w-3/5 rounded-full bg-navy/20" />
            <span className="mt-2 block h-7 rounded-md bg-maple-400/15" />
            <span className="block h-1.5 w-2/3 rounded-full bg-navy/15" />
          </motion.div>
        ) : (
          <motion.div key="home" className={cn("absolute inset-0 bg-ink-900 p-2", desktop ? "flex items-end justify-center" : "")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {desktop ? (
              <div className="flex items-end gap-1 rounded-lg bg-white/15 px-1.5 py-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-4 w-4 rounded-[5px] bg-white/35" />
                ))}
                <motion.img src="/icons/icon-192.png" alt="" className="h-5 w-5 rounded-[6px]" initial={{ y: -40, scale: 0.4 }} animate={{ y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 380, damping: 14, delay: 0.15 }} />
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <span key={i} className="aspect-square rounded-[7px] bg-white/20" />
                ))}
                <motion.span className="relative" initial={{ y: -70, scale: 0.4, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 13, delay: 0.15 }}>
                  <img src="/icons/icon-192.png" alt="" className="aspect-square w-full rounded-[7px]" />
                  <span className="mt-0.5 block text-center text-[6px] font-bold leading-none text-white">Parlé 7</span>
                </motion.span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* the browser's menu */}
      <AnimatePresence>
        {stage === 1 && (
          <motion.div
            key="sheet"
            className={cn("absolute z-10 rounded-[10px] bg-white p-1.5 shadow-[0_6px_20px_-6px_rgba(10,26,80,0.45)]", desktop ? "right-2 top-5 w-[110px]" : "inset-x-1 bottom-1")}
            initial={desktop ? { opacity: 0, scale: 0.85 } : { y: "100%" }}
            animate={desktop ? { opacity: 1, scale: 1 } : { y: 0 }}
            exit={desktop ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
          >
            {[0, 1].map((i) => (
              <span key={i} className="mb-1 block h-[11px] rounded-[4px] bg-light" />
            ))}
            <motion.span
              className="relative flex h-[16px] items-center gap-1 rounded-[5px] px-1 text-[6.5px] font-bold text-ink-900"
              animate={{ backgroundColor: ["#F2F5FA", "#F2F5FA", "rgba(249,29,39,0.18)"] }}
              transition={{ duration: 1.2, times: [0, 0.5, 1] }}
            >
              <SquarePlus size={8} strokeWidth={2.6} /> <span className="truncate">{label}</span>
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      <Finger x={pos.x} y={pos.y} show={stage === 0} />
      <Finger x={desktop ? "70%" : "42%"} y={desktop ? "54%" : "86%"} show={stage === 1} />
    </div>
  );
}

/* ───────────────────────── the arrow ───────────────────────── */

const SPOT_STYLE: Record<Exclude<ArrowSpot, "none">, { box: string; rotate: number; tag: string }> = {
  "bottom-right": { box: "right-[6%] bottom-[max(0.75rem,env(safe-area-inset-bottom))]", rotate: 180, tag: "right-0 bottom-full mb-2" },
  "bottom-center": { box: "left-1/2 -translate-x-1/2 bottom-[max(0.75rem,env(safe-area-inset-bottom))]", rotate: 180, tag: "left-1/2 -translate-x-1/2 bottom-full mb-2" },
  "top-right": { box: "right-[4%] top-2", rotate: 0, tag: "right-0 top-full mt-2" },
  "top-center": { box: "left-1/2 -translate-x-1/2 top-2", rotate: 0, tag: "left-1/2 -translate-x-1/2 top-full mt-2" },
};

/** Thick brand arrow (red, French Blue offset) that draws itself, then bounces toward the browser's button. */
export function BrandArrow({ spot, label }: { spot: Exclude<ArrowSpot, "none">; label: string }) {
  const reduce = useReducedMotion();
  const s = SPOT_STYLE[spot];
  const down = s.rotate === 180;
  const shaft = "M40 104 C 40 78, 30 58, 40 30";
  const head = "M22 46 L40 22 L58 46";
  return (
    <div className={cn("pointer-events-none fixed z-[91]", s.box)} data-testid="install-arrow" data-spot={spot}>
      <motion.div
        className="relative"
        animate={reduce ? undefined : { y: down ? [0, 12, 0] : [0, -12, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut", delay: 0.9 }}
      >
        {/* ripples where the button is */}
        {!reduce && (
          <span className={cn("absolute left-1/2 -translate-x-1/2", down ? "-bottom-3" : "-top-3")}>
            {[0, 0.6].map((dl) => (
              <motion.span
                key={dl}
                className="absolute -left-5 -top-5 h-10 w-10 rounded-full border-[3px] border-white"
                initial={{ scale: 0.4, opacity: 0.9 }}
                animate={{ scale: 2, opacity: 0 }}
                transition={{ duration: 1.4, repeat: Infinity, delay: 0.9 + dl }}
              />
            ))}
          </span>
        )}
        <svg width="80" height="116" viewBox="0 0 80 116" style={{ transform: `rotate(${s.rotate}deg)` }} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* French Blue offset layer (a flat "sticker" edge, not a glow) */}
          <g transform="translate(4 5)" stroke={BLUE} strokeWidth="15">
            <motion.path d={shaft} initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: "easeOut" }} />
            <motion.path d={head} initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.55 }} />
          </g>
          <g stroke={RED} strokeWidth="13">
            <motion.path d={shaft} initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: "easeOut" }} />
            <motion.path d={head} initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.55 }} />
          </g>
          <g stroke="#fff" strokeWidth="3" opacity="0.9">
            <motion.path d="M37 96 C 37 76, 29 60, 37 40" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.2 }} />
          </g>
        </svg>
        <motion.span
          className={cn("absolute whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-[14px] font-bold text-ink-900 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)]", s.tag)}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.75 }}
        >
          {label}
        </motion.span>
      </motion.div>
    </div>
  );
}

/* ───────────────────────── the guide over the page ───────────────────────── */

export function InstallCoach() {
  const { t } = useI18n();
  const { d, oneTap } = useDevice();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();

  // open: from the card / e-mail link, or once a day by itself (never over another pop-up)
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(INSTALL_OPEN, show);
    return () => window.removeEventListener(INSTALL_OPEN, show);
  }, []);
  useEffect(() => {
    if (!d || !canGuide(d)) return;
    const fromLink = new URLSearchParams(window.location.search).get("install") === "1";
    if (fromLink) {
      const u = new URL(window.location.href);
      u.searchParams.delete("install");
      window.history.replaceState(null, "", u.pathname + u.search + u.hash);
      setOpen(true);
      return;
    }
    const today = new Date().toLocaleDateString("en-CA");
    let last = "";
    try {
      last = localStorage.getItem(KEYS.coach) ?? "";
    } catch {}
    if (last === today || snoozed(KEYS.later, 7)) return;
    let tries = 0;
    const id = setInterval(() => {
      tries++;
      if (tries > 40) return clearInterval(id); // ~1 minute
      if (document.querySelector('[role="dialog"]') || document.visibilityState !== "visible") return;
      clearInterval(id);
      try {
        localStorage.setItem(KEYS.coach, today);
      } catch {}
      setOpen(true);
    }, 1500);
    return () => clearInterval(id);
  }, [d]);

  const steps = d ? STEPS[d.method as keyof typeof STEPS] ?? [] : [];
  // walk the steps in a loop so the eye follows them (stays on the one tapped)
  useEffect(() => {
    if (!open || reduce || steps.length < 2) return;
    const id = setInterval(() => setActive((a) => (a + 1) % steps.length), 2200);
    return () => clearInterval(id);
  }, [open, reduce, steps.length]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    if (d?.installed) setOpen(false);
  }, [d?.installed]);

  if (!d || !canGuide(d)) return null;
  const place = t(placeName(d.method));
  const tapHere = d.form === "desktop" ? t({ en: "Click here", fr: "Cliquez ici" }) : t({ en: "Tap here", fr: "Touchez ici" });
  const top = d.spot === "top-right" || d.spot === "top-center";

  const notNow = () => {
    snooze(KEYS.later);
    setOpen(false);
  };
  const install = async () => {
    setBusy(true);
    const ok = await oneTapInstall();
    setBusy(false);
    if (ok) setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="install-coach"
          className={cn("fixed inset-0 z-[90] flex justify-center bg-ink/70 px-4", top ? "items-start pt-[150px] sm:items-center sm:pt-0" : "items-start pt-[max(1rem,env(safe-area-inset-top))] sm:items-center")}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          data-testid="install-coach"
          data-method={d.method}
        >
          {d.spot !== "none" && !oneTap && <BrandArrow spot={d.spot} label={tapHere} />}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-title"
            className={cn(
              "relative w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-[28px] bg-white p-5 shadow-xl sm:p-6",
              // keep clear of the arrow at the browser's edge
              top ? "max-h-[calc(100dvh-170px)]" : "max-h-[calc(100dvh-200px)] sm:max-h-[calc(100dvh-180px)]",
            )}
            initial={{ y: top ? -30 : 30, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: top ? -30 : 30, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
          >
            <button type="button" onClick={() => setOpen(false)} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-slate-ink hover:bg-light" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={18} />
            </button>
            <div className="flex items-center gap-4 pr-8">
              <InstallAnimation d={d} play={open} className={d.form === "desktop" ? "" : "h-[132px] w-[70px] rounded-[16px] border-4"} />
              <div className="min-w-0">
                <h2 id="install-title" className="text-[20px] font-bold leading-tight text-navy">
                  {t({ en: `Add Parlé 7 to your ${place}`, fr: d.method === "mac_safari" ? "Ajoutez Parlé 7 au Dock" : d.method === "desktop_chromium" ? "Installez Parlé 7 sur votre ordinateur" : "Ajoutez Parlé 7 à votre écran d’accueil" })}
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-slate-ink">
                  {t({ en: "Open it in one tap like an app, full screen, and get your practice reminders.", fr: "Ouvrez-le d’un geste comme une app, en plein écran, et recevez vos rappels." })}
                </p>
              </div>
            </div>

            {oneTap ? (
              <button
                type="button"
                onClick={install}
                disabled={busy}
                data-testid="install-one-tap"
                className="mt-5 inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-maple-400 py-3.5 text-[17px] font-bold text-white transition hover:bg-maple disabled:opacity-70"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <AppWindow size={19} />}
                {t({ en: "Install Parlé 7", fr: "Installer Parlé 7" })}
              </button>
            ) : (
              <ol className="mt-4 space-y-2" data-testid="install-steps">
                {steps.map((s, i) => {
                  const on = i === active;
                  return (
                    <motion.li
                      key={i}
                      onMouseEnter={() => setActive(i)}
                      animate={{ scale: on ? 1 : 0.985 }}
                      className={cn("flex items-start gap-3 rounded-2xl border-2 p-2.5 transition-colors", on ? "border-maple-400 bg-maple-400/[0.06]" : "border-transparent bg-light")}
                    >
                      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors", on ? "bg-maple-400 text-white" : "bg-white text-ink-900")}>
                        <GlyphIcon g={s.glyph} />
                      </span>
                      <span className="min-w-0 pt-0.5">
                        <span className="block text-[15px] font-bold leading-snug text-navy">
                          <span className="mr-1.5 text-maple">{i + 1}.</span>
                          {t(s.title)}
                        </span>
                        {s.hint && (on || reduce) && (
                          <motion.span initial={reduce ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-0.5 block text-[13px] leading-snug text-slate-ink">
                            {t(s.hint)}
                          </motion.span>
                        )}
                      </span>
                    </motion.li>
                  );
                })}
              </ol>
            )}

            <div className="sticky -bottom-5 -mx-5 mt-2 flex gap-2 bg-white px-5 pb-0 pt-2 sm:-bottom-6 sm:-mx-6 sm:px-6">
              <button type="button" onClick={() => setOpen(false)} className="h-12 flex-1 rounded-2xl bg-ink-900 text-[15.5px] font-bold text-white transition hover:bg-navy" data-testid="install-got-it">
                {t({ en: "Got it", fr: "Compris" })}
              </button>
              <button type="button" onClick={notNow} className="h-12 rounded-2xl px-4 text-[15px] font-bold text-slate-ink transition hover:bg-light" data-testid="install-not-now">
                {t({ en: "Not now", fr: "Pas maintenant" })}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────── the dashboard card ───────────────────────── */

export function InstallCard() {
  const { t } = useI18n();
  const { d, oneTap } = useDevice();
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => setHidden(snoozed(KEYS.card, 3)), []);
  if (!d || !canGuide(d) || hidden) return null;

  const place = t(placeName(d.method));
  const close = () => {
    snooze(KEYS.card);
    setHidden(true);
  };
  const install = async () => {
    setBusy(true);
    await oneTapInstall();
    setBusy(false);
  };
  const open = () => window.dispatchEvent(new Event(INSTALL_OPEN));

  return (
    <section className="relative flex items-center gap-4 overflow-hidden rounded-[26px] border border-navy/[0.08] bg-white p-4 sm:gap-5 sm:p-5" data-testid="install-card">
      <InstallAnimation d={d} className={d.form === "desktop" ? "hidden sm:block" : "h-[132px] w-[72px] rounded-[16px] border-4"} />
      <div className="min-w-0 flex-1">
        <h2 className="pr-7 text-[17px] font-bold leading-tight text-navy sm:text-[19px]">
          {t({ en: `Put Parlé 7 on your ${place}`, fr: d.method === "mac_safari" ? "Mettez Parlé 7 dans le Dock" : d.method === "desktop_chromium" ? "Installez Parlé 7 sur votre ordinateur" : "Mettez Parlé 7 sur votre écran d’accueil" })}
        </h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-slate-ink sm:text-[14px]">
          {t({ en: "One tap to practise, like a real app. Takes 10 seconds.", fr: "Un geste pour pratiquer, comme une vraie app. 10 secondes suffisent." })}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {oneTap ? (
            <button type="button" onClick={install} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-xl bg-maple-400 px-4 text-[15px] font-bold text-white transition hover:bg-maple disabled:opacity-70" data-testid="install-card-one-tap">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <AppWindow size={17} />}
              {t({ en: "Install", fr: "Installer" })}
            </button>
          ) : null}
          <button
            type="button"
            onClick={open}
            className={cn("inline-flex h-11 items-center gap-2 rounded-xl px-4 text-[15px] font-bold transition", oneTap ? "bg-light text-navy hover:bg-navy/10" : "bg-maple-400 text-white hover:bg-maple")}
            data-testid="install-card-open"
          >
            {t({ en: "Show me how", fr: "Montrez-moi" })}
          </button>
        </div>
      </div>
      <button type="button" onClick={close} className="absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full text-slate-ink/70 hover:bg-light hover:text-navy" aria-label={t({ en: "Hide for now", fr: "Masquer pour le moment" })}>
        <X size={16} />
      </button>
    </section>
  );
}
