"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** One sound at a time: the recorded model, or the learner's own recording. Stops when the screen is left. */
export function usePlayer() {
  const el = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const stop = useCallback(() => {
    const a = el.current;
    el.current = null; // events from the stopped sound no longer count
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    setPlaying(null);
  }, []);

  const play = useCallback(
    (src: string) => {
      stop();
      setFailed(null);
      const a = new Audio(src);
      el.current = a;
      setPlaying(src);
      const end = (bad: boolean) => {
        if (el.current !== a) return;
        el.current = null;
        setPlaying(null);
        if (bad) setFailed(src);
      };
      a.onended = () => end(false);
      a.onerror = () => end(true);
      a.play().catch(() => end(true));
    },
    [stop],
  );

  useEffect(() => stop, [stop]);
  return { play, stop, playing, failed };
}
