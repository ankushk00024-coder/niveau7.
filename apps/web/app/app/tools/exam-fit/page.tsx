"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, MessagesSquare, PenLine, Scale, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { examFit, type ExamFitInput } from "@/lib/core/examfit";
import { EXAM_LABEL } from "@/lib/goals";
import { SEED_MCQ, SEED_STIMULI } from "@/lib/mcq/bank";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { cn } from "@/lib/cn";

const ARGS = [
  { fr: "Tu vas te faire des amis dans ta nouvelle ville.", strong: true },
  { fr: "C’est gratuit et c’est à deux rues de chez toi.", strong: true },
  { fr: "Parler chaque semaine, c’est ce qui fait progresser à l’oral.", strong: true },
  { fr: "Tout le monde le fait.", strong: false },
  { fr: "Parce que je te le dis.", strong: false },
  { fr: "Il y a parfois des biscuits.", strong: false },
];
const FACES = ["😣", "😕", "😐", "🙂", "😄"];

export default function ExamFitPage() {
  const { t } = useI18n();
  const { goal, setGoal } = useActiveGoal();
  const [step, setStep] = useState(0);
  const [speaking, setSpeaking] = useState<ExamFitInput["speaking"] | null>(null);
  const [writing, setWriting] = useState<ExamFitInput["writing"] | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [tasteTef, setTasteTef] = useState<number | null>(null);
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [tasteTcf, setTasteTcf] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // TCF-style taste: 4 reading questions of rising difficulty
  const progressive = useMemo(() => {
    const r = SEED_MCQ.filter((i) => i.skill === "reading");
    return [4, 6, 8, 10].map((lv) => r.reduce((a, b) => (Math.abs(b.level_target - lv) < Math.abs(a.level_target - lv) ? b : a)));
  }, []);
  const q = progressive[qi];
  const stim = q ? SEED_STIMULI.find((s) => s.id === q.stimulus_id)! : null;

  const result = speaking && writing && tasteTef && tasteTcf ? examFit({ goal: goal?.goal ?? "EXPRESS_ENTRY", speaking, writing, tasteTef, tasteTcf }) : null;

  async function save() {
    if (!result || !goal) return;
    setSaving(true);
    const g = await data.updateGoal(goal.id, { exam: result.exam });
    setGoal(g);
    data.track({ name: "exam_fit_completed", props: { exam: result.exam } });
    await data.refreshPlan();
    setSaving(false);
    setSaved(true);
  }

  const steps = [t({ en: "Profile", fr: "Profil" }), "TEF", "TCF", t({ en: "Result", fr: "Résultat" })];
  return (
    <div className="space-y-5">
      <Link href="/app/plan" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Plan", fr: "Plan" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/30 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-teal/30 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              <Scale size={14} /> Exam Fit Test
            </div>
            <h1 className="mt-2 text-[2.1rem] font-semibold leading-tight tracking-[-0.03em]">
              TEF {t({ en: "or", fr: "ou" })} TCF? <span className="font-display font-normal italic text-gold">{t({ en: "Ten minutes to know.", fr: "Dix minutes pour savoir." })}</span>
            </h1>
          </div>
          <ol className="flex items-center gap-2">
            {steps.map((s, i) => (
              <li key={s} className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", i === step ? "bg-white text-ink-900" : i < step ? "bg-mint/25 text-mint" : "bg-white/10 text-white/50")}>
                {i < step ? <Check size={12} className="inline" strokeWidth={3} /> : i + 1} {s}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.section key="p" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
            <Question title={t({ en: "In a speaking exam, which feels more like you?", fr: "À l’oral, qu’est-ce qui vous ressemble le plus ?" })}>
              {(
                [
                  ["convince", t({ en: "Convincing someone in a role-play", fr: "Convaincre quelqu’un dans un jeu de rôle" }), <MessagesSquare key="i" size={18} />],
                  ["interview", t({ en: "Answering an interviewer, then giving my opinion", fr: "Répondre à un examinateur, puis donner mon avis" }), <Sparkles key="i" size={18} />],
                  ["either", t({ en: "No preference", fr: "Pas de préférence" }), null],
                ] as [ExamFitInput["speaking"], string, React.ReactNode][]
              ).map(([v, l, ic]) => (
                <Choice key={v} on={speaking === v} onClick={() => setSpeaking(v)} icon={ic}>
                  {l}
                </Choice>
              ))}
            </Question>
            <Question title={t({ en: "And for writing?", fr: "Et à l’écrit ?" })}>
              {(
                [
                  ["two_long", t({ en: "Two texts, one of them a longer argued letter", fr: "Deux textes, dont une lettre argumentée plus longue" })],
                  ["three_short", t({ en: "Three shorter texts that build up", fr: "Trois textes plus courts, de longueur croissante" })],
                  ["either", t({ en: "No preference", fr: "Pas de préférence" })],
                ] as [ExamFitInput["writing"], string][]
              ).map(([v, l]) => (
                <Choice key={v} on={writing === v} onClick={() => setWriting(v)} icon={<PenLine size={18} />}>
                  {l}
                </Choice>
              ))}
            </Question>
            <Next disabled={!speaking || !writing} onClick={() => setStep(1)} label={t({ en: "Taste a TEF-style task", fr: "Essayer une tâche type TEF" })} />
          </motion.section>
        )}

        {step === 1 && (
          <motion.section key="tef" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="rounded-[26px] border border-navy/[0.06] bg-white p-5 sm:p-7">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-maple">{t({ en: "TEF-style · Section B (persuade)", fr: "Type TEF · Section B (convaincre)" })}</div>
            <h2 className="mt-2 text-xl font-semibold text-navy">{t({ en: "Your friend hesitates to join a free French conversation group. Pick the three arguments that would convince them best.", fr: "Votre ami hésite à rejoindre un groupe de conversation gratuit. Choisissez les trois arguments les plus convaincants." })}</h2>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {ARGS.map((a, i) => {
                const on = picked.includes(i);
                return (
                  <button key={i} type="button" onClick={() => setPicked(on ? picked.filter((x) => x !== i) : picked.length < 3 ? [...picked, i] : picked)} aria-pressed={on} className={cn("rounded-2xl border-2 px-4 py-3 text-left text-[14.5px] transition", on ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}>
                    {on && <span className="mr-2 font-mono text-[12px] text-gold">{picked.indexOf(i) + 1}</span>}« {a.fr} »
                  </button>
                );
              })}
            </div>
            {picked.length === 3 && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-light/70 p-4 text-[13.5px] text-navy">
                {t({ en: `${picked.filter((i) => ARGS[i].strong).length} of your 3 are concrete, personal arguments — exactly what TEF section B rewards. In the real task you argue live for about 10 minutes.`, fr: `${picked.filter((i) => ARGS[i].strong).length} de vos 3 arguments sont concrets et personnels — exactement ce que la section B du TEF valorise. Dans la vraie tâche, vous argumentez en direct environ 10 minutes.` })}
                <Rating label={t({ en: "How did that feel?", fr: "Comment vous êtes-vous senti ?" })} value={tasteTef} onChange={setTasteTef} />
              </motion.div>
            )}
            <Next disabled={!tasteTef} onClick={() => setStep(2)} label={t({ en: "Taste a TCF-style task", fr: "Essayer une tâche type TCF" })} />
          </motion.section>
        )}

        {step === 2 && q && stim && (
          <motion.section key="tcf" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="rounded-[26px] border border-navy/[0.06] bg-white p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-teal">{t({ en: "TCF-style · questions that get harder", fr: "Type TCF · questions de plus en plus difficiles" })}</div>
              <span className="font-mono text-[12px] text-slate-ink">{Math.min(qi + 1, 4)}/4</span>
            </div>
            {answers.length < 4 ? (
              <>
                <p className="mt-3 whitespace-pre-line rounded-2xl bg-light/60 p-4 text-[14px] leading-relaxed text-navy/90">{stim.text}</p>
                <h3 className="mt-4 font-semibold text-navy">{q.stem}</h3>
                <div className="mt-3 grid gap-2">
                  {q.options.map((o, i) => (
                    <button key={i} onClick={() => (setAnswers([...answers, i]), setQi(Math.min(3, qi + 1)))} className="rounded-2xl border-2 border-navy/[0.08] px-4 py-2.5 text-left text-[14px] text-navy transition hover:border-navy/30">
                      {"ABCD"[i]}. {o}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-2xl bg-light/70 p-4 text-[13.5px] text-navy">
                {t({ en: `${answers.filter((a, i) => a === progressive[i].answer).length} of 4 right. The TCF works like this across each section: questions climb from easy to hard, and every one counts the same.`, fr: `${answers.filter((a, i) => a === progressive[i].answer).length} sur 4. Le TCF fonctionne ainsi dans chaque section : les questions montent du facile au difficile.` })}
                <Rating label={t({ en: "How did that feel?", fr: "Comment vous êtes-vous senti ?" })} value={tasteTcf} onChange={setTasteTcf} />
              </motion.div>
            )}
            <Next disabled={!tasteTcf} onClick={() => setStep(3)} label={t({ en: "See my fit", fr: "Voir mon résultat" })} />
          </motion.section>
        )}

        {step === 3 && result && (
          <motion.section key="r" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
            <div className="grain relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-navy to-ink-900 p-7 text-white">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold/30 blur-3xl" aria-hidden />
              <div className="relative">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
                  {result.confidence === "clear" ? t({ en: "Clear fit", fr: "Choix net" }) : result.confidence === "slight" ? t({ en: "Slight edge", fr: "Léger avantage" }) : t({ en: "Toss-up", fr: "À égalité" })}
                </div>
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2, type: "spring" }} className="mt-2 font-display text-6xl text-gold" data-testid="fit-exam">
                  {EXAM_LABEL[result.exam]}
                </motion.div>
                <div className="mt-4 flex gap-2">
                  {(["tef", "tcf"] as const).map((k) => (
                    <div key={k} className="flex-1">
                      <div className="mb-1 flex justify-between text-[12px] text-white/60">
                        <span>{k.toUpperCase()}</span>
                        <span className="font-mono">{result.scores[k].toFixed(1)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <motion.div className={k === "tef" ? "h-full bg-maple-400" : "h-full bg-aqua"} initial={{ width: 0 }} animate={{ width: `${Math.min(100, (result.scores[k] / 7.5) * 100)}%` }} transition={{ duration: 1 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
              <h3 className="font-semibold text-navy">{t({ en: "Why", fr: "Pourquoi" })}</h3>
              <ul className="mt-2 space-y-2">
                {result.reasons.map((r, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1 }} className="flex gap-2 text-[14px] text-navy">
                    <Check size={16} className="mt-0.5 shrink-0 text-mint" strokeWidth={3} /> {t(r)}
                  </motion.li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button onClick={save} disabled={saving || saved || !goal} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-5 text-[14.5px] font-semibold text-white disabled:opacity-60">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : null}
                  {saved ? t({ en: `Saved — your plan now trains for ${EXAM_LABEL[result.exam]}`, fr: `Enregistré — votre plan prépare au ${EXAM_LABEL[result.exam]}` }) : t({ en: `Set ${EXAM_LABEL[result.exam]} as my exam`, fr: `Choisir ${EXAM_LABEL[result.exam]}` })}
                </button>
                <button onClick={() => (setStep(0), setPicked([]), setAnswers([]), setQi(0), setTasteTef(null), setTasteTcf(null), setSaved(false))} className="text-[13.5px] font-medium text-teal hover:underline">
                  {t({ en: "Retake", fr: "Recommencer" })}
                </button>
              </div>
            </div>
            <Disclaimer />
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function Question({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
      <h2 className="font-semibold text-navy">{title}</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">{children}</div>
    </div>
  );
}
function Choice({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("flex items-start gap-2.5 rounded-2xl border-2 px-4 py-3 text-left text-[14px] transition", on ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}>
      {icon && <span className={on ? "text-gold" : "text-teal"}>{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
function Rating({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number) => void }) {
  return (
    <div className="mt-3">
      <div className="font-semibold">{label}</div>
      <div className="mt-2 flex gap-2" role="radiogroup" aria-label={label}>
        {FACES.map((f, i) => (
          <motion.button key={i} type="button" role="radio" aria-checked={value === i + 1} aria-label={`${i + 1} of 5`} whileTap={{ scale: 0.85 }} onClick={() => onChange(i + 1)} className={cn("grid h-11 w-11 place-items-center rounded-xl text-xl transition", value === i + 1 ? "scale-110 bg-white shadow ring-2 ring-navy" : "bg-white/70 hover:bg-white")}>
            {f}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
function Next({ disabled, onClick, label }: { disabled: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} disabled={disabled} className="mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-5 text-[14.5px] font-semibold text-white transition disabled:opacity-35">
      {label} <ArrowRight size={16} />
    </button>
  );
}
