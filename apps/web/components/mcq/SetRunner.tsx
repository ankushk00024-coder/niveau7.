"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, Clock, Ear, Loader2, Sparkles, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { EnglishInline, EnglishToggle, useEnglish } from "@/components/practice/TranslateToEnglish";
import { nclcFromTheta } from "@/lib/ml/irt";
import { QTYPE_LABEL, wordCount } from "@/lib/mcq/bank";
import type { McqItem, McqSet, Stimulus } from "@/lib/types";
import { ClipPlayer } from "./ClipPlayer";
import { Transcript } from "./Transcript";
import { cn } from "@/lib/cn";
import { cheer } from "@/lib/season/cheer";

const LETTERS = ["A", "B", "C", "D"];

/** The question bank (+ AI-written practice-exam questions). Reloads when a question it doesn't have yet is needed:
 *  practice-exam questions written in the background join the running section after this first loaded. */
export function useMcqBank(need?: string | null) {
  const [maps, setMaps] = useState<{ items: Map<string, McqItem>; stim: Map<string, Stimulus> } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    Promise.all([data.listMcqItems({ status: "all", withMock: true }), data.listStimuli({ withMock: true })]).then(([items, stim]) => setMaps({ items: new Map(items.map((i) => [i.id, i])), stim: new Map(stim.map((s) => [s.id, s])) }));
  }, [version]);
  const missing = !!maps && !!need && !maps.items.has(need);
  useEffect(() => {
    if (missing) setVersion((v) => v + 1);
  }, [missing, need]);
  return maps;
}

function fmt(sec: number) {
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

export function SetRunner({ initial, onFinished, showEstimate = true }: { initial: McqSet; onFinished: (s: McqSet) => void; showEstimate?: boolean }) {
  const { t } = useI18n();
  const [set, setSet] = useState(initial);
  const maps = useMcqBank(set.current_item_id);
  const [pending, setPending] = useState<McqSet | null>(null);
  // a selection belongs to one question, so a click on the outgoing question during the transition is ignored
  const [sel, setSel] = useState<{ id: string; idx: number } | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; item: McqItem } | null>(null);
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const shownAt = useRef(Date.now());
  const finishing = useRef(false);

  const exam = set.mode === "exam";
  const itemId = feedback ? feedback.item.id : set.current_item_id;
  const item = itemId ? maps?.items.get(itemId) : undefined;
  const selected = sel && item && sel.id === item.id ? sel.idx : null;
  const setSelected = (idx: number) => item && setSel({ id: item.id, idx });
  const stim = item ? maps?.stim.get(item.stimulus_id) : undefined;
  const prevStim = useRef<string | null>(null);
  // one tap translates the text, the question and its options together; each shows right under its French
  const isReading = set.skill === "reading";
  const passage = isReading && stim ? `${stim.title}\n${stim.text}` : "";
  const english = useEnglish([passage, item?.stem ?? "", ...(item?.options ?? [])]);
  // part() takes the position in the list above (empty parts included): 0 = text, 1 = question, 2… = options A, B, C, D
  const enStem = item ? english.part(1) : null;
  const enOptions = item ? item.options.map((_, i) => english.part(2 + i)) : [];
  // where we are in the current text: all of a text's questions come one after another
  const onText = (() => {
    if (!item || !maps) return null;
    const ids = (set.fixed_items ?? [...maps.items.values()].filter((i) => i.status === "live").map((i) => i.id)).filter((id) => maps.items.get(id)?.stimulus_id === item.stimulus_id);
    const seen = set.item_ids.filter((id) => maps.items.get(id)?.stimulus_id === item.stimulus_id);
    const pos = Math.max(1, seen.indexOf(item.id) + 1 || seen.length + 1);
    return { pos, total: Math.max(pos, ids.length) };
  })();

  // new question → reset per-question state (a new listening clip needs a fresh play)
  useEffect(() => {
    if (!item) return;
    shownAt.current = Date.now();
    if (prevStim.current !== item.stimulus_id) setPlays(0);
    prevStim.current = item.stimulus_id;
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const remaining = set.time_limit_sec ? Math.max(0, Math.ceil(set.time_limit_sec - (now - new Date(set.started_at).getTime()) / 1000)) : null;

  const finishNow = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    const done = await data.finishMcqSet(set.id);
    onFinished(done);
  }, [set.id, onFinished]);

  useEffect(() => {
    if (remaining === 0 && !set.finished_at) void finishNow();
  }, [remaining, set.finished_at, finishNow]);

  const canAnswer = !!item && !feedback && !busy && (set.skill === "reading" || (plays > 0 && !playing));

  async function confirm() {
    if (!item || selected == null || !canAnswer) return;
    setBusy(true);
    try {
      const r = await data.answerMcq(set.id, { itemId: item.id, selected, ms: Date.now() - shownAt.current, plays });
      if (exam) {
        if (r.set.finished_at) return onFinished(r.set);
        setSet(r.set);
      } else {
        setFeedback({ correct: r.correct, item: r.item });
        if (r.correct) cheer();
        setPending(r.set);
      }
    } finally {
      setBusy(false);
    }
  }

  function next() {
    if (!pending) return;
    if (pending.finished_at) return onFinished(pending);
    setSet(pending);
    setPending(null);
    setFeedback(null);
  }

  // keyboard: A–D / 1–4 to choose, Enter to confirm / continue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      const k = e.key.toUpperCase();
      const idx = LETTERS.indexOf(k) >= 0 ? LETTERS.indexOf(k) : ["1", "2", "3", "4"].indexOf(k);
      if (idx >= 0 && canAnswer) setSelected(idx);
      if (e.key === "Enter") feedback ? next() : confirm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const answered = (pending ?? set).responses;
  const estimate = useMemo(() => nclcFromTheta((pending ?? set).theta), [pending, set]);

  if (!maps || !item || !stim)
    return (
      <div className="grid h-[420px] place-items-center rounded-[28px] bg-white">
        <Loader2 className="animate-spin text-teal" />
      </div>
    );

  const evidence = feedback ? [feedback.item.evidence] : [];
  const qTime = Math.max(0, Math.round((now - shownAt.current) / 1000));

  return (
    <div className="space-y-4" data-module-skill={set.skill}>
      {/* header: progress + timer + live estimate */}
      <div className="flex flex-wrap items-center gap-3 rounded-[20px] border border-navy/[0.06] bg-white px-4 py-3">
        <span className={cn("grid h-9 w-9 place-items-center rounded-xl text-white", set.skill === "listening" ? "bg-teal" : "bg-navy-600")}>
          {set.skill === "listening" ? <Ear size={17} /> : <BookOpen size={17} />}
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1.5" role="img" aria-label={t({ en: `Question ${answered.length + (feedback ? 0 : 1)} of ${set.size}`, fr: `Question ${answered.length + (feedback ? 0 : 1)} sur ${set.size}` })}>
          {Array.from({ length: set.size }).map((_, i) => {
            const r = answered[i];
            return (
              <motion.span
                key={i}
                layout
                className={cn(
                  "h-2 flex-1 rounded-full",
                  r ? (exam ? "bg-navy/60" : r.correct ? "bg-mint" : "bg-maple") : i === answered.length ? "bg-teal/60" : "bg-navy/[0.08]",
                )}
                initial={false}
                animate={{ scaleY: i === answered.length && !feedback ? 1.6 : 1 }}
              />
            );
          })}
        </div>
        <span className="font-mono text-[12.5px] text-slate-ink">
          {Math.min(set.size, answered.length + (feedback ? 0 : 1))}/{set.size}
        </span>
        {remaining != null && (
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[13px] font-semibold", remaining < 60 ? "bg-maple/10 text-maple" : "bg-navy text-white")} aria-label="time remaining">
            <Clock size={13} /> {fmt(remaining)}
          </span>
        )}
        {showEstimate && !exam && answered.length > 0 && (
          <motion.span key={estimate.toFixed(1)} initial={{ scale: 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-3 py-1 text-[12.5px] font-semibold text-[#9a6b00]">
            <Sparkles size={12} /> ≈ NCLC {estimate.toFixed(1)}
          </motion.span>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={item.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className={cn("grid gap-4", set.skill === "reading" ? "lg:grid-cols-[1.1fr_0.9fr]" : "lg:grid-cols-[1fr_1fr]")}>
          {/* stimulus */}
          {set.skill === "listening" ? (
            <div className="space-y-4">
              <ClipPlayer key={stim.id} stimulus={stim} mode={set.mode} speed={set.speed} noise={set.noise} plays={plays} onPlayed={() => setPlays((p) => p + 1)} onPlayingChange={setPlaying} />
              <AnimatePresence>
                {feedback && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white p-5">
                    <div className="mb-3 flex items-center justify-between text-[11.5px] font-semibold text-slate-ink">
                      <span>{t({ en: "Transcript", fr: "Transcription" })}</span>
                      <span className="normal-case tracking-normal text-teal">{t({ en: "Tap a dotted word", fr: "Touchez un mot pointillé" })}</span>
                    </div>
                    <Transcript stimulus={stim} evidence={evidence} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <article className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-semibold text-navy">{stim.title}</h2>
                <span className="font-mono text-[11.5px] text-slate-ink">
                  {wordCount(stim.text)} {t({ en: "words", fr: "mots" })}
                </span>
              </div>
              <Transcript stimulus={stim} evidence={evidence} showSpeakers={false} />
              <EnglishToggle e={english} compact className="mt-5 border-t border-navy/[0.06] pt-4" />
              <EnglishInline text={english.part(0)} label={{ en: "The text in English", fr: "Le texte en anglais" }} />
            </article>
          )}

          {/* question */}
          <section className="h-fit rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6 lg:sticky lg:top-24">
            <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate-ink">
              <span>{t(QTYPE_LABEL[item.qtype])}</span>
              {onText && onText.total > 1 && (
                <span className="normal-case tracking-normal text-navy" data-testid="question-on-text">
                  {set.skill === "listening"
                    ? t({ en: `Question ${onText.pos} of ${onText.total} on this recording`, fr: `Question ${onText.pos} sur ${onText.total} pour cet extrait` })
                    : t({ en: `Question ${onText.pos} of ${onText.total} on this text`, fr: `Question ${onText.pos} sur ${onText.total} pour ce texte` })}
                </span>
              )}
              {set.skill === "reading" && (
                <span className="font-mono normal-case tracking-normal">
                  {qTime}s
                </span>
              )}
            </div>
            <h3 className="mt-2 text-[18px] font-semibold leading-snug text-navy">{item.stem}</h3>
            {/* listening has no text to translate: the toggle sits with the question */}
            {!isReading && <EnglishToggle e={english} compact className="mt-3" />}
            <EnglishInline text={enStem} options={enOptions} label={{ en: "The question in English", fr: "La question en anglais" }} />
            <div className="mt-4 space-y-2.5" role="radiogroup" aria-label={item.stem} data-testid="mcq-options">
              {item.options.map((o, i) => {
                const isKey = feedback && i === feedback.item.answer;
                const isWrongPick = feedback && i === selected && !feedback.correct;
                return (
                  <motion.button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={selected === i}
                    disabled={!canAnswer}
                    onClick={() => setSelected(i)}
                    whileTap={canAnswer ? { scale: 0.985 } : undefined}
                    animate={isWrongPick ? { x: [0, -6, 6, -3, 0] } : {}}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[14.5px] transition",
                      isKey ? "border-mint bg-mint/10 text-navy" : isWrongPick ? "border-maple-400 bg-maple/[0.06] text-navy" : selected === i ? "border-navy bg-navy/[0.04] text-navy" : "border-navy/[0.08] text-navy/85 hover:border-navy/25",
                      !canAnswer && !feedback && "cursor-not-allowed opacity-55",
                    )}
                  >
                    <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-[12.5px] font-semibold", isKey ? "bg-mint text-white" : isWrongPick ? "bg-maple text-white" : selected === i ? "bg-navy text-white" : "bg-light text-navy")}>
                      {isKey ? <Check size={14} strokeWidth={3} /> : isWrongPick ? <X size={14} strokeWidth={3} /> : LETTERS[i]}
                    </span>
                    {o}
                  </motion.button>
                );
              })}
            </div>

            {feedback && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4" aria-live="polite">
                <div className={cn("rounded-2xl px-4 py-3 text-[13.5px]", feedback.correct ? "bg-mint/10 text-emerald-800" : "bg-maple/[0.06] text-navy")}>
                  <div className="font-semibold">{feedback.correct ? t({ en: "Right.", fr: "Exact." }) : t({ en: "Not quite.", fr: "Pas tout à fait." })}</div>
                  <div className="mt-0.5">
                    {t({ en: "The text says: ", fr: "Le texte dit : " })}« <span className="font-medium">{feedback.item.evidence}</span> »
                  </div>
                </div>
              </motion.div>
            )}
            {/* main action: in the card on laptops, a fixed bottom bar on phones (always within thumb reach) */}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-navy/[0.08] bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:static lg:z-auto lg:mt-4 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none" data-testid="set-actionbar">
              <div className="mx-auto flex max-w-5xl items-center gap-3">
                <span className="shrink-0 font-mono text-[13px] font-semibold text-slate-ink lg:hidden" aria-hidden>
                  {Math.min(set.size, answered.length + (feedback ? 0 : 1))}/{set.size}
                </span>
                {feedback ? (
                  <button onClick={next} data-testid="set-next" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-navy text-[15px] font-semibold text-white transition hover:bg-navy-600 active:scale-[0.99]">
                    {pending?.finished_at ? t({ en: "See results", fr: "Voir les résultats" }) : t({ en: "Next question", fr: "Question suivante" })} <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={confirm}
                    data-testid="set-check"
                    disabled={selected == null || !canAnswer}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-navy text-[15px] font-semibold text-white transition hover:bg-navy-600 active:scale-[0.99] disabled:opacity-35"
                  >
                    {busy ? <Loader2 size={16} className="animate-spin" /> : selected == null && canAnswer ? t({ en: "Choose an answer", fr: "Choisissez une réponse" }) : !canAnswer && set.skill === "listening" && plays === 0 ? t({ en: "Play the clip first", fr: "Écoutez d’abord l’extrait" }) : exam ? t({ en: "Confirm & next", fr: "Valider et continuer" }) : t({ en: "Check answer", fr: "Vérifier" })}
                  </button>
                )}
              </div>
            </div>
            {set.skill === "listening" && plays === 0 && <p className="mt-3 text-center text-[12px] text-slate-ink">{t({ en: "Listen to the clip to unlock the answers.", fr: "Écoutez l’extrait pour débloquer les réponses." })}</p>}
            {exam && remaining != null && (
              <button onClick={finishNow} className="mt-3 w-full text-center text-[12px] text-slate-ink underline-offset-4 hover:text-navy hover:underline">
                {t({ en: "End section now", fr: "Terminer la section maintenant" })}
              </button>
            )}
          </section>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
