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
const HIDE = "p7.push.prompt.hidden"; // per session: the bar comes back the next time the app is opened

/**
 * Top of the app, every time it opens until notifications work on this device:
 *  - already allowed (from the phone/Chrome settings or earlier) → this device is re-registered to the signed-in account silently
 *    (that step was missing: permission alone never told our server where to send);
 *  - not asked yet → "Turn on notifications" (the permission prompt must come from a tap), then a test notification arrives;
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
      setHidden(sessionStorage.getItem(HIDE) === "1");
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

  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(HIDE, "1");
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
      setTimeout(close, 6000);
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

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="overflow-hidden"
          data-testid="push-prompt"
        >
          <div className="mx-auto mb-4 flex max-w-5xl items-start gap-3 rounded-2xl bg-ink-900 p-3.5 text-white sm:p-4" role="region" aria-label={t({ en: "Notifications", fr: "Notifications" })}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-maple-400 text-white">
              {done ? <Check size={19} /> : state === "ios_home" ? <Share size={18} /> : <BellRing size={19} />}
            </span>
            <div className="min-w-0 flex-1">
              {done ? (
                <>
                  <p className="text-[14.5px] font-bold">{t({ en: "Notifications are on", fr: "Notifications activées" })}</p>
                  <p className="mt-0.5 text-[13px] text-white/80">
                    {done === "sent"
                      ? t({ en: "We just sent a test. It should pop up on this device in a few seconds.", fr: "Nous venons d’envoyer un test. Il devrait apparaître sur cet appareil dans quelques secondes." })
                      : t({ en: "You’ll get your streak reminders and payment confirmations here.", fr: "Vous recevrez ici vos rappels de série et confirmations de paiement." })}
                  </p>
                </>
              ) : state === "ios_home" ? (
                <>
                  <p className="text-[14.5px] font-bold">{t({ en: "Get notifications on your iPhone", fr: "Recevez les notifications sur votre iPhone" })}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-white/80">
                    {t({
                      en: "iPhone shows notifications only from the Parlé 7 app on your Home Screen. Tap Share (the square with an arrow), then “Add to Home Screen”, open Parlé 7 from there and tap Turn on.",
                      fr: "L’iPhone n’affiche les notifications que depuis l’app Parlé 7 de l’écran d’accueil. Touchez Partager (le carré avec une flèche), puis « Sur l’écran d’accueil », ouvrez Parlé 7 depuis là et touchez Activer.",
                    })}
                  </p>
                </>
              ) : state === "denied" ? (
                <>
                  <p className="text-[14.5px] font-bold">{t({ en: "Notifications are blocked", fr: "Les notifications sont bloquées" })}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-white/80">
                    {t({
                      en: "Tap the lock or ⓘ next to the address (or long-press the Parlé 7 icon › App info › Notifications), allow notifications, then reopen Parlé 7.",
                      fr: "Touchez le cadenas ou ⓘ à côté de l’adresse (ou appui long sur l’icône Parlé 7 › Infos sur l’app › Notifications), autorisez les notifications, puis rouvrez Parlé 7.",
                    })}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[14.5px] font-bold">{t({ en: "Turn on notifications", fr: "Activez les notifications" })}</p>
                  <p className="mt-0.5 text-[13px] text-white/80">
                    {t({ en: "Get your daily streak reminder and payment confirmations right on this device.", fr: "Recevez votre rappel quotidien et vos confirmations de paiement directement sur cet appareil." })}
                  </p>
                  {failed && (
                    <p className="mt-1 text-[13px] font-semibold text-maple-300" role="alert">
                      {t({ en: "That didn’t work. Check your connection and try again.", fr: "Ça n’a pas fonctionné. Vérifiez votre connexion et réessayez." })}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={turnOn}
                      disabled={busy}
                      data-testid="push-prompt-allow"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-[14px] font-bold text-ink-900 transition hover:bg-white/90 disabled:opacity-70"
                    >
                      {busy ? <Loader2 size={15} className="animate-spin" /> : <BellRing size={15} />}
                      {t({ en: "Turn on", fr: "Activer" })}
                    </button>
                    {canInstall && (
                      <button type="button" onClick={install} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 px-4 text-[14px] font-bold text-white hover:bg-white/10">
                        <Download size={15} /> {t({ en: "Install the app", fr: "Installer l’app" })}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
            <button type="button" onClick={close} className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white" aria-label={t({ en: "Not now", fr: "Plus tard" })}>
              <X size={17} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
