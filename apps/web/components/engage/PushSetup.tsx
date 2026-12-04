"use client";

import { useEffect, useState } from "react";
import { BellRing, Check, Loader2, Send } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { pushHere, type PushHere } from "@/lib/push/client";

type Test = "idle" | "busy" | "sent" | "no_device" | "too_soon" | "error";

/**
 * Notifications on this device: the real state of THIS browser (not "some device on the account"), one button that asks
 * for permission inside the tap (Safari needs that) and subscribes it, and a test notification so people can see it work.
 * When permission was already given, the subscription is re-saved quietly (keys rotate, browsers drop subscriptions).
 */
export function PushSetup({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<PushHere | "busy" | "error" | null>(null);
  const [test, setTest] = useState<Test>("idle");

  useEffect(() => {
    let live = true;
    pushHere().then((s) => {
      if (!live) return;
      setState(s);
      // permission given but no subscription (cleared, expired, new key): subscribe again without asking
      if (s === "off" && typeof Notification !== "undefined" && Notification.permission === "granted") {
        data.enablePush().then((r) => live && setState(r === "granted" ? "on" : "off"));
      } else if (s === "on") {
        data.enablePush().catch(() => {}); // keeps the server copy of this subscription fresh
      }
    });
    return () => {
      live = false;
    };
  }, []);

  async function turnOn() {
    setState("busy");
    const r = await data.enablePush();
    setState(r === "granted" ? "on" : r === "denied" ? "denied" : r === "unsupported" ? "unsupported" : "error");
  }

  async function sendTest() {
    setTest("busy");
    setTest(await data.sendTestPush(locale));
  }

  if (state === null) return <div className="h-11 w-48 animate-pulse rounded-full bg-light" aria-hidden />;

  const text = "text-[13.5px] leading-relaxed text-slate-ink";
  if (state === "ios_home")
    return (
      <p className={text} data-testid="push-ios">
        {t({
          en: "On iPhone and iPad, notifications only work in the Parlé 7 app on your Home Screen: tap Share, then “Add to Home Screen”, open Parlé 7 from there and turn notifications on.",
          fr: "Sur iPhone et iPad, les notifications ne fonctionnent que dans l’app Parlé 7 de l’écran d’accueil : touchez Partager, puis « Sur l’écran d’accueil », ouvrez Parlé 7 depuis là et activez les notifications.",
        })}
      </p>
    );
  if (state === "denied")
    return (
      <p className={text} data-testid="push-denied">
        {t({
          en: "Notifications are blocked for parle7.com. Click the icon next to the address bar (or open your browser’s site settings), allow Notifications, then reload this page.",
          fr: "Les notifications sont bloquées pour parle7.com. Cliquez sur l’icône à côté de la barre d’adresse (ou ouvrez les réglages du site), autorisez les notifications, puis rechargez la page.",
        })}
      </p>
    );
  if (state === "unsupported")
    return (
      <p className={text} data-testid="push-unsupported">
        {t({ en: "This browser can’t show notifications. E-mails and the bell in the app still work.", fr: "Ce navigateur ne peut pas afficher de notifications. Les courriels et la cloche dans l’app fonctionnent toujours." })}
      </p>
    );

  if (state === "on")
    return (
      <div className="flex flex-col gap-2.5" data-testid="push-on">
        <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-emerald-800">
          <Check size={16} aria-hidden /> {t({ en: "Notifications are on for this device.", fr: "Notifications activées sur cet appareil." })}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={sendTest}
            disabled={test === "busy"}
            data-testid="push-test"
            className="inline-flex h-10 items-center gap-2 rounded-full border-2 border-navy/15 px-4 text-[14px] font-bold text-navy transition-colors hover:border-navy/40 disabled:opacity-60"
          >
            {test === "busy" ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
            {t({ en: "Send a test notification", fr: "Envoyer une notification test" })}
          </button>
          <span className="text-[13px] text-slate-ink" aria-live="polite">
            {test === "sent"
              ? t({ en: "Sent. It should appear in a few seconds.", fr: "Envoyée. Elle devrait apparaître dans quelques secondes." })
              : test === "too_soon"
                ? t({ en: "One test a minute. Try again shortly.", fr: "Un test par minute. Réessayez dans un instant." })
                : test === "no_device"
                  ? t({ en: "This device isn’t registered yet. Reload the page and try again.", fr: "Cet appareil n’est pas encore enregistré. Rechargez la page et réessayez." })
                  : test === "error"
                    ? t({ en: "It couldn’t be sent right now. Try again in a minute.", fr: "Envoi impossible pour l’instant. Réessayez dans une minute." })
                    : ""}
          </span>
        </div>
      </div>
    );

  return (
    <div className="flex flex-col gap-2" data-testid="push-off">
      {!compact && (
        <p className={text}>
          {t({ en: "Get your streak reminder and payment confirmations on this device.", fr: "Recevez votre rappel de série et vos confirmations de paiement sur cet appareil." })}
        </p>
      )}
      <button
        type="button"
        onClick={turnOn}
        disabled={state === "busy"}
        data-testid="push-enable"
        className="inline-flex h-11 items-center gap-2 self-start rounded-full bg-maple px-5 text-[14.5px] font-bold text-white transition-colors hover:bg-[#a10e15] disabled:opacity-60"
      >
        {state === "busy" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <BellRing size={16} aria-hidden />}
        {state === "error" ? t({ en: "Try again", fr: "Réessayer" }) : t({ en: "Turn on notifications", fr: "Activer les notifications" })}
      </button>
      {state === "error" && (
        <p className="text-[13px] text-maple" role="alert">
          {t({ en: "Notifications couldn’t be turned on. Check your connection and try again.", fr: "Impossible d’activer les notifications. Vérifiez votre connexion et réessayez." })}
        </p>
      )}
    </div>
  );
}
