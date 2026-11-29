"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bell, BellRing, Check, Clock, Globe, Loader2, Moon, Smartphone } from "lucide-react";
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

  if (!p) return <div className="h-48 animate-pulse rounded-[24px] bg-white" />;
  return (
    <section id="notifications" className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6">
      <h2 className="font-semibold text-navy">{t({ en: "Notifications", fr: "Notifications" })}</h2>
      <button type="button" onClick={async () => setP(await data.setNotificationPrefs({ enabled: !p.enabled }))} aria-pressed={p.enabled} className="flex w-full items-center gap-3 text-left">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-light text-navy">
          <Bell size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-navy">{t({ en: "Kind nudges", fr: "Rappels bienveillants" })}</span>
          <span className="block text-[12px] text-slate-ink">{t({ en: "At most one a day. They stop after two you don’t open, until you’re back.", fr: "Au plus un par jour. Ils s’arrêtent après deux non ouverts, jusqu’à votre retour." })}</span>
        </span>
        <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition", p.enabled ? "bg-teal" : "bg-navy/15")}>
          <motion.span layout className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", p.enabled ? "right-0.5" : "left-0.5")} />
        </span>
      </button>
      <div className="grid gap-2 text-[12.5px] text-slate-ink sm:grid-cols-3">
        <span className="flex items-center gap-1.5 rounded-xl bg-light/70 px-3 py-2">
          <Moon size={13} /> {t({ en: "Quiet 21:30–08:00", fr: "Silence 21 h 30–8 h" })}
        </span>
        <span className="flex items-center gap-1.5 rounded-xl bg-light/70 px-3 py-2">
          <Clock size={13} /> {t({ en: "Max 1 per day", fr: "Max 1 par jour" })}
        </span>
        <span className="flex items-center gap-1.5 rounded-xl bg-light/70 px-3 py-2">
          <Globe size={13} /> <span className="truncate">{p.timezone}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/[0.06] p-3">
        <span className="flex items-center gap-2 text-[13px] text-navy">
          <Smartphone size={15} className="text-teal" />
          {p.device_registered
            ? t({ en: "Push is on for this device", fr: "Les notifications push sont activées sur cet appareil" })
            : p.push_permission === "denied"
              ? t({ en: "Push is blocked in your browser settings", fr: "Les notifications sont bloquées dans votre navigateur" })
              : p.push_permission === "unsupported"
                ? t({ en: "This browser can’t show notifications — you’ll see them in the app", fr: "Ce navigateur ne peut pas afficher de notifications — elles restent dans l’appli" })
                : t({ en: "Get nudges as notifications on this device", fr: "Recevoir les rappels en notification sur cet appareil" })}
        </span>
        {p.device_registered ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-3 py-1 text-[12px] font-semibold text-emerald-800">
            <Check size={13} /> {t({ en: "Registered", fr: "Enregistré" })}
          </span>
        ) : (
          p.push_permission !== "denied" &&
          p.push_permission !== "unsupported" && (
            <button onClick={enablePush} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-[13px] font-semibold text-white disabled:opacity-50">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <BellRing size={14} />} {t({ en: "Turn on push", fr: "Activer" })}
            </button>
          )
        )}
      </div>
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
