"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { BellRing, Check, Download, Loader2, Share, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { isHomeScreenApp } from "@/lib/auth-hint";
import { pushHere, type PushHere } from "@/lib/push/client";

type Install = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// Chrome on Android offers "install app" once; keep the event for our own button
let installEvent: Install | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as Install;
  });
}

const SYNCED = "p7.push.synced"; // this device was re-saved for this account during this app session
const HIDE = "p7.push.prompt.hidden"; // this app session (set when shown or closed)
const LATER = "p7.push.later"; // device: "Later" (or closing it) hides the pop-up for a week
const WEEK = 7 * 24 * 3600_000;

/**
 * Top of the app, every time it opens until notifications work on this device:
 *  - already allowed (from the phone/Chrome settings or earlier) → this device is re-registered to the signed-in account silently
 *    (that step was missing: permission alone never told our server where to send);
 *  - not asked yet → a pop-up with Allow / Later ("Later" hides it on this device for a week, then it asks once more)
 *  - (old) "Turn on notifications" (the permission prompt must come from a tap), then a test notification arrives;
 *  - iPhone in Safari → how to add Parlé 7 to the Home Screen (iOS only delivers web notifications there);
 *  - blocked → how to unblock it.
 */
export function PushPrompt() {
  const { t, locale } = useI18n();
  const [state, setState] = useState<PushHere | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | "sent" | "on">(null);
  const [failed, setFailed] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => {
    let live = true;
    try {
      const later = Number(localStorage.getItem(LATER) || 0);
      setHidden(sessionStorage.getItem(HIDE) === "1" || (later > 0 && Date.now() - later < WEEK));
    } catch {
      setHidden(false);
    }
    setCanInstall(!!installEvent && !isHomeScreenApp());
    pushHere().then(async (s) => {
      if (!live) return;
      let synced = false;
      try {
        synced = sessionStorage.getItem(SYNCED) === "1";
      } catch {}
      if (synced && s === "on") {
        setState("on");
        return;
      }
      if (typeof Notification !== "undefined" && Notification.permission === "granted" && (s === "on" || s === "off")) {
        // allowed already: make sure THIS device is saved for THIS account (keys rotate, accounts change, browsers drop them)
        const r = await data.enablePush().catch(() => "error" as const);
        if (!live) return;
        if (r === "granted") {
          try {
            sessionStorage.setItem(SYNCED, "1");
          } catch {}
        }
        setState(r === "granted" ? "on" : "off");
        return;
      }
      setState(s);
    });
    return () => {
      live = false;
    };
  }, []);

  /** "Later" / ✕ / tap outside: hidden on this device for a week, then asked once again. */
  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(HIDE, "1");
      if (!done) localStorage.setItem(LATER, String(Date.now()));
    } catch {}
  };

  async function turnOn() {
    setBusy(true);
    setFailed(false);
    const r = await data.enablePush();
    if (r === "granted") {
      try {
        sessionStorage.setItem(SYNCED, "1");
      } catch {}
      setState("on");
      const sent = await data.sendTestPush(locale).catch(() => "error" as const);
      setDone(sent === "sent" ? "sent" : "on");
      setTimeout(close, 5000);
    } else if (r === "denied") setState("denied");
    else if (r === "unsupported") setState("unsupported");
    else setFailed(true);
    setBusy(false);
  }

  async function install() {
    const e = installEvent;
    if (!e) return;
    installEvent = null;
    setCanInstall(false);
    await e.prompt().catch(() => {});
  }

  const show = !hidden && state !== null && (done !== null || state === "off" || state === "denied" || state === "ios_home");

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden, busy]);

  const modal = state === "off" || state === "ios_home" || done !== null;

  return (
    <AnimatePresence>
      {show && modal && (
        <motion.div
          key="push-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 p-3 sm:items-center sm:p-6"
          onClick={(e) => e.target === e.currentTarget && !busy && close()}
          data-testid="push-prompt"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="push-title"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="w-full max-w-[400px] rounded-[26px] bg-white p-6 text-center shadow-xl"
            style={{ marginBottom: "env(safe-area-inset-bottom)" }}
          >
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-maple-400 text-white">
              {done ? <Check size={26} /> : state === "ios_home" ? <Share size={24} /> : <BellRing size={26} />}
            </span>
            {done ? (
              <>
                <h2 id="push-title" className="mt-4 text-[20px] font-bold text-navy">{t({ en: "Notifications are on", fr: "Notifications activées" })}</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-ink">
                  {done === "sent"
                    ? t({ en: "We just sent a test. It should pop up on this device in a few seconds.", fr: "Nous venons d’envoyer un test. Il devrait apparaître sur cet appareil dans quelques secondes." })
                    : t({ en: "You’ll get your streak reminders and payment confirmations here.", fr: "Vous recevrez ici vos rappels de série et confirmations de paiement." })}
                </p>
                <button type="button" onClick={close} className="mt-5 h-12 w-full rounded-2xl bg-ink-900 text-[16px] font-bold text-white transition hover:bg-navy">
                  {t({ en: "Done", fr: "OK" })}
                </button>
              </>
            ) : state === "ios_home" ? (
              <>
                <h2 id="push-title" className="mt-4 text-[20px] font-bold text-navy">{t({ en: "Get notifications on your iPhone", fr: "Recevez les notifications sur votre iPhone" })}</h2>
                <ol className="mt-3 space-y-1.5 text-left text-[14.5px] leading-relaxed text-slate-ink">
                  <li>1. {t({ en: "Tap Share (the square with an arrow) in Safari.", fr: "Touchez Partager (le carré avec une flèche) dans Safari." })}</li>
                  <li>2. {t({ en: "Choose “Add to Home Screen”.", fr: "Choisissez « Sur l’écran d’accueil »." })}</li>
                  <li>3. {t({ en: "Open Parlé 7 from your Home Screen and tap Allow.", fr: "Ouvrez Parlé 7 depuis l’écran d’accueil et touchez Autoriser." })}</li>
                </ol>
                <p className="mt-2 text-left text-[12.5px] text-slate-ink/80">
                  {t({ en: "iPhone only delivers web notifications to apps on the Home Screen.", fr: "L’iPhone n’envoie les notifications web qu’aux apps de l’écran d’accueil." })}
                </p>
                <button type="button" onClick={close} className="mt-5 h-12 w-full rounded-2xl bg-ink-900 text-[16px] font-bold text-white transition hover:bg-navy">
                  {t({ en: "Later", fr: "Plus tard" })}
                </button>
              </>
            ) : (
              <>
                <h2 id="push-title" className="mt-4 text-[20px] font-bold text-navy">{t({ en: "Allow notifications?", fr: "Autoriser les notifications ?" })}</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-ink">
                  {t({ en: "Get your daily practice reminder, streak alerts and payment confirmations on this device, even when Parlé 7 is closed.", fr: "Recevez votre rappel quotidien, vos alertes de série et vos confirmations de paiement sur cet appareil, même quand Parlé 7 est fermé." })}
                </p>
                {failed && (
                  <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">
                    {t({ en: "That didn’t work. Check your connection and try again.", fr: "Ça n’a pas fonctionné. Vérifiez votre connexion et réessayez." })}
                  </p>
                )}
                <div className="mt-5 grid gap-2">
                  <button
                    type="button"
                    onClick={turnOn}
                    disabled={busy}
                    data-testid="push-prompt-allow"
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-maple-400 text-[16px] font-bold text-white transition hover:bg-maple disabled:opacity-70"
                  >
                    {busy ? <Loader2 size={17} className="animate-spin" /> : <BellRing size={17} />}
                    {t({ en: "Allow", fr: "Autoriser" })}
                  </button>
                  <button type="button" onClick={close} disabled={busy} data-testid="push-prompt-later" className="h-12 w-full rounded-2xl text-[15px] font-bold text-slate-ink transition hover:bg-light">
                    {t({ en: "Later", fr: "Plus tard" })}
                  </button>
                  {canInstall && (
                    <button type="button" onClick={install} className="inline-flex h-10 items-center justify-center gap-2 text-[14px] font-bold text-navy underline-offset-4 hover:underline">
                      <Download size={15} /> {t({ en: "Install the app on this phone", fr: "Installer l’app sur ce téléphone" })}
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
      {show && !modal && (
        <motion.div key="push-blocked" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden" data-testid="push-prompt">
          <div className="mx-auto mb-4 flex max-w-5xl items-start gap-3 rounded-2xl bg-ink-900 p-3.5 text-white sm:p-4" role="region" aria-label={t({ en: "Notifications", fr: "Notifications" })}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-maple-400 text-white">
              <BellRing size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold">{t({ en: "Notifications are blocked", fr: "Les notifications sont bloquées" })}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-white/80">
                {t({
                  en: "Tap the lock or ⓘ next to the address (or long-press the Parlé 7 icon › App info › Notifications), allow notifications, then reopen Parlé 7.",
                  fr: "Touchez le cadenas ou ⓘ à côté de l’adresse (ou appui long sur l’icône Parlé 7 › Infos sur l’app › Notifications), autorisez les notifications, puis rouvrez Parlé 7.",
                })}
              </p>
            </div>
            <button type="button" onClick={close} className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white" aria-label={t({ en: "Later", fr: "Plus tard" })}>
              <X size={17} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
