"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clock, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { dailyUse, FEATURE_LABEL, FREE_TRY_MINUTES, isFree, isProOnly, type Feature } from "@/lib/billing/features";
import { billingErrorText, isComplimentary, loadBilling, startTrial, useBilling } from "@/lib/billing/useBilling";
import { PlanCards } from "./PlanCards";
import { FREE_LESSONS, PAID_LESSONS } from "@/lib/course/access";
import { formatPrice, PLANS } from "@/lib/billing/catalog";

/** "6 h 12 min" until the next free use (start of tomorrow, learner's time zone). */
function untilText(nextIso: string | null) {
  if (!nextIso) return null;
  const mins = Math.max(1, Math.ceil((new Date(nextIso).getTime() - Date.now()) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}

/**
 * Every feature opens without a lock or a "Premium" tag:
 * - free features (writing, listening, score tools, vocabulary) and paid learners go straight in;
 * - everyone else gets one use a day (FREE_TRY_MINUTES, started the moment they open the feature);
 *   after that, a clear "today's limit" screen: subscribe, or come back tomorrow;
 * - full mock tests and PDF packs are Pro only.
 * The database enforces the same rules (`feature_trial_take` / `feature_access`); this is what the learner sees.
 */
export function FeatureGate({ feature, children }: { feature: Feature | null; children: ReactNode }) {
  const { billing, error } = useBilling();
  const router = useRouter();
  const [, setTick] = useState(0);
  const started = feature && billing ? billing.trials[feature] : null;
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 15_000); // re-check the daily-use clock
    // and exactly when today's free minutes end
    const end = started ? new Date(started).getTime() + FREE_TRY_MINUTES * 60_000 - Date.now() : -1;
    const once = end > 0 && end < 86_400_000 ? setTimeout(() => setTick((x) => x + 1), end + 250) : null;
    return () => {
      clearInterval(id);
      if (once) clearTimeout(once);
    };
  }, [started]);
  const over = !!feature && !!billing && !isFree(feature) && !isProOnly(feature) && !billing.has_access && dailyUse(billing.trials[feature], billing.day_start).state === "used";
  useEffect(() => {
    // today's free minutes are over: straight to the plans, with a message saying so
    if (over && feature) router.replace(`/app/plans?trial_over=${feature}`);
  }, [over, feature, router]);

  if (!feature || isFree(feature)) return <>{children}</>;
  if (!billing) {
    if (error) return <LimitScreen feature={feature} kind="error" />;
    return <Spinner />;
  }
  if (isProOnly(feature)) return billing.plan === "pro" ? <>{children}</> : <LimitScreen feature={feature} kind="pro" />;
  if (billing.has_access) return <>{children}</>;
  const use = dailyUse(billing.trials[feature], billing.day_start);
  if (use.state === "open")
    return (
      <>
        <FreeUseBar minutes={use.minutesLeft} />
        {children}
      </>
    );
  if (use.state === "none") return <OpenToday feature={feature} />;
  return <Spinner />; // redirecting to the plans page

}

function Spinner() {
  return (
    <div className="grid min-h-[40vh] place-items-center text-slate-ink" aria-busy="true">
      <Loader2 className="animate-spin" size={22} aria-label="Loading" />
    </div>
  );
}

/** First open of the day: start today's free use right away (no extra tap), then show the feature. */
function OpenToday({ feature }: { feature: Feature }) {
  const { t } = useI18n();
  const [err, setErr] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startTrial(feature).catch((e: Error) => setErr(e.message));
  }, [feature]);
  if (err)
    return (
      <p role="alert" className="mx-auto mt-10 max-w-md rounded-2xl bg-white p-5 text-center text-[15px] text-navy">
        {billingErrorText(err, t)}
      </p>
    );
  return <Spinner />;
}

/** A calm line above a feature during today's free use (no lock, no badge). */
function FreeUseBar({ minutes }: { minutes: number }) {
  const { t } = useI18n();
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-navy/[0.08] bg-white px-4 py-3 text-[14px] text-slate-ink" data-testid="free-use-bar">
      <span className="flex items-center gap-2">
        <Clock size={16} className="text-navy" aria-hidden />
        {t({ en: `Today’s free use: ${minutes} min left.`, fr: `Utilisation gratuite du jour : encore ${minutes} min.` })}
      </span>
      <Link href="/app/plans" className="font-bold text-navy underline underline-offset-4">
        {t({ en: "Unlimited with a plan", fr: "Illimité avec un forfait" })}
      </Link>
    </div>
  );
}

/**
 * Why the learner can't use this right now, and both ways forward:
 *  - "limit": today's free use is over → subscribe, or come back tomorrow (with a countdown);
 *  - "pro":   full mock tests / PDF packs are part of Pro;
 *  - "translate": the 5 free translations are used;
 *  - "course": the free lessons of French from zero are done.
 */
export function LimitScreen({ feature, kind }: { feature?: Feature; kind: "limit" | "pro" | "translate" | "course" | "error" }) {
  const { t, locale } = useI18n();
  const price = formatPrice(PLANS.premium_monthly.amount, "cad", locale);
  const { billing, error: loadError } = useBilling();
  const name = feature ? t(FEATURE_LABEL[feature]) : "";
  const next = billing?.day_start ? new Date(new Date(billing.day_start).getTime() + 86_400_000).toISOString() : null;
  const until = untilText(next);
  const current = billing?.plan ?? "free";

  const heading =
    kind === "pro"
      ? t({ en: `${name} are part of Pro.`, fr: `${name} : inclus dans Pro.` })
      : kind === "translate"
        ? t({ en: "You’ve used your 5 free translations.", fr: "Vous avez utilisé vos 5 traductions gratuites." })
        : kind === "course"
          ? t({ en: "Keep going with Premium.", fr: "Continuez avec Premium." })
        : kind === "error"
          ? t({ en: "We couldn’t check your plan.", fr: "Impossible de vérifier votre forfait." })
          : t({ en: `You’ve reached today’s limit for ${name.toLowerCase()}.`, fr: `Limite du jour atteinte : ${name.toLowerCase()}.` });
  const body =
    kind === "pro"
      ? current === "premium"
        ? t({ en: "You’re on Premium. Move up to Pro for full mock tests built for your level and the PDF question packs. You only pay the difference for the rest of this month.", fr: "Vous êtes Premium. Passez à Pro pour les examens blancs complets à votre niveau et les recueils PDF. Vous ne payez que la différence pour le reste du mois." })
        : t({ en: "Pro adds full mock tests built by AI for your level, timed like the real exam, plus PDF question packs on the themes that come up most.", fr: "Pro ajoute des examens blancs complets créés par l’IA pour votre niveau, chronométrés comme le vrai, et des recueils PDF sur les thèmes les plus fréquents." })
      : kind === "translate"
        ? t({ en: "Subscribe to translate every question into English, as often as you like.", fr: "Abonnez-vous pour traduire chaque question en anglais, autant que vous voulez." })
        : kind === "course"
          ? t({
              en: `The first ${FREE_LESSONS} lessons of French from zero are free. The other ${PAID_LESSONS} lessons and the final test come with Premium, ${price} a month, along with every other Premium feature. Your progress is saved, and lessons you’ve finished stay open.`,
              fr: `Les ${FREE_LESSONS} premières leçons du français depuis zéro sont gratuites. Les ${PAID_LESSONS} autres et le test final sont inclus dans Premium, ${price} par mois, avec toutes les autres fonctions Premium. Vos progrès sont enregistrés et les leçons terminées restent ouvertes.`,
            })
        : kind === "error"
          ? (billingErrorText(loadError, t) ?? "")
          : t({
              en: `On the free plan you can try ${name.toLowerCase()} for ${FREE_TRY_MINUTES} minutes a day. Subscribe to use it as much as you like, or come back tomorrow.`,
              fr: `Avec le forfait gratuit, ${name.toLowerCase()} s’essaie ${FREE_TRY_MINUTES} minutes par jour. Abonnez-vous pour l’utiliser autant que vous voulez, ou revenez demain.`,
            });

  return (
    <section className="mx-auto max-w-4xl py-4 sm:py-8" data-testid="limit-screen" data-kind={kind} data-feature={feature ?? kind}>
      <div className="rounded-[28px] bg-ink-900 p-6 text-white sm:p-9">
        <h1 className="text-[clamp(1.6rem,4.5vw,2.3rem)] font-bold leading-[1.1] tracking-[-0.02em]">{heading}</h1>
        <p className="mt-3 max-w-2xl text-[16.5px] leading-relaxed text-white/85">{body}</p>
        {kind === "limit" && until && (
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[14.5px] font-semibold" data-testid="next-free-use">
            <Clock size={16} aria-hidden /> {t({ en: `Your next free use opens in ${until}.`, fr: `Prochaine utilisation gratuite dans ${until}.` })}
          </p>
        )}
      </div>
      {kind !== "error" && (
        <div className="mt-6">
          <PlanCards current={current} currentPlan={billing?.subscription?.plan_id} highlight={kind === "pro" ? "pro" : "premium"} compact complimentary={isComplimentary(billing)} />
        </div>
      )}
      {kind === "error" && (
        <button type="button" onClick={() => loadBilling(true)} className="mt-5 inline-flex h-11 items-center rounded-full bg-ink-900 px-6 font-semibold text-white">
          {t({ en: "Try again", fr: "Réessayer" })}
        </button>
      )}
      <p className="mt-6 px-1 text-[14.5px] leading-relaxed text-slate-ink">
        {t({ en: "Always free: ", fr: "Toujours gratuit : " })}
        <Link href="/app/write" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "writing", fr: "l’écrit" })}
        </Link>
        {", "}
        <Link href="/app/listen" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "listening", fr: "l’écoute" })}
        </Link>
        {", "}
        <Link href="/app/vocab" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "vocabulary", fr: "le vocabulaire" })}
        </Link>
        {t({ en: " and ", fr: " et " })}
        <Link href="/app/basics" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: `the first ${FREE_LESSONS} lessons of French from zero`, fr: `les ${FREE_LESSONS} premières leçons du français depuis zéro` })}
        </Link>
        . {t({ en: `Every other feature: ${FREE_TRY_MINUTES} minutes a day.`, fr: `Toutes les autres fonctions : ${FREE_TRY_MINUTES} minutes par jour.` })}
      </p>
    </section>
  );
}

/** Kept for old call sites: the same screen, worded by reason. */
export function PremiumOffer({ feature, reason }: { feature?: Feature; used?: boolean; reason?: "translate" }) {
  if (reason === "translate") return <LimitScreen kind="translate" />;
  if (feature && isProOnly(feature)) return <LimitScreen feature={feature} kind="pro" />;
  return <LimitScreen feature={feature} kind="limit" />;
}
