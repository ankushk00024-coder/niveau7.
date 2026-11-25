"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Mail } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Aurora } from "@/components/fx/Aurora";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { SevenMeter } from "@/components/ui/SevenMeter";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { data } from "@/lib/data";
import { cn } from "@/lib/cn";

type Step = "email" | "code" | "done";

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}

function SignIn() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const isSignup = params.get("mode") === "signup";
  // only same-site paths — never "//host" or absolute URLs (open redirect)
  const rawNext = params.get("next");
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\") ? rawNext : "/app";
  const { refresh, status } = useAuth();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google" | "apple" | "code">(null);
  const [error, setError] = useState<string | null>(null);

  // New learners go through onboarding first (PRD M2); returning ones land where they were headed.
  async function destination() {
    if (!next.startsWith("/app")) return next;
    const goal = await data.getActiveGoal();
    return goal ? next : "/onboarding";
  }

  useEffect(() => {
    if (status === "signed_in" && step !== "done") destination().then((d) => router.replace(d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, step, router, next]);

  async function finish() {
    setStep("done");
    await refresh();
    const d = await destination();
    setTimeout(() => router.push(d), 1100);
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setBusy("email");
    try {
      await data.sendEmailOtp(email.trim());
      setStep("code");
    } catch (err) {
      setError(
        err instanceof Error && err.message === "rate_limited"
          ? t({ en: "We’ve sent a few emails already. Wait a minute, then try again.", fr: "Nous avons déjà envoyé quelques courriels. Attendez une minute, puis réessayez." })
          : err instanceof Error && err.message !== "invalid_email"
            ? t({ en: "We couldn’t send the email right now. Try again in a moment.", fr: "Impossible d’envoyer le courriel pour l’instant. Réessayez dans un instant." })
            : t({ en: "That email doesn’t look right. Check it and try again.", fr: "Cette adresse ne semble pas valide. Vérifiez-la et réessayez." }),
      );
    } finally {
      setBusy(null);
    }
  }

  async function verify(code: string) {
    setError(null);
    setBusy("code");
    try {
      await data.verifyEmailOtp(email.trim(), code);
      await finish();
    } catch {
      setError(t({ en: "That code didn’t work. Check the latest email and try again.", fr: "Ce code ne fonctionne pas. Vérifiez le dernier courriel et réessayez." }));
    } finally {
      setBusy(null);
    }
  }

  async function provider(p: "google" | "apple") {
    setError(null);
    setBusy(p);
    try {
      await data.signInWithProvider(p);
      await finish();
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      setError(
        msg.includes("not enabled") || msg.includes("unsupported provider")
          ? t({ en: "That sign-in option isn’t switched on yet. Use your email for now.", fr: "Cette option de connexion n’est pas encore activée. Utilisez votre courriel pour l’instant." })
          : t({ en: "Sign-in was cancelled. Try again whenever you’re ready.", fr: "Connexion annulée. Réessayez quand vous voulez." }),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="grid min-h-dvh bg-paper lg:grid-cols-[1fr_1.05fr]">
      {/* Brand panel */}
      <section className="grain relative isolate hidden overflow-hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Aurora />
        <div className="grid-lines absolute inset-0" aria-hidden />
        <Link href="/" className="relative">
          <Logo dark />
        </Link>
        <div className="relative">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-md text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.03em]"
          >
            {t({ en: "Measure the gap.", fr: "Mesurez l’écart." })}{" "}
            <span className="font-display font-normal italic text-gold">{t({ en: "Close it.", fr: "Comblez-le." })}</span>
          </motion.h2>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1 }} className="glass mt-10 max-w-md rounded-[24px] p-6">
            <SevenMeter
              dark
              levels={{
                listening: { mean: 7.2, sd: 0.5 },
                reading: { mean: 7.7, sd: 0.4 },
                writing: { mean: 6.8, sd: 0.6 },
                speaking: { mean: 6.3, sd: 0.6 },
              }}
            />
          </motion.div>
        </div>
        <p className="relative max-w-sm text-[13px] text-white/45">
          {t({ en: "“0.2 from 7. Twelve minutes tonight?” — the kind of nudge you’ll get. Never guilt.", fr: "« À 0,2 du 7. Douze minutes ce soir ? » — le genre de rappel que vous recevrez. Jamais de culpabilité." })}
        </p>
      </section>

      {/* Form panel */}
      <section className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:hidden">
            <Logo />
          </Link>
          <Link href="/" className="hidden items-center gap-1.5 text-sm text-slate-ink transition hover:text-navy lg:inline-flex">
            <ArrowLeft size={15} /> {t({ en: "Back to site", fr: "Retour au site" })}
          </Link>
          <LocaleToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
          <AnimatePresence mode="wait">
            {step === "email" && (
              <motion.div key="email" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                <h1 className="text-[2.1rem] font-semibold leading-tight tracking-[-0.03em] text-navy">
                  {isSignup ? t({ en: "Start your path to 7", fr: "Commencez votre chemin vers le 7" }) : t({ en: "Welcome back", fr: "Bon retour" })}
                </h1>
                <p className="mt-2 text-[15px] text-slate-ink">
                  {isSignup
                    ? t({ en: "Free to start. No card needed.", fr: "Gratuit pour commencer. Aucune carte requise." })
                    : t({ en: "Sign in to pick up where you left off.", fr: "Connectez-vous pour reprendre où vous en étiez." })}
                </p>

                <div className="mt-8 grid gap-3">
                  <ProviderButton onClick={() => provider("google")} loading={busy === "google"} disabled={!!busy}>
                    <GoogleIcon /> {t({ en: "Continue with Google", fr: "Continuer avec Google" })}
                  </ProviderButton>
                  <ProviderButton onClick={() => provider("apple")} loading={busy === "apple"} disabled={!!busy} dark>
                    <AppleIcon /> {t({ en: "Continue with Apple", fr: "Continuer avec Apple" })}
                  </ProviderButton>
                </div>

                <div className="my-7 flex items-center gap-4 text-[12px] uppercase tracking-wider text-slate-ink/70">
                  <span className="h-px flex-1 bg-navy/10" />
                  {t({ en: "or with email", fr: "ou par courriel" })}
                  <span className="h-px flex-1 bg-navy/10" />
                </div>

                <form onSubmit={sendCode} className="space-y-3">
                  <label htmlFor="email" className="sr-only">
                    Email
                  </label>
                  <div className="group relative">
                    <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-ink transition group-focus-within:text-maple" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t({ en: "you@example.com", fr: "vous@exemple.com" })}
                      className="h-14 w-full rounded-2xl border border-navy/10 bg-white pl-12 pr-4 text-[16px] text-navy outline-none transition placeholder:text-slate-ink/50 focus:border-maple/50 focus:ring-4 focus:ring-maple/10"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!!busy || !email}
                    className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy text-[15px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(20,33,61,0.8)] transition hover:bg-navy-700 disabled:opacity-50"
                  >
                    {busy === "email" ? <Loader2 size={18} className="animate-spin" /> : <>{t({ en: "Email me a code", fr: "Recevoir un code" })} <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></>}
                  </button>
                </form>
                <ErrorLine error={error} />

                <p className="mt-8 text-center text-[13px] text-slate-ink">
                  {isSignup ? (
                    <>
                      {t({ en: "Already have an account?", fr: "Déjà un compte ?" })}{" "}
                      <Link href="/sign-in" className="font-medium text-navy underline-offset-4 hover:underline">
                        {t({ en: "Sign in", fr: "Se connecter" })}
                      </Link>
                    </>
                  ) : (
                    <>
                      {t({ en: "New here?", fr: "Nouveau ici ?" })}{" "}
                      <Link href="/sign-in?mode=signup" className="font-medium text-navy underline-offset-4 hover:underline">
                        {t({ en: "Create an account", fr: "Créer un compte" })}
                      </Link>
                    </>
                  )}
                </p>
                <p className="mt-6 text-center text-[11.5px] leading-relaxed text-slate-ink/80">
                  {t({ en: "18+ only. By continuing you agree to our Terms and Privacy Policy. Preview: data is stored in the US until we move to a Canadian region before launch.", fr: "18 ans et plus. En continuant, vous acceptez nos conditions et notre politique de confidentialité. Aperçu : les données sont hébergées aux États-Unis jusqu’au passage à une région canadienne avant le lancement." })}
                </p>
              </motion.div>
            )}

            {step === "code" && (
              <motion.div key="code" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
                <button onClick={() => setStep("email")} className="mb-8 inline-flex items-center gap-1.5 text-sm text-slate-ink hover:text-navy">
                  <ArrowLeft size={15} /> {t({ en: "Use a different email", fr: "Changer d’adresse" })}
                </button>
                <motion.div initial={{ scale: 0.5, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-maple/10 text-maple">
                  <Mail size={24} />
                </motion.div>
                <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em] text-navy">{t({ en: "Check your inbox", fr: "Consultez vos courriels" })}</h1>
                <p className="mt-2 text-[15px] text-slate-ink">
                  {t({ en: "We sent a 6-digit code and a magic link to", fr: "Nous avons envoyé un code à 6 chiffres et un lien magique à" })} <span className="font-medium text-navy">{email}</span>.
                </p>
                <OtpInput disabled={busy === "code"} onComplete={verify} />
                <div className="mt-4 flex h-6 items-center justify-center">{busy === "code" && <Loader2 size={18} className="animate-spin text-slate-ink" />}</div>
                <ErrorLine error={error} />
                <p className="mt-6 text-center text-[13px] text-slate-ink">
                  {t({ en: "Didn’t get it?", fr: "Rien reçu ?" })}{" "}
                  <button onClick={() => sendCode()} className="font-medium text-navy underline-offset-4 hover:underline">
                    {t({ en: "Send again", fr: "Renvoyer" })}
                  </button>
                </p>
                <p className="mt-3 text-center text-[11.5px] text-slate-ink/70">{t({ en: "Preview mode: any 6 digits work.", fr: "Mode aperçu : n’importe quels 6 chiffres fonctionnent." })}</p>
              </motion.div>
            )}

            {step === "done" && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center">
                <div className="relative grid h-24 w-24 place-items-center">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="absolute inset-0 rounded-full bg-gradient-to-br from-mint to-teal" />
                  <span className="absolute inset-0 rounded-full bg-mint/40 animate-pulse-ring" />
                  <motion.svg viewBox="0 0 24 24" className="relative h-11 w-11 text-white" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.5 }} />
                  </motion.svg>
                </div>
                <h1 className="mt-7 text-[1.9rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "You’re in.", fr: "C’est parti." })}</h1>
                <p className="mt-2 text-slate-ink">{t({ en: "Setting up your space…", fr: "Préparation de votre espace…" })}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </main>
  );
}

function ErrorLine({ error }: { error: string | null }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="mt-3 rounded-xl bg-maple/[0.07] px-4 py-3 text-[13.5px] text-maple">
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function ProviderButton({ children, onClick, loading, disabled, dark }: { children: React.ReactNode; onClick: () => void; loading?: boolean; disabled?: boolean; dark?: boolean }) {
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-14 items-center justify-center gap-3 rounded-2xl text-[15px] font-medium transition disabled:opacity-60",
        dark ? "bg-black text-white hover:bg-black/85" : "border border-navy/10 bg-white text-navy hover:border-navy/25 hover:shadow-md",
      )}
    >
      {loading ? <Loader2 size={18} className="animate-spin" /> : children}
    </motion.button>
  );
}

function OtpInput({ onComplete, disabled }: { onComplete: (code: string) => void; disabled?: boolean }) {
  const [vals, setVals] = useState<string[]>(Array(6).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => refs.current[0]?.focus(), []);

  function set(i: number, v: string) {
    const digits = v.replace(/\D/g, "");
    if (!digits) {
      const n = [...vals];
      n[i] = "";
      setVals(n);
      return;
    }
    const n = [...vals];
    for (let k = 0; k < digits.length && i + k < 6; k++) n[i + k] = digits[k];
    setVals(n);
    const nextIdx = Math.min(5, i + digits.length);
    refs.current[nextIdx]?.focus();
    if (n.every(Boolean)) onComplete(n.join(""));
  }

  return (
    <div className="mt-8 flex justify-between gap-2">
      {vals.map((v, i) => (
        <motion.input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, scale: v ? [1, 1.08, 1] : 1 }}
          transition={{ delay: i * 0.04 }}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1}`}
          maxLength={6}
          disabled={disabled}
          value={v}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !vals[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          className={cn(
            "h-16 w-full min-w-0 rounded-2xl border bg-white text-center font-mono text-2xl font-semibold text-navy outline-none transition focus:border-maple/60 focus:ring-4 focus:ring-maple/10",
            v ? "border-navy/30" : "border-navy/10",
          )}
        />
      ))}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
    </svg>
  );
}
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" />
    </svg>
  );
}
