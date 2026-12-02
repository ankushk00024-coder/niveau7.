"use client";

import { useEffect, useState } from "react";
import { BellRing, Check, Loader2, Mail, Smartphone } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { isHomeScreenApp } from "@/lib/auth-hint";
import type { ReminderPrefs } from "@/lib/types";
import { cn } from "@/lib/cn";

const TIMES = Array.from({ length: 33 }, (_, i) => {
  const m = 6 * 60 + i * 30; // 06:00 → 22:00 every 30 min
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

function Toggle({ on, onChange, label, id }: { on: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn("relative h-8 w-14 shrink-0 rounded-full transition-colors", on ? "bg-mint" : "bg-mist")}
    >
      <span className={cn("absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-[left]", on ? "left-7" : "left-1")} />
    </button>
  );
}

/** Streak reminder settings: on/off, the local time, e-mail and phone notifications. */
export function StreakReminders() {
  const { t, locale } = useI18n();
  const [p, setP] = useState<ReminderPrefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [push, setPush] = useState<"idle" | "busy" | "granted" | "denied" | "unsupported" | "error">("idle");
  const [ios, setIos] = useState(false);

  useEffect(() => {
    data.getReminderPrefs().then(setP).catch(() => {});
    if (typeof window !== "undefined") {
      const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
      setIos(iPhone && !isHomeScreenApp());
      if ("Notification" in window && Notification.permission === "denied") setPush("denied");
    }
  }, []);

  async function save(patch: Partial<ReminderPrefs>) {
    if (!p) return;
    const next = { ...p, ...patch };
    setP(next);
    setSaving(true);
    setSaved(false);
    try {
      setP(await data.setReminderPrefs({ enabled: next.enabled, remind_at: next.remind_at, email: next.email, push: next.push }));
      setSaved(true);
    } catch {
      setP(p);
    } finally {
      setSaving(false);
    }
  }

  async function turnOnPush() {
    setPush("busy");
    const r = await data.enablePush();
    setPush(r);
    if (r === "granted") setP(await data.getReminderPrefs());
  }

  if (!p) return <div className="h-48 animate-pulse rounded-[24px] bg-white" />;
  const fmt = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(2000, 0, 1, h, m));
  };
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "";
    }
  })();

  return (
    <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6" data-testid="streak-reminders">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-maple-400 text-white">
            <BellRing size={20} />
          </span>
          <div>
            <h2 className="text-[17px] font-bold text-navy">{t({ en: "Streak reminders", fr: "Rappels de série" })}</h2>
            <p className="mt-0.5 text-[14px] text-slate-ink">
              {t({ en: "One reminder at your time, and a last call at 9:30 pm if your streak is about to end. Never after you’ve practised.", fr: "Un rappel à votre heure, et un dernier appel à 21 h 30 si votre série va se terminer. Jamais après avoir pratiqué." })}
            </p>
          </div>
        </div>
        <Toggle id="rem-on" on={p.enabled} onChange={(v) => save({ enabled: v })} label={t({ en: "Streak reminders", fr: "Rappels de série" })} />
      </div>

      {p.enabled && (
        <div className="mt-5 space-y-3">
          <label className="flex flex-col gap-2 rounded-2xl bg-light p-4 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <span className="block text-[15px] font-bold text-navy">{t({ en: "Remind me at", fr: "Me rappeler à" })}</span>
              <span className="block text-[13px] text-slate-ink">{tz ? t({ en: `Your time zone: ${tz}`, fr: `Votre fuseau : ${tz}` }) : null}</span>
            </span>
            <select value={p.remind_at} onChange={(e) => save({ remind_at: e.target.value })} className="h-12 rounded-xl border border-navy/10 bg-white px-3 text-[16px] font-bold text-navy" aria-label={t({ en: "Reminder time", fr: "Heure du rappel" })}>
              {TIMES.map((x) => (
                <option key={x} value={x}>
                  {fmt(x)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-light p-4">
            <span className="flex items-center gap-3">
              <Mail size={18} className="text-navy" />
              <label htmlFor="rem-email" className="text-[15px] font-bold text-navy">
                {t({ en: "By e-mail", fr: "Par courriel" })}
              </label>
            </span>
            <Toggle id="rem-email" on={p.email} onChange={(v) => save({ email: v })} label={t({ en: "By e-mail", fr: "Par courriel" })} />
          </div>

          <div className="rounded-2xl bg-light p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-3">
                <Smartphone size={18} className="text-navy" />
                <label htmlFor="rem-push" className="text-[15px] font-bold text-navy">
                  {t({ en: "On this phone or computer", fr: "Sur ce téléphone ou cet ordinateur" })}
                </label>
              </span>
              <Toggle id="rem-push" on={p.push} onChange={(v) => save({ push: v })} label={t({ en: "Notifications on this device", fr: "Notifications sur cet appareil" })} />
            </div>
            {p.push && (
              <div className="mt-3 text-[13.5px] text-slate-ink">
                {push === "granted" || (p.push_devices > 0 && push === "idle") ? (
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                    <Check size={15} /> {t({ en: `Notifications are on${p.push_devices > 1 ? ` (${p.push_devices} devices)` : ""}.`, fr: `Notifications activées${p.push_devices > 1 ? ` (${p.push_devices} appareils)` : ""}.` })}
                  </span>
                ) : ios ? (
                  <span>{t({ en: "On iPhone, add Parlé 7 to your Home Screen first (Share → Add to Home Screen), open it from there, then turn notifications on here.", fr: "Sur iPhone, ajoutez d’abord Parlé 7 à l’écran d’accueil (Partager → Sur l’écran d’accueil), ouvrez-le depuis là, puis activez les notifications ici." })}</span>
                ) : push === "denied" ? (
                  <span>{t({ en: "Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.", fr: "Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur, puis réessayez." })}</span>
                ) : push === "unsupported" ? (
                  <span>{t({ en: "This browser can’t show notifications. E-mail reminders still work.", fr: "Ce navigateur ne peut pas afficher de notifications. Les rappels par courriel fonctionnent." })}</span>
                ) : (
                  <button type="button" onClick={turnOnPush} disabled={push === "busy"} className="inline-flex h-11 items-center gap-2 rounded-full bg-navy px-5 text-[14.5px] font-bold text-white disabled:opacity-60">
                    {push === "busy" ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}
                    {push === "error" ? t({ en: "Try again", fr: "Réessayer" }) : t({ en: "Turn on notifications", fr: "Activer les notifications" })}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <p className="mt-3 h-5 text-[12.5px] text-slate-ink" aria-live="polite">
        {saving ? t({ en: "Saving…", fr: "Enregistrement…" }) : saved ? t({ en: "Saved", fr: "Enregistré" }) : ""}
      </p>
    </section>
  );
}
