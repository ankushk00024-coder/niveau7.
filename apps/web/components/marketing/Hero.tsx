"use client";

import Link from "next/link";
import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BRAND } from "@/lib/brand/artwork";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { JourneyCard } from "./landing/JourneyCard";
import { LogoAssemble } from "./landing/LogoAssemble";
import { MapleLeaf } from "./landing/MapleLeaf";
import { Baubles, NoelRibbon } from "@/components/season/HeroNoel";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Words rise out of a mask one after another (once, on first paint; pure CSS so the server HTML already shows them). */
function Rise({ text, delay = 0, className }: { text: string; delay?: number; className?: string }) {
  const words = text.split(" ");
  return (
    <span className={className}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="inline-block overflow-hidden pb-[0.1em] align-bottom">
            <span className="hero-word" style={{ ["--d" as string]: Math.round((delay + i * 0.06) * 1000) }}>
              {w}
            </span>
          </span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

/** Fades a block up into place with CSS only (visible in the server HTML, no hydration needed). */
function FadeIn({ delay, className, children, as: Tag = "div" }: { delay: number; className?: string; children: ReactNode; as?: "div" | "p" }) {
  return (
    <Tag className={cn("hero-in", className)} style={{ ["--d" as string]: Math.round(delay * 1000) }}>
      {children}
    </Tag>
  );
}

/** A hand-drawn red stroke under the words it wraps. */
function DrawnUnderline({ children, delay = 1 }: { children: ReactNode; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg viewBox="0 0 300 24" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-[0.12em] left-0 h-[0.26em] w-full overflow-visible" aria-hidden>
        <motion.path d="M4 16 C 70 6, 150 4, 296 12" fill="none" stroke={BRAND.signalRed} strokeWidth={9} strokeLinecap="round" initial={reduce ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.8, ease: EASE, delay, opacity: { duration: 0.01, delay } }} />
      </svg>
    </span>
  );
}

/**
 * Landing hero: the logo assembles, the two promises rise in, the route card tells the story on a loop.
 * Brand colours only (French Blue, Signal Red, Ink Navy, white); every animation settles to a calm final state.
 */
/** Remembers the landing choice so onboarding can send a complete beginner straight to "French from zero". */
function rememberStart(v: "zero" | "some") {
  try {
    localStorage.setItem("n7.start", v);
  } catch {}
}

export function Hero() {
  const { t, locale, lp } = useI18n();
  const reduce = useReducedMotion();
  return (
    <section className="relative overflow-hidden bg-white text-ink" data-testid="hero">
      <Baubles />
      <div className="mx-auto grid max-w-6xl gap-7 px-4 pb-14 pt-24 sm:gap-9 sm:px-6 sm:pb-24 sm:pt-32 lg:grid-cols-[1.05fr_0.95fr] lg:gap-x-14 lg:gap-y-0">
        {/* phones: brand + promise, buttons, the live card, then the detail; laptops: text left, card right */}
        <div className="lg:col-start-1 lg:row-start-1">
          <NoelRibbon />
          <FadeIn delay={0} className="flex items-center gap-3">
            <LogoAssemble className="h-11" />
            <span className="text-[15px] font-semibold text-ink-900/80">{t({ en: "French for TEF and TCF Canada", fr: "Le français pour le TEF et le TCF Canada" })}</span>
          </FadeIn>

          <h1 className="font-display mt-5 sm:mt-6 text-[clamp(2.1rem,5.2vw,4.1rem)] leading-[1.05] tracking-[-0.035em] text-ink-900" key={locale}>
            <span className="block" data-testid="hero-pr">
              <Rise text={t({ en: "The shortest path to", fr: "Le chemin le plus court vers" })} delay={0.35} />{" "}
              <span className="whitespace-nowrap">
                <Rise text={t({ en: "Canadian PR.", fr: "la RP canadienne." })} delay={0.6} />
                <motion.span initial={reduce ? false : { scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 300, damping: 13, delay: 1.0 }} className="ml-[0.15em] inline-block align-baseline">
                  <MapleLeaf className="h-[0.6em] w-[0.6em]" color={BRAND.signalRed} />
                </motion.span>
              </span>
            </span>{" "}
            <span className="mt-[0.22em] block" data-testid="hero-nclc">
              <Rise text={t({ en: "The shortest path to", fr: "Le chemin le plus court vers" })} delay={0.75} />{" "}
              <DrawnUnderline delay={1.35}>
                <Rise text={t({ en: "your NCLC 7.", fr: "votre NCLC 7." })} delay={1.0} />
              </DrawnUnderline>
            </span>
          </h1>

        </div>
        <div className="lg:col-start-1 lg:row-start-3 lg:mt-9">
          <FadeIn delay={1.45} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link
              href="/sign-in?mode=signup"
              data-testid="hero-cta"
              onClick={() => rememberStart("zero")}
              className="inline-flex h-14 items-center justify-center rounded-full bg-maple px-7 text-[18px] font-bold text-white transition hover:bg-[#a10e15] active:scale-[0.98] focus-visible:outline-offset-4 sm:px-8"
            >
              {t({ en: "I’m starting from zero", fr: "Je pars de zéro" })}
            </Link>
            <Link
              href="/sign-in?mode=signup"
              data-testid="hero-cta-some"
              onClick={() => rememberStart("some")}
              className="inline-flex h-14 items-center justify-center rounded-full border-2 border-ink-900/20 px-7 text-[17px] font-bold text-ink-900 transition-colors hover:border-ink-900/50"
            >
              {t({ en: "I already know some French", fr: "Je connais déjà un peu le français" })}
            </Link>
          </FadeIn>
          <FadeIn as="p" delay={1.55} className="mt-3 text-[15px] text-slate-ink">
            {t({ en: "Have an account?", fr: "Vous avez un compte ?" })}{" "}
            <Link href="/sign-in" className="font-bold text-ink-900 underline underline-offset-4">
              {t({ en: "Sign in", fr: "Connexion" })}
            </Link>
          </FadeIn>
          <FadeIn as="p" delay={1.6} className="mt-4 hidden text-[14px] text-slate-ink sm:block">
            {t({ en: "Free to start. No card needed.", fr: "Gratuit pour commencer. Sans carte bancaire." })}
          </FadeIn>
        </div>
        <FadeIn delay={0.5} className="mx-auto w-full max-w-[520px] lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mr-0 lg:self-center">
          <JourneyCard />
        </FadeIn>
          <FadeIn as="p" delay={1.25} className="max-w-xl text-[17px] lg:col-start-1 lg:row-start-2 lg:mt-7 lg:self-start leading-relaxed text-slate-ink sm:text-[19px]">
            {t({
              en: "Practise speaking with an AI examiner, writing, listening and reading at your level. Your plan always starts with the skill that holds your score back.",
              fr: "Pratiquez l’oral avec un examinateur IA, l’écrit, l’écoute et la lecture à votre niveau. Votre plan commence toujours par la compétence qui freine votre score.",
            })}
          </FadeIn>
      </div>

      <CanadaMarquee />
    </section>
  );
}

const CITIES = ["Toronto", "Montréal", "Vancouver", "Ottawa", "Calgary", "Québec", "Halifax", "Winnipeg", "Moncton", "Edmonton", "Victoria", "Saskatoon", "Regina", "St. John’s", "Charlottetown", "Fredericton"];

/** Endless strip of Canadian cities, a maple leaf between each. Pauses on hover; static for reduced motion. */
export function CanadaMarquee() {
  const reduce = useReducedMotion();
  const row = (k: string) => (
    <ul className="flex shrink-0 items-center gap-7 pr-7" aria-hidden={k === "b" ? true : undefined}>
      {CITIES.map((c, i) => (
        <li key={k + c} className="flex items-center gap-7 whitespace-nowrap text-[clamp(1.25rem,2.4vw,1.75rem)] font-bold text-white">
          {c}
          <MapleLeaf className="h-5 w-5" color={i % 2 ? BRAND.white : BRAND.signalRed} />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="group relative overflow-hidden bg-ink-900 py-5" data-testid="canada-marquee">
      <div className={cn("flex w-max", !reduce && "animate-[p7-marquee_52s_linear_infinite] group-hover:[animation-play-state:paused]")}>
        {row("a")}
        {row("b")}
      </div>
    </div>
  );
}

/** Real rule, not a stat: Express Entry adds up to 50 CRS points for NCLC 7 in all four French skills. */
export function FrenchPoints() {
  const { t, lp } = useI18n();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.45 });
  const on = seen || !!reduce;
  const skills = [
    { k: t({ en: "Listening", fr: "Écoute" }), from: 4.5 },
    { k: t({ en: "Reading", fr: "Lecture" }), from: 5 },
    { k: t({ en: "Speaking", fr: "Oral" }), from: 4 },
    { k: t({ en: "Writing", fr: "Écrit" }), from: 3.5 },
  ];
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="grid items-center gap-10 rounded-[32px] bg-ink-900 p-6 pb-12 text-white sm:p-10 sm:pb-14 lg:grid-cols-2 lg:p-14">
          <div>
            <h2 className="font-display text-[clamp(1.9rem,4.2vw,3rem)] leading-[1.05]">
              {t({ en: "NCLC 7 in French can add up to 50 CRS points.", fr: "Le NCLC 7 en français peut ajouter jusqu’à 50 points SCG." })}
            </h2>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-white/80">
              {t({
                en: "Express Entry gives extra points when all four French skills reach NCLC 7. French-language draws can also invite candidates with lower scores.",
                fr: "Entrée express accorde des points supplémentaires quand les quatre compétences en français atteignent NCLC 7. Les tirages en français peuvent aussi inviter des candidats avec un score plus bas.",
              })}
            </p>
            <Link href={lp("/crs-calculator")} className="mt-8 inline-flex h-14 items-center justify-center rounded-full bg-white px-7 text-[17px] font-bold text-ink-900 transition-transform active:scale-[0.98]">
              {t({ en: "Check my CRS points", fr: "Calculer mes points SCG" })}
            </Link>
          </div>
          <div ref={ref} className="relative rounded-[24px] bg-white p-5 text-ink sm:p-7" data-testid="french-points">
            <div className="flex items-center justify-between gap-3 text-[14px] font-bold text-ink-900">
              <span>{t({ en: "Your four skills", fr: "Vos quatre compétences" })}</span>
              <span className="font-semibold text-slate-ink">TEF · TCF Canada</span>
            </div>
            <ul className="mt-5 space-y-4">
              {skills.map((s, i) => (
                <li key={s.k}>
                  <div className="flex justify-between text-[15px] font-semibold">
                    <span>{s.k}</span>
                    <motion.span initial={false} animate={{ color: on ? "#D3121C" : "#5b6787" }} transition={{ delay: reduce ? 0 : 1.2 + i * 0.18 }}>
                      NCLC 7
                    </motion.span>
                  </div>
                  <div className="relative mt-2 h-3 rounded-full bg-ink-900/[0.08]">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full bg-ink-900" initial={false} animate={{ width: on ? "70%" : `${s.from * 10}%` }} transition={{ duration: reduce ? 0 : 1.1, ease: EASE, delay: reduce ? 0 : 0.4 + i * 0.18 }} />
                    <span className="absolute -bottom-1 -top-1 left-[70%] w-[3px] rounded-full bg-maple-400" aria-hidden />
                  </div>
                </li>
              ))}
            </ul>
            {on && (
              <motion.div
                initial={reduce ? false : { opacity: 0, scale: 1.9, rotate: -24 }}
                animate={{ opacity: 1, scale: 1, rotate: -8 }}
                transition={{ type: "spring", stiffness: 420, damping: 17, delay: reduce ? 0 : 1.7 }}
                className="absolute -bottom-7 right-3 rounded-2xl border-[3px] border-maple-400 bg-white px-4 py-2 text-center sm:-right-6"
                data-testid="crs-stamp"
                aria-hidden
              >
                <span className="font-display block text-[2rem] leading-none text-maple">+50</span>
                <span className="block text-[12.5px] font-bold text-ink-900">{t({ en: "CRS points", fr: "points SCG" })}</span>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** A real sequence: three steps, revealed in order along a drawn red line. */
export function Steps() {
  const { t, lp } = useI18n();
  const reduce = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const on = seen || !!reduce;
  const steps = [
    {
      color: BRAND.frenchBlue,
      title: t({ en: "Find your level", fr: "Trouvez votre niveau" }),
      body: t({ en: "Six or seven short questions. You see where you stand today and how many weeks NCLC 7 is away.", fr: "Six ou sept questions courtes. Vous voyez où vous en êtes et combien de semaines vous séparent du NCLC 7." }),
    },
    {
      color: BRAND.signalRed,
      title: t({ en: "Practise what moves your score", fr: "Travaillez ce qui fait monter votre score" }),
      body: t({ en: "Each day’s plan goes to your weakest skill first: writing, speaking with an AI examiner, listening or reading.", fr: "Chaque jour, le plan cible d’abord votre point faible : écrit, oral avec un examinateur IA, écoute ou lecture." }),
    },
    {
      color: BRAND.inkNavy,
      title: t({ en: "Book when you’re ready", fr: "Réservez quand vous êtes prêt" }),
      body: t({ en: "Practice exams tell you honestly when you’re likely to reach 7, so you don’t book too early.", fr: "Les examens blancs vous disent honnêtement quand vous atteindrez 7, pour ne pas réserver trop tôt." }),
    },
  ];
  return (
    <section className="bg-light">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <h2 className="font-display max-w-2xl text-[clamp(1.9rem,4.4vw,3rem)] leading-[1.05] text-ink">{t({ en: "How it works", fr: "Comment ça marche" })}</h2>
        <ol ref={ref} className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {/* the line that joins the steps: horizontal on laptops, vertical on phones */}
          <motion.span aria-hidden className="absolute left-7 right-[30%] top-[27px] hidden h-[3px] origin-left rounded-full bg-maple-400/80 md:block" initial={false} animate={{ scaleX: on ? 1 : 0 }} transition={{ duration: reduce ? 0 : 1.4, ease: EASE, delay: 0.3 }} />
          <motion.span aria-hidden className="absolute bottom-20 left-[26px] top-10 w-[3px] origin-top rounded-full bg-maple-400/80 md:hidden" initial={false} animate={{ scaleY: on ? 1 : 0 }} transition={{ duration: reduce ? 0 : 1.4, ease: EASE, delay: 0.3 }} />
          {steps.map((s, i) => (
            <motion.li key={s.title} className="relative pl-[76px] md:pl-0" initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }} transition={{ duration: reduce ? 0 : 0.6, ease: EASE, delay: reduce ? 0 : 0.2 + i * 0.35 }}>
              <motion.span
                className="font-display absolute left-0 top-0 grid h-14 w-14 place-items-center rounded-full text-[1.75rem] text-white ring-8 ring-light md:relative"
                style={{ background: s.color }}
                initial={false}
                animate={on ? { scale: [0.4, 1.15, 1] } : { scale: 0.4 }}
                transition={{ duration: reduce ? 0 : 0.55, delay: reduce ? 0 : 0.25 + i * 0.35 }}
                aria-hidden
              >
                {i + 1}
              </motion.span>
              <h3 className="font-display text-[1.45rem] leading-tight text-ink md:mt-5">{s.title}</h3>
              <p className="mt-3 max-w-sm text-[17px] leading-relaxed text-slate-ink">{s.body}</p>
            </motion.li>
          ))}
        </ol>
        <Link href="/sign-in?mode=signup" className="mt-14 inline-flex h-14 items-center justify-center rounded-full bg-ink-900 px-8 text-[18px] font-bold text-white transition-colors hover:bg-ink">
          {t({ en: "Take the level check", fr: "Faire le test de niveau" })}
        </Link>
      </div>
    </section>
  );
}

/** Phones: a "Start free" bar slides up once the hero's own button has scrolled away (hidden again at the footer). */
export function MobileCta() {
  const { t, lp } = useI18n();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => {
      const cta = document.querySelector("[data-testid=hero-cta]");
      const footer = document.querySelector("footer");
      const past = cta ? cta.getBoundingClientRect().bottom < 0 : window.scrollY > 600;
      const atFooter = footer ? footer.getBoundingClientRect().top < window.innerHeight - 40 : false;
      setShow(past && !atFooter);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <motion.div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-900/10 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden"
      initial={false}
      animate={{ y: show ? 0 : "110%" }}
      transition={{ type: "spring", stiffness: 380, damping: 34 }}
      aria-hidden={!show}
      inert={!show}
      data-testid="mobile-cta"
    >
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1 text-[14px] font-semibold leading-tight text-ink-900">{t({ en: "Your level in 2 minutes, free", fr: "Votre niveau en 2 minutes, gratuit" })}</span>
        <Link href="/sign-in?mode=signup" className="inline-flex h-12 shrink-0 items-center rounded-full bg-maple px-6 text-[16px] font-bold text-white">
          {t({ en: "Start free", fr: "Commencer" })}
        </Link>
      </div>
    </motion.div>
  );
}
