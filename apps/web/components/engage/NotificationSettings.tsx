"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bell, Smartphone } from "lucide-react";
import { PushSetup } from "./PushSetup";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { NotificationPrefs } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Push + nudge settings (PRD M7): device registration, quiet hours, 1 a day, pause after 2 ignored. */
export function NotificationSettings() {
  const { t } = useI18n();
  const [p, setP] = useState<NotificationPrefs | null>(null);
  useEffect(() => {
    data.getNotificationPrefs().then(setP);
  }, []);

  if (!p) return <div className="h-40 animate-pulse rounded-[24px] bg-white" />;
  return (
    <section id="notifications" className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="notification-settings">
      <h2 className="text-[17px] font-semibold text-navy">{t({ en: "Notifications", fr: "Notifications" })}</h2>
      <div className="mt-4 flex items-start gap-3 rounded-2xl bg-light/70 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-white">
          <Smartphone size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <span className="mb-1.5 block text-[15px] font-semibold text-navy">{t({ en: "Push notifications", fr: "Notifications push" })}</span>
          <PushSetup />
        </div>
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
