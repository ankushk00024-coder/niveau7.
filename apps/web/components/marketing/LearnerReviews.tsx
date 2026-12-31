"use client";

/** What learners gave us: the average of all ratings, one written review, and first names with their stars. Data: `lib/content/reviews.ts`. */
import { Star } from "lucide-react";
import { RATING, REVIEWS } from "@/lib/content/reviews";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n";

function Stars({ value, size, dark }: { value: number; size: number; dark?: boolean }) {
  const { t, locale } = useI18n();
  const n = value.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA");
  const row = (cls: string) => [0, 1, 2, 3, 4].map((i) => <Star key={i} size={size} className={cn("shrink-0", cls)} strokeWidth={0} aria-hidden />);
  return (
    <span className="relative inline-flex shrink-0" role="img" aria-label={t({ en: `${n} out of 5 stars`, fr: `${n} étoiles sur 5` })}>
      <span className={cn("inline-flex", dark ? "text-white/25" : "text-navy/15")}>{row("fill-current")}</span>
      <span className="absolute inset-y-0 left-0 inline-flex overflow-hidden text-gold" style={{ width: `${(value / 5) * 100}%` }}>{row("fill-current")}</span>
    </span>
  );
}

function useCopy() {
  const { t, locale } = useI18n();
  const avg = RATING.average.toLocaleString(locale === "fr" ? "fr-CA" : "en-CA");
  return {
    title: t({ en: "What learners think of Parlé 7", fr: "Ce que les apprenants pensent de Parlé 7" }),
    avg,
    outOf: t({ en: "out of 5", fr: "sur 5" }),
    from: t({ en: `The average from ${RATING.count} learners who rated us in the app.`, fr: `La moyenne de ${RATING.count} apprenants qui nous ont notés dans l’application.` }),
    line: t({ en: `${avg} out of 5 from ${RATING.count} learners`, fr: `${avg} sur 5, selon ${RATING.count} apprenants` }),
    words: (w: { en: string; fr: string }) => t({ en: `“${w.en}”`, fr: `« ${w.fr} »` }),
    translated: locale === "fr" ? "Traduit de l’anglais" : null,
  };
}

/** Landing page, right under the hero. */
export function LearnerReviews() {
  const c = useCopy();
  const [first, ...rest] = [...REVIEWS].sort((a, b) => Number(!!b.words) - Number(!!a.words));
  return (
    <section className="bg-light" aria-labelledby="reviews-title" data-testid="learner-reviews">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <h2 id="reviews-title" className="font-display max-w-2xl text-[clamp(1.7rem,3.8vw,2.6rem)] leading-[1.1] text-ink">{c.title}</h2>
        <div className="mt-8 grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-14">
          <div>
            <p className="flex items-baseline gap-2.5 text-ink-900">
              <span className="font-display text-[4.2rem] leading-none tracking-[-0.03em] sm:text-[5rem]">{c.avg}</span>
              <span className="text-[1.25rem] font-bold">{c.outOf}</span>
            </p>
            <div className="mt-3"><Stars value={RATING.average} size={28} /></div>
            <p className="mt-3 max-w-xs text-[16px] leading-relaxed text-slate-ink">{c.from}</p>
          </div>
          <div className="overflow-hidden rounded-[24px] bg-white">
            <figure className="p-6 sm:p-8">
              {first.words && <blockquote className="font-display text-[1.45rem] leading-snug text-ink-900 sm:text-[1.8rem]">{c.words(first.words)}</blockquote>}
              <figcaption className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[17px] font-bold text-ink-900">{first.name}</span>
                <Stars value={first.stars} size={19} />
                {first.words && c.translated && <span className="text-[13.5px] text-slate-ink">{c.translated}</span>}
              </figcaption>
            </figure>
            <ul className="grid border-t border-navy/10 sm:grid-cols-3">
              {rest.map((r) => (
                <li key={r.name} className="flex items-center justify-between gap-3 border-navy/10 px-6 py-3.5 not-first:border-t sm:flex-col sm:items-start sm:justify-start sm:gap-1.5 sm:px-8 sm:py-5 sm:not-first:border-l sm:not-first:border-t-0">
                  <span className="text-[16px] font-bold text-ink-900">{r.name}</span>
                  <Stars value={r.stars} size={18} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** One line under the title of the sign-in form (phones, where the side panel isn't shown). */
export function RatingLine() {
  const c = useCopy();
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold text-navy lg:hidden" data-testid="rating-line">
      <Stars value={RATING.average} size={17} /> {c.line}
    </p>
  );
}

/** Sign-in page: on the blue panel (laptops) or under the form (phones). */
export function SignInReviews({ dark }: { dark?: boolean }) {
  const c = useCopy();
  return (
    <div className={cn("max-w-md", dark ? "text-white" : "mt-9 border-t border-navy/10 pt-6 text-navy lg:hidden")} data-testid={dark ? "signin-reviews-panel" : "signin-reviews-phone"}>
      <h2 className="text-[16px] font-bold">{c.title}</h2>
      {dark && <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-white/85"><Stars value={RATING.average} size={18} dark /> {c.line}</p>}
      <ul className={cn("mt-4 divide-y", dark ? "divide-white/15 border-y border-white/15" : "divide-navy/10")}>
        {REVIEWS.map((r) => (
          <li key={r.name} className="py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15.5px] font-bold">{r.name}</span>
              <Stars value={r.stars} size={16} dark={dark} />
            </div>
            {r.words && (
              <p className={cn("mt-1 text-[15px] leading-relaxed", dark ? "text-white/85" : "text-slate-ink")}>
                {c.words(r.words)}{c.translated && <span className="ml-2 text-[13px]">({c.translated})</span>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
