"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { AppNotification } from "@/lib/types";
import { cn } from "@/lib/cn";

const EVT = "n7:notify";

/** Unread count badge; refreshes on a new nudge and every 30 s. */
export function NotificationBell({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { t } = useI18n();
  const [n, setN] = useState(0);
  useEffect(() => {
    const load = () => data.listNotifications().then((l) => setN(l.filter((x) => !x.opened_at).length));
    void load();
    window.addEventListener(EVT, load);
    const id = setInterval(load, 30000);
    return () => (window.removeEventListener(EVT, load), clearInterval(id));
  }, []);
  return (
    <Link href="/app/notifications" className={cn("relative inline-flex items-center gap-3", className)} aria-label={t({ en: `Notifications, ${n} unread`, fr: `Notifications, ${n} non lues` })}>
      <span className="relative">
        <Bell size={18} />
        <AnimatePresence>
          {n > 0 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-maple px-1 text-[9.5px] font-bold text-white">
              {n}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {withLabel && <span>{t({ en: "Notifications", fr: "Notifications" })}</span>}
    </Link>
  );
}

/**
 * Runs the Motivation agent once per app open (the `motivation_send` job in production) and shows
 * a nudge, if one was allowed, as an in-app toast — plus a system notification when the learner
 * enabled push on this device.
 */
export function MotivationRunner() {
  const { t } = useI18n();
  const [toast, setToast] = useState<AppNotification | null>(null);
  useEffect(() => {
    // the timer is the guard: a remount (React dev double-mount) clears it and starts one fresh run; the job itself
    // is idempotent (welcome once, 1 nudge/day caps)
    const id = setTimeout(async () => {
      try {
        const r = await data.runMotivation();
        if (!r.sent) return;
        window.dispatchEvent(new Event(EVT));
        data.track({ name: "nudge_sent", props: { arm: r.sent.arm ?? r.sent.kind } });
        const fr = document.documentElement.lang === "fr";
        if (r.sent.channel === "push" && typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(fr ? r.sent.title_fr : r.sent.title_en, { body: fr ? r.sent.body_fr : r.sent.body_en, tag: r.sent.id });
          } catch {
            /* some browsers only allow notifications from a service worker */
          }
        }
        setToast(r.sent);
      } catch {
        /* never block the app on a nudge */
      }
    }, 1800);
    return () => clearTimeout(id);
  }, []);

  // auto-dismiss after a few seconds; it stays in the inbox
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 9000);
    return () => clearTimeout(id);
  }, [toast]);

  async function open() {
    if (!toast) return;
    await data.markNotificationOpened(toast.id);
    data.track({ name: "nudge_opened", props: { arm: toast.arm ?? toast.kind } });
    window.dispatchEvent(new Event(EVT));
    setToast(null);
  }

  return (
    <AnimatePresence>
      {toast && (
        <motion.div initial={{ y: -120 }} animate={{ y: 0 }} exit={{ y: -120 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md sm:inset-x-auto sm:right-6 sm:top-6" role="status" data-testid="nudge-toast">
          <div className="flex items-start gap-3 rounded-2xl bg-ink-900 p-4 text-white shadow-[0_24px_60px_-20px_rgba(10,16,34,0.8)] ring-1 ring-white/10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-maple">
              <Bell size={16} />
            </span>
            {/* reading is enough: tapping marks it read and closes it, it never takes the learner elsewhere */}
            <button type="button" onClick={open} className="min-w-0 flex-1 text-left">
              <div className="text-[12px] font-semibold text-white/75">{t({ en: toast.title_en, fr: toast.title_fr })}</div>
              <div className="text-[14px] leading-snug">{t({ en: toast.body_en, fr: toast.body_fr })}</div>
            </button>
            <button onClick={() => setToast(null)} className="text-white/75 hover:text-white" aria-label={t({ en: "Dismiss", fr: "Fermer" })}>
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function notifyChanged() {
  window.dispatchEvent(new Event(EVT));
}
