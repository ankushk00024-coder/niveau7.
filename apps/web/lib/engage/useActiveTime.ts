"use client";

import { useEffect } from "react";
import { data } from "@/lib/data";
import { moduleForPath } from "@/lib/admin/modules";

/** Fired after time is added, so "This week" can redraw live. */
export const ACTIVE_TIME_EVENT = "n7:active-time";

const TICK_S = 15;
const IDLE_S = 120;

/**
 * Counts time the learner is really in the app: the tab is visible and they touched, typed, scrolled or listened in the
 * last 2 minutes. Adds it to today every 15 s. Mounted once, in the app shell.
 */
export function useActiveTime(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let last = Date.now();
    const seen = () => (last = Date.now());
    const evs = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"] as const;
    evs.forEach((e) => window.addEventListener(e, seen, { passive: true }));
    void data.publishSquadStats().catch(() => {});
    const id = window.setInterval(() => {
      const visible = document.visibilityState === "visible";
      const playing = Array.from(document.querySelectorAll("audio,video")).some((m) => !(m as HTMLMediaElement).paused);
      const speaking = typeof window.speechSynthesis !== "undefined" && window.speechSynthesis.speaking;
      if (visible && (Date.now() - last < IDLE_S * 1000 || playing || speaking)) {
        data.logActiveTime(TICK_S);
        window.dispatchEvent(new Event(ACTIVE_TIME_EVENT));
        // the admin console's learning time: same 15 s ticks, tagged with the module the learner is in
        const setSkill = document.querySelector<HTMLElement>("[data-module-skill]")?.dataset.moduleSkill as "listening" | "reading" | undefined;
        void data.trackActivity(moduleForPath(window.location.pathname, setSkill ?? null), TICK_S).catch(() => {});
        void data.publishSquadStats().catch(() => {}); // squadmates see today's minutes (throttled to 90 s)
      }
    }, TICK_S * 1000);
    return () => {
      window.clearInterval(id);
      evs.forEach((e) => window.removeEventListener(e, seen));
    };
  }, [enabled]);
}
