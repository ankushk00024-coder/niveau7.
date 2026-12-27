"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, BellOff, CalendarCheck, PartyPopper, Settings, Target, Trophy, Users, Vote } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { notifyChanged } from "@/components/engage/Notifications";
import type { AppNotification, NotificationPrefs } from "@/lib/types";
import { cn } from "@/lib/cn";

const ICON = { nudge: Bell, draw_day: Vote, weekly: CalendarCheck, squad: Users, welcome: PartyPopper } as const;

/** Every notification the learner received, newest first, grouped by day. Opening the page marks them read; they are read here, never links. */
export default function NotificationsPage() {
  const { t, locale } = useI18n();
  const [list, setList] = useState<AppNotification[] | null>(null);
  const [unseen, setUnseen] = useState<Set<string>>(new Set());
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);

  useEffect(() => {
    Promise.all([data.listNotifications(), data.getNotificationPrefs()]).then(async ([l, p]) => {
      const fresh = l.filter((n) => !n.opened_at);
      setUnseen(new Set(fresh.map((n) => n.id))); // still highlighted on this visit
      setList(l);
      setPrefs(p);
      // seen = read: the red badge clears
      for (const n of fresh) await data.markNotificationOpened(n.id);
      if (fresh.length) notifyChanged();
    });
  }, []);

  const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const today = local(new Date());
  const yesterday = local(new Date(Date.now() - 864e5));
  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    if (local(d) === today) return t({ en: "Today", fr: "Aujourd’hui" });
    if (local(d) === yesterday) return t({ en: "Yesterday", fr: "Hier" });
    return d.toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { weekday: "long", month: "long", day: "numeric" });
  };
  const groups: { key: string; label: string; items: AppNotification[] }[] = [];
  for (const n of list ?? []) {
    const key = local(new Date(n.sent_at));
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.items.push(n);
    else groups.push({ key, label: dayLabel(n.sent_at), items: [n] });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[2rem] leading-tight text-ink">{t({ en: "Notifications", fr: "Notifications" })}</h1>
          <p className="text-[15px] text-slate-ink">{t({ en: "Everything we’ve sent you, newest first.", fr: "Tout ce que nous vous avons envoyé, du plus récent au plus ancien." })}</p>
        </div>
        <Link href="/app/me#notifications" className="inline-flex items-center gap-1.5 rounded-full border border-navy/10 bg-white px-4 py-2 text-[14px] font-medium text-navy hover:border-navy/30">
          <Settings size={15} /> {t({ en: "Settings", fr: "Réglages" })}
        </Link>
      </div>
      {prefs && !prefs.enabled && (
        <div className="flex items-center gap-2 rounded-2xl bg-navy/[0.05] px-4 py-3 text-[14px] text-navy">
          <BellOff size={16} /> {t({ en: "Daily reminders are off. Turn them back on in Settings.", fr: "Les rappels quotidiens sont désactivés. Réactivez-les dans les réglages." })}
        </div>
      )}
      {!list ? (
        <div className="h-60 animate-pulse rounded-[24px] bg-white" />
      ) : !list.length ? (
        <section className="grid place-items-center rounded-[24px] border border-dashed border-navy/15 bg-white px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-light text-navy">
            <Target size={24} />
          </span>
          <h2 className="mt-4 font-semibold text-navy">{t({ en: "Nothing yet", fr: "Rien pour l’instant" })}</h2>
          <p className="mt-1 max-w-sm text-[14px] text-slate-ink">{t({ en: "Your daily reminder and news about draws will land here.", fr: "Votre rappel quotidien et les nouvelles des tirages arriveront ici." })}</p>
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.key}>
            <h2 className="mb-2 px-1 text-[14px] font-semibold capitalize text-slate-ink">{g.label}</h2>
            <div className="divide-y divide-navy/[0.06] overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white" data-testid="notification-list">
              {g.items.map((n) => {
                const Icon = ICON[n.kind] ?? Trophy;
                const isNew = unseen.has(n.id);
                return (
                  <article key={n.id} className={cn("flex w-full items-start gap-3 px-5 py-4", isNew && "bg-navy-600/[0.05]")} data-testid="notification-item">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white", n.kind === "welcome" ? "bg-maple" : n.kind === "draw_day" ? "bg-gold" : "bg-ink-900")}>
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2 text-[13px] text-slate-ink">
                        <span className="font-semibold text-navy">{t({ en: n.title_en, fr: n.title_fr })}</span>
                        <span>{new Date(n.sent_at).toLocaleTimeString(locale === "fr" ? "fr-CA" : "en-CA", { hour: "2-digit", minute: "2-digit" })}</span>
                      </span>
                      <span className={cn("mt-0.5 block text-[15px] text-navy", isNew && "font-semibold")}>{t({ en: n.body_en, fr: n.body_fr })}</span>
                      {n.id.startsWith("s:") && n.href && n.href !== "/app" && (
                        <Link href={n.href} className="mt-2 inline-flex h-9 items-center rounded-full bg-ink-900 px-4 text-[13.5px] font-bold text-white" data-testid="notification-action">
                          {n.href.includes("push=1")
                            ? t({ en: "Turn on notifications", fr: "Activer les notifications" })
                            : n.href.includes("install=1")
                              ? t({ en: "Show me how", fr: "Montrez-moi" })
                              : n.href.startsWith("/app/speak")
                                ? t({ en: "Try speaking now", fr: "Essayer l’oral" })
                                : n.href.startsWith("/app/instructors")
                                  ? t({ en: "Meet the teachers", fr: "Voir les professeurs" })
                                  : t({ en: "See the plans", fr: "Voir les forfaits" })}
                        </Link>
                      )}
                    </span>
                    {isNew && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-maple" role="img" aria-label={t({ en: "new", fr: "nouveau" })} />}
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
