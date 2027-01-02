"use client";
/** New onboarding, sample for approval (test site only): nothing is saved and no account is needed. */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Briefcase, Check, Compass, Flag, GraduationCap, Heart, Mic, MicOff, Minus, Plane, Plus, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { Dots } from "@/components/onboarding/Dots";
import { Host, You, type Mood } from "@/components/onboarding/Host";
import { EMPTY_CHECK, LevelCheck, type LevelCheckState } from "@/components/onboarding/LevelCheck";
import { Tap } from "@/components/onboarding/Tap";
import { cn } from "@/lib/cn";
import { ANCHOR_CHIPS, DEFAULT_TARGETS, L1_OPTIONS, SKILL_LABEL } from "@/lib/goals";
import { fx, setQuiet, unlock } from "@/lib/onboarding/fx";
import { hoursThisYear, lineStops, monthAfter } from "@/lib/onboarding/plan";
import { FRENCH, SAY, WORDS, type SayId } from "@/lib/onboarding/script";
import { lineSeconds, useVoice } from "@/lib/onboarding/useVoice";
import type { GoalType, Skill } from "@/lib/types";

const STEPS = ["hello", "name", "goal", "target", "exam", "win", "level", "quiz", "lang", "time", "when", "voice", "dots", "build", "plan"] as const;
type Step = (typeof STEPS)[number];
const DARK = new Set<Step | "wake">(["wake", "hello", "win", "dots"]);
const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];
const EASE = [0.16, 1, 0.3, 1] as const;

const GOALS: { id: GoalType; icon: ReactNode; title: string; sub: string; say: SayId }[] = [
  { id: "EXPRESS_ENTRY", icon: <Plane size={22} />, title: "Canadian PR", sub: "More points for Express Entry", say: "goal_pr" },
  { id: "WORK_PERMIT", icon: <Briefcase size={22} />, title: "A longer work permit", sub: "Stay and work in Canada", say: "goal_work" },
  { id: "CITIZENSHIP", icon: <Flag size={22} />, title: "Citizenship", sub: "Prove my French", say: "goal_citizen" },
  { id: "CAREER", icon: <Heart size={22} />, title: "Something else", sub: "Work, family, or just for me", say: "goal_other" },
];
const KNOWS = [
  { id: "zero", title: "None yet", sub: "Start me from zero", bars: 0 },
  { id: "few", title: "A few words", sub: "Hello, thank you, numbers", bars: 1 },
  { id: "chat", title: "Simple conversations", sub: "I get by, slowly", bars: 2 },
  { id: "good", title: "I’m comfortable", sub: "I need the exam score", bars: 3 },
];

/** What Soya is saying, word by word in time with the voice. French words are coloured: they are the ones to learn. */
function Caption({ id, dark, big }: { id: SayId; dark: boolean; big?: boolean }) {
  const reduce = useReducedMotion();
  const parts = useMemo(() => {
    const total = SAY[id].length;
    let at = 0;
    return SAY[id].split(FRENCH).flatMap((chunk, i) =>
      (i % 2 ? [chunk] : chunk.split(/(?<= )/)).filter(Boolean).map((w) => {
        const p = { w, fr: i % 2 === 1, at: at / total };
        at += w.length;
        return p;
      }),
    );
  }, [id]);
  const d = lineSeconds(id) * 0.9;
  return (
    <p aria-live="polite" className={cn("text-balance font-bold leading-[1.22] tracking-[-0.015em]", big ? "text-[27px] sm:text-[38px]" : "text-[22px] sm:text-[30px]", dark ? "text-white" : "text-navy")} data-testid="caption" data-line={id}>
      <span className="sr-only">{SAY[id]}</span>
      <span aria-hidden>
        {parts.map((p, i) => (
          <motion.span
            key={id + i}
            className={cn("inline-block whitespace-pre", p.fr && (dark ? "text-gold-300" : "text-maple"))}
            initial={reduce ? false : { opacity: 0, y: 12, scale: p.fr ? 0.6 : 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={p.fr ? { delay: p.at * d, type: "spring", stiffness: 420, damping: 14 } : { delay: p.at * d, duration: 0.28, ease: EASE }}
          >
            {p.w}
          </motion.span>
        ))}
      </span>
    </p>
  );
}

/** Answer cards: the picked one turns blue (the learner's colour) and the others step back. */
function Answers<T extends string>({ items, picked, onPick, cols = 1, dark = false }: { items: { id: T; title: string; sub?: string; icon?: ReactNode }[]; picked: T | null; onPick: (id: T, i: number) => void; cols?: 1 | 2; dark?: boolean }) {
  return (
    <div className={cn("grid gap-2.5", cols === 2 && "grid-cols-2")} role="group">
      {items.map((o, i) => {
        const on = picked === o.id;
        return (
          <motion.div key={o.id} initial={{ opacity: 0, y: 34, scale: 0.94 }} animate={{ opacity: picked && !on ? 0.35 : 1, y: 0, scale: on ? 1.025 : picked ? 0.97 : 1 }} transition={{ type: "spring", stiffness: 340, damping: 24, delay: picked ? 0 : 0.12 + i * 0.055 }}>
            <Tap
              aria-pressed={on}
              onTap={() => onPick(o.id, i)}
              className={cn("flex w-full items-center gap-3.5 rounded-[20px] px-4 text-left shadow-[0_4px_0_rgba(10,26,80,0.10)] transition-[transform,box-shadow,background-color,color] duration-150 active:translate-y-1 active:shadow-none", cols === 2 ? "min-h-[58px] py-2.5" : "min-h-[68px] py-3", on ? (dark ? "bg-gold-300 text-navy" : "bg-ink-900 text-white") : "bg-white text-navy")}
            >
              {o.icon && <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", on ? "bg-white/15" : "bg-light text-navy")}>{o.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className={cn("block font-bold leading-tight", cols === 2 ? "text-[15.5px]" : "text-[17px]")}>{o.title}</span>
                {o.sub && <span className={cn("mt-0.5 block text-[14px] leading-snug", on ? "text-white/75" : "text-slate-ink")}>{o.sub}</span>}
              </span>
              {on && (
                <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}>
                  <Check size={22} strokeWidth={3} />
                </motion.span>
              )}
            </Tap>
          </motion.div>
        );
      })}
    </div>
  );
}

function Big({ children, onTap, dark, disabled }: { children: ReactNode; onTap: () => void; dark?: boolean; disabled?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ type: "spring", stiffness: 320, damping: 26 }}>
      <Tap data-testid="next" disabled={disabled} onTap={onTap} className={cn("h-[58px] w-full rounded-full text-[18px] font-bold transition-[transform,box-shadow,opacity] duration-150 active:translate-y-1 active:shadow-none disabled:opacity-35", dark ? "bg-white text-navy shadow-[0_5px_0_rgba(255,255,255,0.28)]" : "bg-maple text-white shadow-[0_5px_0_#8f0b13]")}>
        {children}
      </Tap>
    </motion.div>
  );
}

export function OnboardingSample() {
  const voice = useVoice();
  const reduce = useReducedMotion();
  const [step, setStep] = useState<Step | "wake">("wake");
  const [line, setLine] = useState<SayId | null>(null);
  const [mood, setMood] = useState<Mood>("sleep");
  const [beat, setBeat] = useState<number | undefined>(undefined);
  const [look, setLook] = useState<[number, number]>([0, 0]);
  const [answered, setAnswered] = useState(false);
  const [words, setWords] = useState<string[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [wipe, setWipe] = useState({ dark: true, x: 0, y: 0, n: 0 });
  const [gather, setGather] = useState(false);
  const [count, setCount] = useState(0);
  const [met, setMet] = useState(false);
  const [ended, setEnded] = useState(false);
  const [edit, setEdit] = useState(false);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 768px)");
    const f = () => setWide(q.matches);
    f();
    q.addEventListener("change", f);
    return () => q.removeEventListener("change", f);
  }, []);

  const [name, setName] = useState("");
  const [goal, setGoal] = useState<GoalType | null>(null);
  const [targets, setTargets] = useState(DEFAULT_TARGETS.EXPRESS_ENTRY);
  const [exam, setExam] = useState<string | null>(null);
    const [knows, setKnows] = useState<string | null>(null);
  const [check, setCheck] = useState<LevelCheckState>(EMPTY_CHECK);
  const [l1, setL1] = useState<string | null>(null);
  const [hours, setHours] = useState(5);
  const [when, setWhen] = useState<string | null>(null);
  const [mic, setMic] = useState<string | null>(null);

  const last = useRef({ x: 0, y: 0 });
  const face = useRef<HTMLDivElement>(null);
  const stepRef = useRef(step);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((f: () => void, ms: number) => void timers.current.push(setTimeout(f, ms)), []);
  const clear = () => (timers.current.forEach(clearTimeout), (timers.current = []));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const target = Math.max(...SKILLS.map((s) => targets[s]));
  const current = knows === "zero" ? 1.5 : (check.result?.nclc ?? 1.5);
  const stops = useMemo(() => lineStops(current, target, hours), [current, target, hours]);
  const dark = DARK.has(step);

  /** Say a line: voice, caption, face, and a little ring for each new French word. */
  const say = useCallback(
    (id: SayId, m: Mood, then?: () => void) => {
      setLine(id);
      setMood(m);
      setBeat((b) => (b ?? 0) + 1);
      voice.say(id, then);
      for (const [w] of WORDS) {
        const at = SAY[id].indexOf(w);
        if (at < 0) continue;
        later(() => {
          setWords((have) => {
            if (have.includes(w)) return have;
            fx.word();
            setFresh(w);
            later(() => setFresh(null), 1900);
            return [...have, w];
          });
        }, lineSeconds(id) * 0.9 * 1000 * (at / SAY[id].length) + 260);
      }
    },
    [voice, later],
  );

  const enter = useCallback(
    (s: Step) => {
      clear();
      stepRef.current = s;
      setStep(s);
      setAnswered(false);
      setFresh(null);
      const d = DARK.has(s);
      setWipe((w) => (w.dark === d ? w : { dark: d, ...last.current, n: w.n + 1 }));
      window.scrollTo({ top: 0 });
      const calm = () => stepRef.current === s && setMood("calm");
      if (s === "hello") say("hello", "joy", calm);
      if (s === "name") say("name", "curious", calm);
      if (s === "goal") say("goal", "curious", calm);
      if (s === "target") say("target", "calm");
      if (s === "exam") say("exam", "curious", calm);
      if (s === "win") say("win", "wow", calm);
      if (s === "level") say("level", "curious", calm);
      if (s === "quiz") say("quiz", "think", calm);
      if (s === "lang") say("lang", "curious", calm);
      if (s === "time") say("time", "calm");
      if (s === "when") say("when", "curious", calm);
      if (s === "voice") say("voice", "curious", calm);
      if (s === "dots") {
        setGather(false);
        say("dots", "wow");
        later(() => {
          setGather(true);
          fx.swell();
          later(() => (fx.land(), say("dots_r", "joy")), 1550);
        }, 4600);
      }
      if (s === "build") {
        setMet(false);
        say("build", "think");
        later(() => (setMet(true), fx.meet()), 2600);
        later(() => enter("plan"), 4300);
      }
      if (s === "plan") {
        say("plan", "joy");
        for (let i = 0; i < 5; i++) later(() => i <= stops.length && fx.station(i), 700 + i * 520);
      }
    },
    // stops is read when the plan opens
    [say, later, stops.length],
  );
  const enterRef = useRef(enter);
  enterRef.current = enter;

  const nextOf = (s: Step): Step => {
    const n = STEPS[STEPS.indexOf(s) + 1];
    return s === "level" && knows === "zero" ? "lang" : n;
  };
  const next = () => {
    fx.go();
    enterRef.current(nextOf(step as Step));
  };
  const back = () => {
    fx.go();
    const i = STEPS.indexOf(step as Step);
    enterRef.current(STEPS[i - 1] === "quiz" && knows === "zero" ? "level" : STEPS[i - 1]);
  };

  /** An answer: sound, Soya reacts, then the next question opens by itself (or at once with Continue). */
  const react = (id: SayId, m: Mood = "joy", i = 3) => {
    clear();
    fx.pop(i);
    setAnswered(true);
    const s = step as Step;
    later(() => say(id, m, () => later(() => stepRef.current === s && (fx.go(), enterRef.current(nextRef.current(s))), 420)), 130);
  };
  const nextRef = useRef(nextOf);
  nextRef.current = nextOf;

  const wake = () => {
    unlock();
    fx.land();
    say("wake", "wow", () => enterRef.current("hello"));
  };

  const point = (e: React.PointerEvent) => {
    last.current = { x: e.clientX, y: e.clientY };
    const r = face.current?.getBoundingClientRect();
    if (!r) return;
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const d = Math.max(140, Math.hypot(dx, dy));
    setLook([dx / d, dy / d]);
  };

  const restart = () => {
    clear();
    voice.stop();
    window.location.reload();
  };

  const idx = step === "wake" ? -1 : STEPS.indexOf(step);
  const progress = Math.max(0, (idx - 0.5) / (STEPS.length - 2));
  const needsNext = ["hello", "target", "time"].includes(step) || (step === "dots" && gather) || answered;
  const stage = step === "wake" || step === "hello" || step === "dots" || step === "build" || step === "plan";
  const size = step === "wake" || step === "hello" ? 220 : stage ? 104 : wide ? 190 : 116;

  return (
    <main className="relative min-h-dvh select-none overflow-x-clip bg-ink-900" onPointerDown={point} onPointerMove={(e) => e.pointerType === "mouse" && point(e)} lang="en">
      {/* the background opens from where the learner tapped */}
      <AnimatePresence initial={false}>
        <motion.div
          key={wipe.n}
          className={cn("fixed inset-0", wipe.dark ? "bg-ink-900" : "bg-light")}
          style={{ zIndex: 0 }}
          initial={reduce ? { opacity: 0 } : { clipPath: `circle(0% at ${wipe.x}px ${wipe.y}px)` }}
          animate={reduce ? { opacity: 1 } : { clipPath: `circle(150% at ${wipe.x}px ${wipe.y}px)` }}
          exit={{ opacity: 1, transition: { duration: 0.8 } }}
          transition={{ duration: 0.75, ease: [0.5, 0, 0.2, 1] }}
        />
      </AnimatePresence>

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-[1080px] flex-col px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))] sm:px-8">
        <header className={cn("flex h-12 shrink-0 items-center gap-3", dark ? "text-white" : "text-navy")}>
          <button type="button" aria-label="Back" onClick={back} className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full", (idx < 1 || step === "build") && "invisible")}>
            <ArrowLeft size={22} />
          </button>
          <div className={cn("relative h-[6px] flex-1 rounded-full transition-opacity", dark ? "bg-white/15" : "bg-navy/10", idx < 1 && "opacity-0")} role="progressbar" aria-label="Progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <motion.div className="absolute inset-y-0 left-0 rounded-full bg-maple-400" animate={{ width: `${progress * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 18 }} />
            <motion.div className={cn("absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-maple-400", dark ? "bg-ink-900" : "bg-white")} animate={{ left: `${progress * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 14 }} />
          </div>
          {words.length > 0 && (
            <motion.div key={words.length} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 12 }} data-testid="words" className={cn("shrink-0 rounded-full px-3 py-1.5 text-[14px] font-bold", dark ? "bg-white/12 text-gold-300" : "bg-white text-maple")}>
              {words.length} {words.length === 1 ? "word" : "words"}
            </motion.div>
          )}
          <button
            type="button"
            aria-label={voice.muted ? "Turn sound on" : "Turn sound off"}
            onClick={() => setQuiet(voice.toggle())}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full"
          >
            {voice.muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
          </button>
        </header>

        {/* a new French word flies up to the counter */}
        <AnimatePresence>
          {fresh && (
            <motion.div key={fresh} initial={{ opacity: 0, y: 26, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -18, x: 20, scale: 0.4 }} transition={{ type: "spring", stiffness: 360, damping: 20 }} className="pointer-events-none absolute right-5 top-[max(14px,env(safe-area-inset-top))] z-40 rounded-full bg-gold-300 px-5 py-2 text-navy sm:right-8" aria-hidden>
              <span className="text-[16px] font-bold">{fresh}</span>
              <span className="ml-2 text-[14px]">{WORDS.find(([w]) => w === fresh)?.[1]}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className={cn("flex flex-1 flex-col", !stage && "md:grid md:grid-cols-[0.9fr_1fr] md:items-center md:gap-14")}>
          {/* Soya and what she says */}
          {step !== "build" && step !== "plan" && (
            <motion.section layout={!reduce} transition={{ type: "spring", stiffness: 210, damping: 26 }} className={cn("flex", step === "wake" || step === "hello" ? "flex-1 flex-col items-center justify-center gap-7 text-center" : step === "dots" ? "mx-auto w-full max-w-[640px] items-center gap-4 pt-3" : "items-start gap-3 pb-5 pt-3 md:flex-col md:items-start md:gap-7 md:pb-0")}>
              <motion.div layout={!reduce} ref={face} className="relative shrink-0">
                {step === "wake" ? (
                  <button type="button" onClick={wake} aria-label="Wake Soya up" data-testid="wake" className="rounded-full">
                    <Host mood={mood} beat={beat} mouth={voice.mouth} size={size} />
                  </button>
                ) : (
                  <Host mood={mood} beat={beat} mouth={voice.mouth} look={look} size={size} />
                )}
                {mood === "sleep" && !reduce && (
                  <div aria-hidden className="absolute -right-3 top-2 text-white/80">
                    {[0, 1, 2].map((z) => (
                      <motion.span key={z} className="absolute text-[26px] font-bold" animate={{ opacity: [0, 1, 0], x: [0, 18 + z * 6], y: [10, -52], scale: [0.5, 1.15] }} transition={{ duration: 3, delay: z, repeat: Infinity, ease: "easeOut" }}>
                        z
                      </motion.span>
                    ))}
                  </div>
                )}
              </motion.div>
              <motion.div layout="position" className={cn("min-w-0", step !== "wake" && step !== "hello" && "flex-1 self-center md:flex-none md:self-auto", (step === "wake" || step === "hello") && "min-h-[150px] max-w-[620px]")}>
                {line ? (
                  <Caption id={line} dark={dark} big={step === "wake" || step === "hello"} />
                ) : (
                  <button type="button" onClick={wake} className="text-white">
                    <span className="block text-[27px] font-bold leading-tight sm:text-[36px]">Shh. Soya is sleeping.</span>
                    <span className="mt-3 block text-[17px] text-white/80">Tap to wake Soya up, with your sound on</span>
                  </button>
                )}
              </motion.div>
            </motion.section>
          )}

          <AnimatePresence mode="wait">
            <motion.section key={step} exit={{ opacity: 0, y: -22, transition: { duration: 0.16 } }} className={cn("flex flex-col", stage ? (step === "wake" || step === "hello" ? "" : "flex-1") : "flex-1 md:flex-none")} data-testid={`step-${step}`}>
              {step === "name" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (name.trim() && !answered) {
                      (document.activeElement as HTMLElement | null)?.blur();
                      react("name_r");
                    }
                  }}
                >
                  <input
                    autoFocus
                    aria-label="Your first name"
                    placeholder="Your first name"
                    autoComplete="given-name"
                    maxLength={24}
                    value={name}
                    onChange={(e) => {
                      if (e.target.value.length !== name.length) fx.tick(e.target.value.length);
                      setName(e.target.value);
                    }}
                    className="h-[70px] w-full select-text rounded-[22px] border-[3px] border-transparent bg-white px-5 !text-[24px] font-bold text-navy shadow-[0_4px_0_rgba(10,26,80,0.10)] outline-none placeholder:font-medium placeholder:text-slate-ink/60 focus:border-navy"
                  />
                  <div className="mt-6 flex justify-end pr-2" aria-hidden>
                    <AnimatePresence>
                      {name.trim() && (
                        <motion.div initial={{ scale: 0, rotate: 20 }} animate={{ scale: 1, rotate: 0, y: answered ? [0, -26, 0] : 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 300, damping: 15, y: { duration: 0.5, ease: "easeOut" } }}>
                          <You name={name} size={132} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  {!answered && (
                    <div className="mt-4">
                      <Big disabled={!name.trim()} onTap={() => name.trim() && react("name_r")}>That’s me</Big>
                    </div>
                  )}
                </form>
              )}

              {step === "goal" && (
                <Answers
                  items={GOALS}
                  picked={answered ? goal : null}
                  onPick={(id, i) => {
                    setGoal(id as GoalType);
                    setTargets(DEFAULT_TARGETS[id as GoalType]);
                    react(GOALS[i].say, "joy", i);
                  }}
                />
              )}

              {step === "target" && (
                <div className="rounded-[28px] bg-white p-6 text-navy shadow-[0_4px_0_rgba(10,26,80,0.08)]">
                  <div className="flex items-center gap-5">
                    <motion.div key={target} initial={{ scale: 0.2, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 12 }} className="text-[120px] font-bold leading-[0.85] text-maple-400">
                      {target}
                    </motion.div>
                    <p className="text-[16px] leading-snug text-slate-ink">
                      <b className="block text-[19px] text-navy">NCLC {target}</b>
                      NCLC is Canada’s scale for French, from 1 to 12.
                    </p>
                  </div>
                  <div className="mt-6 grid gap-3">
                    {SKILLS.map((s, i) => (
                      <div key={s} className="flex h-9 items-center gap-3">
                        <span className="w-[82px] text-[15px] font-bold">{SKILL_LABEL[s].en}</span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-light">
                          <motion.div className="h-full rounded-full bg-ink-900" initial={{ width: 0 }} animate={{ width: `${(targets[s] / 12) * 100}%` }} transition={{ type: "spring", stiffness: 90, damping: 14, delay: edit ? 0 : 0.35 + i * 0.13 }} />
                        </div>
                        {edit && (
                          <span className="flex gap-1">
                            {([-1, 1] as const).map((d) => (
                              <button key={d} type="button" aria-label={`${SKILL_LABEL[s].en} ${d < 0 ? "down" : "up"}`} disabled={targets[s] + d < 4 || targets[s] + d > 10} onClick={() => (fx.tick(targets[s] * 2), setTargets({ ...targets, [s]: targets[s] + d }))} className="grid h-9 w-9 place-items-center rounded-full bg-light disabled:opacity-30">
                                {d < 0 ? <Minus size={16} /> : <Plus size={16} />}
                              </button>
                            ))}
                          </span>
                        )}
                        <span className="w-5 text-right text-[16px] font-bold tabular-nums">{targets[s]}</span>
                      </div>
                    ))}
                  </div>
                  {!edit && (
                    <button type="button" onClick={() => setEdit(true)} className="mt-4 h-10 text-[15px] font-bold text-teal">
                      I need something else
                    </button>
                  )}
                </div>
              )}

              {step === "exam" && (
                <Answers
                  items={[
                    { id: "TEF_CANADA", title: "TEF Canada", sub: "The most popular one", icon: <GraduationCap size={22} /> },
                    { id: "TCF_CANADA", title: "TCF Canada", sub: "Accepted by Canada too", icon: <GraduationCap size={22} /> },
                    { id: "HELP", title: "I’m not sure yet", sub: "Help me choose later", icon: <Compass size={22} /> },
                  ]}
                  picked={answered ? exam : null}
                  onPick={(id, i) => (setExam(id), react(id === "HELP" ? "exam_help" : "exam_r", "joy", i + 2))}
                />
              )}

              {step === "win" && (
                <div>
                  <motion.div initial={{ scale: 0.3, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 13, delay: 0.2 }} className="mb-6 rounded-[28px] bg-gold-300 py-9 text-center text-[58px] font-bold leading-none text-navy sm:text-[72px]" lang="fr">
                    Merci
                  </motion.div>
                  <Answers
                    items={[
                      { id: "night", title: "Good night" },
                      { id: "thanks", title: "Thank you" },
                      { id: "please", title: "Please" },
                    ]}
                    dark
                    picked={answered ? "thanks" : null}
                    onPick={(id) => {
                      const ok = id === "thanks";
                      react(ok ? "win_ok" : "win_no", ok ? "joy" : "calm");
                      if (ok) fx.win();
                      else fx.soft();
                    }}
                  />
                </div>
              )}

              {step === "level" && (
                <Answers
                  items={KNOWS.map((k) => ({
                    ...k,
                    icon: (
                      <span className="flex items-end gap-[3px]" aria-hidden>
                        {[0, 1, 2].map((b) => (
                          <span key={b} className={cn("w-[5px] rounded-full bg-current", b >= k.bars && "opacity-20")} style={{ height: 8 + b * 6 }} />
                        ))}
                      </span>
                    ),
                  }))}
                  picked={answered ? knows : null}
                  onPick={(id, i) => {
                    setKnows(id);
                    if (id === "zero") {
                      setCheck(EMPTY_CHECK);
                      later(() => react("level_zero", "joy", 0), 0);
                    } else {
                      fx.pop(i + 2);
                      setAnswered(true);
                      later(() => enterRef.current("quiz"), 480);
                    }
                  }}
                />
              )}

              {step === "quiz" && (
                <LevelCheck
                  started
                  value={check}
                  onChange={(v) => {
                    setCheck(v);
                    if (v.result) {
                      fx.win();
                      setAnswered(true);
                      say("quiz_done", "joy");
                    } else {
                      fx.pop(Object.keys(v.answers).length);
                      setAnswered(false);
                      setBeat((b) => (b ?? 0) + 1);
                    }
                  }}
                />
              )}

              {step === "lang" && <Answers cols={2} items={L1_OPTIONS.map(([id, title]) => ({ id, title: id === "other" ? "Another one" : title }))} picked={answered ? l1 : null} onPick={(id, i) => (setL1(id), react("lang_r", "joy", i))} />}

              {step === "time" && (
                <div className="rounded-[28px] bg-white p-6 text-center text-navy shadow-[0_4px_0_rgba(10,26,80,0.08)]">
                  <motion.div key={hours} initial={{ scale: 1.16 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }} className="text-[104px] font-bold leading-none tabular-nums">
                    {hours}
                  </motion.div>
                  <p className="mt-1 text-[17px] font-bold">{hours === 1 ? "hour a week" : "hours a week"}</p>
                  <p className="mt-1 text-[15px] text-slate-ink">About {Math.round((hours * 60) / 5)} minutes a day, with two days off</p>
                  <div className="relative mt-7 h-14">
                    <div className="absolute inset-x-0 top-1/2 flex h-10 -translate-y-1/2 items-end justify-between" aria-hidden>
                      {Array.from({ length: 20 }, (_, i) => (
                        <motion.span key={i} className={cn("w-[3.4%] rounded-full", i < hours ? "bg-maple-400" : "bg-navy/10")} animate={{ height: i < hours ? 14 + i * 1.35 : 8 }} transition={{ type: "spring", stiffness: 420, damping: 20 }} />
                      ))}
                    </div>
                    <input
                      type="range"
                      aria-label="Hours a week"
                      min={1}
                      max={20}
                      value={hours}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        fx.tick(v);
                        setHours(v);
                        setMood(v >= 12 ? "wow" : v >= 6 ? "joy" : "calm");
                      }}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>
                  <p className="mt-2 text-[14px] text-slate-ink">Slide to choose</p>
                </div>
              )}

              {step === "when" && <Answers items={ANCHOR_CHIPS.map((c) => ({ id: c.en, title: c.en }))} picked={answered ? when : null} onPick={(id, i) => (setWhen(id), react("when_r", "joy", i))} />}

              {step === "voice" && (
                <div>
                  <Answers
                    items={[
                      { id: "yes", title: "Yes, listen when I speak", sub: "Kept 90 days. Delete it any time.", icon: <Mic size={22} /> },
                      { id: "no", title: "Not now", sub: "You can turn it on later in your profile", icon: <MicOff size={22} /> },
                    ]}
                    picked={mic}
                    onPick={(id, i) => {
                      setMic(id);
                      fx.pop(i + 4);
                      setAnswered(true);
                      setMood("joy");
                      setBeat((b) => (b ?? 0) + 1);
                      clear();
                      later(() => enterRef.current("dots"), 900);
                    }}
                  />
                </div>
              )}

              {step === "dots" && (
                <div className="flex flex-1 flex-col items-center justify-center">
                  <Dots count={hoursThisYear(hours)} target={target} gather={gather} onCount={setCount} />
                  <p className="mt-2 h-14 text-center text-white">
                    <b className="text-[30px] tabular-nums">{count}</b> <span className="text-[17px]">{gather ? `hours on the way to NCLC ${target}` : "hours of French in one year"}</span>
                  </p>
                </div>
              )}

              {step === "build" && (
                <div className="flex flex-1 flex-col items-center justify-center gap-10" data-testid="build">
                  <div className="relative h-[230px] w-[320px]">
                    <AnimatePresence>
                      {!met && (
                        <>
                          <motion.div key="s" className="absolute left-0 top-8" initial={{ x: -190 }} animate={{ x: [-190, -12, -26, 42], rotate: [-10, 4, -6, 6] }} transition={{ duration: 2.55, times: [0, 0.45, 0.72, 1], ease: "easeInOut" }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                            <Host mood={mood} mouth={voice.mouth} look={[1, 0]} size={160} />
                          </motion.div>
                          <motion.div key="y" className="absolute right-0 top-8" initial={{ x: 190 }} animate={{ x: [190, 12, 26, -42], rotate: [10, -4, 6, -6] }} transition={{ duration: 2.55, times: [0, 0.45, 0.72, 1], ease: "easeInOut" }} exit={{ opacity: 0, transition: { duration: 0.08 } }}>
                            <You name={name || "You"} size={160} />
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                    {met && (
                      <>
                        <motion.div className="absolute inset-0 grid place-items-center" initial={{ scale: 0.5 }} animate={{ scale: [0.5, 1.22, 0.94, 1] }} transition={{ duration: 0.6, ease: "easeOut" }}>
                          <LogoMark className="h-[190px] w-[300px]" />
                        </motion.div>
                        {!reduce &&
                          Array.from({ length: 16 }, (_, i) => (
                            <motion.span key={i} className={cn("absolute left-1/2 top-1/2 h-3 w-3 rounded-full", ["bg-maple-400", "bg-ink-900", "bg-gold-300"][i % 3])} initial={{ x: 0, y: 0, scale: 1 }} animate={{ x: Math.cos((i / 16) * 6.283) * 220, y: Math.sin((i / 16) * 6.283) * 190, scale: 0 }} transition={{ duration: 0.9, ease: EASE }} />
                          ))}
                      </>
                    )}
                  </div>
                  <div className="min-h-[80px] max-w-[460px] text-center">{line && <Caption id={line} dark={false} />}</div>
                </div>
              )}

              {step === "plan" && (
                <div className="mx-auto grid w-full max-w-[920px] flex-1 content-center gap-6 py-4 md:grid-cols-[1fr_0.85fr] md:items-center md:gap-12">
                  <div>
                    <h1 className="text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-navy sm:text-[42px]">{name.trim() ? `${name.trim()}, this is your line.` : "This is your line."}</h1>
                    <Line current={current} stops={stops} />
                    <p className="mt-4 text-[14px] leading-snug text-slate-ink">
                      An estimate at {hours} {hours === 1 ? "hour" : "hours"} a week, not a promise. It moves as you practise.
                    </p>
                  </div>
                  <div className="grid gap-4">
                    <div className="rounded-[24px] bg-white p-5 text-navy">
                      <p className="text-[16px] font-bold">You already know {words.length} French words</p>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {words.map((w, i) => (
                          <motion.li key={w} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 15, delay: 1.2 + i * 0.09 }} className="rounded-full bg-light px-3 py-1.5 text-[15px] font-bold" title={WORDS.find(([x]) => x === w)?.[1]}>
                            {w}
                          </motion.li>
                        ))}
                      </ul>
                      {when && <p className="mt-4 text-[15px] leading-snug text-slate-ink">Your moment: {when.charAt(0).toLowerCase() + when.slice(1)}.</p>}
                    </div>
                    <Big onTap={() => (fx.win(), voice.stop(), setEnded(true))}>{knows === "zero" ? "Start my first lesson" : "Start practising"}</Big>
                  </div>
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        <div className={cn("pointer-events-none sticky bottom-[max(16px,env(safe-area-inset-bottom))] z-20 min-h-[72px] shrink-0 pt-3 [&>*]:pointer-events-auto sm:mx-auto sm:w-full sm:max-w-[420px]", step === "plan" && "hidden")}>
          <AnimatePresence>
            {needsNext && step !== "plan" && step !== "build" && (
              <Big
                key="next"
                dark={dark}
                onTap={() => {
                  if (step === "time" && !answered) react("time_r");
                  else next();
                }}
              >
                {step === "hello" ? "Bonjour, Soya!" : step === "time" && !answered ? "I can do that" : "Continue"}
              </Big>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {ended && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-900 p-6 text-center text-white" role="dialog" aria-label="End of the sample">
            <div className="max-w-[430px]">
              <div className="mx-auto w-fit">
                <Host mood="joy" beat={99} size={150} />
              </div>
              <h2 className="mt-6 text-[30px] font-bold leading-tight">That’s the new onboarding</h2>
              <p className="mt-3 text-[17px] leading-relaxed text-white/85">This is a sample, so nothing was saved. On the real site, the learner’s {knows === "zero" ? "first lesson" : "dashboard"} opens here.</p>
              <div className="mt-8">
                <Big dark onTap={restart}>Play it again</Big>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/** The plan as a metro line: one stop per level, with the month at this learner's own pace. */
function Line({ current, stops }: { current: number; stops: ReturnType<typeof lineStops> }) {
  const reduce = useReducedMotion();
  const rows = [{ title: "Today", sub: `About NCLC ${Math.max(1, Math.round(current))}`, goal: false }, ...stops.map((s) => ({ title: s.goal ? `NCLC ${s.nclc}, your goal` : `NCLC ${s.nclc}`, sub: s.weeks ? `${s.goal ? "" : `${s.label}, `}around ${monthAfter(s.weeks)}` : "You’re there. Let’s prove it in the exam.", goal: s.goal }))];
  return (
    <ol className="relative mt-6 grid gap-5" data-testid="line">
      <motion.span aria-hidden className="absolute bottom-7 left-[18px] top-5 w-2 origin-top rounded-full bg-maple-400" initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.52 * (rows.length - 1), delay: 0.7, ease: "linear" }} />
      {rows.map((r, i) => (
        <li key={r.title} className="relative flex min-h-[52px] items-center gap-4">
          <motion.span initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 13, delay: 0.7 + i * 0.52 }} className={cn("z-10 grid shrink-0 place-items-center rounded-full", r.goal ? "h-11 w-11 bg-ink-900 text-white" : "mx-[6px] h-8 w-8 border-[7px] border-maple-400 bg-white")}>
            {r.goal && <Flag size={20} aria-hidden />}
          </motion.span>
          <motion.span initial={reduce ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: EASE, delay: 0.8 + i * 0.52 }} className="text-navy">
            <b className={cn("block leading-tight", r.goal ? "text-[22px]" : "text-[18px]")}>{r.title}</b>
            <span className="text-[15px] text-slate-ink">{r.sub}</span>
          </motion.span>
        </li>
      ))}
    </ol>
  );
}
