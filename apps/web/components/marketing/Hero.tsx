"use client";

import Link from "next/link";
import { BRAND } from "@/lib/brand/artwork";
import { useI18n } from "@/lib/i18n";

/**
 * The whole landing pitch: two parallel sentences, set as large as the screen allows.
 * Boldness lives here only — everything below stays quiet.
 */
export function Hero() {
  const { t } = useI18n();
  return (
    <section className="relative bg-ink-900 text-white">
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-32 sm:px-6 sm:pb-28 sm:pt-44">
        <h1 className="font-display text-[clamp(2.5rem,10vw,6.75rem)] leading-[0.98] tracking-[-0.035em]">
          <span className="block" data-testid="hero-pr">
            {t({ en: "The shortest path", fr: "Le chemin le plus court" })}{" "}
            <span className="sm:block">{t({ en: "to Canadian PR.", fr: "vers la RP canadienne." })}</span>
          </span>
          <span className="mt-[0.28em] block" data-testid="hero-nclc">
            {t({ en: "The shortest path", fr: "Le chemin le plus court" })}{" "}
            <span className="sm:block">{t({ en: "to your NCLC 7.", fr: "vers votre NCLC 7." })}</span>
          </span>
        </h1>

        <div className="mt-10 h-2 w-24 rounded-full bg-maple-400 sm:mt-14" aria-hidden />

        <p className="mt-8 max-w-xl text-[18px] leading-relaxed text-white/80 sm:text-[20px]">
          {t({
            en: "French practice for TEF and TCF Canada, planned around the skill that holds your score back.",
            fr: "La préparation au TEF et au TCF Canada, planifiée autour de la compétence qui freine votre score.",
          })}
        </p>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <Link
            href="/sign-in?mode=signup"
            className="inline-flex h-14 items-center justify-center rounded-full bg-maple-400 px-8 text-[20px] font-bold text-white transition-colors hover:bg-maple focus-visible:outline-offset-4"
          >
            {t({ en: "Start free", fr: "Commencer gratuitement" })}
          </Link>
          <Link href="/sign-in" className="inline-flex h-14 items-center justify-center text-[17px] font-semibold text-white/85 underline-offset-[6px] hover:text-white hover:underline">
            {t({ en: "I already have an account", fr: "J’ai déjà un compte" })}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** A real sequence, so it is numbered. Each step takes one colour from the logo. */
export function Steps() {
  const { t } = useI18n();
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
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <h2 className="font-display max-w-2xl text-[clamp(1.9rem,4.4vw,3rem)] leading-[1.05] text-ink">
          {t({ en: "How it works", fr: "Comment ça marche" })}
        </h2>
        <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-10">
          {steps.map((s, i) => (
            <li key={s.title}>
              <span className="font-display block text-[4.5rem] leading-none" style={{ color: s.color }} aria-hidden>
                {i + 1}
              </span>
              <h3 className="font-display mt-4 text-[1.5rem] leading-tight text-ink">{s.title}</h3>
              <p className="mt-3 max-w-sm text-[17px] leading-relaxed text-slate-ink">{s.body}</p>
            </li>
          ))}
        </ol>
        <Link
          href="/sign-in?mode=signup"
          className="mt-16 inline-flex h-14 items-center justify-center rounded-full bg-ink-900 px-8 text-[18px] font-bold text-white transition-colors hover:bg-ink"
        >
          {t({ en: "Take the level check", fr: "Faire le test de niveau" })}
        </Link>
      </div>
    </section>
  );
}
