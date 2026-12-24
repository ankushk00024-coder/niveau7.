"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Mic, Snail, Square, Volume2 } from "lucide-react";
import { SPEAK_PASS, spokenScore, type Exercise } from "@/lib/course/engine";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import { micAvailable, useRecorder } from "@/lib/speaking/useRecorder";
import { cn } from "@/lib/cn";
import { primeSpeech, sayFr, stopSound } from "./sound";

export type Pick = string | string[] | null;

/** Speaker (normal) + snail (slow) buttons. */
export function SpeakButtons({ text, big = false, auto = false }: { text: string; big?: boolean; auto?: boolean }) {
  const { t } = useI18n();
  const [playing, setPlaying] = useState<"n" | "s" | null>(null);
  const play = (slow: boolean) => {
    primeSpeech();
    setPlaying(slow ? "s" : "n");
    sayFr(text, slow).finally(() => setPlaying(null));
  };
  useEffect(() => {
    if (auto) {
      const id = setTimeout(() => sayFr(text).catch(() => {}), 250);
      return () => clearTimeout(id);
    }
  }, [auto, text]);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => play(false)}
        aria-label={t({ en: "Listen", fr: "Écouter" })}
        className={cn("grid place-items-center rounded-2xl bg-ink-900 text-white transition active:scale-95", big ? "h-20 w-20" : "h-12 w-12", playing === "n" && "bg-maple")}
      >
        <Volume2 size={big ? 34 : 22} />
      </button>
      <button
        type="button"
        onClick={() => play(true)}
        aria-label={t({ en: "Listen slowly", fr: "Écouter lentement" })}
        className={cn("grid place-items-center rounded-2xl border-2 border-mist bg-white text-navy transition active:scale-95", big ? "h-14 w-14" : "h-12 w-12", playing === "s" && "border-maple text-maple")}
      >
        <Snail size={big ? 24 : 20} />
      </button>
    </span>
  );
}

function Option({ label, sel, onClick, disabled, n, audio }: { label: string; sel: boolean; onClick: () => void; disabled: boolean; n: number; audio?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (audio) sayFr(label).catch(() => {});
        onClick();
      }}
      aria-pressed={sel}
      className={cn(
        "flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-left text-[17px] font-bold transition active:translate-y-[1px]",
        sel ? "border-[#1f6fd1] bg-[#DDEBFF] text-navy" : "border-mist bg-white text-navy hover:bg-light",
      )}
    >
      <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 text-[13px]", sel ? "border-[#1f6fd1] text-[#1f6fd1]" : "border-mist text-slate-ink")}>{n}</span>
      <span>{label}</span>
    </button>
  );
}

const Prompt = ({ children }: { children: React.ReactNode }) => <h2 className="text-[1.5rem] font-bold leading-tight tracking-[-0.02em] text-navy sm:text-[1.75rem]">{children}</h2>;

export function IntroCard({ ex }: { ex: Extract<Exercise, { kind: "intro" }> }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const it = ex.item;
  const letter = ex.lessonKind === "letters";
  return (
    <div>
      <div className="mb-5 inline-flex rounded-full bg-gold/25 px-3 py-1 text-[13px] font-bold text-navy">{t({ en: "New word", fr: "Nouveau mot" })}</div>
      <motion.div initial={reduce ? false : { scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-[28px] border-2 border-b-4 border-mist bg-white p-6 text-center sm:p-8">
        {it.emoji && !letter && <div className="text-[64px] leading-none">{it.emoji}</div>}
        <div className={cn("font-bold tracking-[-0.02em] text-navy", letter ? "text-[6rem] leading-none" : "mt-3 text-[2.4rem] leading-tight")} lang="fr">
          {letter ? `${it.fr}${it.fr.toLowerCase() !== it.fr ? ` ${it.fr.toLowerCase()}` : ""}` : it.fr}
        </div>
        {it.say && <div className="mt-2 text-[17px] text-slate-ink">{t({ en: `sounds like “${it.say}”`, fr: `se prononce « ${it.say} »` })}</div>}
        {!letter && <div className="mt-2 text-[19px] font-semibold text-slate-ink">{it.en}</div>}
        <div className="mt-5 flex justify-center">
          <SpeakButtons text={it.audio ?? it.fr} big auto />
        </div>
        {it.tip && <p className="mx-auto mt-5 max-w-sm rounded-2xl bg-light p-3 text-[14.5px] text-navy">💡 {it.tip}</p>}
      </motion.div>
    </div>
  );
}

export function ChooseEx({ ex, pick, setPick, locked }: { ex: Extract<Exercise, { kind: "choose" }>; pick: Pick; setPick: (p: Pick) => void; locked: boolean }) {
  const { t } = useI18n();
  if (ex.question === "name")
    return (
      <div>
        <Prompt>{t({ en: "What is this in French?", fr: "Comment ça s’appelle en français ?" })}</Prompt>
        <div className="my-6 flex justify-center">
          <span className="grid h-36 w-36 place-items-center rounded-[32px] border-2 border-b-4 border-mist bg-white text-[84px] leading-none" role="img" aria-label={t({ en: "Picture", fr: "Image" })}>
            {ex.prompt}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {ex.options.map((o, i) => (
            <Option key={o} n={i + 1} label={o} sel={pick === o} disabled={locked} onClick={() => setPick(o)} audio />
          ))}
        </div>
      </div>
    );
  if (ex.question === "gender")
    return (
      <div>
        <Prompt>{t({ en: "Un or une?", fr: "Un ou une ?" })}</Prompt>
        <p className="mt-1 text-[15px] text-slate-ink">{t({ en: "In French every noun is masculine (un) or feminine (une).", fr: "En français, chaque nom est masculin (un) ou féminin (une)." })}</p>
        <div className="my-6 flex items-center gap-4">
          {ex.emoji && <span className="text-[56px] leading-none">{ex.emoji}</span>}
          <div className="rounded-2xl border-2 border-mist px-4 py-3 text-[1.7rem] font-bold text-navy" lang="fr">
            {ex.prompt}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {ex.options.map((o, i) => (
            <Option key={o} n={i + 1} label={o} sel={pick === o} disabled={locked} onClick={() => setPick(o)} />
          ))}
        </div>
      </div>
    );
  return (
    <div>
      <Prompt>{ex.promptLang === "fr" ? t({ en: "What does this mean?", fr: "Que veut dire ce mot ?" }) : t({ en: "How do you say this in French?", fr: "Comment le dire en français ?" })}</Prompt>
      <div className="my-6 flex flex-wrap items-center gap-3 sm:gap-4">
        {ex.emoji && <span className="text-[52px] leading-none">{ex.emoji}</span>}
        <div className="min-w-0 rounded-2xl border-2 border-mist px-4 py-3">
          <div className="text-[1.6rem] font-bold text-navy" lang={ex.promptLang}>
            {ex.prompt}
          </div>
        </div>
        {ex.audio && ex.promptLang === "fr" && <SpeakButtons text={ex.audio} auto />}
      </div>
      <div className="grid gap-3">
        {ex.options.map((o, i) => (
          <Option key={o} n={i + 1} label={o} sel={pick === o} disabled={locked} onClick={() => setPick(o)} audio={ex.promptLang === "en"} />
        ))}
      </div>
    </div>
  );
}

/** Tap the picture: hear the word (or read it) and pick its picture among four. */
export function PictureEx({ ex, pick, setPick, locked }: { ex: Extract<Exercise, { kind: "picture" }>; pick: Pick; setPick: (p: Pick) => void; locked: boolean }) {
  const { t } = useI18n();
  return (
    <div>
      <Prompt>{ex.showWord ? t({ en: "Tap the right picture", fr: "Touchez la bonne image" }) : t({ en: "Tap what you hear", fr: "Touchez ce que vous entendez" })}</Prompt>
      <div className="my-6 flex items-center justify-center gap-4">
        {ex.showWord && (
          <span className="rounded-2xl border-2 border-mist px-4 py-3 text-[1.6rem] font-bold text-navy" lang="fr">
            {ex.word}
          </span>
        )}
        <SpeakButtons text={ex.audio} big={!ex.showWord} auto />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {ex.options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            disabled={locked}
            onClick={() => setPick(o.id)}
            aria-pressed={pick === o.id}
            aria-label={`${i + 1}. ${o.label}`}
            data-testid="picture-option"
            className={cn(
              "relative grid aspect-[4/3] place-items-center rounded-3xl border-2 border-b-4 text-[64px] leading-none transition active:translate-y-[1px] sm:text-[72px]",
              pick === o.id ? "border-[#1f6fd1] bg-[#DDEBFF]" : "border-mist bg-white hover:bg-light",
            )}
          >
            <span aria-hidden>{o.emoji}</span>
            <span className={cn("absolute left-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-md border-2 text-[12px] font-bold", pick === o.id ? "border-[#1f6fd1] text-[#1f6fd1]" : "border-mist text-slate-ink")} aria-hidden>
              {i + 1}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ListenEx({ ex, pick, setPick, locked }: { ex: Extract<Exercise, { kind: "listen" }>; pick: Pick; setPick: (p: Pick) => void; locked: boolean }) {
  const { t } = useI18n();
  return (
    <div>
      <Prompt>{t({ en: "What do you hear?", fr: "Qu’entendez-vous ?" })}</Prompt>
      <div className="my-7 flex justify-center">
        <SpeakButtons text={ex.audio} big auto />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {ex.options.map((o, i) => (
          <Option key={o} n={i + 1} label={o} sel={pick === o} disabled={locked} onClick={() => setPick(o)} />
        ))}
      </div>
    </div>
  );
}

/** Tap a French word, then its meaning. Reports when every pair is matched, with the number of wrong taps. */
export function MatchEx({ ex, onDone, locked }: { ex: Extract<Exercise, { kind: "match" }>; onDone: (mistakes: number) => void; locked: boolean }) {
  const { t } = useI18n();
  const right = useMemo(() => {
    const r = ex.pairs.map((p) => p[1]);
    // stable shuffle by key so the columns don't line up
    return r.map((v, i) => ({ v, k: (i * 7 + ex.key.length) % r.length })).sort((a, b) => a.k - b.k).map((x) => x.v);
  }, [ex]);
  const [selL, setSelL] = useState<string | null>(null);
  const [selR, setSelR] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<string[] | null>(null);
  const mistakes = useRef(0);

  useEffect(() => {
    if (!selL || !selR) return;
    const ok = ex.pairs.some(([a, b]) => a === selL && b === selR);
    if (ok) {
      const next = new Set(done).add(selL);
      setDone(next);
      if (next.size === ex.pairs.length) onDone(mistakes.current);
    } else {
      mistakes.current++;
      setBad([selL, selR]);
      setTimeout(() => setBad(null), 500);
    }
    setSelL(null);
    setSelR(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selL, selR]);

  const doneR = new Set(ex.pairs.filter(([a]) => done.has(a)).map(([, b]) => b));
  const cell = (v: string, side: "l" | "r") => {
    const isDone = side === "l" ? done.has(v) : doneR.has(v);
    const sel = side === "l" ? selL === v : selR === v;
    const isBad = bad?.includes(v);
    return (
      <button
        key={v}
        type="button"
        disabled={locked || isDone}
        lang={side === "l" ? "fr" : undefined}
        onClick={() => {
          if (side === "l") {
            sayFr(v).catch(() => {});
            setSelL(v);
          } else setSelR(v);
        }}
        className={cn(
          "min-h-[56px] rounded-2xl border-2 border-b-4 px-3 py-2 text-[16px] font-bold transition",
          isDone ? "border-mist bg-light text-slate-ink/50" : isBad ? "border-maple bg-[#FFE4E5] text-maple" : sel ? "border-[#1f6fd1] bg-[#DDEBFF] text-navy" : "border-mist bg-white text-navy hover:bg-light",
        )}
      >
        {v}
      </button>
    );
  };
  return (
    <div>
      <Prompt>{t({ en: "Tap the matching pairs", fr: "Associez les paires" })}</Prompt>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="grid gap-3">{ex.pairs.map(([a]) => cell(a, "l"))}</div>
        <div className="grid gap-3">{right.map((b) => cell(b, "r"))}</div>
      </div>
    </div>
  );
}

export function BuildEx({ ex, pick, setPick, locked }: { ex: Extract<Exercise, { kind: "build" }>; pick: Pick; setPick: (p: Pick) => void; locked: boolean }) {
  const { t } = useI18n();
  const chosen = (Array.isArray(pick) ? pick : []) as string[];
  // tiles are identified by index so repeated words work
  const [used, setUsed] = useState<number[]>([]);
  useEffect(() => setUsed([]), [ex.key]);
  const add = (i: number) => {
    if (locked) return;
    sayFr(ex.tiles[i]).catch(() => {});
    const u = [...used, i];
    setUsed(u);
    setPick(u.map((x) => ex.tiles[x]));
  };
  const remove = (pos: number) => {
    if (locked) return;
    const u = used.filter((_, j) => j !== pos);
    setUsed(u);
    setPick(u.length ? u.map((x) => ex.tiles[x]) : null);
  };
  return (
    <div>
      <Prompt>{t({ en: "Write this in French", fr: "Écrivez-le en français" })}</Prompt>
      <div className="mt-4 rounded-2xl bg-light px-4 py-3 text-[18px] font-semibold text-navy">{ex.en}</div>
      <div className="mt-5 flex min-h-[64px] flex-wrap content-start gap-2 border-b-2 border-mist pb-3" aria-label={t({ en: "Your answer", fr: "Votre réponse" })} data-testid="build-answer">
        {used.map((i, pos) => (
          <button key={`${i}-${pos}`} type="button" onClick={() => remove(pos)} lang="fr" className="rounded-xl border-2 border-b-4 border-mist bg-white px-3 py-2 text-[17px] font-bold text-navy">
            {ex.tiles[i]}
          </button>
        ))}
        {!chosen.length && <span className="self-center text-[14px] text-slate-ink">{t({ en: "Tap the words below", fr: "Touchez les mots ci-dessous" })}</span>}
      </div>
      <div className="mt-5 flex flex-wrap gap-2" data-testid="build-bank">
        {ex.tiles.map((w, i) => (
          <button
            key={i}
            type="button"
            disabled={locked || used.includes(i)}
            onClick={() => add(i)}
            lang="fr"
            className={cn("rounded-xl border-2 border-b-4 px-3 py-2 text-[17px] font-bold", used.includes(i) ? "border-mist bg-mist text-transparent" : "border-mist bg-white text-navy hover:bg-light")}
          >
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}

const ACCENTS = ["é", "è", "ê", "à", "â", "ç", "ô", "î", "û", "ù", "ë", "ï", "œ", "’"];

export function TypeEx({ ex, pick, setPick, locked, onEnter }: { ex: Extract<Exercise, { kind: "type" }>; pick: Pick; setPick: (p: Pick) => void; locked: boolean; onEnter: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const val = typeof pick === "string" ? pick : "";
  const insert = (c: string) => {
    const el = ref.current;
    if (!el) return setPick(val + c);
    const s = el.selectionStart ?? val.length;
    const e = el.selectionEnd ?? val.length;
    const next = val.slice(0, s) + c + val.slice(e);
    setPick(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + c.length, s + c.length);
    });
  };
  return (
    <div>
      <Prompt>{t({ en: "Type what you hear", fr: "Écrivez ce que vous entendez" })}</Prompt>
      <div className="my-6 flex justify-center">
        <SpeakButtons text={ex.audio} big auto />
      </div>
      <input
        ref={ref}
        value={val}
        disabled={locked}
        onChange={(e) => setPick(e.target.value || null)}
        onKeyDown={(e) => e.key === "Enter" && val.trim() && onEnter()}
        lang="fr"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label={t({ en: "Type in French", fr: "Écrivez en français" })}
        placeholder={t({ en: "Type in French", fr: "Écrivez en français" })}
        className="h-14 w-full rounded-2xl border-2 border-mist bg-light px-4 text-[18px] font-semibold text-navy outline-none focus:border-[#1f6fd1]"
      />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ACCENTS.map((c) => (
          <button key={c} type="button" disabled={locked} onClick={() => insert(c)} className="h-10 min-w-10 rounded-xl border-2 border-mist bg-white px-2 text-[17px] font-bold text-navy" aria-label={c}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** longest spoken answer: the server accepts 8 s for a lesson sentence */
const SPEAK_MAX_MS = 7000;

export function SpeakEx({ ex, setPick, locked, onSkip, onSaid }: { ex: Extract<Exercise, { kind: "speak" }>; setPick: (p: Pick) => void; locked: boolean; onSkip: () => void; onSaid: () => void }) {
  const { t } = useI18n();
  const rec = useRecorder({ lang: "fr-FR", transcribe: (wav) => data.transcribeSpeech(wav, "lesson") });
  const [heard, setHeard] = useState("");
  const [busy, setBusy] = useState(false);
  const [missed, setMissed] = useState(false);
  const alive = useRef(true);
  const auto = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const supported = typeof window !== "undefined" && micAvailable();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(auto.current);
    };
  }, []);

  async function finish() {
    clearTimeout(auto.current);
    setBusy(true);
    let text = "";
    try {
      const r = await rec.stop();
      text = (r.transcript || "").trim();
      // the browser's own recogniser often mishears an accent: before calling it wrong, our server listens too
      if (text && r.wav && rec.sttSupported && spokenScore(text, ex.fr) < SPEAK_PASS) {
        const second = await data.transcribeSpeech(r.wav, "lesson").catch(() => null);
        if (second && spokenScore(second, ex.fr) > spokenScore(text, ex.fr)) text = second;
      }
    } catch {
      /* treated as "not heard" below */
    }
    if (!alive.current) return;
    setBusy(false);
    setHeard(text);
    setMissed(!text);
    setPick(text || null);
  }
  const finishRef = useRef(finish);
  finishRef.current = finish;

  async function toggle() {
    if (rec.recording) return finish();
    stopSound(); // don't record our own voice
    setHeard("");
    setMissed(false);
    setPick(null);
    if (await rec.start()) auto.current = setTimeout(() => void finishRef.current(), SPEAK_MAX_MS);
  }

  return (
    <div>
      <Prompt>{t({ en: "Say this out loud", fr: "Dites-le à voix haute" })}</Prompt>
      <div className="my-6 flex items-center gap-4">
        <SpeakButtons text={ex.fr} />
        <div>
          <div className="text-[1.5rem] font-bold text-navy" lang="fr">
            {ex.fr}
          </div>
          <div className="text-[15px] text-slate-ink">{ex.en}</div>
        </div>
      </div>
      {supported && rec.status !== "denied" && rec.status !== "unsupported" ? (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={locked || busy || rec.status === "requesting"}
            onClick={toggle}
            data-testid="speak-mic"
            className={cn("flex h-16 w-full max-w-sm items-center justify-center gap-3 rounded-2xl border-2 border-b-4 text-[17px] font-bold", rec.recording ? "border-maple bg-maple text-white" : "border-[#9cc4f5] bg-[#DDEBFF] text-navy")}
          >
            {busy ? <Loader2 className="animate-spin" size={22} /> : rec.recording ? <Square size={20} /> : <Mic size={22} />}
            {busy
              ? t({ en: "Listening to you…", fr: "On vous écoute…" })
              : rec.recording
                ? t({ en: "Tap when you’re done", fr: "Touchez quand vous avez fini" })
                : heard || missed
                  ? t({ en: "Say it again", fr: "Redites-le" })
                  : t({ en: "Tap to speak", fr: "Touchez pour parler" })}
          </button>
          {rec.recording && rec.interim && <p className="text-[15px] text-slate-ink">{rec.interim}</p>}
          <div aria-live="polite" className="text-center text-[15px] text-slate-ink">
            {heard && !rec.recording && (
              <p>
                {t({ en: "We heard:", fr: "Nous avons entendu :" })} <span className="font-bold text-navy">{heard}</span>
              </p>
            )}
            {missed && !rec.recording && !busy && <p data-testid="speak-missed">{t({ en: "We couldn’t hear you. Move closer to the phone or mic and try once more.", fr: "Nous n’avons rien entendu. Rapprochez-vous du téléphone ou du micro et réessayez." })}</p>}
          </div>
          {missed && !locked && !rec.recording && !busy && <SaidIt onSaid={onSaid} />}
        </div>
      ) : (
        <div className="rounded-2xl bg-light p-4 text-center" data-testid="speak-no-mic">
          <p className="mb-3 text-[15px] text-slate-ink">
            {rec.status === "denied"
              ? t({ en: "The microphone is off for Parlé 7. That’s fine: listen, say the sentence out loud, then go on.", fr: "Le micro est désactivé pour Parlé 7. Pas de souci : écoutez, dites la phrase à voix haute, puis continuez." })
              : t({ en: "This browser can’t listen to you. That’s fine: listen, say the sentence out loud, then go on.", fr: "Ce navigateur ne peut pas vous écouter. Pas de souci : écoutez, dites la phrase à voix haute, puis continuez." })}
          </p>
          {!locked && <SaidIt onSaid={onSaid} />}
        </div>
      )}
      {!locked && (
        <div className="mt-4 text-center">
          <button type="button" onClick={onSkip} className="py-2 text-[14px] font-bold text-slate-ink underline underline-offset-4">
            {t({ en: "Can’t speak now", fr: "Je ne peux pas parler maintenant" })}
          </button>
        </div>
      )}
    </div>
  );
}

/** Moves on without a score when the microphone can't be used. */
function SaidIt({ onSaid }: { onSaid: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onSaid} data-testid="speak-said" className="h-12 rounded-2xl bg-ink-900 px-6 text-[15.5px] font-bold text-white">
      {t({ en: "I said it, continue", fr: "Je l’ai dit, continuer" })}
    </button>
  );
}
