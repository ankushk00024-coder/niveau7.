"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Bell, BellOff, CalendarCheck, Moon, Settings, Trophy, Users, Vote } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { notifyChanged } from "@/components/engage/Notifications";
import type { AppNotification, NotificationPrefs } from "@/lib/types";
import { cn } from "@/lib/cn";

const ICON = { nudge: Bell, draw_day: Vote, weekly: CalendarCheck, squad: Users } as const;

export default function NotificationsPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [list, setList] = useState<AppNotification[] | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  useEffect(() => {
    Promise.all([data.listNotifications(), data.getNotificationPrefs()]).then(([l, p]) => {
      setList(l);
      setPrefs(p);
    });
  }, []);

  async function open(n: AppNotification) {
    if (!n.opened_at) {
      await data.markNotificationOpened(n.id);
      data.track({ name: "nudge_opened", props: { arm: n.arm ?? n.kind } });
      notifyChanged();
    }
    router.push(n.href);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Notifications", fr: "Notifications" })}</h1>
          <p className="text-slate-ink">{t({ en: "At most one nudge a day, never between 21:30 and 08:00.", fr: "Au plus un rappel par jour, jamais entre 21 h 30 et 8 h." })}</p>
        </div>
        <Link href="/app/me#notifications" className="inline-flex items-center gap-1.5 rounded-full border border-navy/10 bg-white px-4 py-2 text-[13px] font-medium text-navy">
          <Settings size={14} /> {t({ en: "Settings", fr: "Réglages" })}
        </Link>
      </div>
      {prefs && !prefs.enabled && (
        <div className="flex items-center gap-2 rounded-2xl bg-navy/[0.05] px-4 py-3 text-[13.5px] text-navy">
          <BellOff size={16} /> {t({ en: "Nudges are off. You can turn them back on in settings.", fr: "Les rappels sont désactivés. Réactivez-les dans les réglages." })}
        </div>
      )}
      {!list ? (
        <div className="h-60 animate-pulse rounded-[24px] bg-white" />
      ) : !list.length ? (
        <section className="grid place-items-center rounded-[24px] border border-dashed border-navy/15 bg-white px-6 py-14 text-center">
          <motion.span animate={{ rotate: [0, -12, 12, 0] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 2 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-light text-navy">
            <Moon size={24} />
          </motion.span>
          <h2 className="mt-4 font-semibold text-navy">{t({ en: "All quiet", fr: "Tout est calme" })}</h2>
          <p className="mt-1 max-w-sm text-[13.5px] text-slate-ink">{t({ en: "Kind nudges, draw-day news and your weekly reset will land here.", fr: "Les rappels bienveillants, les nouvelles des tirages et votre bilan hebdomadaire arriveront ici." })}</p>
        </section>
      ) : (
        <section className="divide-y divide-navy/[0.06] overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white">
          {list.map((n, i) => {
            const Icon = ICON[n.kind] ?? Trophy;
            return (
              <motion.button key={n.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} onClick={() => open(n)} className={cn("flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-light/60", !n.opened_at && "bg-teal/[0.04]")}>
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white", n.kind === "draw_day" ? "bg-gradient-to-br from-gold to-maple" : "bg-gradient-to-br from-navy to-teal")}>
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[12px] text-slate-ink">
                    {t({ en: n.title_en, fr: n.title_fr })} · {new Date(n.sent_at).toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    <span className="rounded bg-navy/[0.05] px-1.5 text-[10.5px] uppercase tracking-wider">{n.channel === "push" ? "push" : t({ en: "in-app", fr: "dans l’appli" })}</span>
                  </span>
                  <span className={cn("mt-0.5 block text-[14.5px] text-navy", !n.opened_at && "font-semibold")}>{t({ en: n.body_en, fr: n.body_fr })}</span>
                </span>
                {!n.opened_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-maple" aria-label="unread" />}
              </motion.button>
            );
          })}
        </section>
      )}
    </div>
  );
}
