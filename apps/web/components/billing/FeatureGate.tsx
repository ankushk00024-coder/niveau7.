"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { FEATURE_LABEL, FREE_TRY_MINUTES, isFree, type Feature } from "@/lib/billing/features";
import { formatPrice, PLANS, DEFAULT_PLAN } from "@/lib/billing/catalog";
import { billingErrorText, goToCheckout, startTrial, useBilling } from "@/lib/billing/useBilling";

const PLAN = PLANS[DEFAULT_PLAN];

function minutesLeft(startedIso: string | undefined) {
  if (!startedIso) return null;
  const end = new Date(startedIso).getTime() + FREE_TRY_MINUTES * 60_000;
  const left = Math.ceil((end - Date.now()) / 60_000);
  return left > 0 ? left : 0;
}

/**
 * Shows a Premium feature to subscribers (and during its one free try); everyone else sees what the feature is,
 * what Premium costs, and a one-tap way to try it once or buy. Free features always pass straight through.
 */
export function FeatureGate({ feature, children }: { feature: Feature | null; children: ReactNode }) {
  const { billing, error } = useBilling();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 30_000); // re-check the free-try clock
    return () => clearInterval(id);
  }, []);

  if (!feature || isFree(feature)) return <>{children}</>;
  if (!billing) {
    if (error) return <PremiumOffer feature={feature} used={false} />;
    return (
      <div className="grid min-h-[40vh] place-items-center text-slate-ink" aria-busy="true">
        <Loader2 className="animate-spin" size={22} aria-label="Loading" />
      </div>
    );
  }
  if (billing.has_access) return <>{children}</>;
  const left = minutesLeft(billing.trials[feature]);
  if (left !== null && left > 0)
    return (
      <>
        <TrialBar feature={feature} minutes={left} />
        {children}
      </>
    );
  return <PremiumOffer feature={feature} used={left !== null} />;
}

function TrialBar({ feature, minutes }: { feature: Feature; minutes: number }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const name = t(FEATURE_LABEL[feature]).toLowerCase();
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl bg-ink-900 px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between" data-testid="trial-bar">
      <p className="text-[15px] leading-snug">
        {t({ en: `This is your free try of ${name}. ${minutes} min left.`, fr: `Essai gratuit : ${name}. Encore ${minutes} min.` })}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await goToCheckout();
          setBusy(false);
        }}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-maple px-5 text-[15px] font-bold text-white transition-colors hover:bg-[#b00f17] disabled:opacity-60"
      >
        {busy ? <Loader2 size={17} className="animate-spin" /> : t({ en: "Keep it with Premium", fr: "Le garder avec Premium" })}
      </button>
    </div>
  );
}

/**
 * The one Premium offer, worded for why the learner is here: a Premium feature they haven't tried, a free hour that
 * has ended, or their 5 free translations used up. Same price and button everywhere ($29 CAD/month).
 */
export function PremiumOffer({ feature, used, reason }: { feature?: Feature; used: boolean; reason?: "translate" }) {
  const { t, locale } = useI18n();
  const { error: loadError } = useBilling();
  const [busy, setBusy] = useState<"buy" | "try" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const price = formatPrice(PLAN.amount, PLAN.currency, locale);
  const name = feature ? t(FEATURE_LABEL[feature]) : "";
  const canTry = !!feature && !used && reason !== "translate";
  const heading =
    reason === "translate"
      ? t({ en: "You’ve used your 5 free translations.", fr: "Vous avez utilisé vos 5 traductions gratuites." })
      : used
        ? t({ en: `Your free hour of ${name.toLowerCase()} is over.`, fr: `Votre heure gratuite (${name.toLowerCase()}) est terminée.` })
        : t({ en: `${name} is part of Premium.`, fr: `${name} : réservé à Premium.` });
  const body =
    reason === "translate"
      ? t({ en: `To keep translating questions into English, and to use every feature, get Premium. It’s just ${price} CAD a month. Cancel any time.`, fr: `Pour continuer à traduire les questions en anglais et utiliser toutes les fonctions, passez à Premium. Seulement ${price} CAD par mois. Annulable à tout moment.` })
      : used
        ? t({ en: `To keep using ${name.toLowerCase()} and every other feature, get Premium. It’s just ${price} CAD a month. Cancel any time.`, fr: `Pour continuer (${name.toLowerCase()}) et utiliser toutes les autres fonctions, passez à Premium. Seulement ${price} CAD par mois. Annulable à tout moment.` })
        : t({ en: `Unlock every feature on your way to NCLC 7 for ${price} CAD a month. Cancel any time.`, fr: `Débloquez toutes les fonctions jusqu’au NCLC 7 pour ${price} CAD par mois. Annulable à tout moment.` });

  return (
    <section className="mx-auto max-w-2xl py-6 sm:py-12" data-testid="premium-gate" data-feature={feature ?? reason}>
      <div className="rounded-[28px] bg-ink-900 p-7 text-white sm:p-10">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-semibold">
          <Lock size={14} aria-hidden /> Premium
        </span>
        <h1 className="font-display mt-5 text-[clamp(1.9rem,5vw,2.75rem)] leading-[1.05]">{heading}</h1>
        <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-white/85">{body}</p>
        <ul className="mt-6 grid gap-2.5 text-[15.5px] text-white/90 sm:grid-cols-2" data-testid="premium-includes">
          {[
            { en: "Every practice question, every level", fr: "Toutes les questions, tous les niveaux" },
            { en: "Unlimited English translations", fr: "Traductions en anglais illimitées" },
            { en: "Speaking with the examiner and pronunciation", fr: "Oral avec l’examinateur et prononciation" },
            { en: "Practice exams and your squad", fr: "Examens blancs et votre escouade" },
          ].map((x) => (
            <li key={x.en} className="flex items-start gap-2.5">
              <Check size={17} className="mt-0.5 shrink-0 text-maple-400" aria-hidden />
              {t(x)}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={!!busy}
            data-testid="gate-buy"
            onClick={async () => {
              setBusy("buy");
              setErr(await goToCheckout());
              setBusy(null);
            }}
            className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-maple-400 px-8 text-[19px] font-bold text-white transition-colors hover:bg-maple disabled:opacity-60"
          >
            {busy === "buy" ? <Loader2 size={18} className="animate-spin" /> : t({ en: `Get Premium for ${price}/month`, fr: `Passer à Premium, ${price}/mois` })}
          </button>
          {canTry && (
            <button
              type="button"
              disabled={!!busy}
              data-testid="gate-try"
              onClick={async () => {
                setBusy("try");
                try {
                  const r = await startTrial(feature!);
                  if (!r.allowed) setErr("trial_used");
                } catch (e) {
                  setErr((e as Error).message);
                }
                setBusy(null);
              }}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full border border-white/30 px-7 text-[17px] font-semibold text-white transition-colors hover:border-white/60 disabled:opacity-60"
            >
              {busy === "try" ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Try it once for free", fr: "Essayer une fois gratuitement" })}
            </button>
          )}
        </div>
        {canTry && (
          <p className="mt-5 text-[14px] text-white/75">
            {t({ en: `One free try lasts ${FREE_TRY_MINUTES} minutes.`, fr: `Un essai gratuit dure ${FREE_TRY_MINUTES} minutes.` })}
          </p>
        )}
        {(err || loadError) && (
          <p role="alert" className="mt-5 rounded-xl bg-white/10 px-4 py-3 text-[15px]">
            {err === "trial_used" ? t({ en: "Your free try of this feature has ended.", fr: "Votre essai gratuit de cette fonction est terminé." }) : billingErrorText(err ?? loadError, t)}
          </p>
        )}
      </div>
      <p className="mt-6 px-2 text-[15px] leading-relaxed text-slate-ink">
        {t({ en: "Free for everyone, always: ", fr: "Toujours gratuit pour tous : " })}
        <Link href="/app/write" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "writing practice", fr: "l’écrit" })}
        </Link>
        {", "}
        <Link href="/app/listen" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "listening practice", fr: "l’écoute" })}
        </Link>
        {t({ en: " and the ", fr: " et les " })}
        <Link href="/app/tools/crs" className="font-semibold text-navy underline underline-offset-4">
          {t({ en: "score tools", fr: "outils de score" })}
        </Link>
        .
      </p>
    </section>
  );
}
