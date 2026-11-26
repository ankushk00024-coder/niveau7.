"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Ear, Gauge, Play, RotateCcw, Volume2, Waves } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { playClip, accentVoiceAvailable, type PlayHandle } from "@/lib/listening/player";
import { ACCENT_LABEL } from "@/lib/mcq/bank";
import type { McqMode, Stimulus } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Plays a Listening practice clip. Exam mode: one listen only. Practice: replay allowed. */
export function ClipPlayer({ stimulus, mode, speed, noise, plays, onPlayed, onPlayingChange }: { stimulus: Stimulus; mode: McqMode; speed: number; noise: boolean; plays: number; onPlayed: () => void; onPlayingChange?: (p: boolean) => void }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const [line, setLine] = useState<{ i: number; n: number } | null>(null);
  const handle = useRef<PlayHandle | null>(null);
  const [voiceOk, setVoiceOk] = useState(true);

  useEffect(() => {
    setVoiceOk(accentVoiceAvailable(stimulus.accent ?? "qc"));
    return () => handle.current?.cancel();
  }, [stimulus]);

  const canPlay = !playing && (mode === "practice" || plays === 0);

  async function play() {
    if (!canPlay) return;
    setPlaying(true);
    onPlayingChange?.(true);
    const h = playClip(stimulus, { speed, noise, onLine: (i, n) => setLine({ i, n }) });
    handle.current = h;
    await h.done;
    setPlaying(false);
    setLine(null);
    onPlayingChange?.(false);
    onPlayed();
  }

  const bars = 28;
  return (
    <div className="grain relative isolate overflow-hidden rounded-[24px] bg-ink-900 p-5 text-white sm:p-6">
      <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-teal/40 blur-3xl" aria-hidden />
      <div className="absolute -bottom-24 left-0 h-56 w-56 rounded-full bg-aqua/20 blur-3xl" aria-hidden />
      <div className="relative flex flex-wrap items-center gap-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-semibold uppercase tracking-wider text-aqua">
          <Ear size={12} /> {t(ACCENT_LABEL[stimulus.accent ?? "qc"])}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-white/70">
          <Gauge size={12} /> {speed.toFixed(1)}×
        </span>
        {noise && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-white/70">
            <Waves size={12} /> {t({ en: "café noise", fr: "bruit de café" })}
          </span>
        )}
        <span className="ml-auto text-white/50">{mode === "exam" ? t({ en: "Exam mode · one listen", fr: "Mode examen · une écoute" }) : t({ en: "Practice · replay allowed", fr: "Pratique · réécoute possible" })}</span>
      </div>

      <div className="relative mt-5 flex items-center gap-5">
        <motion.button
          type="button"
          onClick={play}
          disabled={!canPlay}
          whileTap={{ scale: 0.94 }}
          aria-label={plays === 0 ? t({ en: "Play the clip", fr: "Écouter l’extrait" }) : t({ en: "Replay", fr: "Réécouter" })}
          className={cn("relative grid h-16 w-16 shrink-0 place-items-center rounded-full transition", canPlay ? "bg-white text-ink-900 shadow-[0_0_0_8px_rgba(95,212,244,0.15)] hover:scale-105" : "bg-white/15 text-white/50")}
        >
          {playing && <span className="absolute inset-0 animate-ping rounded-full bg-aqua/30" />}
          {plays > 0 && !playing ? <RotateCcw size={22} /> : playing ? <Volume2 size={24} /> : <Play size={24} className="ml-1 fill-current" />}
        </motion.button>
        <div className="flex h-14 flex-1 items-center gap-[3px]" aria-hidden>
          {Array.from({ length: bars }).map((_, i) => (
            <motion.span
              key={i}
              className="w-full flex-1 rounded-full bg-gradient-to-t from-teal to-aqua"
              animate={playing ? { height: [`${18 + ((i * 37) % 60)}%`, `${30 + ((i * 53) % 70)}%`, `${14 + ((i * 29) % 50)}%`] } : { height: plays ? "22%" : "12%" }}
              transition={playing ? { duration: 0.6 + (i % 5) * 0.12, repeat: Infinity, repeatType: "mirror" } : { duration: 0.3 }}
              style={{ opacity: playing ? 1 : 0.35 }}
            />
          ))}
        </div>
      </div>
      <div className="relative mt-4 flex items-center justify-between text-[12.5px] text-white/60">
        <span>
          {playing && line
            ? t({ en: `Playing · part ${line.i + 1} of ${line.n}`, fr: `Écoute · partie ${line.i + 1} sur ${line.n}` })
            : plays === 0
              ? t({ en: "Press play when you’re ready. Read the question first.", fr: "Appuyez quand vous êtes prêt. Lisez d’abord la question." })
              : mode === "exam"
                ? t({ en: "Clip played. Choose your answer.", fr: "Extrait écouté. Choisissez votre réponse." })
                : t({ en: `Played ${plays}×`, fr: `Écouté ${plays} fois` })}
        </span>
        {!voiceOk && <span className="text-[11px] text-white/40">{t({ en: "Preview voice: your device’s French voice", fr: "Voix d’aperçu : la voix française de l’appareil" })}</span>}
      </div>
    </div>
  );
}
