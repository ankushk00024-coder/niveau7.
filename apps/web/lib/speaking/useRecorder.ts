"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Microphone capture for the Examiner Twin:
 * - MediaRecorder for the learner's own recording (tap-to-replay moments)
 * - AnalyserNode for a live level meter and simple voice-activity detection (auto-VAD mode)
 * - the browser's Web Speech API (fr-CA) for a live transcript where available.
 * In production, audio is uploaded and transcribed server-side (STT with word timestamps).
 */

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
};

function getSR(): (new () => SR) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type MicStatus = "idle" | "requesting" | "ready" | "denied" | "unsupported";
export type Recording = { blob: Blob | null; durationMs: number; transcript: string; confidence: number | null };

export function sttAvailable() {
  return !!getSR();
}

export function useRecorder({ lang = "fr-CA", vad = false, onAutoStop }: { lang?: string; vad?: boolean; onAutoStop?: () => void } = {}) {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const [interim, setInterim] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const raf = useRef<number>(0);
  const srRef = useRef<SR | null>(null);
  const finalText = useRef("");
  const conf = useRef<number[]>([]);
  const startedAt = useRef(0);
  const lastVoice = useRef(0);
  const heardVoice = useRef(false);
  const smooth = useRef(0);
  const vadRef = useRef(vad);
  const autoStopRef = useRef(onAutoStop);
  vadRef.current = vad;
  autoStopRef.current = onAutoStop;

  const request = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("unsupported");
      return false;
    }
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      ctxRef.current = ctx;
      analyser.current = an;
      setStatus("ready");
      return true;
    } catch {
      setStatus("denied");
      return false;
    }
  }, []);

  const loop = useCallback(() => {
    const an = analyser.current;
    if (!an) return;
    const buf = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    // a curve that lets quiet laptop mics still move the bars clearly, without clipping loud voices
    const raw = Math.min(1, Math.pow(rms * 9, 0.75));
    smooth.current = raw > smooth.current ? raw : smooth.current * 0.82 + raw * 0.18;
    const lvl = smooth.current;
    setLevel(lvl);
    const now = performance.now();
    if (raw > 0.16) {
      lastVoice.current = now;
      heardVoice.current = true;
    }
    // auto-VAD: stop after 1.4 s of silence once the learner has started speaking
    if (vadRef.current && heardVoice.current && now - lastVoice.current > 1400 && now - startedAt.current > 1500) {
      autoStopRef.current?.();
      return;
    }
    raf.current = requestAnimationFrame(loop);
  }, []);

  const start = useCallback(async () => {
    if (status !== "ready" && !(await request())) return false;
    const stream = streamRef.current!;
    chunks.current = [];
    finalText.current = "";
    conf.current = [];
    setInterim("");
    heardVoice.current = false;
    startedAt.current = performance.now();
    lastVoice.current = performance.now();
    const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((m) => MediaRecorder.isTypeSupported?.(m));
    if (ctxRef.current?.state === "suspended") await ctxRef.current.resume().catch(() => {});
    // a stream that ended (device unplugged, permission revoked, tab slept): open the mic again
    if (stream.getAudioTracks().every((t) => t.readyState === "ended")) {
      streamRef.current = null;
      setStatus("idle");
      if (!(await request())) return false;
      return start();
    }
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.start(250);
    recRef.current = rec;
    await ctxRef.current?.resume();
    const SRC = getSR();
    if (SRC) {
      try {
        const sr = new SRC();
        sr.lang = lang;
        sr.continuous = true;
        sr.interimResults = true;
        sr.onresult = (e) => {
          let live = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) {
              finalText.current += `${r[0].transcript} `;
              conf.current.push(r[0].confidence);
            } else live += r[0].transcript;
          }
          setInterim(`${finalText.current}${live}`.trim());
        };
        sr.onerror = () => {};
        sr.start();
        srRef.current = sr;
      } catch {
        srRef.current = null;
      }
    }
    setRecording(true);
    raf.current = requestAnimationFrame(loop);
    return true;
  }, [status, request, lang, loop]);

  const stop = useCallback(async (): Promise<Recording> => {
    cancelAnimationFrame(raf.current);
    setLevel(0);
    setRecording(false);
    const durationMs = Math.round(performance.now() - startedAt.current);
    const sr = srRef.current;
    srRef.current = null;
    // give the recogniser a moment to flush its final result
    if (sr) {
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, 900);
        sr.onend = () => (clearTimeout(t), resolve());
        try {
          sr.stop();
        } catch {
          resolve();
        }
      });
    }
    const rec = recRef.current;
    recRef.current = null;
    const blob = await new Promise<Blob | null>((resolve) => {
      if (!rec || rec.state === "inactive") return resolve(chunks.current.length ? new Blob(chunks.current) : null);
      rec.onstop = () => resolve(chunks.current.length ? new Blob(chunks.current, { type: rec.mimeType }) : null);
      rec.stop();
    });
    const transcript = (finalText.current || interimRef.current).trim();
    return { blob, durationMs, transcript, confidence: conf.current.length ? conf.current.reduce((a, b) => a + b, 0) / conf.current.length : null };
  }, []);

  const interimRef = useRef("");
  interimRef.current = interim;

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      srRef.current?.abort();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      ctxRef.current?.close().catch(() => {});
    },
    [],
  );

  return { status, request, start, stop, recording, level, interim, sttSupported: sttAvailable() };
}
