"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Clock, FileText, Loader2, Send, Timer, TimerOff } from "lucide-react";
import { data } from "@/lib/data";
import { Paywall } from "@/components/billing/Paywall";
import { useI18n } from "@/lib/i18n";
import { EnglishInline, EnglishToggle, useEnglish } from "@/components/practice/TranslateToEnglish";
import { countWords } from "@/lib/writing/scorer";
import { withItemLimits } from "@/lib/writing/content";
import type { Attempt, AttemptContext, ContentItem, TaskBlueprint } from "@/lib/types";
import { cn } from "@/lib/cn";

const MIN_TO_SUBMIT = 20;

export function WritingEditor({ blueprint, item, context, headerExtra, missionId = null, mockId = null, ghostOf = null, onSubmitted }: { blueprint: TaskBlueprint; item: ContentItem; context: AttemptContext; headerExtra?: React.ReactNode; missionId?: string | null; mockId?: string | null; ghostOf?: string | null; onSubmitted?: (attempt: Attempt) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const draftKey = `n7.draft.${item.id}`;
  const [text, setText] = useState("");
  // Practice exams always run on exam timing
  const [examTiming, setExamTiming] = useState(context === "diagnostic" || !!mockId);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [confirmShort, setConfirmShort] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [paywall, setPaywall] = useState(false);
  const timerStart = useRef(Date.now());

  // restore + autosave draft
  useEffect(() => {
    try {
      const d = localStorage.getItem(draftKey);
      if (d) setText(d);
    } catch {}
  }, [draftKey]);
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        if (text) {
          localStorage.setItem(draftKey, text);
          setSavedAt(Date.now());
        }
      } catch {}
    }, 600);
    return () => clearTimeout(id);
  }, [text, draftKey]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (examTiming) timerStart.current = Date.now();
  }, [examTiming]);

  const wc = useMemo(() => countWords(text), [text]);
  const limit = blueprint.time_limit_sec;
  const elapsed = Math.floor((now - timerStart.current) / 1000);
  const remaining = Math.max(0, limit - elapsed);
  const timeUp = examTiming && remaining === 0;
  const limits = withItemLimits(blueprint, item);
  const min = limits.min_words;
  const max = limits.max_words;
  // short beginner prompts can be sent with fewer words
  const minToSubmit = Math.min(MIN_TO_SUBMIT, Math.max(8, Math.ceil(min / 2)));
  const progress = Math.min(1, wc / (max ?? min * 1.4));
  const wcState = wc < min ? "under" : max && wc > max ? "over" : "ok";

  async function submit() {
    if (wc < minToSubmit || submitting) return;
    if (wc < min && !confirmShort) {
      setConfirmShort(true);
      return;
    }
    setSubmitting(true);
    setError(null);
    // writing is free; the allowance check stays for Premium contexts (mock / story) — the route gate decides access
    const allowance = await data.getScoringAllowance(mockId ? "mock" : context);
    if (!allowance.allowed) {
      setSubmitting(false);
      setPaywall(true);
      return;
    }
    try {
      const a = await data.submitWriting({ itemId: item.id, blueprintId: blueprint.id, text, durationMs: Date.now() - startedAt, context: mockId ? "mock" : missionId ? "mission" : context, missionId, mockId, ghostOf });
      try {
        localStorage.removeItem(draftKey);
      } catch {}
      if (onSubmitted) return onSubmitted(a);
      router.push(mockId ? `/app/mock/${mockId}` : ghostOf ? `/app/ghost/compare?kind=writing&a=${ghostOf}&b=${a.id}` : `/app/attempts/${a.id}`);
    } catch (e) {
      if ((e as Error).message === "ENTITLEMENT_REQUIRED") setPaywall(true);
      else setError(t({ en: "We couldn’t send that. Your text is saved here — try again in a moment.", fr: "Envoi impossible. Votre texte est conservé ici — réessayez dans un instant." }));
      setSubmitting(false);
    }
  }

  // English right under the French prompt (one tap translates the start, the task and the checklist)
  const english = useEnglish([item.content.lead_fr ? item.content.lead_fr : "", item.content.prompt_fr, item.content.required_elements.map((r) => `• ${r}`).join("\n")]);
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
      {/* Prompt */}
      <motion.aside initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="relative isolate overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white">
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/75">{blueprint.name}</span>
              {headerExtra}
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-white/60">{t({ en: blueprint.instructions_en, fr: blueprint.instructions_fr })}</p>
            {item.content.lead_fr && <blockquote className="mt-4 border-l-2 border-gold pl-4 font-display text-[1.15rem] italic leading-snug text-white/90">{item.content.lead_fr}</blockquote>}
            <p className="mt-4 text-[15.5px] font-medium leading-relaxed">{item.content.prompt_fr}</p>
            <EnglishToggle e={english} dark compact className="mt-4" />
            <EnglishInline text={[english.part(0), english.part(1)].filter(Boolean).join("\n\n") || null} label={{ en: "The task in English", fr: "La consigne en anglais" }} />
            {english.part(2) && <EnglishInline text={english.part(2)} label={{ en: "Include", fr: "À inclure" }} />}
          </div>
        </div>
        <div className="rounded-[20px] border border-navy/[0.07] bg-white p-5">
          <div className="text-[12px] font-semibold text-slate-ink">{t({ en: "Include", fr: "À inclure" })}</div>
          <ul className="mt-3 space-y-2">
            {item.content.required_elements.map((r) => (
              <li key={r} className="flex items-start gap-2 text-[14px] text-navy">
                <Circle size={14} className="mt-1 shrink-0 text-teal" /> {r}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 text-[12px] text-slate-ink">
            <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1">
              <FileText size={12} /> {max ? `${min}–${max}` : `${min}+`} {t({ en: "words", fr: "mots" })}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1">
              <Clock size={12} /> {Math.round(limit / 60)} min
            </span>
          </div>
          {min < blueprint.min_words && (
            <p className="mt-3 rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] leading-relaxed text-navy" data-testid="short-version">
              {t({
                en: `Shorter version for your level. In the real exam this task asks for ${blueprint.max_words ? `${blueprint.min_words}–${blueprint.max_words}` : `at least ${blueprint.min_words}`} words.`,
                fr: `Version courte adaptée à votre niveau. À l’examen, cette tâche demande ${blueprint.max_words ? `${blueprint.min_words} à ${blueprint.max_words}` : `au moins ${blueprint.min_words}`} mots.`,
              })}
            </p>
          )}
        </div>
      </motion.aside>

      {/* Editor */}
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="flex flex-col overflow-hidden rounded-[24px] border border-navy/[0.07] bg-white shadow-[0_30px_80px_-50px_rgba(20,33,61,0.5)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/[0.06] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => !mockId && setExamTiming(!examTiming)}
            disabled={!!mockId}
            aria-pressed={examTiming}
            className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition", examTiming ? "bg-navy text-white" : "bg-light text-navy hover:bg-mist")}
          >
            {examTiming ? <Timer size={14} /> : <TimerOff size={14} />}
            {t({ en: "Exam timing", fr: "Chrono d’examen" })}
          </button>
          <AnimatePresence>
            {examTiming && (
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={cn("font-mono text-[15px] font-semibold tabular-nums", remaining < 60 ? "text-maple" : remaining < 300 ? "text-amber-600" : "text-navy")}
                aria-live="polite"
              >
                {mm}:{ss}
              </motion.span>
            )}
          </AnimatePresence>
          <WordRing wc={wc} progress={progress} state={wcState} min={min} max={max} />
        </div>

        <AnimatePresence>
          {timeUp && (
            <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden bg-maple/[0.07]">
              <p className="px-5 py-2.5 text-[13px] font-medium text-maple">{t({ en: "Time’s up — in the real exam your text is collected now. Submit when ready.", fr: "Temps écoulé — à l’examen, votre copie serait ramassée. Envoyez quand vous êtes prêt." })}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <label htmlFor="essay" className="sr-only">
          {t({ en: "Your text", fr: "Votre texte" })}
        </label>
        <textarea
          id="essay"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setConfirmShort(false);
          }}
          readOnly={timeUp}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="sentences"
          lang="fr"
          placeholder={t({ en: "Écrivez votre texte ici… (spell-check is off, like the exam)", fr: "Écrivez votre texte ici… (correcteur désactivé, comme à l’examen)" })}
          className="min-h-[340px] flex-1 resize-none bg-transparent px-5 py-5 font-display text-[1.28rem] leading-[1.7] text-navy outline-none placeholder:font-sans placeholder:text-[15px] placeholder:text-slate-ink/50 sm:min-h-[420px] sm:px-7"
        />

        <div className="border-t border-navy/[0.06] px-4 py-3 sm:px-5">
          <AnimatePresence>
            {confirmShort && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-3 flex items-start gap-2 rounded-xl bg-gold/15 px-3.5 py-2.5 text-[13px] text-navy">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                {t({ en: `You’re under ${min} words, which will lower task completion. Submit anyway?`, fr: `Vous êtes sous les ${min} mots, ce qui pénalisera la tâche. Envoyer quand même ?` })}
              </motion.div>
            )}
          </AnimatePresence>
          {error && <p className="mb-3 text-[13px] text-maple">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-[12px] text-slate-ink">
              {savedAt ? (
                <>
                  <CheckCircle2 size={13} className="text-mint" /> {t({ en: "Draft saved", fr: "Brouillon enregistré" })}
                </>
              ) : (
                t({ en: "Drafts save automatically", fr: "Brouillon enregistré automatiquement" })
              )}
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={submit}
              disabled={wc < minToSubmit || submitting}
              title={wc < minToSubmit ? t({ en: `Write at least ${minToSubmit} words`, fr: `Écrivez au moins ${minToSubmit} mots` }) : undefined}
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-maple px-5 text-[15px] font-semibold text-white shadow-[0_12px_30px_-10px_rgba(200,16,46,0.7)] transition hover:bg-maple disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {submitting ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} className="transition-transform group-hover:translate-x-0.5" />}
              {confirmShort ? t({ en: "Submit anyway", fr: "Envoyer quand même" }) : t({ en: "Score my text", fr: "Évaluer mon texte" })}
            </motion.button>
          </div>
        </div>
      </motion.section>
      <Paywall open={paywall} trigger="weekly_limit" onClose={() => setPaywall(false)} onUnlocked={() => submit()} />
    </div>
  );
}

function WordRing({ wc, progress, state, min, max }: { wc: number; progress: number; state: "under" | "ok" | "over"; min: number; max: number | null }) {
  const { t } = useI18n();
  const R = 15;
  const C = 2 * Math.PI * R;
  const color = state === "ok" ? "#34d399" : state === "over" ? "#f59e0b" : "#3f9ccf";
  return (
    <div className="flex items-center gap-2.5" aria-live="polite">
      <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90">
        <circle cx="18" cy="18" r={R} fill="none" stroke="rgba(20,33,61,0.08)" strokeWidth="3.5" />
        <motion.circle cx="18" cy="18" r={R} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - progress), stroke: color }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
      </svg>
      <div className="leading-tight">
        <div className="font-mono text-[15px] font-semibold tabular-nums text-navy">{wc}</div>
        <div className="text-[11px] text-slate-ink">
          {state === "under"
            ? t({ en: `${min - wc} to go`, fr: `encore ${min - wc}` })
            : state === "over"
              ? t({ en: `${wc - (max ?? 0)} over`, fr: `${wc - (max ?? 0)} de trop` })
              : t({ en: "on target", fr: "dans la cible" })}
        </div>
      </div>
    </div>
  );
}
