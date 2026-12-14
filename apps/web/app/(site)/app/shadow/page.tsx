"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, AudioLines, Gauge, Info, Keyboard, Loader2, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { data } from "@/lib/data";
import { orderByLevel } from "@/lib/core/level";
import { useI18n } from "@/lib/i18n";
import { TranslateToEnglish } from "@/components/practice/TranslateToEnglish";
import { useAuth } from "@/lib/auth";
import { speak } from "@/lib/speaking/tts";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { PHONEME_LABEL, PHONEME_TIP, soundsIn, words } from "@/lib/shadow/phonemes";
import { L1Tip } from "@/components/coach/L1Hint";
import type { PhonemeKey, ShadowResult, ShadowSentence } from "@/lib/types";
import { cn } from "@/lib/cn";

const SOUND_COLOR: Record<PhonemeKey, string> = { nasal: "#9b8cff", r: "#ff4458", liaison: "#f6c453", u_ou: "#2a6f97", e_closed: "#34d399" };

export default function ShadowPage() {
  return (
    <Suspense>
      <Studio />
    </Suspense>
  );
}

function Studio() {
  const { t } = useI18n();
  const { profile, setProfile } = useAuth();
  const [failed, setFailed] = useState(false);
  const mission = useSearchParams().get("mission");
  const missionUsed = useRef(false);
  const [list, setList] = useState<ShadowSentence[] | null>(null);
  const [results, setResults] = useState<ShadowResult[]>([]);
  const [tab, setTab] = useState<ShadowSentence["source"]>("studio");
  const [cur, setCur] = useState<ShadowSentence | null>(null);
  const [res, setRes] = useState<ShadowResult | null>(null);
  const [mode, setMode] = useState<"voice" | "typed">("voice");
  const [typed, setTyped] = useState("");
  const [speed, setSpeed] = useState(0.9);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needTypeAfterRec, setNeedTypeAfterRec] = useState<number | null>(null);
  const rec = useRecorder({ lang: "fr-CA" });
  const canVoice = !!profile?.consent_voice;

  useEffect(() => {
    Promise.all([data.listShadowSentences(), data.listShadowResults(), data.getLearnerLevel()]).then(([raw, r, level]) => {
      // sentences at the learner's level first (beginners start with short A1/A2 sentences)
      const l = orderByLevel(raw, (x) => x.level, level);
      setList(l);
      setResults(r);
      setCur(l.find((x) => x.source === "studio") ?? l[0] ?? null);
    });
  }, []);
  useEffect(() => {
    if (!canVoice) setMode("typed");
  }, [canVoice]);

  const shown = (list ?? []).filter((s) => s.source === tab);
  const best = (id: string) => Math.max(-1, ...results.filter((r) => r.sentence_id === id).map((r) => r.accuracy));
  const profileSounds = useMemo(() => {
    const recent = results.slice(0, 20);
    const agg: Partial<Record<PhonemeKey, { s: number; n: number }>> = {};
    for (const r of recent) for (const p of r.phonemes) ((agg[p.key] ??= { s: 0, n: 0 }), (agg[p.key]!.s += p.score), (agg[p.key]!.n += 1));
    return (Object.entries(agg) as [PhonemeKey, { s: number; n: number }][]).map(([k, v]) => ({ key: k, score: Math.round(v.s / v.n) })).sort((a, b) => a.score - b.score);
  }, [results]);

  function pick(s: ShadowSentence) {
    setCur(s);
    setRes(null);
    setTyped("");
    setNeedTypeAfterRec(null);
  }
  async function listen() {
    if (!cur) return;
    setListening(true);
    await speak(cur.fr, { accent: "qc", style: "neutral", speed, gender: "f" }).done;
    setListening(false);
  }
  async function submit(heard: string, durationMs: number, input: "voice" | "typed", audio: Blob | null = null) {
    if (!cur) return;
    setBusy(true);
    setFailed(false);
    let r: ShadowResult;
    try {
      r = await data.submitShadow({ sentenceId: cur.id, heard, durationMs, input, audio, missionId: mission && !missionUsed.current ? mission : null });
    } catch {
      // couldn't score this recording (no connection, too quiet, scorer busy): say so, never show a fake 0%
      setFailed(true);
      setBusy(false);
      return;
    }
    missionUsed.current = true;
    data.track({ name: "shadow_attempt", props: { accuracy: r.accuracy, input } });
    setRes(r);
    setResults((x) => [r, ...x]);
    setBusy(false);
  }
  async function toggleRec() {
    if (rec.recording) {
      const out = await rec.stop();
      if (!out) return;
      // the recording itself is scored on the server (sound by sound, or our AI listening): no typing needed
      if (out.blob || out.transcript.trim()) await submit(out.transcript, out.durationMs, "voice", out.blob);
      else setNeedTypeAfterRec(out.durationMs);
      return;
    }
    if (rec.status !== "ready") {
      const ok = await rec.request();
      if (!ok) return setMode("typed");
    }
    rec.start();
  }

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Practice", fr: "Pratique" })}
      </Link>
      <section className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="relative grid items-center gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-teal-400">
              <AudioLines size={26} />
            </motion.div>
            <h1 className="mt-5 text-[2.3rem] font-semibold leading-[1.03] tracking-[-0.03em]">
              {t({ en: "Pronunciation.", fr: "Prononciation." })} <span>{t({ en: "Listen. Repeat. Sound French.", fr: "Écoutez. Répétez. Sonnez français." })}</span>
            </h1>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">{t({ en: "Shadow short sentences and see which sounds landed: nasal vowels, the French R, liaison, u vs ou and the closed é.", fr: "Répétez de courtes phrases et voyez quels sons passent : voyelles nasales, R français, liaison, u ou ou, et le é fermé." })}</p>
          </div>
          <div className="rounded-[22px] bg-white/[0.05] p-5 ring-1 ring-white/10">
            <div className="mb-3 text-[11px] font-semibold text-white/55">{t({ en: "Your sound profile", fr: "Votre profil sonore" })}</div>
            {profileSounds.length ? (
              <div className="space-y-2.5">
                {profileSounds.map((p, i) => (
                  <div key={p.key} className="flex items-center gap-3 text-[13px]">
                    <span className="w-28 shrink-0 text-white/80">{t(PHONEME_LABEL[p.key])}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <motion.span className="block h-full rounded-full" style={{ background: SOUND_COLOR[p.key] }} initial={{ width: 0 }} animate={{ width: `${p.score}%` }} transition={{ delay: i * 0.08 }} />
                    </span>
                    <span className="w-10 text-right font-mono text-white/70">{p.score}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-white/55">{t({ en: "Shadow a few sentences to see which sounds to work on.", fr: "Répétez quelques phrases pour voir les sons à travailler." })}</p>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <aside className="h-fit rounded-[22px] border border-navy/[0.06] bg-white p-3">
          <div className="mb-2 grid grid-cols-3 gap-1 rounded-xl bg-light p-1">
            {(
              [
                ["studio", t({ en: "Studio", fr: "Studio" })],
                ["story", "Canada Life"],
                ["items", t({ en: "Exam clips", fr: "Extraits" })],
              ] as [ShadowSentence["source"], string][]
            ).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={cn("rounded-lg py-1.5 text-[12px] font-medium transition", tab === k ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
                {l}
              </button>
            ))}
          </div>
          <div className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
            {!list && <div className="h-40 animate-pulse rounded-xl bg-light" />}
            {list && !shown.length && <p className="px-2 py-6 text-center text-[12.5px] text-slate-ink">{tab === "story" ? t({ en: "Finish a Canada Life episode to shadow its lines.", fr: "Terminez un épisode de Canada Life pour en répéter les répliques." }) : "—"}</p>}
            {shown.map((s) => {
              const b = best(s.id);
              const sounds = Array.from(new Set(words(s.fr).flatMap((w, i, a) => soundsIn(w, a[i + 1]))));
              return (
                <button key={s.id} onClick={() => pick(s)} className={cn("w-full rounded-xl px-3 py-2.5 text-left transition", cur?.id === s.id ? "bg-navy text-white" : "hover:bg-light")}>
                  <div className="line-clamp-2 text-[13px] leading-snug">{s.fr}</div>
                  <div className="mt-1.5 flex items-center gap-1">
                    {sounds.map((k) => (
                      <span key={k} className="h-1.5 w-4 rounded-full" style={{ background: SOUND_COLOR[k] }} title={PHONEME_LABEL[k].en} />
                    ))}
                    {b >= 0 && <span className={cn("ml-auto font-mono text-[11px]", cur?.id === s.id ? "text-white/70" : "text-slate-ink")}>{b}%</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {cur && (
          <div className="space-y-4">
            <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-slate-ink">
                <span>{t({ en: "Shadow this", fr: "Répétez" })}</span>
                <span className="flex items-center gap-1 normal-case tracking-normal">
                  <Gauge size={12} />
                  {[0.8, 0.9, 1].map((v) => (
                    <button key={v} onClick={() => setSpeed(v)} aria-pressed={speed === v} aria-label={`${v}×`} className={cn("inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 font-mono text-[12.5px]", speed === v ? "bg-navy text-white" : "text-slate-ink hover:text-navy")}>
                      {v}×
                    </button>
                  ))}
                </span>
              </div>
              <p className="mt-3 font-display text-[1.9rem] leading-snug text-navy" data-testid="shadow-sentence">
                {words(cur.fr).length ? cur.fr.split(/(\s+)/).map((tok, i) => {
                  const w = words(tok)[0];
                  const ks = w ? soundsIn(w) : [];
                  return (
                    <span key={i} style={ks.length ? { textDecoration: "underline", textDecorationColor: SOUND_COLOR[ks[0]], textDecorationThickness: 3, textUnderlineOffset: 6 } : undefined}>
                      {tok}
                    </span>
                  );
                }) : cur.fr}
              </p>
              {cur.en ? <p className="mt-2 text-[13.5px] text-slate-ink">{cur.en}</p> : <TranslateToEnglish compact className="mt-2" blocks={[{ text: cur.fr }]} />}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button onClick={listen} disabled={listening} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-light px-5 text-[14.5px] font-semibold text-navy transition hover:bg-mist disabled:opacity-60">
                  {listening ? <Loader2 size={16} className="animate-spin" /> : <Volume2 size={16} />} {t({ en: "Listen", fr: "Écouter" })}
                </button>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-light p-1">
                  <button onClick={() => canVoice && setMode("voice")} disabled={!canVoice} aria-pressed={mode === "voice"} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium", mode === "voice" ? "bg-white text-navy shadow-sm" : "text-slate-ink", !canVoice && "opacity-40")}>
                    <Mic size={13} /> {t({ en: "Speak", fr: "Parler" })}
                  </button>
                  <button onClick={() => setMode("typed")} aria-pressed={mode === "typed"} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium", mode === "typed" ? "bg-white text-navy shadow-sm" : "text-slate-ink")}>
                    <Keyboard size={13} /> {t({ en: "Type", fr: "Écrire" })}
                  </button>
                </div>
              </div>
              {!canVoice && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-light px-4 py-3" data-testid="voice-consent">
                  <p className="min-w-0 flex-1 text-[13px] text-navy">
                    {t({ en: "To check your pronunciation we need to hear you. Your recording is scored once and not kept.", fr: "Pour vérifier votre prononciation, nous devons vous entendre. L’enregistrement est noté une fois et n’est pas conservé." })}
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await data.updateMe({ consent_voice: true });
                      setProfile(p);
                      setMode("voice");
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white"
                  >
                    <Mic size={15} /> {t({ en: "Allow the microphone", fr: "Autoriser le micro" })}
                  </button>
                </div>
              )}
              {failed && (
                <p role="alert" className="mt-3 rounded-2xl bg-maple/[0.07] px-4 py-3 text-[13.5px] text-maple" data-testid="shadow-failed">
                  {t({ en: "We couldn’t score that recording. Check your connection, speak a little louder and try again.", fr: "Impossible de noter cet enregistrement. Vérifiez votre connexion, parlez un peu plus fort et réessayez." })}
                </p>
              )}
              <div className="mt-4">
                {mode === "voice" && needTypeAfterRec == null ? (
                  <div className="flex items-center gap-4">
                    <motion.button onClick={toggleRec} disabled={busy} whileTap={{ scale: 0.94 }} className={cn("relative grid h-16 w-16 place-items-center rounded-full text-white shadow-lg", rec.recording ? "bg-maple" : "bg-navy")} aria-label={rec.recording ? t({ en: "Stop", fr: "Arrêter" }) : t({ en: "Record", fr: "Enregistrer" })}>
                      {rec.recording && <span className="absolute inset-0 animate-ping rounded-full bg-maple/40" />}
                      {busy ? <Loader2 className="animate-spin" /> : rec.recording ? <Square size={20} className="fill-current" /> : <Mic size={22} />}
                    </motion.button>
                    <div className="flex h-10 flex-1 items-center gap-[3px]" aria-hidden>
                      {Array.from({ length: 30 }).map((_, i) => (
                        <motion.span key={i} className="flex-1 rounded-full bg-teal-400" animate={{ height: rec.recording ? `${15 + ((rec.level * 100 + i * 23) % 85)}%` : "12%" }} transition={{ duration: 0.15 }} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (typed.trim()) void submit(typed, needTypeAfterRec ?? 0, needTypeAfterRec != null ? "voice" : "typed");
                    }}
                    className="flex flex-col gap-2 sm:flex-row"
                  >
                    <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={needTypeAfterRec != null ? t({ en: "Your browser couldn’t transcribe — type what you said", fr: "Transcription indisponible — écrivez ce que vous avez dit" }) : t({ en: "Say it out loud, then type exactly what you said", fr: "Dites-la à voix haute, puis écrivez exactement ce que vous avez dit" })} aria-label="what you said" className="h-12 flex-1 rounded-2xl border border-navy/10 px-4 text-[15px] text-navy outline-none focus:border-teal" />
                    <button type="submit" disabled={!typed.trim() || busy} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-[14.5px] font-semibold text-white disabled:opacity-35">
                      {busy ? <Loader2 size={16} className="animate-spin" /> : null} {t({ en: "Compare", fr: "Comparer" })}
                    </button>
                  </form>
                )}
              </div>
            </section>

            <AnimatePresence mode="wait">{res && <ResultCard key={res.id} r={res} onRetry={() => (setRes(null), setTyped(""), setNeedTypeAfterRec(null))} onNext={() => {
              const i = shown.findIndex((s) => s.id === cur.id);
              pick(shown[(i + 1) % shown.length]);
            }} />}</AnimatePresence>
            <p className="flex items-start gap-2 text-[12px] text-slate-ink">
              <Info size={13} className="mt-0.5 shrink-0" />{" "}
              {t({ en: "Recordings are scored from the sound itself: syllable by syllable when available, otherwise word by word. Typed answers are compared with the sentence. Audio is processed once and not stored.", fr: "Les enregistrements sont notés à partir du son : syllabe par syllabe quand c’est possible, sinon mot par mot. Les réponses écrites sont comparées à la phrase. L’audio est traité une fois et n’est pas conservé." })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ResultCard({ r, onRetry, onNext }: { r: ShadowResult; onRetry: () => void; onNext: () => void }) {
  const { t } = useI18n();
  const R = 38;
  const C = 2 * Math.PI * R;
  // PRD AC: highlight (at least) the two weakest sounds whenever something was missed
  const worst = r.phonemes.some((p) => p.score < 100) ? r.phonemes.slice(0, 2) : [];
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="shadow-result">
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative h-24 w-24 shrink-0">
          <svg viewBox="0 0 90 90" className="h-full w-full -rotate-90">
            <circle cx="45" cy="45" r={R} fill="none" stroke="rgba(20,33,61,0.07)" strokeWidth="9" />
            <motion.circle cx="45" cy="45" r={R} fill="none" stroke={r.accuracy >= 85 ? "#34d399" : r.accuracy >= 60 ? "#f6c453" : "#ff4458"} strokeWidth="9" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - r.accuracy / 100) }} transition={{ duration: 1.1 }} />
          </svg>
          <span className="absolute inset-0 grid place-items-center font-display text-2xl text-navy">{r.accuracy}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-1.5 text-[17px]">
            {r.words.map((w, i) => (
              <motion.span key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className={cn("rounded-md px-1.5 py-0.5", w.status === "ok" ? "bg-mint/15 text-emerald-800" : w.status === "changed" ? "bg-gold/25 text-[#7a5300]" : "bg-maple/10 text-maple line-through")} title={w.heard ? `heard: ${w.heard}` : "not heard"}>
                {w.word}
              </motion.span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[12.5px] text-slate-ink">
            <span>
              {t({ en: "Heard:", fr: "Entendu :" })} <i className="text-navy">« {r.heard} »</i>
            </span>
            {r.input === "voice" && (
              <span>
                {t({ en: "Pace", fr: "Rythme" })} <b className="font-mono text-navy">{r.pace.toFixed(2)}×</b> {t({ en: "of the model", fr: "du modèle" })} · <b className="font-mono text-navy">{r.wpm}</b> {t({ en: "words/min", fr: "mots/min" })}
              </span>
            )}
          </div>
        </div>
      </div>
      {r.acoustic && <SyllableView a={r.acoustic} />}
      {worst.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {worst.map((p, i) => (
            <motion.div key={p.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.12 }} className="rounded-2xl p-4 ring-1" style={{ background: `${SOUND_COLOR[p.key]}14`, borderColor: SOUND_COLOR[p.key] }} data-testid="worst-sound">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-navy">
                  {i + 1}. {t(PHONEME_LABEL[p.key])} <span className="font-mono text-[12px] text-slate-ink">/{PHONEME_LABEL[p.key].ipa}/</span>
                </span>
                <span className={cn("font-mono text-[13px]", p.score === 100 ? "text-emerald-800" : "text-navy")}>{p.score === 100 ? "✓ " : ""}{p.score}%</span>
              </div>
              <p className="mt-1 text-[13px] text-slate-ink">{t(PHONEME_TIP[p.key])}</p>
              {p.words.length > 0 && <p className="mt-1.5 text-[12.5px] text-navy">{t({ en: "Practise:", fr: "À travailler :" })} <b>{p.words.slice(0, 3).join(" · ")}</b></p>}
              <L1Tip sound={p.key} />
            </motion.div>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-mint/10 px-4 py-3 text-[14px] font-medium text-emerald-800">{t({ en: "Every sound came through. Try a faster speed or the next sentence.", fr: "Tous les sons sont passés. Essayez plus vite ou la phrase suivante." })}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={onRetry} className="inline-flex h-11 items-center gap-2 rounded-2xl border border-navy/10 px-5 text-[14px] font-semibold text-navy">
          <RotateCcw size={15} /> {t({ en: "Retry", fr: "Réessayer" })}
        </button>
        <button onClick={onNext} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
          {t({ en: "Next sentence", fr: "Phrase suivante" })} <ArrowRight size={15} />
        </button>
      </div>
    </motion.section>
  );
}

/** Sound-based view: each word split into syllables, coloured by how close it sounded; tap for expected vs heard IPA. */
function SyllableView({ a }: { a: NonNullable<ShadowResult["acoustic"]> }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const col = (x: number) => (x >= 0.8 ? "bg-mint/20 text-emerald-800" : x >= 0.5 ? "bg-gold/25 text-[#7a5300]" : "bg-maple/12 text-maple");
  return (
    <div className="rounded-2xl bg-light/60 p-4" data-testid="syllables">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-slate-ink">
          {a.provider === "ai" ? t({ en: "How each word sounded", fr: "Comment sonnait chaque mot" }) : t({ en: "How it sounded, syllable by syllable", fr: "Comment ça sonnait, syllabe par syllabe" })}
        </span>
        <span className="text-[11.5px] text-slate-ink">{t({ en: "Scored from your audio", fr: "Noté à partir de votre audio" })}</span>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-2">
        {a.words.map((w, i) => (
          <span key={i} className="inline-flex gap-px">
            {w.syllables.map((sy, j) => {
              const id = `${i}-${j}`;
              return (
                <button key={id} type="button" onClick={() => setOpen(open === id ? null : id)} aria-expanded={open === id} className={cn("rounded-md px-1 py-0.5 text-[16px] transition", col(sy.accuracy), sy.missing && "line-through")} title={sy.expected ? `/${sy.expected}/ → /${sy.heard || "—"}/` : sy.heard || undefined}>
                  {sy.text.replace(/[.,!?;:]+$/, "")}
                </button>
              );
            })}
          </span>
        ))}
      </div>
      {open &&
        (() => {
          const [i, j] = open.split("-").map(Number);
          const sy = a.words[i]?.syllables[j];
          if (!sy) return null;
          return (
            <p className="mt-3 text-[13px] text-navy" aria-live="polite">
              <b>{sy.text}</b>
              {sy.expected ? (
                <>
                  {" "}· {t({ en: "expected", fr: "attendu" })} <span className="font-mono">/{sy.expected}/</span> · {t({ en: "we heard", fr: "entendu" })} <span className="font-mono">/{sy.heard || "—"}/</span>
                </>
              ) : (
                <>
                  {" "}· {t({ en: "we heard", fr: "entendu" })} <span className="font-mono">{sy.heard || "—"}</span>
                </>
              )}{" "}
              · {Math.round(sy.accuracy * 100)}%
            </p>
          );
        })()}
    </div>
  );
}

