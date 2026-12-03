"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Check,
  Compass,
  FlaskConical,
  Flag,
  Landmark,
  Loader2,
  MapPin,
  Mic,
  Plane,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { ChoiceCard, Chip, Field, Segmented, Stepper, Switch, inputCls } from "@/components/ui/form";
import { DEFAULT_CRS_FORM, computeCrs, parseCrs, type CrsForm } from "@/components/strategist/CrsPanel";
import { useAuth } from "@/lib/auth";
import { data } from "@/lib/data";
import { ANCHOR_CHIPS, DEFAULT_TARGETS, EXAM_LABEL, GOAL_LABEL, L1_OPTIONS, SKILL_LABEL, examOptionsFor, monthOptions } from "@/lib/goals";
import { EMPTY_CHECK, LevelCheck, type LevelCheckState } from "@/components/onboarding/LevelCheck";
import { useI18n, type Bi } from "@/lib/i18n";
import { SKILLS } from "@/lib/core/nclc";
import type { ExamType, Goal, GoalType, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

type Draft = {
  goal: GoalType | null;
  exam: ExamType | "HELP" | null;
  targets: Record<Skill, number>;
  examDate: string;
  notBooked: boolean;
  hours: number;
  anchor: string;
  l1: string;
  uiLocale: "en" | "fr";
  consentVoice: boolean;
  consentResearch: boolean;
  crs: CrsForm;
  level: LevelCheckState;
};

type StepId = "welcome" | "goal" | "exam" | "targets" | "date" | "hours" | "anchor" | "language" | "consent" | "level" | "crs";
/** exams are booked by month — normalise any older full date to the 1st of its month */
const toMonth = (iso: string | null | undefined) => (iso ? iso.slice(0, 7) + "-01" : "");
const thisMonth = () => monthOptions()[0];
/** placement NCLC → the closest "French today" chip on the CRS step */
const crsChip = (n: number) => (n < 5 ? 4 : Math.min(9, Math.floor(n)));
const DRAFT_KEY = "n7.onboarding.draft";
const START_KEY = "n7.start";

export default function OnboardingPage() {
  const { t, locale, setLocale } = useI18n();
  const { status, profile, setProfile } = useAuth();
  const router = useRouter();

  const [existing, setExisting] = useState<Goal | null | undefined>(undefined);
  const [d, setD] = useState<Draft>(() => ({
    goal: null,
    exam: null,
    targets: DEFAULT_TARGETS.EXPRESS_ENTRY,
    examDate: "",
    notBooked: false,
    hours: 5,
    anchor: "",
    l1: "",
    uiLocale: "en",
    consentVoice: false,
    consentResearch: false,
    crs: DEFAULT_CRS_FORM,
    level: EMPTY_CHECK,
  }));
  const [i, setI] = useState(0);
  /** chose "I'm starting from zero" on the landing page: no level check, straight to the beginner course */
  const [zero, setZero] = useState(false);
  useEffect(() => {
    try {
      setZero(localStorage.getItem(START_KEY) === "zero");
    } catch {}
  }, []);
  const [dir, setDir] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // auth guard
  useEffect(() => {
    if (status === "signed_out") router.replace("/sign-in?next=/onboarding");
  }, [status, router]);

  // load existing goal / saved draft once signed in
  useEffect(() => {
    if (status !== "signed_in" || !profile) return;
    data.getActiveGoal().then((g) => {
      setExisting(g);
      let saved: Draft | null = null;
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) saved = JSON.parse(raw) as Draft;
      } catch {}
      if (saved) setD({ ...saved, examDate: toMonth(saved.examDate), level: saved.level ?? EMPTY_CHECK });
      else
        setD((x) => ({
          ...x,
          uiLocale: profile.ui_locale,
          l1: profile.l1 ?? "",
          consentVoice: profile.consent_voice,
          consentResearch: profile.consent_research,
          ...(g
            ? {
                goal: g.goal,
                exam: g.exam ?? "HELP",
                targets: g.target_nclc,
                examDate: toMonth(g.exam_date),
                notBooked: !g.exam_date,
                hours: g.hours_per_week,
                anchor: g.practice_anchor ?? "",
                crs: {
                  ...DEFAULT_CRS_FORM,
                  currentCrs: g.current_crs != null ? String(g.current_crs) : "",
                  hasEnglishTest: g.has_english_test ?? true,
                  englishClbMin: g.english_clb_min ?? 9,
                  hasSpouse: g.has_spouse ?? false,
                  french: g.french_estimate,
                },
              }
            : {}),
        }));
    });
  }, [status, profile]);

  // persist draft
  useEffect(() => {
    if (existing === undefined || done) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {}
  }, [d, existing, done]);

  const steps = useMemo<StepId[]>(() => {
    // exam month is asked later, inside the app (team decision 26 Nov); the CRS points screen lives in Tools
    const all: StepId[] = ["welcome", "goal", "exam", "targets", "hours", "anchor", "language", "consent", "level"];
    return zero ? all.filter((x) => x !== "level") : all;
  }, [zero]);
  const step = steps[Math.min(i, steps.length - 1)];

  useEffect(() => {
    data.track({ name: "onboarding_step", props: { step } });
  }, [step]);

  const crsOut = useMemo(() => computeCrs(d.crs), [d.crs]);
  useEffect(() => {
    if (step === "crs") data.track({ name: "crs_aha_viewed", props: { delta: crsOut.delta } });
    // only once per arrival on the step
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  // switching goal resets exam + targets to sensible defaults for that goal
  const pickGoal = (g: GoalType) => setD((x) => ({ ...x, goal: g, targets: DEFAULT_TARGETS[g], exam: x.goal === g ? x.exam : null }));

  const dateInvalid = !d.notBooked && d.examDate !== "" && d.examDate < thisMonth();
  const canNext: Record<StepId, boolean> = {
    welcome: true,
    goal: !!d.goal,
    exam: !!d.exam,
    targets: true,
    date: d.notBooked || (d.examDate !== "" && !dateInvalid),
    hours: d.hours >= 1,
    anchor: d.anchor.trim().length > 0,
    language: true,
    consent: true,
    level: !!d.level.result || d.level.skipped,
    crs: d.crs.currentCrs.trim() === "" || parseCrs(d.crs.currentCrs) != null,
  };
  const isLast = i === steps.length - 1;

  function go(delta: number) {
    setError(null);
    if (delta > 0 && step === "level" && d.level.result && d.crs.french == null) set("crs", { ...d.crs, french: crsChip(d.level.result.nclc) });
    setDir(delta);
    setI((x) => Math.min(steps.length - 1, Math.max(0, x + delta)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function finish(startZero = zero) {
    if (!d.goal || !d.exam) return;
    setSaving(true);
    setError(null);
    try {
      const isEE = d.goal === "EXPRESS_ENTRY";
      // a complete beginner starts at the bottom of the scale (a starting guess, not a measurement)
      const placed = startZero ? 1.5 : (d.level.result?.nclc ?? null);
      const input = {
        goal: d.goal,
        exam: d.exam === "HELP" ? null : d.exam,
        target_nclc: d.targets,
        exam_date: existing?.exam_date ?? null,
        exam_booked: existing?.exam_booked ?? false,
        hours_per_week: d.hours,
        practice_anchor: d.anchor.trim(),
        current_crs: isEE ? parseCrs(d.crs.currentCrs) : null,
        has_english_test: isEE ? d.crs.hasEnglishTest : null,
        english_clb_min: isEE && d.crs.hasEnglishTest ? d.crs.englishClbMin : null,
        has_spouse: isEE ? d.crs.hasSpouse : null,
        french_estimate: placed ?? (isEE ? d.crs.french : null) ?? existing?.french_estimate ?? null,
      };
      if (existing) await data.updateGoal(existing.id, input);
      else await data.createGoal(input);
      if (placed != null) await data.applyPlacement(placed);
      const p = await data.updateMe({ l1: d.l1 || null, ui_locale: d.uiLocale, consent_voice: d.consentVoice, consent_research: d.consentResearch });
      setProfile(p);
      setLocale(d.uiLocale);
      try {
        localStorage.removeItem(DRAFT_KEY);
        localStorage.removeItem(START_KEY);
        // remembered for beginner practice (very basic content until "French from zero" is done)
        if (startZero) localStorage.setItem("n7.zeroStart", "1");
        else localStorage.removeItem("n7.zeroStart");
      } catch {}
      setDone(true);
      router.replace(startZero ? "/app/basics" : "/app");
    } catch {
      setError(t({ en: "We couldn’t save that. Your answers are kept — try again in a moment.", fr: "Impossible d’enregistrer. Vos réponses sont conservées — réessayez dans un instant." }));
    } finally {
      setSaving(false);
    }
  }

  function onEnter(e: React.KeyboardEvent) {
    if (e.key !== "Enter" || (e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "BUTTON") return;
    if (canNext[step]) {
      e.preventDefault();
      if (isLast) finish();
      else go(1);
    }
  }

  if (status !== "signed_in" || !profile || existing === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper">
        <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-14 w-14" />
        </motion.div>
      </div>
    );
  }

  if (done)
    return (
      <div className="grid min-h-dvh place-items-center bg-paper">
        <LogoMark className="h-14 w-14" />
      </div>
    );

  const wide = step === "crs";
  const minutesPerDay = Math.round((d.hours * 60) / 5);

  return (
    <main className="min-h-dvh bg-paper" onKeyDown={onEnter}>
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-navy/[0.05] bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo className="hidden sm:inline-flex" />
          <LogoMark className="h-8 w-8 sm:hidden" />
          <div className="flex flex-1 items-center gap-1 sm:max-w-md" aria-label={`Step ${i + 1} of ${steps.length}`} role="progressbar" aria-valuenow={i + 1} aria-valuemin={1} aria-valuemax={steps.length}>
            {steps.map((s, k) => (
              <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-navy/[0.08]">
                <motion.div className="h-full rounded-full bg-maple" initial={false} animate={{ width: k < i ? "100%" : k === i ? "50%" : "0%" }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />
              </div>
            ))}
          </div>
          <LocaleToggle />
        </div>
      </header>

      <div className={cn("relative mx-auto px-4 pb-36 pt-8 sm:px-6 sm:pt-14", wide ? "max-w-5xl" : "max-w-xl")}>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.section
            key={step}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40, filter: "blur(6px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: dir * -40, filter: "blur(6px)" }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {step === "welcome" && (
              <div className="relative isolate -mx-1 overflow-hidden rounded-[32px] bg-ink-900 p-7 text-white sm:p-10">

                <div className="relative">
                  <motion.div initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 180, damping: 14, delay: 0.1 }}>
                    <LogoMark className="h-14 w-14" />
                  </motion.div>
                  <h1 className="mt-7 text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.03em] sm:text-[2.8rem]">
                    {t({ en: "Bienvenue,", fr: "Bienvenue," })} <span>{profile.display_name?.split(" ")[0]}</span>.
                  </h1>
                  <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/70">
                    {t({ en: "A few quick questions. Then you’ll know:", fr: "Quelques questions rapides. Ensuite, vous saurez :" })}
                  </p>
                  <div className="mt-6 grid gap-2.5 text-[15px] font-medium text-white/85">
                    {[
                      { en: "Your French level today", fr: "Votre niveau de français" },
                      { en: "When to book your exam", fr: "Quand réserver votre examen" },
                      { en: "Your shortest way to Canadian PR", fr: "Le chemin le plus court vers la RP" },
                    ].map((x, k) => (
                      <motion.div key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + k * 0.1 }} className="flex items-center gap-3">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 font-mono text-[11px]">{k + 1}</span>
                        {t(x)}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === "goal" && (
              <StepFrame eyebrow={t({ en: "Your goal", fr: "Votre objectif" })} title={t({ en: "Why French?", fr: "Pourquoi le français ?" })}>
                <div className="grid gap-3">
                  {(
                    [
                      ["EXPRESS_ENTRY", <Plane key="i" size={20} />, { en: "Canadian PR · most popular", fr: "RP canadienne · le plus courant" }, "maple"],
                      ["WORK_PERMIT", <Briefcase key="i" size={20} />, { en: "Stay and work in Canada", fr: "Rester et travailler au Canada" }, "teal"],
                      ["CITIZENSHIP", <Flag key="i" size={20} />, { en: "Language proof for citizenship", fr: "Preuve de langue pour la citoyenneté" }, "gold"],
                    ] as [GoalType, React.ReactNode, Bi, "maple" | "teal" | "gold" | "mint"][]
                  ).map(([g, icon, sub, accent], k) => (
                    <motion.div key={g} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.04 }}>
                      <ChoiceCard selected={d.goal === g} onClick={() => pickGoal(g)} title={t(GOAL_LABEL[g])} sub={t(sub)} icon={icon} accent={accent} />
                    </motion.div>
                  ))}
                </div>
                <div className="mt-5">
                  <div className="mb-2 text-[12.5px] font-medium text-slate-ink">{t({ en: "Something else", fr: "Autre chose" })}</div>
                  <div className="flex flex-wrap gap-2">
                    {(["QUEBEC_PEQ", "QUEBEC_PSTQ", "SLE", "CAREER"] as GoalType[]).map((g) => (
                      <Chip key={g} selected={d.goal === g} onClick={() => pickGoal(g)}>
                        {g.startsWith("QUEBEC") ? <Landmark size={13} className="mr-1 inline" aria-hidden /> : g === "SLE" ? <Award size={13} className="mr-1 inline" aria-hidden /> : null}
                        {t(GOAL_LABEL[g])}
                      </Chip>
                    ))}
                  </div>
                </div>
              </StepFrame>
            )}

            {step === "exam" && d.goal && (
              <StepFrame eyebrow={t({ en: "Your exam", fr: "Votre examen" })} title={t({ en: "Which test are you taking?", fr: "Quel test passez-vous ?" })} sub={t({ en: "Both are accepted by IRCC.", fr: "Les deux sont acceptés par IRCC." })}>
                <div className="grid gap-3">
                  {examOptionsFor(d.goal).map((e, k) => (
                    <motion.div key={e} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.05 }}>
                      <ChoiceCard
                        selected={d.exam === e}
                        onClick={() => set("exam", e)}
                        title={EXAM_LABEL[e]}
                        sub={
                          e === "TEF_CANADA"
                            ? t({ en: "Most popular · retake after 20 days", fr: "Le plus courant · reprise après 20 jours" })
                            : e === "TCF_CANADA"
                              ? t({ en: "Retake after 30 days", fr: "Reprise après 30 jours" })
                              : t({ en: "Quebec immigration version.", fr: "Version pour l’immigration au Québec." })
                        }
                        icon={<span className="font-mono text-[12px] font-bold">{EXAM_LABEL[e].split(" ")[0]}</span>}
                        accent="teal"
                      />
                    </motion.div>
                  ))}
                  <ChoiceCard
                    selected={d.exam === "HELP"}
                    onClick={() => set("exam", "HELP")}
                    title={t({ en: "Help me choose", fr: "Aidez-moi à choisir" })}
                    sub={t({ en: "We’ll suggest one later.", fr: "Nous vous en suggérerons un plus tard." })}
                    icon={<Compass size={20} />}
                    accent="gold"
                  />
                </div>
              </StepFrame>
            )}

            {step === "targets" && d.goal && (
              <StepFrame
                eyebrow={t({ en: "Your target", fr: "Votre cible" })}
                title={t({ en: "The level you need", fr: "Le niveau dont vous avez besoin" })}
                sub={t({ en: `Set for ${GOAL_LABEL[d.goal].en}. Change it if you need to.`, fr: `Réglé pour ${GOAL_LABEL[d.goal].fr}. Modifiable au besoin.` })}
              >
                <div className="space-y-3">
                  {SKILLS.map((s, k) => (
                    <motion.div key={s} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.05 }} className="grid grid-cols-[1fr_10rem] items-center gap-4 rounded-2xl border border-navy/[0.07] bg-white p-4">
                      <div>
                        <div className="font-mono text-[11px] text-slate-ink">{SKILL_LABEL[s].code}</div>
                        <div className="text-[15px] font-medium text-navy">{t(SKILL_LABEL[s])}</div>
                      </div>
                      <Stepper ariaLabel={t(SKILL_LABEL[s])} value={d.targets[s]} min={4} max={10} onChange={(v) => set("targets", { ...d.targets, [s]: v })} format={(v) => `NCLC ${v}`} />
                    </motion.div>
                  ))}
                  {d.goal === "EXPRESS_ENTRY" && SKILLS.some((s) => d.targets[s] < 7) && (
                    <p className="rounded-xl bg-gold/15 px-4 py-3 text-[13px] text-navy">
                      {t({ en: "The French bonus needs NCLC 7 in all four skills.", fr: "Le bonus francophone exige le NCLC 7 partout." })}
                    </p>
                  )}
                  <button type="button" onClick={() => set("targets", DEFAULT_TARGETS[d.goal!])} className="text-[13px] font-medium text-teal hover:underline">
                    {t({ en: "Reset to the usual levels", fr: "Revenir aux niveaux habituels" })}
                  </button>
                </div>
              </StepFrame>
            )}

            {step === "hours" && (
              <StepFrame eyebrow={t({ en: "Your time", fr: "Votre temps" })} title={t({ en: "Hours a week?", fr: "Combien d’heures par semaine ?" })} sub={t({ en: "Pick what you can really keep.", fr: "Choisissez ce que vous pouvez tenir." })}>
                <div className="rounded-[24px] border border-navy/[0.07] bg-white p-6">
                  <div className="flex items-end justify-center gap-2">
                    <motion.span key={d.hours} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-[5.5rem] leading-none text-navy tabular-nums">
                      {d.hours}
                    </motion.span>
                    <span className="mb-3 text-slate-ink">{t({ en: "hours / week", fr: "heures / sem." })}</span>
                  </div>
                  <p className="mt-1 text-center text-[13.5px] text-slate-ink">
                    {t({ en: `About ${minutesPerDay} minutes a day, with 2 rest days`, fr: `Environ ${minutesPerDay} minutes par jour, avec 2 jours de repos` })}
                  </p>
                  <RangeSlider value={d.hours} min={1} max={20} onChange={(v) => set("hours", v)} />
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {[2, 4, 6, 10, 15].map((h) => (
                      <Chip key={h} selected={d.hours === h} onClick={() => set("hours", h)}>
                        {h}h
                      </Chip>
                    ))}
                  </div>
                </div>
              </StepFrame>
            )}

            {step === "anchor" && (
              <StepFrame
                eyebrow={t({ en: "Your habit", fr: "Votre habitude" })}
                title={t({ en: "When and where will you practise?", fr: "Quand et où allez-vous pratiquer ?" })}
                sub={t({ en: "Naming it makes it happen.", fr: "Le nommer aide à le faire." })}
              >
                <div className="flex flex-wrap gap-2">
                  {ANCHOR_CHIPS.map((c, k) => (
                    <motion.div key={k} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: k * 0.04 }}>
                      <Chip selected={d.anchor === t(c)} onClick={() => set("anchor", t(c))}>
                        {t(c)}
                      </Chip>
                    </motion.div>
                  ))}
                </div>
                <div className="mt-5">
                  <Field htmlFor="anchor" label={t({ en: "Or in your own words", fr: "Ou dans vos mots" })}>
                    <div className="relative">
                      <MapPin size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-ink" />
                      <input id="anchor" maxLength={120} value={d.anchor} onChange={(e) => set("anchor", e.target.value)} placeholder={t({ en: "After the kids are asleep, kitchen table", fr: "Quand les enfants dorment, à la table de cuisine" })} className={cn(inputCls, "pl-11")} />
                    </div>
                  </Field>
                </div>
                {d.anchor.trim() && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-2xl bg-navy p-5 text-white">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{t({ en: "Your plan", fr: "Votre plan" })}</div>
                    <p className="mt-1.5 font-display text-[1.5rem] italic leading-snug">
                      “{t({ en: "I’ll practise", fr: "Je pratiquerai" })} {d.anchor.trim().charAt(0).toLowerCase() + d.anchor.trim().slice(1)}.”
                    </p>
                  </motion.div>
                )}
              </StepFrame>
            )}

            {step === "language" && (
              <StepFrame eyebrow={t({ en: "Your languages", fr: "Vos langues" })} title={t({ en: "What’s your strongest language?", fr: "Quelle est votre langue la plus forte ?" })} sub={t({ en: "We’ll explain grammar in it too.", fr: "Nous expliquerons aussi la grammaire dans cette langue." })}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {L1_OPTIONS.map(([code, label], k) => (
                    <motion.button
                      key={code}
                      type="button"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: k * 0.025 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => set("l1", code)}
                      aria-pressed={d.l1 === code}
                      className={cn("rounded-xl border px-3 py-3 text-left text-[13.5px] font-medium transition-colors", d.l1 === code ? "border-navy bg-navy text-white" : "border-navy/[0.08] bg-white text-navy hover:border-navy/25")}
                    >
                      {label}
                    </motion.button>
                  ))}
                </div>
                <div className="mt-7">
                  <Field label={t({ en: "App language", fr: "Langue de l’application" })}>
                    <Segmented
                      value={d.uiLocale}
                      ariaLabel="App language"
                      onChange={(v) => {
                        set("uiLocale", v);
                        setLocale(v);
                      }}
                      options={[
                        { value: "en", label: "English" },
                        { value: "fr", label: "Français" },
                      ]}
                    />
                  </Field>
                </div>
              </StepFrame>
            )}

            {step === "consent" && (
              <StepFrame eyebrow={t({ en: "Your privacy", fr: "Votre vie privée" })} title={t({ en: "You decide what we keep", fr: "Vous décidez de ce que nous gardons" })} sub={t({ en: "Both optional. Change any time.", fr: "Facultatif. Modifiable en tout temps." })}>
                <div className="space-y-4 rounded-[24px] border border-navy/[0.07] bg-white p-5">
                  <Switch
                    icon={<Mic size={18} />}
                    on={d.consentVoice}
                    onChange={(v) => set("consentVoice", v)}
                    label={t({ en: "Record my voice for speaking practice", fr: "Enregistrer ma voix pour la pratique orale" })}
                    hint={t({ en: "For speaking practice. Kept 90 days; delete any time.", fr: "Pour l’oral. Gardé 90 jours ; supprimable." })}
                  />
                  <div className="h-px bg-navy/[0.06]" />
                  <Switch
                    icon={<FlaskConical size={18} />}
                    on={d.consentResearch}
                    onChange={(v) => set("consentResearch", v)}
                    label={t({ en: "Help make scoring fairer", fr: "Aider à rendre la notation plus juste" })}
                    hint={t({ en: "Anonymous samples checked by real examiners.", fr: "Échantillons anonymes vérifiés par des examinateurs." })}
                  />
                </div>
              </StepFrame>
            )}

            {step === "level" && (
              <StepFrame eyebrow={t({ en: "Your level", fr: "Votre niveau" })} title={t({ en: "Quick level check", fr: "Test de niveau rapide" })} sub={t({ en: "6 quick questions, easy to hard. You’ll see your level: A1, A2, B1 or B2.", fr: "6 questions rapides, du plus facile au plus difficile. Vous verrez votre niveau : A1, A2, B1 ou B2." })}>
                {!d.level.result && (
                  <button
                    type="button"
                    data-testid="start-from-zero"
                    disabled={saving}
                    onClick={() => {
                      setZero(true);
                      void finish(true);
                    }}
                    className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-navy/10 bg-white p-4 text-left transition hover:border-navy/30"
                  >
                    <span>
                      <span className="block text-[15.5px] font-bold text-navy">{t({ en: "I’m starting from zero", fr: "Je pars de zéro" })}</span>
                      <span className="block text-[13.5px] text-slate-ink">{t({ en: "Skip the check and learn the basics first: letters, numbers, first words.", fr: "Passez le test et apprenez d’abord les bases : lettres, nombres, premiers mots." })}</span>
                    </span>
                    <ArrowRight size={18} className="shrink-0 text-navy" />
                  </button>
                )}
                <LevelCheck value={d.level} onChange={(v) => set("level", v)} />
              </StepFrame>
            )}

          </motion.section>
        </AnimatePresence>
      </div>

      {/* bottom action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-navy/[0.05] bg-paper/85 backdrop-blur-xl">
        <div className={cn("mx-auto flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6", wide ? "max-w-5xl" : "max-w-xl")}>
          <button type="button" onClick={() => go(-1)} disabled={i === 0 || saving} className="inline-flex h-12 items-center gap-1.5 rounded-xl px-3 text-[14px] font-medium text-navy transition hover:bg-navy/[0.04] disabled:invisible">
            <ArrowLeft size={16} /> {t({ en: "Back", fr: "Retour" })}
          </button>
          <div className="flex items-center gap-3">
            {error && <span className="hidden max-w-xs text-[12.5px] text-maple sm:block">{error}</span>}
            {step === "level" && !d.level.result && (
              <button type="button" onClick={() => {
                  set("level", { ...EMPTY_CHECK, skipped: true });
                  if (isLast) void finish(false);
                  else go(1);
                }} className="text-[13.5px] text-slate-ink hover:text-navy">
                {t({ en: "Later", fr: "Plus tard" })}
              </button>
            )}
            {step === "consent" && !isLast && !d.consentVoice && !d.consentResearch && (
              <button type="button" onClick={() => go(1)} className="text-[13.5px] text-slate-ink hover:text-navy">
                {t({ en: "Skip", fr: "Passer" })}
              </button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={!canNext[step] || saving}
              onClick={() => (isLast ? finish() : go(1))}
              className={cn(
                "group inline-flex h-12 items-center gap-2 rounded-xl px-6 text-[15px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40",
                isLast ? "bg-maple shadow-[0_12px_30px_-10px_rgba(200,16,46,0.7)] hover:bg-maple" : "bg-navy hover:bg-navy-700",
              )}
            >
              {saving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : step === "welcome" ? (
                t({ en: "Let’s go", fr: "C’est parti" })
              ) : isLast ? (
                existing ? t({ en: "Save changes", fr: "Enregistrer" }) : t({ en: "Build my path", fr: "Créer mon parcours" })
              ) : (
                t({ en: "Continue", fr: "Continuer" })
              )}
              {!saving && (isLast ? <Check size={17} /> : <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />)}
            </motion.button>
          </div>
        </div>
        {error && <p className="px-4 pb-3 text-center text-[12.5px] text-maple sm:hidden">{error}</p>}
        <div className="pb-[env(safe-area-inset-bottom)]" />
      </div>
    </main>
  );
}

function StepFrame({ eyebrow, title, sub, children }: { eyebrow: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-maple">{eyebrow}</span>
      <h1 className="mt-3 text-[1.9rem] font-semibold leading-[1.08] tracking-[-0.03em] text-navy sm:text-[2.3rem]">{title}</h1>
      {sub && <p className="mt-2.5 text-[15px] leading-relaxed text-slate-ink">{sub}</p>}
      <div className="mt-7">{children}</div>
    </div>
  );
}

function RangeSlider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div className="relative mt-6 h-8">
      <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-navy/[0.07]" />
      <motion.div className="absolute left-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-teal" animate={{ width: `${p}%` }} transition={{ type: "spring", stiffness: 400, damping: 40 }} />
      <motion.div className="pointer-events-none absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-teal shadow-[0_4px_14px_rgba(20,33,61,0.35)]" animate={{ left: `${p}%` }} transition={{ type: "spring", stiffness: 400, damping: 40 }} />
      <input type="range" aria-label="Hours per week" min={min} max={max} step={1} value={value} onChange={(e) => onChange(parseInt(e.target.value))} className="absolute inset-0 h-8 w-full cursor-pointer opacity-0" />
    </div>
  );
}
