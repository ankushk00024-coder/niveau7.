"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { examinerSentences } from "@/lib/speaking/examiner";
import { prewarmExaminer, sayExaminer, unlockExaminerAudio } from "@/lib/speaking/natural-voice";
import type { GuidedLesson } from "@/lib/guided/lessons";

export type Saying = { slow: boolean; started: boolean } | null;
const SLOW = 0.7;

/**
 * The lesson's model voice: the same natural recordings as the examiner, normal or slow. A sentence that has no recording yet is
 * made on the spot; only if that fails does the device's French voice say it, so Listen always answers.
 */
export function useModelVoice(lesson: GuidedLesson, from: number) {
  const [saying, setSaying] = useState<Saying>(null);
  const now = useRef<{ cancel: () => void } | null>(null);
  const start = useRef(from);

  // ready before the first tap: what is left of the lesson, in order
  useEffect(() => {
    const steps = [...lesson.steps.slice(start.current), ...lesson.steps.slice(0, start.current)];
    void prewarmExaminer(steps.flatMap((s) => examinerSentences(s.fr)), [], { accent: "qc", gender: lesson.voice }).catch(() => {});
  }, [lesson]);

  const hush = useCallback(() => {
    now.current?.cancel();
    now.current = null;
    setSaying(null);
  }, []);

  /** Call from a tap (phones only let a page play sound it started from one). */
  const say = useCallback(
    (text: string, slow = false) => {
      hush();
      unlockExaminerAudio();
      setSaying({ slow, started: false });
      const h = sayExaminer(text, { accent: "qc", gender: lesson.voice, style: "warm", device: true, speed: slow ? SLOW : 1, slow, onStart: () => now.current === h && setSaying({ slow, started: true }) }, 9000);
      now.current = h;
      const over = () => {
        if (now.current !== h) return;
        now.current = null;
        setSaying(null);
      };
      h.done.then(over, over);
    },
    [hush, lesson.voice],
  );

  useEffect(() => () => now.current?.cancel(), []);
  return { say, hush, saying };
}
