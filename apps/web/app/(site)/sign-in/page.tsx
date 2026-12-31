"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { RatingLine, SignInReviews } from "@/components/marketing/LearnerReviews";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { data } from "@/lib/data";
import { hasStoredSession, isHomeScreenApp, isInAppBrowser, lastAccountHint } from "@/lib/auth-hint";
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
  const { t, locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const isSignup = params.get("mode") === "signup";
  // only same-site paths — never "//host" or absolute URLs (open redirect)
  const rawNext = params.get("next");
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.includes("\\") ? rawNext : "/app";
  const { refresh, status } = useAuth();
  // decided after mount (device-only hints)
  const [knownAccount, setKnownAccount] = useState<string | null>(null);
  const [homeApp, setHomeApp] = useState(false);
  useEffect(() => {
    setKnownAccount(lastAccountHint());
    setHomeApp(isHomeScreenApp());
  }, []);

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google" | "code">(null);
  const [error, setError] = useState<string | null>(null);
  const [codeLen, setCodeLen] = useState(8);
  const [storedSession, setStoredSession] = useState(false);
  useEffect(() => setStoredSession(hasStoredSession()), []);
  // in-app browsers (Instagram, Facebook, LinkedIn…): Google refuses to sign in there ("disallowed_useragent")
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(isInAppBrowser()), []);
  // Back from Google (back button, cancelled, or the phone restored this page from memory): never leave a spinner running
  useEffect(() => {
    const reset = (e?: PageTransitionEvent) => {
      if (!e || e.persisted || document.visibilityState === "visible") setBusy((b) => (b === "google" ? null : b));
    };
    const onShow = (e: PageTransitionEvent) => reset(e);
    const onVis = () => document.visibilityState === "visible" && setTimeout(() => setBusy((b) => (b === "google" ? null : b)), 1500);
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  useEffect(() => {
    if (busy !== "google") return;
    const id = setTimeout(() => setBusy((b) => (b === "google" ? null : b)), 12000);
    return () => clearTimeout(id);
  }, [busy]);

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
    try {
      sessionStorage.setItem("n7.justSignedIn", "1");
    } catch {}
    await refresh();
    const d = await destination();
    setTimeout(() => router.push(d), 1100);
  }

  async function sendCode(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setBusy("email");
    try {
      setCodeLen(await data.sendEmailOtp(email.trim(), locale === "fr" ? "fr" : "en"));
      setStep("code");
    } catch (err) {
      setError(
        err instanceof Error && err.message === "rate_limited"
          ? t({ en: "We’ve sent a few emails already. Wait a minute, then try again.", fr: "Nous avons déjà envoyé quelques courriels. Attendez une minute, puis réessayez." })
          : err instanceof Error && err.message !== "invalid_email"
            ? t({ en: "We couldn’t send the email right now. Continue with Google above, or try again in a few minutes.", fr: "Impossible d’envoyer le courriel pour l’instant. Continuez avec Google ci-dessus, ou réessayez dans quelques minutes." })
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

  async function provider(p: "google") {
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

  // already signed in (or the saved sign-in is still being read): don't flash the form, go straight on
  if (step !== "done" && (status === "signed_in" || (status === "loading" && storedSession)))
    return (
      <main className="grid min-h-dvh place-items-center bg-paper" role="status" aria-live="polite">
        <div className="text-center">
          <LogoMark className="mx-auto h-14 w-auto animate-pulse motion-reduce:animate-none" />
          <p className="mt-5 text-[15px] text-slate-ink">{t({ en: "Opening Parlé 7…", fr: "Ouverture de Parlé 7…" })}</p>
        </div>
      </main>
    );

  return (
    <main className="grid min-h-dvh bg-paper lg:grid-cols-[1fr_1.05fr]">
      {/* Brand panel */}
      <section className="hidden bg-ink-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="self-start rounded-lg">
          <Logo dark />
        </Link>
        <div>
          <h2 className="font-display max-w-lg text-[clamp(2.6rem,4.2vw,4rem)] leading-[1] tracking-[-0.035em]">
            {t({ en: "The shortest path to your NCLC 7.", fr: "Le chemin le plus court vers votre NCLC 7." })}
          </h2>
          <div className="mb-9 mt-8 h-2 w-24 rounded-full bg-maple-400" aria-hidden />
          <SignInReviews dark />
        </div>
        <p className="max-w-sm text-[15px] leading-relaxed text-white/70">
          {t({ en: "Free to start. Your first level check takes about two minutes.", fr: "Gratuit pour commencer. Le premier test de niveau prend environ deux minutes." })}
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
                <RatingLine />

                <div className="mt-8 grid gap-3">
                  {inApp && (
                    <p className="rounded-2xl bg-maple/[0.07] px-4 py-3 text-[13.5px] leading-relaxed text-navy" data-testid="inapp-note">
                      {t({
                        en: "Google sign-in doesn’t work inside this app’s browser. Use your email below, or tap ⋮ and “Open in Chrome” (or your browser).",
                        fr: "La connexion Google ne fonctionne pas dans le navigateur de cette app. Utilisez votre courriel ci-dessous, ou touchez ⋮ puis « Ouvrir dans Chrome » (ou votre navigateur).",
                      })}
                    </p>
                  )}
                  <ProviderButton onClick={() => provider("google")} loading={busy === "google"} disabled={busy === "email" || busy === "code"}>
                    <GoogleIcon /> {t({ en: "Continue with Google", fr: "Continuer avec Google" })}
                  </ProviderButton>
                  {knownAccount && (
                    <p className="text-center text-[13.5px] text-slate-ink" data-testid="google-hint">
                      {t({ en: "Google will open on ", fr: "Google s’ouvrira sur " })}
                      <span className="font-semibold text-navy">{knownAccount}</span>
                    </p>
                  )}
                  {homeApp && !knownAccount && (
                    <p className="rounded-2xl bg-light px-4 py-3 text-[13.5px] leading-relaxed text-slate-ink" data-testid="homeapp-note">
                      {t({
                        en: "In the home-screen app, Google asks for your email the first time only (the app keeps its own sign-ins, separate from your browser). After that you stay signed in.",
                        fr: "Dans l’app de l’écran d’accueil, Google demande votre courriel la première fois seulement (l’app garde ses propres connexions, séparées du navigateur). Ensuite, vous restez connecté.",
                      })}
                    </p>
                  )}
                </div>

                <div className="my-7 flex items-center gap-4 text-[14px] text-slate-ink">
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
                    disabled={busy === "email" || busy === "code" || !email}
                    className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-maple-400 text-[19px] font-bold text-white transition hover:bg-maple disabled:opacity-50"
                  >
                    {busy === "email" ? <Loader2 size={18} className="animate-spin" /> : <>{t({ en: "Email me a code", fr: "Recevoir un code" })}</>}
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
                <SignInReviews />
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
                  {t({ en: `We sent a ${codeLen}-digit code and a sign-in button to`, fr: `Nous avons envoyé un code à ${codeLen} chiffres et un bouton de connexion à` })} <span className="font-medium text-navy">{email}</span>.
                </p>
                <OtpInput key={codeLen} length={codeLen} disabled={busy === "code"} onComplete={verify} />
                <div className="mt-4 flex h-6 items-center justify-center">{busy === "code" && <Loader2 size={18} className="animate-spin text-slate-ink" />}</div>
                <ErrorLine error={error} />
                <p className="mt-6 text-center text-[13px] text-slate-ink">
                  {t({ en: "Didn’t get it?", fr: "Rien reçu ?" })}{" "}
                  <button onClick={() => sendCode()} className="font-medium text-navy underline-offset-4 hover:underline">
                    {t({ en: "Send again", fr: "Renvoyer" })}
                  </button>
                </p>
                {process.env.NEXT_PUBLIC_DATA_SOURCE === "mock" && (
                  <p className="mt-3 text-center text-[11.5px] text-slate-ink/70">{t({ en: `Preview mode: any ${codeLen} digits work.`, fr: `Mode aperçu : n’importe quels ${codeLen} chiffres fonctionnent.` })}</p>
                )}
                <p className="mt-3 text-center text-[12.5px] text-slate-ink/80">
                  {t({ en: "It comes from hello@parle7.com. Not there? Check Spam or Promotions.", fr: "Il vient de hello@parle7.com. Introuvable ? Regardez dans Spam ou Promotions." })}
                </p>
              </motion.div>
            )}

            {step === "done" && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center">
                <div className="relative grid h-24 w-24 place-items-center">
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200, damping: 12 }} className="absolute inset-0 rounded-full bg-mint" />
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

function OtpInput({ onComplete, disabled, length = 8 }: { onComplete: (code: string) => void; disabled?: boolean; length?: number }) {
  const [vals, setVals] = useState<string[]>(Array(length).fill(""));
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
    for (let k = 0; k < digits.length && i + k < length; k++) n[i + k] = digits[k];
    setVals(n);
    const nextIdx = Math.min(length - 1, i + digits.length);
    refs.current[nextIdx]?.focus();
    if (n.every(Boolean)) onComplete(n.join(""));
  }

  return (
    <div className={cn("mt-8 flex justify-between", length > 6 ? "gap-1.5" : "gap-2")}>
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
          maxLength={length}
          disabled={disabled}
          value={v}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !vals[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          className={cn(
            length > 6 ? "h-14 rounded-xl text-xl" : "h-16 rounded-2xl text-2xl",
            "w-full min-w-0 border bg-white px-0 text-center font-mono font-semibold text-navy outline-none transition focus:border-maple/60 focus:ring-4 focus:ring-maple/10",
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
