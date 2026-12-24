"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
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

/** A real notification on this device (through the service worker: Android accepts nothing else). False = not possible here. */
async function showOnDevice(title: string, body: string, tag: string, url: string) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return false;
    const reg = await navigator.serviceWorker.getRegistration("/");
    if (!reg?.active) return false;
    await reg.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/badge-96.png", data: { url } });
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs the Motivation agent once per app open. A nudge, if one was allowed:
 *  - notifications on for this device → goes straight to the phone / computer as a real notification, nothing inside the app;
 *  - notifications off → a small banner at the top of the screen, phones only, that looks like a phone notification.
 * On a laptop without notifications nothing pops up. It is always in the inbox (bell). `quiet` = task screens: inbox only.
 */
export function MotivationRunner({ quiet = false }: { quiet?: boolean }) {
  const quietRef = useRef(quiet);
  quietRef.current = quiet;
  const { t } = useI18n();
  const reduce = useReducedMotion();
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
        const n = r.sent;
        if (await showOnDevice(fr ? n.title_fr : n.title_en, fr ? n.body_fr : n.body_en, n.id, n.href ?? "/app")) return;
        if (quietRef.current || !window.matchMedia("(max-width: 1023px)").matches) return;
        setToast(n);
      } catch {
        /* never block the app on a nudge */
      }
    }, 1800);
    return () => clearTimeout(id);
  }, []);

  // auto-dismiss after a few seconds; it stays in the inbox
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 7000);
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
        <motion.div
          initial={reduce ? { opacity: 0 } : { y: -140 }}
          animate={reduce ? { opacity: 1 } : { y: 0 }}
          exit={reduce ? { opacity: 0 } : { y: -140 }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
          drag={reduce ? false : "y"}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.8, bottom: 0.05 }}
          onDragEnd={(_, d) => d.offset.y < -24 && setToast(null)}
          className="fixed inset-x-2 top-[max(8px,env(safe-area-inset-top))] z-[70] mx-auto max-w-md touch-none lg:hidden"
          role="status"
          data-testid="nudge-toast"
        >
          {/* reading is enough: tapping marks it read and closes it, it never takes the learner elsewhere; swipe up also closes it */}
          <button type="button" onClick={open} className="flex w-full items-center gap-3 rounded-[22px] border border-navy/[0.06] bg-white p-3 text-left shadow-[0_10px_30px_rgba(10,26,80,0.16)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-[10px]" draggable={false} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-navy">{t({ en: toast.title_en, fr: toast.title_fr })}</span>
                <span className="shrink-0 text-[12px] text-slate-ink">{t({ en: "now", fr: "maintenant" })}</span>
              </span>
              <span className="mt-0.5 line-clamp-2 block text-[14px] leading-snug text-navy/85">{t({ en: toast.body_en, fr: toast.body_fr })}</span>
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function notifyChanged() {
  window.dispatchEvent(new Event(EVT));
}
