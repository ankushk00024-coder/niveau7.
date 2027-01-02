"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SAY, type SayId } from "./script";
import ENV from "./voice-levels.json";

/** One recorded line: its length and how loud it is 20 times a second (moves Soya's mouth, works with the phone's silent switch). */
const levels = ENV as Record<string, { d: number; e: string }>;
export const lineSeconds = (id: SayId) => levels[id]?.d ?? Math.max(1.2, SAY[id].length / 15);

/** Soya's voice: one audio element for the whole onboarding, so the first tap unlocks it on phones. */
export function useVoice() {
  const el = useRef<HTMLAudioElement | null>(null);
  const now = useRef<SayId | null>(null);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const after = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    after.current = null;
    now.current = null;
    el.current?.pause();
  }, []);

  const say = useCallback(
    (id: SayId, then?: () => void) => {
      stop();
      el.current ??= new Audio();
      const a = el.current;
      now.current = id;
      after.current = then ?? null;
      const end = () => {
        if (now.current !== id) return;
        now.current = null;
        const f = after.current;
        after.current = null;
        f?.();
      };
      a.onended = end;
      a.muted = mutedRef.current;
      a.src = `/audio/onboarding/${id}.mp3`;
      // no sound (blocked, offline): the text carries on at the same pace
      const byClock = () => now.current === id && (timer.current = setTimeout(end, lineSeconds(id) * 1000));
      a.onerror = byClock;
      a.play().catch((e: Error) => e.name !== "AbortError" && byClock());
    },
    [stop],
  );

  const toggle = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    if (el.current) el.current.muted = mutedRef.current;
    setMuted(mutedRef.current);
    return mutedRef.current;
  }, []);

  /** 0–1: how open the mouth is right now. */
  const mouth = useCallback(() => {
    const a = el.current;
    if (!a || !now.current || a.paused || mutedRef.current) return 0;
    const e = levels[now.current]?.e;
    return e ? Number(e[Math.floor(a.currentTime * 20)] ?? 0) / 9 : 0.4;
  }, []);

  useEffect(() => {
    const hide = () => document.hidden && el.current?.pause();
    const show = () => !document.hidden && now.current && el.current?.play().catch(() => {});
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("visibilitychange", show);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("visibilitychange", show);
      stop();
    };
  }, [stop]);

  return useMemo(() => ({ say, stop, toggle, muted, mouth }), [say, stop, toggle, muted, mouth]);
}
