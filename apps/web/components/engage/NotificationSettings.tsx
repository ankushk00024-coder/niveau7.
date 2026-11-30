"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bell, BellRing, Check, Loader2, Smartphone } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { NotificationPrefs } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Push + nudge settings (PRD M7): device registration, quiet hours, 1 a day, pause after 2 ignored. */
export function NotificationSettings() {
  const { t } = useI18n();
  const [p, setP] = useState<NotificationPrefs | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    data.getNotificationPrefs().then(setP);
  }, []);

  async function enablePush() {
    setBusy(true);
    let perm: NotificationPrefs["push_permission"] = "unsupported";
    if (typeof Notification !== "undefined") {
      try {
        perm = (await Notification.requestPermission()) as NotificationPrefs["push_permission"];
      } catch {
        perm = "denied";
      }
    }
    setP(await data.registerDevice({ platform: "web", permission: perm }));
    setBusy(false);
  }

  if (!p) return <div className="h-40 animate-pulse rounded-[24px] bg-white" />;
  const pushOn = p.device_registered;
  return (
    <section id="notifications" className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="notification-settings">
      <h2 className="text-[17px] font-semibold text-navy">{t({ en: "Notifications", fr: "Notifications" })}</h2>
      <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-light/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-start gap-3">
          <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", pushOn ? "bg-mint/15 text-emerald-800" : "bg-ink-900 text-white")}>
            <Smartphone size={18} />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-navy">{t({ en: "Push notifications", fr: "Notifications push" })}</span>
            <span className="block text-[13.5px] text-slate-ink">
              {pushOn
                ? t({ en: "On for this device.", fr: "Activées sur cet appareil." })
                : p.push_permission === "denied"
                  ? t({ en: "Blocked in your browser settings. Allow notifications for this site to turn them on.", fr: "Bloquées dans votre navigateur. Autorisez les notifications pour ce site." })
                  : p.push_permission === "unsupported"
                    ? t({ en: "This browser can’t show them. You’ll still see everything in Notifications.", fr: "Ce navigateur ne peut pas les afficher. Tout reste visible dans Notifications." })
                    : t({ en: "Turn them on so your daily practice reminder reaches you.", fr: "Activez-les pour recevoir votre rappel de pratique quotidien." })}
            </span>
          </span>
        </span>
        {pushOn ? (
          <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-mint/15 px-3 py-1.5 text-[13px] font-semibold text-emerald-800 sm:self-center">
            <Check size={14} /> {t({ en: "On", fr: "Activées" })}
          </span>
        ) : (
          p.push_permission !== "denied" &&
          p.push_permission !== "unsupported" && (
            <button onClick={enablePush} disabled={busy} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-maple px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#b00f17] disabled:opacity-50">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <BellRing size={15} />} {t({ en: "Turn on push", fr: "Activer les notifications" })}
            </button>
          )
        )}
      </div>
      <button type="button" role="switch" onClick={async () => setP(await data.setNotificationPrefs({ enabled: !p.enabled }))} aria-checked={p.enabled} className="mt-4 flex w-full items-center gap-3 text-left">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-light text-navy">
          <Bell size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-navy">{t({ en: "Daily practice reminder", fr: "Rappel de pratique quotidien" })}</span>
          <span className="block text-[13px] text-slate-ink">{t({ en: "One a day at most, never at night.", fr: "Un par jour au plus, jamais la nuit." })}</span>
        </span>
        <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition", p.enabled ? "bg-navy-600" : "bg-navy/15")}>
          <motion.span layout className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow", p.enabled ? "right-1" : "left-1")} />
        </span>
      </button>
    </section>
  );
}

/** Preview control for the squad-vs-solo experiment (PostHog flag `squad_vs_solo`). */
export function ExperimentOverride() {
  const { t } = useI18n();
  const [v, setV] = useState<string>("auto");
  useEffect(() => {
    data.getSquadState().then((s) => {
      try {
        setV(JSON.parse(localStorage.getItem("n7.mock.expOverride") ?? "null") ?? `auto (${s.variant})`);
      } catch {
        setV("auto");
      }
    });
  }, []);
  return (
    <div className="space-y-2">
      <p className="text-[12.5px] text-slate-ink">{t({ en: "Experiment “squad vs solo” (normally assigned automatically):", fr: "Expérience « escouade ou solo » (normalement attribuée automatiquement) :" })}</p>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-light p-1">
        {(["auto", "squad", "solo"] as const).map((o) => (
          <button
            key={o}
            onClick={async () => {
              await data.setExperimentOverride(o === "auto" ? null : o);
              setV(o);
            }}
            aria-pressed={v === o || (o === "auto" && v.startsWith("auto"))}
            className={cn("rounded-lg py-1.5 text-[12.5px] font-medium transition", v === o || (o === "auto" && v.startsWith("auto")) ? "bg-white text-navy shadow-sm" : "text-slate-ink")}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
