"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pcmToWav16k } from "./wav";
import { startVad, stepVad, type Pause } from "./vad";

/**
 * Microphone capture (speaking, pronunciation, lessons, opinion practice, duels) that works the same in every browser:
 * - raw sound captured straight from the mic (Web Audio) and packed as a 16 kHz mono WAV — no dependence on each browser's
 *   recording format (Safari MP4, Chrome WebM) or on decoding it afterwards;
 * - the browser's own recogniser only where it is reliable next to a recording (Chromium on desktop/Android). Safari (Mac,
 *   iPhone, iPad) and Firefox don't use it: Safari's recogniser competes with the recording for the mic and often hears
 *   nothing. There the WAV is transcribed on our server (`transcribe` option).
 * Older notes:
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
/** Why the mic could not be opened (from the browser's own error). */
export type MicError = "denied" | "no_mic" | "mic_busy" | "unsupported";
export type Recording = { blob: Blob | null; wav: Blob | null; durationMs: number; transcript: string; confidence: number | null; /** the level meter picked up a voice */ voice: boolean };

/** Chromium on desktop or Android: its recogniser runs fine next to a recording. Everything else uses the server. */
function chromiumNonIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  return !ios && /(Chrome|Chromium|Edg)\//.test(ua) && !/OPR\/|SamsungBrowser/.test(ua);
}
export function sttAvailable() {
  return !!getSR() && chromiumNonIos();
}
/** Can this browser record at all? (mic + Web Audio) */
export function micAvailable() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof window !== "undefined" && !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
}

export function useRecorder({
  lang = "fr-CA",
  vad = false,
  pause,
  onAutoStop,
  transcribe,
  serverFirst = false,
  browserStt = true,
}: {
  lang?: string;
  vad?: boolean;
  /** hands-free: how long a silence ends the answer */
  pause?: Pause;
  onAutoStop?: () => void;
  /** server transcription of the WAV, used when the browser's recogniser isn't used or heard nothing / wasn't sure */
  transcribe?: (wav: Blob) => Promise<string | null>;
  /**
   * Always use the server transcription when there is one (speaking conversations): Chrome's recogniser reports high
   * confidence even when it mishears accented French. Its text is kept only as a backup if the server fails or is slow.
   */
  serverFirst?: boolean;
  /** false = this screen doesn't need a transcript, so the browser's recogniser never gets the audio */
  browserStt?: boolean;
} = {}) {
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
  const vadState = useRef(startVad(0));
  const smooth = useRef(0);
  const vadRef = useRef(vad);
  const autoStopRef = useRef(onAutoStop);
  const transcribeRef = useRef(transcribe);
  const pcm = useRef<Float32Array[]>([]);
  const capturing = useRef(false);
  vadRef.current = vad;
  const pauseRef = useRef(pause);
  pauseRef.current = pause;
  autoStopRef.current = onAutoStop;
  transcribeRef.current = transcribe;
  const serverFirstRef = useRef(serverFirst);
  serverFirstRef.current = serverFirst;

  const micError = useRef<MicError | null>(null);
  const gone = useRef(false);

  const request = useCallback(async () => {
    micError.current = null;
    if (!micAvailable()) {
      micError.current = "unsupported";
      setStatus("unsupported");
      return false;
    }
    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      // the learner left while the browser was still asking: don't keep the mic open
      if (gone.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      streamRef.current = stream;
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      // raw sound for the WAV copy (ScriptProcessor works in every browser incl. Safari; its output stays silent)
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      proc.onaudioprocess = (e) => {
        if (capturing.current) pcm.current.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      };
      src.connect(proc);
      proc.connect(ctx.destination);
      ctxRef.current = ctx;
      analyser.current = an;
      setStatus("ready");
      return true;
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      micError.current = name === "NotFoundError" || name === "OverconstrainedError" ? "no_mic" : name === "NotReadableError" || name === "AbortError" ? "mic_busy" : "denied";
      setStatus("denied");
      return false;
    }
  }, []);

  /**
   * Opens the mic ahead of the first tap when the learner has already allowed it, so recording starts at once. Never asks:
   * without a clear "granted" it does nothing. Not on iPhone/iPad, where an open mic makes every other sound quieter.
   */
  const warm = useCallback(async () => {
    try {
      if (streamRef.current || /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent))) return;
      const p = await navigator.permissions.query({ name: "microphone" as PermissionName });
      if (p.state === "granted" && !streamRef.current && !gone.current) await request();
    } catch {
      /* the first tap opens it */
    }
  }, [request]);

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
    // hands-free: stop once the learner has spoken and then paused (a chime, a breath or room noise is not speaking)
    const step = stepVad(vadState.current, rms, performance.now(), pauseRef.current);
    vadState.current = step.v;
    if (vadRef.current && step.done) {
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
    const hasMR = typeof MediaRecorder !== "undefined";
    // Safari: its own MP4; others: WebM/Opus (smaller)
    const order = chromiumNonIos() ? ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"] : ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
    const mime = hasMR ? order.find((m) => MediaRecorder.isTypeSupported?.(m)) : undefined;
    // iPhone reports "interrupted" after a call or another app's sound
    if (ctxRef.current && ctxRef.current.state !== "running") await ctxRef.current.resume().catch(() => {});
    // a stream that ended (device unplugged, permission revoked, tab slept): open the mic again
    if (stream.getAudioTracks().every((t) => t.readyState === "ended")) {
      streamRef.current = null;
      setStatus("idle");
      if (!(await request())) return false;
      return start();
    }
    startedAt.current = performance.now();
    vadState.current = startVad(startedAt.current);
    pcm.current = [];
    capturing.current = true;
    if (hasMR) {
      try {
        const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
        rec.start(250);
        recRef.current = rec;
      } catch {
        recRef.current = null; // the WAV copy still records
      }
    }
    await ctxRef.current?.resume().catch(() => {});
    // Android gives the mic to one listener at a time: the recogniser would leave our own recording silent
    const SRC = browserStt && sttAvailable() && !(serverFirstRef.current && /Android/.test(navigator.userAgent)) ? getSR() : null;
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
  }, [status, request, lang, loop, browserStt]);

  const stop = useCallback(async (): Promise<Recording> => {
    cancelAnimationFrame(raf.current);
    setLevel(0);
    setRecording(false);
    const durationMs = Math.round(performance.now() - startedAt.current);
    const sr = srRef.current;
    srRef.current = null;
    if (sr && serverFirstRef.current) {
      // its text is only a backup here: nobody waits for it
      try {
        sr.stop();
      } catch {}
    } else if (sr) {
      // give the recogniser a moment to flush its final result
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
    capturing.current = false;
    const wav = pcmToWav16k(pcm.current, ctxRef.current?.sampleRate ?? 48000);
    pcm.current = [];
    let transcript = (finalText.current || interimRef.current).trim();
    let confidence = conf.current.length ? conf.current.reduce((a, b) => a + b, 0) / conf.current.length : null;
    // nothing (or too little) from the browser: our server listens to the WAV
    const unsure = !transcript || (confidence != null && confidence > 0 && confidence < 0.6) || (durationMs > 4000 && transcript.split(/\s+/).length < 3);
    const fn = transcribeRef.current;
    if ((unsure || serverFirstRef.current) && fn && wav && durationMs > 700) {
      // with a browser transcript in hand, don't keep the learner waiting more than 9 s for the server's
      const job = fn(wav).catch(() => null);
      const server = transcript ? await Promise.race([job, new Promise<null>((r) => setTimeout(() => r(null), 9000))]) : await job;
      if (server) {
        transcript = server;
        confidence = null;
      }
    }
    if (process.env.NODE_ENV !== "production" && typeof window !== "undefined")
      (window as unknown as { __p7LastRecording?: unknown }).__p7LastRecording = { wav: wav?.size ?? 0, blob: blob?.size ?? 0, blobType: blob?.type ?? null, durationMs, transcript, browserStt: sttAvailable() };
    return { blob: blob ?? wav, wav, durationMs, transcript, confidence, voice: vadState.current.heard };
  }, []);

  const interimRef = useRef("");
  interimRef.current = interim;

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      cancelAnimationFrame(raf.current);
      srRef.current?.abort();
      if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  return { status, micError, request, warm, start, stop, recording, level, interim, sttSupported: sttAvailable() };
}
