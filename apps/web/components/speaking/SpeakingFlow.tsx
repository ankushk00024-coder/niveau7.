"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Hand, HeartHandshake, Keyboard, Loader2, Lock, Mic, MicOff, Radio, Shield, Shuffle, Timer } from "lucide-react";
import { ExaminerAvatar } from "./Avatar";
import { Conversation } from "./Conversation";
import { Paywall } from "@/components/billing/Paywall";
import { Waveform } from "./Waveform";
import { data } from "@/lib/data";
import { pickIndexForLevel, pressureForLevel } from "@/lib/core/level";
import { capForBeginner } from "@/lib/core/beginner";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { TranslateToEnglish } from "@/components/practice/TranslateToEnglish";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { primeSpeech, warmUpVoices } from "@/lib/speaking/tts";
import { prewarmExaminer, unlockExaminerAudio } from "@/lib/speaking/natural-voice";
import { voiceFor } from "@/lib/speaking/content";
import { ACCENTS, personaById, SPEAKING_BLUEPRINTS } from "@/lib/speaking/content";
import type { Accent, AttemptContext, SpeakingMode, SpeakingScenario, SpeakingSession } from "@/lib/types";
import { cn } from "@/lib/cn";

type Stage = "setup" | "prep" | "talk";

export function SpeakingFlow({ blueprintId, context, fixedScenarioId, defaultMode = "exam", missionId = null, mockId = null, mockLevel = null, ghostOf = null, onDone }: { mockLevel?: number | null; blueprintId: string; context: AttemptContext; fixedScenarioId?: string; defaultMode?: SpeakingMode; missionId?: string | null; mockId?: string | null; ghostOf?: string | null; onDone?: (r: { sessionId: string; attemptId: string | null }) => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const { profile, setProfile } = useAuth();
  const bp = SPEAKING_BLUEPRINTS.find((b) => b.id === blueprintId);
  const [scenarios, setScenarios] = useState<SpeakingScenario[]>([]);
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<SpeakingMode>(defaultMode);
  // the mock "boss" runs at pressure 4
  const [pressure, setPressure] = useState(defaultMode === "confidence" ? 1 : mockId ? 4 : defaultMode === "story" ? 2 : 3);
  const [accent, setAccent] = useState<Accent>("qc");
  const [inputMode, setInputMode] = useState<"voice" | "typed">("voice");
  const [capture, setCapture] = useState<"hold" | "vad">("vad");
  const [privateNoScore, setPrivateNoScore] = useState(false);
  const [stage, setStage] = useState<Stage>("setup");
  const [session, setSession] = useState<SpeakingSession | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prepLeft, setPrepLeft] = useState(bp?.prep_time_sec ?? 0);
  const [notes, setNotes] = useState("");
  const mic = useRecorder({ lang: "fr-CA" });
  const [testing, setTesting] = useState(false);
  const [paywall, setPaywall] = useState(false);

  useEffect(() => {
    warmUpVoices();
    Promise.all([data.listSpeakingScenarios(blueprintId, fixedScenarioId), data.getLearnerLevel(), data.getPracticeProfile().catch(() => null)]).then(([list, level, prof]) => {
      // beginner mode: the easiest scenarios only (fixed scenarios, mocks and story tasks keep theirs)
      if (prof?.beginner && !fixedScenarioId && !mockId && defaultMode !== "story") list = capForBeginner(list, (s) => s.level_target, prof.maxLevel);
      setScenarios(list);
      const fixed = fixedScenarioId ? list.findIndex((s) => s.id === fixedScenarioId) : -1;
      // a scenario at the learner's level, and a gentler examiner for beginners (exam/story keep their own setting)
      if (mockId && mockLevel != null && list.length && fixed < 0) {
        // practice exam: the scenario nearest the level chosen for the paper, and a tougher examiner from C1 up
        const best = Math.min(...list.map((x) => Math.abs(x.level_target - mockLevel)));
        const near = list.map((x, k) => [x, k] as const).filter(([x]) => Math.abs(x.level_target - mockLevel) - best < 0.01).map(([, k]) => k);
        setIdx(near[Math.floor(Math.random() * near.length)]);
        setPressure(mockLevel >= 9 ? 5 : mockLevel <= 3.5 ? 2 : mockLevel <= 5.5 ? 3 : 4);
      } else setIdx(fixed >= 0 ? fixed : pickIndexForLevel(list, (s) => s.level_target, level));
      if (!mockId && defaultMode !== "story" && defaultMode !== "confidence") setPressure(pressureForLevel(level));
    });
  }, [blueprintId, fixedScenarioId]);

  useEffect(() => {
    if (mode === "confidence") setPressure((p) => Math.min(2, p));
    else setPrivateNoScore(false);
  }, [mode]);

  // prep countdown
  useEffect(() => {
    if (stage !== "prep") return;
    if (prepLeft <= 0) {
      setStage("talk");
      return;
    }
    const id = setTimeout(() => setPrepLeft((x) => x - 1), 1000);
    return () => clearTimeout(id);
  }, [stage, prepLeft]);

  const scenario = scenarios[idx % Math.max(1, scenarios.length)];
  const persona = useMemo(() => personaById(scenario?.persona_id), [scenario]);
  // record the examiner's opening line while the learner reads the task, so it plays the moment they start
  useEffect(() => {
    if (!scenario || !persona) return;
    prewarmExaminer([scenario.opening_fr], { accent, gender: voiceFor(persona.id, accent).gender, speaker: persona.name });
  }, [scenario?.id, accent]); // eslint-disable-line react-hooks/exhaustive-deps
  const needsConsent = inputMode === "voice" && !profile?.consent_voice;

  async function giveConsent() {
    const p = await data.updateMe({ consent_voice: true });
    setProfile(p);
  }

  async function testMic() {
    setTesting(true);
    const ok = await mic.start();
    if (!ok) {
      setTesting(false);
      return;
    }
    setTimeout(async () => {
      await mic.stop();
      setTesting(false);
    }, 3000);
  }

  async function start() {
    if (!scenario || !bp) return;
    primeSpeech(); // inside the tap: lets phones play the examiner's voice once the session opens
    unlockExaminerAudio(); // same for the natural (recorded) examiner voice
    setStarting(true);
    setError(null);
    if (!privateNoScore) {
      const allowance = await data.getScoringAllowance(mockId ? "mock" : context);
      if (!allowance.allowed) {
        setStarting(false);
        setPaywall(true);
        return;
      }
    }
    try {
      if (inputMode === "voice" && mic.status !== "ready") {
        const ok = await mic.request();
        if (!ok) {
          setStarting(false);
          if (mode === "exam") {
            // like the real exam, the speaking test is spoken: no switch to typing
            setError(t({ en: "The speaking test needs your microphone. Allow it for parle7.com (icon next to the address bar), then press Start again.", fr: "L’épreuve orale a besoin de votre micro. Autorisez-le pour parle7.com (icône à côté de la barre d’adresse), puis appuyez de nouveau sur Commencer." }));
            return;
          }
          setInputMode("typed");
          setError(t({ en: "No microphone access — switched to typing. You can allow the mic in your browser settings.", fr: "Pas d’accès au micro — passage au clavier. Autorisez le micro dans votre navigateur." }));
          return;
        }
      }
      const s = await data.startSpeaking({ scenarioId: scenario.id, mode, pressure, accent, context: mockId ? "mock" : missionId ? "mission" : context, privateNoScore, inputMode, missionId, mockId, ghostOf });
      setSession(s);
      // Calm practice has no timers at all, so it skips the prep countdown
      setStage(bp.prep_time_sec > 0 && mode !== "confidence" ? "prep" : "talk");
    } catch (e) {
      if ((e as Error).message === "ENTITLEMENT_REQUIRED") {
        setPaywall(true);
        return;
      }
      setError(
        (e as Error).message === "CONSENT_REQUIRED"
          ? t({ en: "Please allow voice recording first.", fr: "Veuillez d’abord autoriser l’enregistrement vocal." })
          : t({ en: "We couldn’t start the session. Try again.", fr: "Impossible de démarrer la séance. Réessayez." }),
      );
    } finally {
      setStarting(false);
    }
  }

  if (!bp) return <p className="text-navy">Unknown task.</p>;

  if (stage === "talk" && session && scenario)
    return (
      <Conversation
        initial={session}
        blueprint={bp}
        scenario={scenario}
        persona={persona}
        inputMode={inputMode}
        capture={capture}
        canRecord={!!profile?.consent_voice}
        onFinish={({ sessionId, attemptId }) =>
          onDone ? onDone({ sessionId, attemptId }) : router.push(mockId ? `/app/mock/${mockId}` : ghostOf && attemptId ? `/app/ghost/compare?kind=speaking&a=${ghostOf}&b=${attemptId}` : attemptId ? `/app/attempts/${attemptId}` : `/app/speak/session/${sessionId}`)
        }
      />
    );

  if (stage === "prep" && scenario)
    return (
      <div className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-10">
        <div className="relative grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div>
            <span className="text-[11px] font-semibold text-gold">{t({ en: "Preparation", fr: "Préparation" })}</span>
            <div className="mt-3 font-display text-[6rem] leading-none tabular-nums">
              {Math.floor(prepLeft / 60)}:{String(prepLeft % 60).padStart(2, "0")}
            </div>
            <h2 className="mt-4 text-xl font-semibold">{scenario.title_fr}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-white/75">{scenario.task_fr}</p>
            <TranslateToEnglish dark blocks={[{ text: scenario.title_fr, label: { en: "Topic", fr: "Sujet" } }, { text: scenario.task_fr, label: { en: "Task", fr: "Consigne" } }]} />
            <button onClick={() => (primeSpeech(), setPrepLeft(0))} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-ink-900">
              {t({ en: "I’m ready", fr: "Je suis prêt" })} <ArrowRight size={16} />
            </button>
          </div>
          <label className="block">
            <span className="text-[12.5px] text-white/60">{t({ en: "Notes (only for you, not scored)", fr: "Notes (pour vous, non évaluées)" })}</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={10} className="mt-2 w-full resize-none rounded-2xl border border-white/15 bg-white/[0.05] p-4 text-[15px] outline-none focus:border-white/35" placeholder={t({ en: "Questions you want to ask…", fr: "Les questions que vous voulez poser…" })} />
          </label>
        </div>
      </div>
    );

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      {/* scenario */}
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/75">{bp.name}</span>
            {!fixedScenarioId && scenarios.length > 1 && (
              <button onClick={() => setIdx(idx + 1)} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] text-white/80 hover:bg-white/20">
                <Shuffle size={13} /> {t({ en: "Another scenario", fr: "Autre scénario" })}
              </button>
            )}
          </div>
          <div className="mt-6 flex items-center gap-5">
            <ExaminerAvatar persona={persona} state="idle" size={104} />
            <div>
              <div className="text-xl font-semibold">{persona.name}</div>
              <div className="text-[13px] text-white/55">{t({ en: bp.examiner_role_en, fr: bp.examiner_role_fr })}</div>
              <div className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-white/60">
                <Shield size={11} /> {t({ en: "Illustrated AI examiner", fr: "Examinateur IA illustré" })}
              </div>
            </div>
          </div>
          {scenario ? (
            <>
              <h1 className="mt-6 text-[1.6rem] font-semibold leading-tight tracking-[-0.02em]">{scenario.title_fr}</h1>
              <p className="mt-3 font-display text-[1.2rem] leading-snug text-white/85">{scenario.task_fr}</p>
              <TranslateToEnglish dark blocks={[{ text: scenario.title_fr, label: { en: "Topic", fr: "Sujet" } }, { text: scenario.task_fr, label: { en: "Task", fr: "Consigne" } }]} />
            </>
          ) : (
            <div className="mt-6 h-24 animate-pulse rounded-2xl bg-white/10" />
          )}
          <p className="mt-5 text-[13.5px] leading-relaxed text-white/55">{t({ en: bp.instructions_en, fr: bp.instructions_fr })}</p>
          <div className="mt-5 flex flex-wrap gap-2 text-[12px] text-white/60">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] px-3 py-1">
              <Timer size={12} /> {mode === "confidence" ? t({ en: "no timer", fr: "sans minuterie" }) : `${Math.round(bp.time_limit_sec / 60)} min`}
            </span>
            {bp.prep_time_sec > 0 && <span className="rounded-full bg-white/[0.07] px-3 py-1">{t({ en: `${bp.prep_time_sec / 60} min prep`, fr: `${bp.prep_time_sec / 60} min de préparation` })}</span>}
          </div>
        </div>
      </motion.section>

      {/* settings */}
      <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["exam", <Radio key="i" size={18} />, t({ en: "Exam", fr: "Examen" }), t({ en: "Real format, timer, pushback", fr: "Format réel, minuterie, objections" })],
              ["confidence", <HeartHandshake key="i" size={18} />, t({ en: "Confidence", fr: "Confiance" }), t({ en: "Gentle, no timer, redo answers", fr: "Doux, sans minuterie, refaire" })],
            ] as [SpeakingMode, React.ReactNode, string, string][]
          )
            // a practice exam is always exam mode
            .filter(([m]) => defaultMode !== "story" && (!mockId || m === "exam"))
            .map(([m, icon, title, sub]) => (
            <button
              key={m}
              type="button"
              onClick={() => (setMode(m), setPressure(m === "confidence" ? 1 : 3))}
              aria-pressed={mode === m}
              className={cn("rounded-2xl border-2 bg-white p-4 text-left transition", mode === m ? (m === "confidence" ? "border-mint shadow-[0_10px_30px_-14px_rgba(52,211,153,0.8)]" : "border-navy shadow-[0_10px_30px_-14px_rgba(20,33,61,0.6)]") : "border-navy/[0.07] hover:border-navy/20")}
            >
              <span className={cn("grid h-9 w-9 place-items-center rounded-xl", mode === m ? (m === "confidence" ? "bg-mint text-white" : "bg-navy text-white") : "bg-light text-navy")}>{icon}</span>
              <div className="mt-2.5 font-semibold text-navy">{title}</div>
              <div className="text-[12.5px] leading-snug text-slate-ink">{sub}</div>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-navy/[0.07] bg-white p-5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-navy">{t({ en: "Pressure", fr: "Pression" })}</span>
            <span className="font-mono text-slate-ink">{pressure}/5</span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {[1, 2, 3, 4, 5].map((p) => {
              const locked = mode === "confidence" && p > 2;
              return (
                <button
                  key={p}
                  type="button"
                  disabled={locked}
                  onClick={() => setPressure(p)}
                  aria-label={`Pressure ${p}`}
                  aria-pressed={pressure === p}
                  className={cn("relative h-10 flex-1 rounded-lg transition-all", p <= pressure ? (pressure <= 2 ? "bg-mint" : pressure >= 4 ? "bg-maple" : "bg-gold") : "bg-navy/[0.06] hover:bg-navy/10", locked && "cursor-not-allowed opacity-40")}
                >
                  {locked && <Lock size={11} className="absolute inset-0 m-auto text-navy/40" />}
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 text-[12.5px] text-slate-ink">
            {pressure <= 2
              ? t({ en: "Warm and patient. No interruptions.", fr: "Chaleureux et patient. Aucune interruption." })
              : pressure >= 4
                ? t({ en: "Brisk, strong objections, interrupts long answers.", fr: "Pressé, objections fortes, interrompt les longues réponses." })
                : t({ en: "Realistic exam behaviour.", fr: "Comportement réaliste d’examen." })}
          </p>
          {mode === "confidence" && (
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-mint/[0.08] px-4 py-3">
              <span>
                <span className="block text-[13.5px] font-medium text-navy">{t({ en: "Private — no score", fr: "Privé — sans note" })}</span>
                <span className="block text-[12px] text-slate-ink">{t({ en: "Just practise. You can still ask for a score at the end.", fr: "Pratiquez simplement. Vous pourrez demander une note à la fin." })}</span>
              </span>
              <input type="checkbox" checked={privateNoScore} onChange={(e) => setPrivateNoScore(e.target.checked)} className="h-5 w-5 accent-[#34d399]" />
            </label>
          )}
        </div>

        <div className="rounded-2xl border border-navy/[0.07] bg-white p-5">
          <div className="text-[13px] font-medium text-navy">{t({ en: "Examiner accent", fr: "Accent de l’examinateur" })}</div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ACCENTS.map((a) => (
              <button key={a.id} type="button" onClick={() => setAccent(a.id)} aria-pressed={accent === a.id} className={cn("rounded-full border px-4 py-1.5 text-[13px] font-medium transition", accent === a.id ? "border-navy bg-navy text-white" : "border-navy/10 text-navy hover:border-navy/30")}>
                {t(a)}
              </button>
            ))}
          </div>
          {inputMode === "typed" && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-light/80 px-3 py-2.5 text-[12.5px] text-slate-ink">
              <span className="flex items-center gap-1.5">
                <Keyboard size={14} /> {t({ en: "You’ll type your answers.", fr: "Vous écrirez vos réponses." })}
              </span>
              <button type="button" onClick={() => setInputMode("voice")} className="font-medium text-teal hover:underline">
                {t({ en: "Use my voice", fr: "Utiliser ma voix" })}
              </button>
            </div>
          )}
          {inputMode === "voice" && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-[12.5px]">
                {(
                  [
                    ["vad", t({ en: "Auto — stops when I pause", fr: "Auto — s’arrête à la pause" })],
                    ["hold", t({ en: "Hold to talk", fr: "Maintenir pour parler" })],
                  ] as ["vad" | "hold", string][]
                ).map(([c, l]) => (
                  <button key={c} type="button" onClick={() => setCapture(c)} aria-pressed={capture === c} className={cn("flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 transition", capture === c ? "bg-light font-semibold text-navy ring-1 ring-navy/20" : "text-slate-ink hover:bg-light")}>
                    {c === "hold" && <Hand size={13} />} {l}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-light/80 px-3 py-2">
                <button type="button" onClick={testMic} disabled={testing || needsConsent} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[12.5px] font-medium text-navy ring-1 ring-navy/10 disabled:opacity-50">
                  {mic.status === "denied" || mic.status === "unsupported" ? <MicOff size={13} className="text-maple" /> : <Mic size={13} />} {testing ? t({ en: "Say something…", fr: "Dites quelque chose…" }) : t({ en: "Test mic", fr: "Tester le micro" })}
                </button>
                <Waveform level={mic.level} bars={26} color="bg-teal" className="h-8 flex-1" />
              </div>
              {(mic.status === "denied" || mic.status === "unsupported") && (
                <p className="text-[12px] text-maple">{mic.status === "denied" ? t({ en: "Mic blocked. Allow it in your browser, or type instead.", fr: "Micro bloqué. Autorisez-le ou écrivez plutôt." }) : t({ en: "This browser can’t record. Type instead.", fr: "Ce navigateur ne peut pas enregistrer. Écrivez plutôt." })}</p>
              )}
              {!mic.sttSupported && <p className="text-[12px] text-slate-ink">{t({ en: "This browser can’t transcribe. You’ll check each answer as text.", fr: "Ce navigateur ne transcrit pas. Vous vérifierez chaque réponse en texte." })}</p>}
              <button type="button" onClick={() => setInputMode("typed")} className="text-[12px] text-slate-ink underline-offset-4 hover:text-navy hover:underline">
                {t({ en: "Can’t speak right now? Type instead", fr: "Impossible de parler ? Écrivez plutôt" })}
              </button>
            </div>
          )}
        </div>

        <AnimatePresence>
          {needsConsent && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="rounded-2xl border border-gold/50 bg-gold/10 p-5">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-navy">
                  <Mic size={16} /> {t({ en: "Allow voice recording", fr: "Autoriser l’enregistrement vocal" })}
                </div>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-ink">
                  {t({
                    en: `Your answers are recorded so you can replay your mistakes. Kept ${profile?.audio_retention_days ?? 90} days on this device, delete any time in your profile.`,
                    fr: `Vos réponses sont enregistrées pour réécouter vos erreurs. Conservées ${profile?.audio_retention_days ?? 90} jours sur cet appareil, supprimables en tout temps.`,
                  })}
                </p>
                <button onClick={giveConsent} className="mt-3 rounded-xl bg-navy px-4 py-2 text-[13px] font-semibold text-white">
                  {t({ en: "I agree", fr: "J’accepte" })}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && <p className="rounded-xl bg-maple/[0.07] px-4 py-3 text-[13px] text-maple">{error}</p>}
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={start}
          disabled={!scenario || starting || needsConsent}
          className="ring-conic group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-maple text-[16px] font-semibold text-white shadow-[0_16px_40px_-12px_rgba(200,16,46,0.8)] transition hover:bg-maple disabled:opacity-40"
        >
          {starting ? <Loader2 size={18} className="animate-spin" /> : <Mic size={18} />}
          {bp.prep_time_sec > 0 && mode !== "confidence" ? t({ en: "Start preparation", fr: "Commencer la préparation" }) : t({ en: `Start with ${persona.name}`, fr: `Commencer avec ${persona.name}` })}
        </motion.button>
        {mode === "exam" && (
          <p className="text-center text-[12px] text-slate-ink">
            {t({ en: "Nervous? Calm practice with “Private — no score” is always free.", fr: "Stressé ? Le pratique sans stress « privé — sans note » est toujours gratuit." })}
          </p>
        )}
      </motion.section>
      <Paywall open={paywall} trigger="weekly_limit" onClose={() => setPaywall(false)} onUnlocked={() => start()} />
    </div>
  );
}
