"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Ear, Gauge, Loader2, Play, RotateCcw, Volume2, Waves } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { playClip, accentVoiceAvailable, getItemAudio, loadVoices, speechSupported, type PlayHandle, type PlayIssue } from "@/lib/listening/player";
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
  const [issue, setIssue] = useState<PlayIssue | null>(null);
  const human = useRef<Blob | null>(null);
  // "natural" = a real-sounding recording is ready; "loading" = being prepared; "device" = the browser's own French voice
  const [voice, setVoice] = useState<"loading" | "natural" | "device">("loading");

  useEffect(() => {
    let live = true;
    human.current = null;
    setIssue(null);
    setVoice("loading");
    // get the recording before the tap, so playback starts inside it (phones refuse sound that starts later):
    // an uploaded human recording first, else the natural voice made on the server, else the device voice
    void (async () => {
      const uploaded = await getItemAudio(stimulus.id).catch(() => null);
      if (!live) return;
      if (uploaded) {
        human.current = uploaded;
        setVoice("natural");
        return;
      }
      const timeout = new Promise<null>((res) => setTimeout(() => res(null), 15_000));
      const natural = await Promise.race([data.naturalClip(stimulus).catch(() => null), timeout]);
      if (!live) return;
      human.current = natural;
      setVoice(natural ? "natural" : "device");
      if (!natural && !speechSupported()) setIssue("no_speech");
    })();
    void loadVoices().then(() => live && setVoiceOk(accentVoiceAvailable(stimulus.accent ?? "qc")));
    return () => {
      live = false;
      handle.current?.cancel();
    };
  }, [stimulus]);

  const preparing = voice === "loading" && plays === 0;
  const canPlay = !playing && !preparing && (mode === "practice" || plays === 0);

  async function play() {
    if (!canPlay) return;
    // playClip runs first, synchronously inside the tap (phones only allow sound that starts from a gesture)
    const h = playClip(stimulus, { speed, noise, human: human.current, onLine: (i, n) => setLine({ i, n }), onIssue: setIssue });
    setIssue((x) => (x === "blocked" ? null : x));
    setPlaying(true);
    onPlayingChange?.(true);
    handle.current = h;
    await h.done;
    setPlaying(false);
    setLine(null);
    onPlayingChange?.(false);
    onPlayed();
  }

  const bars = 28;
  return (
    <div className="relative isolate overflow-hidden rounded-[24px] bg-ink-900 p-5 text-white sm:p-6">
      <div className="relative flex flex-wrap items-center gap-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-aqua">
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
        <span className="ml-auto text-white/60">{mode === "exam" ? t({ en: "Exam mode · one listen", fr: "Mode examen · une écoute" }) : t({ en: "Practice · replay allowed", fr: "Pratique · réécoute possible" })}</span>
      </div>

      <div className="relative mt-5 flex items-center gap-5">
        <motion.button
          type="button"
          onClick={play}
          disabled={!canPlay}
          whileTap={{ scale: 0.94 }}
          aria-label={plays === 0 ? t({ en: "Play the clip", fr: "Écouter l’extrait" }) : t({ en: "Replay", fr: "Réécouter" })}
          className={cn("relative grid h-16 w-16 shrink-0 place-items-center rounded-full transition", canPlay ? "bg-white text-ink-900 shadow-[0_0_0_8px_rgba(95,212,244,0.15)] hover:scale-105" : "bg-white/15 text-white/60")}
        >
          {playing && <span className="absolute inset-0 animate-ping rounded-full bg-aqua/30" />}
          {preparing ? <Loader2 size={24} className="animate-spin" /> : plays > 0 && !playing ? <RotateCcw size={22} /> : playing ? <Volume2 size={24} /> : <Play size={24} className="ml-1 fill-current" />}
        </motion.button>
        <div className="flex h-14 flex-1 items-center gap-[3px]" aria-hidden>
          {Array.from({ length: bars }).map((_, i) => (
            <motion.span
              key={i}
              className="w-full flex-1 rounded-full bg-teal"
              animate={playing ? { height: [`${18 + ((i * 37) % 60)}%`, `${30 + ((i * 53) % 70)}%`, `${14 + ((i * 29) % 50)}%`] } : { height: plays ? "22%" : "12%" }}
              transition={playing ? { duration: 0.6 + (i % 5) * 0.12, repeat: Infinity, repeatType: "mirror" } : { duration: 0.3 }}
              style={{ opacity: playing ? 1 : 0.35 }}
            />
          ))}
        </div>
      </div>
      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] text-white/60">
        <span>
          {playing && line
            ? t({ en: `Playing · part ${line.i + 1} of ${line.n}`, fr: `Écoute · partie ${line.i + 1} sur ${line.n}` })
            : preparing
              ? t({ en: "Preparing the recording…", fr: "Préparation de l’enregistrement…" })
              : plays === 0
                ? t({ en: "Press play when you’re ready. Read the question first.", fr: "Appuyez quand vous êtes prêt. Lisez d’abord la question." })
              : mode === "exam"
                ? t({ en: "Clip played. Choose your answer.", fr: "Extrait écouté. Choisissez votre réponse." })
                : t({ en: `Played ${plays}×`, fr: `Écouté ${plays} fois` })}
        </span>
        {voice === "device" && !voiceOk && !issue && <span className="text-[11px] text-white/60">{t({ en: "Preview voice: your device’s French voice", fr: "Voix d’aperçu : la voix française de l’appareil" })}</span>}
      </div>
      {issue && (
        <p role="status" className="relative mt-3 rounded-xl bg-white/10 px-3 py-2 text-[12.5px] text-white" data-testid="clip-issue">
          {issue === "blocked"
            ? t({ en: "Your browser blocked the sound. Check that the tab isn’t muted and the volume is up (on a phone, turn off silent mode), then press play again.", fr: "Votre navigateur a bloqué le son. Vérifiez que l’onglet n’est pas en sourdine et que le volume est monté (sur téléphone, désactivez le mode silencieux), puis réécoutez." })
            : issue === "failed"
              ? t({ en: "Your browser’s French voice didn’t play. Read the recording below instead — your answer still counts.", fr: "La voix française de votre navigateur n’a pas fonctionné. Lisez l’enregistrement ci-dessous — votre réponse compte quand même." })
              : t({ en: "This browser can’t read French aloud. Read the recording below instead, or open Parlé 7 in Chrome, Edge or Safari.", fr: "Ce navigateur ne peut pas lire le français à voix haute. Lisez l’enregistrement ci-dessous, ou ouvrez Parlé 7 dans Chrome, Edge ou Safari." })}
        </p>
      )}
      {(issue === "failed" || issue === "no_speech") && (
        <div className="relative mt-3 space-y-1.5 rounded-xl bg-white px-4 py-3 text-[15px] leading-relaxed text-navy" lang="fr" data-testid="clip-script">
          {(stimulus.lines ?? [{ speaker: "", gender: "f" as const, text: stimulus.text }]).map((l, i) => (
            <p key={i}>
              {l.speaker && <span className="font-bold">{l.speaker} : </span>}
              {l.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
