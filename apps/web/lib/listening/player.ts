/**
 * Canada Ear clip player (preview). Plays a human recording when one was uploaded for the item
 * (content-audio store), otherwise the script line by line with the browser’s French voices,
 * matched by accent where the device has them. Speed steps 0.9× / 1.0× / 1.1×; optional café-noise
 * overlay (Web Audio). In production clips are pre-rendered by the TTS provider with accent voices.
 */
import type { ListenAccent, Stimulus } from "@/lib/types";

const LANGS: Record<ListenAccent, string[]> = {
  qc: ["fr-ca"],
  acadian: ["fr-ca"],
  on: ["fr-ca"],
  west_africa: ["fr-sn", "fr-ci", "fr-cm", "fr-ml", "fr-bf", "fr-be", "fr-fr"],
  fr_eu: ["fr-fr", "fr-be", "fr-ch"],
};

function synthOk() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/**
 * Must run synchronously inside the tap that starts playback. iOS Safari only lets speech (and Web Audio) start from a
 * user gesture; anything spoken after an `await` is silently dropped unless the engine was unlocked first.
 */
export function primeSpeech() {
  try {
    if (synthOk()) {
      const ss = window.speechSynthesis;
      if (ss.speaking || ss.pending) ss.cancel(); // Chrome can stay "speaking" forever after an interrupted clip
      ss.resume();
      if (isIOS()) {
        // iOS: unlock the engine inside the tap with a silent utterance
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        u.lang = "fr-FR";
        ss.speak(u);
      }
    }
    if (ctx && ctx.state === "suspended") void ctx.resume();
  } catch {
    /* best effort */
  }
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && (navigator.maxTouchPoints ?? 0) > 1);
}

/**
 * Split a line into chunks Chrome can speak reliably: its online (Google) voices stop after ~15 s of one utterance and
 * leave the engine stuck, so long monologues went silent. Cut at sentence ends, then commas, at ≤ `max` characters.
 */
export function chunkText(text: string, max = 160): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t ? [t] : [];
  const sentences = t.match(/[^.!?…]+[.!?…]+["»”)]*\s*|[^.!?…]+$/g) ?? [t];
  const out: string[] = [];
  let cur = "";
  const push = (x: string) => {
    if (!x.trim()) return;
    if (x.length <= max) return void out.push(x.trim());
    // a very long sentence: cut at commas / semicolons, then at spaces
    let rest = x.trim();
    while (rest.length > max) {
      const slice = rest.slice(0, max);
      const at = Math.max(slice.lastIndexOf(", "), slice.lastIndexOf("; "), slice.lastIndexOf(" : "));
      const cut = at > max * 0.4 ? at + 1 : slice.lastIndexOf(" ") > 0 ? slice.lastIndexOf(" ") : max;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  };
  for (const s0 of sentences) {
    if ((cur + s0).length <= max) cur += s0;
    else {
      push(cur);
      cur = s0;
    }
  }
  push(cur);
  return out;
}

/** Voices load asynchronously on Android Chrome and some iPhones: wait for them (max ~1.5 s) instead of playing silence. */
export function loadVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  if (!synthOk()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((res) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.("voiceschanged", finish);
      res(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", finish);
    setTimeout(finish, timeoutMs);
  });
}

/** Can this device speak at all? (false only when the browser has no speech engine) */
export function speechSupported() {
  return synthOk();
}

function voicesFor(accent: ListenAccent) {
  if (!synthOk()) return [];
  const fr = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("fr"));
  for (const l of LANGS[accent]) {
    const m = fr.filter((v) => v.lang.toLowerCase().replace("_", "-") === l);
    if (m.length) return m;
  }
  return fr;
}

/** True when this device has a voice for the accent’s own locale (else we fall back and say so). */
export function accentVoiceAvailable(accent: ListenAccent) {
  if (!synthOk()) return false;
  const fr = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("fr"));
  return fr.some((v) => LANGS[accent].slice(0, accent === "west_africa" ? 5 : 1).includes(v.lang.toLowerCase().replace("_", "-")));
}

const FEMALE = /(amélie|amelie|chantal|marie|audrey|aurelie|aurélie|julie|female|femme|sylvie|céline|celine|léa|lea|denise|hortense|sabina|ariane|eloise|éloïse|vivienne|brigitte|caroline|coralie|jacqueline|josephine|joséphine|yvette|sylvie|aria|google français)/i;
const MALE = /(thomas|nicolas|daniel|henri|antoine|paul|jacques|mathieu|claude|guillaume|félix|felix|jean|rémy|remy|yves|fabrice|alain|gérard|gerard|maurice|lucien|thierry|jerome|jérôme|male|homme)/i;
/** Novelty / robotic system voices (e.g. macOS Eloquence + effects) — they crackle and sound unnatural. */
const NOVELTY = /(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bad news|bubbles|whisper|jester|zarvox|albert|bahh|bells|boing|cellos|good news|organ|superstar|trinoids|wobble|fred|junior|ralph|kathy|compact)/i;
const QUALITY = /(premium|enhanced|natural|neural|online|google)/i;

function rank(v: SpeechSynthesisVoice) {
  return (QUALITY.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
}

/**
 * One natural voice per speaker: real male voices for men (from any French locale if this accent has none), never
 * novelty voices, never a pitch-shifted female voice pretending to be a man (that is what made men sound cracked).
 */
export function pickVoices(lines: { speaker: string; gender: "f" | "m" }[], accentPool: SpeechSynthesisVoice[], allFrench: SpeechSynthesisVoice[]) {
  const clean = (l: SpeechSynthesisVoice[]) => l.filter((v) => !NOVELTY.test(v.name)).sort((a, b) => rank(b) - rank(a));
  const pool = clean(accentPool);
  const all = clean(allFrench);
  const fem = (l: SpeechSynthesisVoice[]) => l.filter((v) => FEMALE.test(v.name) && !MALE.test(v.name));
  const mal = (l: SpeechSynthesisVoice[]) => l.filter((v) => MALE.test(v.name));
  const used = new Map<string, SpeechSynthesisVoice | null>();
  const taken = new Set<string>();
  for (const ln of lines) {
    const key = `${ln.gender}:${ln.speaker}`;
    if (used.has(key)) continue;
    const cands = ln.gender === "m" ? [...mal(pool), ...mal(all)] : [...fem(pool), ...fem(all)];
    const fallback = [...pool, ...all];
    const v = cands.find((c) => !taken.has(c.name)) ?? cands[0] ?? fallback.find((c) => !taken.has(c.name)) ?? fallback[0] ?? null;
    if (v) taken.add(v.name);
    used.set(key, v);
  }
  return (ln: { speaker: string; gender: "f" | "m" }) => used.get(`${ln.gender}:${ln.speaker}`) ?? null;
}

function fastAudio() {
  try {
    return localStorage.getItem("n7.dev.fastAudio") === "1";
  } catch {
    return false;
  }
}

export function estimateMs(text: string, speed: number) {
  const ms = Math.max(800, Math.round((text.split(/\s+/).length / 2.7 / speed) * 1000));
  return fastAudio() ? Math.round(ms / 12) : ms;
}

// ── café-noise overlay ──
let ctx: AudioContext | null = null;
let noiseNode: { stop: () => void } | null = null;
export function startNoise(level = 0.05) {
  stopNoise();
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = ctx ?? new AC();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    // brown-ish noise (murmur), plus rare clinks
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2 + (Math.random() < 0.00004 ? (Math.random() - 0.5) * 0.6 : 0);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.value = level * 6;
    src.connect(lp).connect(g).connect(ctx.destination);
    src.start();
    noiseNode = { stop: () => src.stop() };
  } catch {
    noiseNode = null;
  }
}
export function stopNoise() {
  try {
    noiseNode?.stop();
  } catch {
    /* already stopped */
  }
  noiseNode = null;
}

// ── human recordings for items (separate from learner recordings, never purged by retention) ──
const DB = "n7-content-audio";
function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("clips");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveItemAudio(stimulusId: string, blob: Blob) {
  const db = await openDb();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction("clips", "readwrite");
    tx.objectStore("clips").put(blob, stimulusId);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
export async function getItemAudio(stimulusId: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    return await new Promise((res) => {
      const r = db.transaction("clips").objectStore("clips").get(stimulusId);
      r.onsuccess = () => res((r.result as Blob) ?? null);
      r.onerror = () => res(null);
    });
  } catch {
    return null;
  }
}

/** Voices that failed on this page (e.g. an online voice with no connection) are skipped next time. */
const failedVoices = new Set<string>();

/**
 * Speak one chunk. Resolves true when it played, false when the voice errored or never started (Chrome sometimes
 * swallows an utterance silently) so the caller can try another voice.
 */
function speakOnce(text: string, voice: SpeechSynthesisVoice | null, lang: string, rate: number, estMs: number, onErr: (e: string) => void): Promise<boolean> {
  return new Promise<boolean>((res) => {
    const ss = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = lang;
    u.rate = rate;
    u.pitch = 1; // natural pitch only — shifting causes the "cracking" artefacts
    let started = false;
    let settled = false;
    // declared before speak(): some engines fire onerror synchronously inside speak()
    let startTimer: ReturnType<typeof setTimeout> | undefined;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = (v: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(startTimer);
      clearTimeout(endTimer);
      live.delete(u);
      res(v);
    };
    u.onstart = () => (started = true);
    u.onend = () => finish(true);
    u.onerror = (e) => {
      const err = (e as SpeechSynthesisErrorEvent).error;
      onErr(err);
      // "interrupted"/"canceled" = we stopped it on purpose; anything else = this voice failed
      finish(err === "interrupted" || err === "canceled");
    };
    live.add(u);
    if (ss.paused) ss.resume(); // Android Chrome can stay paused after a cancel
    ss.speak(u);
    // never started within 4 s → the engine swallowed it: clear the queue and report failure
    if (settled) return;
    startTimer = setTimeout(() => {
      if (!started && !settled) {
        ss.cancel();
        finish(false);
      }
    }, 4000);
    // safety net: some engines never fire `end`
    endTimer = setTimeout(() => finish(started), estMs + 6000);
  });
}

/**
 * Speak a text the robust way (lessons, vocabulary, the examiner): short chunks, voice fallback, and a short pause after
 * clearing a busy queue (Chrome drops an utterance spoken in the same tick as `cancel()`). Resolves true when it played.
 */
export function speakRobust(text: string, opts: { voice: SpeechSynthesisVoice | null; lang: string; rate: number }): { done: Promise<boolean>; cancel: () => void } {
  let cancelled = false;
  const done = (async () => {
    if (!synthOk()) return false;
    const ss = window.speechSynthesis;
    if (ss.speaking || ss.pending) {
      ss.cancel();
      await new Promise((r) => setTimeout(r, 60));
    }
    const french = ss.getVoices().filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("fr"));
    const order: (SpeechSynthesisVoice | null)[] = [opts.voice, ...french.filter((v) => v !== opts.voice).sort((a, b) => Number(b.localService) - Number(a.localService)).slice(0, 2), null];
    for (const chunk of chunkText(text)) {
      let ok = false;
      for (let k = 0; k < order.length && !ok && !cancelled; k++) {
        const v = order[k];
        if (v && failedVoices.has(v.name) && k < order.length - 1) continue;
        ok = await speakOnce(chunk, v, v?.lang ?? opts.lang, opts.rate, estimateMs(chunk, opts.rate), () => {});
        if (!ok && v) failedVoices.add(v.name);
      }
      if (cancelled || !ok) return ok && !cancelled;
    }
    return true;
  })();
  return {
    done,
    cancel: () => {
      cancelled = true;
      if (synthOk()) window.speechSynthesis.cancel();
    },
  };
}

export type PlayHandle = { done: Promise<void>; cancel: () => void };
export type PlayIssue = "no_speech" | "blocked" | "failed";

/** Utterances are kept referenced while they play: Chrome garbage-collects them and never fires `end` otherwise. */
const live = new Set<SpeechSynthesisUtterance>();

/**
 * Plays a clip. `onLine` reports the line index being spoken (for the progress UI, not the text).
 * Call it directly from the tap handler (it primes speech synchronously). Pass `human` when a recording was preloaded,
 * so playback starts inside the gesture (phones refuse audio that starts after an async lookup).
 */
export function playClip(
  stim: Stimulus,
  opts: { speed: number; noise: boolean; muted?: boolean; human?: Blob | null; onLine?: (i: number, total: number) => void; onIssue?: (i: PlayIssue) => void },
): PlayHandle {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let audio: HTMLAudioElement | null = null;
  const lines = stim.lines ?? [{ speaker: "", gender: "f" as const, text: stim.text }];
  const accent = (stim.accent ?? "qc") as ListenAccent;
  const human = opts.muted ? null : opts.human;
  // start a human recording synchronously, still inside the tap
  let humanPlay: Promise<void> | null = null;
  if (human) {
    audio = new Audio(URL.createObjectURL(human));
    audio.playbackRate = opts.speed;
    (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    humanPlay = new Promise<void>((res) => {
      audio!.onended = () => res();
      audio!.onerror = () => res();
      audio!.play().catch(() => {
        opts.onIssue?.("blocked");
        res();
      });
    });
  } else if (!opts.muted) {
    primeSpeech();
  }
  if (opts.noise) startNoise();
  const cancel = () => {
    cancelled = true;
    clearTimeout(timer);
    if (synthOk()) window.speechSynthesis.cancel();
    audio?.pause();
    stopNoise();
  };
  const done = (async () => {
    if (!humanPlay && opts.human === undefined && !opts.muted) {
      // caller didn't preload (staff tools): look the recording up now
      const b = await getItemAudio(stim.id);
      if (b && !cancelled) {
        audio = new Audio(URL.createObjectURL(b));
        audio.playbackRate = opts.speed;
        humanPlay = new Promise<void>((res) => {
          audio!.onended = () => res();
          audio!.onerror = () => res();
          audio!.play().catch(() => res());
        });
      }
    }
    if (humanPlay) {
      opts.onLine?.(0, 1);
      await humanPlay;
      stopNoise();
      return;
    }
    const can = !opts.muted && synthOk() && !fastAudio();
    if (!opts.muted && !synthOk()) {
      // no speech engine at all: the learner reads the script instead, no silent wait
      opts.onIssue?.("no_speech");
      stopNoise();
      return;
    }
    const all = can ? await loadVoices() : [];
    const french = all.filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("fr"));
    const pool = can ? voicesFor(accent) : [];
    const voiceOf = pickVoices(lines, pool.length ? pool : french, french);
    const fallbackLang = LANGS[accent][0].replace(/-(\w+)$/, (_, c: string) => `-${c.toUpperCase()}`);
    for (let i = 0; i < lines.length && !cancelled; i++) {
      opts.onLine?.(i, lines.length);
      const ln = lines[i];
      if (!can) {
        await new Promise<void>((res) => (timer = setTimeout(res, estimateMs(ln.text, opts.speed))));
      } else {
        const first = voiceOf(ln) ?? pool[0] ?? french[0] ?? null;
        // voices to try in turn if one fails or never starts: the chosen one, then on-device French voices, then the OS default
        const order: (SpeechSynthesisVoice | null)[] = [first, ...french.filter((x) => x !== first).sort((a, b) => Number(b.localService) - Number(a.localService)).slice(0, 2), null];
        for (const chunk of chunkText(ln.text)) {
          if (cancelled) break;
          let ok = false;
          let blocked = false;
          for (let k = 0; k < order.length && !ok && !blocked && !cancelled; k++) {
            const v = order[k];
            if (v && failedVoices.has(v.name)) continue;
            ok = await speakOnce(chunk, v, v?.lang ?? fallbackLang, opts.speed, estimateMs(chunk, opts.speed), (e) => {
              if (e === "not-allowed") blocked = true;
            });
            if (!ok && v && !blocked) failedVoices.add(v.name);
          }
          if (!ok && !cancelled) {
            // the browser blocked sound (needs a tap) or nothing can speak: stop and let the learner read the script instead
            opts.onIssue?.(blocked ? "blocked" : "failed");
            cancelled = true;
          }
        }
        clearTimeout(timer);
      }
      if (!cancelled && i < lines.length - 1) await new Promise<void>((res) => (timer = setTimeout(res, fastAudio() ? 30 : 350)));
    }
    stopNoise();
  })();
  return { done, cancel };
}
