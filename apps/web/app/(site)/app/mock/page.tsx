"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, ChevronRight, Ear, Loader2, Mic, PenLine, Swords, Timer, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { PERSONAS } from "@/lib/speaking/content";
import { ExaminerAvatar } from "@/components/speaking/Avatar";
import { Paywall } from "@/components/billing/Paywall";
import { SKILL_LABEL } from "@/lib/goals";
import { EXAM_TASKS, FULL_MCQ, MOCK_LEVELS, mockLevelId, type MockLevelId } from "@/lib/mock/full";
import type { Mock, MockKind } from "@/lib/types";
import { cn } from "@/lib/cn";

type Exam = "TEF_CANADA" | "TCF_CANADA";

export default function MockLobbyPage() {
  return (
    <Suspense>
      <Lobby />
    </Suspense>
  );
}

function Lobby() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const missionId = useSearchParams().get("mission");
  const { goal } = useActiveGoal();
  const [exam, setExam] = useState<Exam>("TEF_CANADA");
  const [kind, setKind] = useState<MockKind>("full");
  const [mocks, setMocks] = useState<Mock[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [lvl, setLvl] = useState<MockLevelId>("B2");
  const [lvlTouched, setLvlTouched] = useState(false);

  useEffect(() => {
    if (goal?.exam) setExam(goal.exam === "TCF_CANADA" || goal.exam === "TCF_QUEBEC" ? "TCF_CANADA" : "TEF_CANADA");
  }, [goal?.exam]);
  useEffect(() => {
    data.listMocks().then(setMocks);
    // start on the learner's own level; they can pick any level from A1 to C2
    data
      .getLearnerLevel()
      .then((l) => l != null && setLvl((cur) => (lvlTouched ? cur : mockLevelId(l))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const boss = PERSONAS.find((p) => p.id === (exam === "TEF_CANADA" ? "marc" : "nadia"))!;
  const ICONS = { writing: PenLine, speaking: Mic } as const;
  const sections = [
    ...(kind === "full"
      ? [
          { icon: Ear, skill: "listening" as const, min: FULL_MCQ[exam].listening.minutes, what: t({ en: `${FULL_MCQ[exam].listening.questions} questions · one listen`, fr: `${FULL_MCQ[exam].listening.questions} questions · une écoute` }) },
          { icon: BookOpen, skill: "reading" as const, min: FULL_MCQ[exam].reading.minutes, what: t({ en: `${FULL_MCQ[exam].reading.questions} questions · 4 choices each`, fr: `${FULL_MCQ[exam].reading.questions} questions · 4 choix chacune` }) },
        ]
      : []),
    ...EXAM_TASKS[exam].map((task) => ({ icon: ICONS[task.skill], skill: task.skill, min: Math.round((task.seconds / 60) * 10) / 10, what: t(task) })),
  ];
  const level = MOCK_LEVELS.find((l) => l.id === lvl)!;
  const total = Math.round(sections.reduce((a, s) => a + s.min, 0));

  async function start() {
    setBusy(true);
    try {
      const m = await data.createMock({ exam, kind, level: level.nclc, missionId });
      router.push(`/app/mock/${m.id}`);
    } catch (e) {
      setBusy(false);
      if ((e as Error).message === "ENTITLEMENT_REQUIRED") setPaywall(true);
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Practice", fr: "Pratique" })}
      </Link>
      <section className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-gold">
              <Trophy size={14} /> Practice exams
            </div>
            <h1 className="mt-3 text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              {t({ en: "The full exam, before the exam.", fr: "L’examen complet, avant l’examen." })} <span>{t({ en: `Meet ${boss.name}.`, fr: `Voici ${boss.name}.` })}</span>
            </h1>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65">
              {t({ en: "Timed sections back to back, no feedback until the end — then a debrief that starts with your best moment.", fr: "Des sections chronométrées enchaînées, aucune correction avant la fin — puis un bilan qui commence par votre meilleur moment." })}
            </p>
          </div>
          <motion.div initial={{ scale: 0.8, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 120, damping: 12 }} className="mx-auto">
            <ExaminerAvatar persona={boss} state="idle" size={150} />
            <div className="mt-2 text-center text-[12px] text-white/60">
              {boss.name} · {t({ en: "your boss today", fr: "votre boss du jour" })}
            </div>
          </motion.div>
        </div>
      </section>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-4 sm:p-5" data-testid="mock-level">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-navy">{t({ en: "Choose the level of your paper", fr: "Choisissez le niveau de votre épreuve" })}</h2>
          <span className="text-[12px] text-slate-ink">{t({ en: "A1 is the easiest · C2 the hardest", fr: "A1 est le plus facile · C2 le plus difficile" })}</span>
        </div>
        <div role="radiogroup" aria-label={t({ en: "Paper level", fr: "Niveau de l’épreuve" })} className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {MOCK_LEVELS.map((l, i) => {
            const on = l.id === lvl;
            return (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => (setLvl(l.id), setLvlTouched(true))}
                data-testid={`level-${l.id}`}
                className={cn("relative rounded-2xl border-2 px-3 py-2.5 text-left transition", on ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}
              >
                <span className="flex items-center gap-1.5">
                  <span className="text-[19px] font-bold leading-none">{l.id}</span>
                  <span aria-hidden className="flex gap-[2px]">
                    {Array.from({ length: 6 }).map((_, k) => (
                      <span key={k} className={cn("h-2.5 w-[3px] rounded-full", k <= i ? (on ? "bg-white" : "bg-maple-400") : on ? "bg-white/25" : "bg-navy/10")} />
                    ))}
                  </span>
                </span>
                <span className={cn("mt-1 block text-[11.5px] leading-tight", on ? "text-white/75" : "text-slate-ink")}>{t({ en: l.en, fr: l.fr })}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-slate-ink" aria-live="polite">
          <span className="font-semibold text-navy">{level.id}:</span> {t({ en: level.hint_en, fr: level.hint_fr })}.{" "}
          {t({
            en: "Every question, writing task and speaking topic in this paper is set at this level.",
            fr: "Chaque question, sujet d’écrit et sujet d’oral de l’épreuve est à ce niveau.",
          })}
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
          <div className="mb-3 text-[12px] font-semibold text-slate-ink">{t({ en: "Exam format", fr: "Format d’examen" })}</div>
          <div className="grid grid-cols-2 gap-2">
            {(["TEF_CANADA", "TCF_CANADA"] as Exam[]).map((e) => (
              <button key={e} onClick={() => setExam(e)} aria-pressed={exam === e} className={cn("rounded-2xl border-2 px-4 py-3 text-left font-semibold transition", exam === e ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}>
                {e === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
          <div className="mb-3 text-[12px] font-semibold text-slate-ink">{t({ en: "Length", fr: "Durée" })}</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["full", t({ en: "Full mock", fr: "Examen complet" }), t({ en: "All 4 skills", fr: "Les 4 compétences" })],
                ["output", t({ en: "Writing + speaking", fr: "Écrit + oral" }), t({ en: "Every writing and speaking task", fr: "Toutes les tâches d’écrit et d’oral" })],
              ] as [MockKind, string, string][]
            ).map(([k, l, s]) => (
              <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={cn("rounded-2xl border-2 px-4 py-2.5 text-left transition", kind === k ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}>
                <span className="block font-semibold">{l}</span>
                <span className={cn("block text-[11.5px]", kind === k ? "text-white/65" : "text-slate-ink")}>{s}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-navy">{t({ en: "Running order", fr: "Déroulement" })}</h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[13px] text-slate-ink">
            <Timer size={14} /> ~{total} min
          </span>
        </div>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sections.map((s, i) => (
            <motion.li key={`${exam}-${kind}-${i}`} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="relative rounded-2xl bg-light/70 p-4">
              <span className="absolute right-3 top-3 font-mono text-[11px] text-slate-ink">{i + 1}</span>
              <s.icon size={18} className="text-teal" />
              <div className="mt-2 font-semibold text-navy">{t(SKILL_LABEL[s.skill])}</div>
              <div className="text-[12px] text-slate-ink">{s.what}</div>
              <div className="mt-2 font-mono text-[12px] text-navy">{s.min} min</div>
            </motion.li>
          ))}
        </ol>
        <p className="mt-4 text-[12px] leading-relaxed text-slate-ink">
          {kind === "full"
            ? t({
                en: `The same pattern as the real ${exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"} paper: every section and every task, with the real number of questions and timing. New listening and reading questions are written for level ${level.id} each time (if a few can’t be written in time, we use questions from our bank). All questions are original, in the official format, never copied from real papers.`,
                fr: `Le même déroulement que la vraie épreuve ${exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"} : toutes les sections et toutes les tâches, avec le vrai nombre de questions et le vrai minutage. De nouvelles questions d’écoute et de lecture sont écrites au niveau ${level.id} à chaque fois (s’il en manque, nous complétons avec notre banque). Les questions sont originales, au format officiel, jamais copiées de vraies épreuves.`,
              })
            : t({ en: `Every writing and speaking task of the real paper, with real timing, at level ${level.id}.`, fr: `Toutes les tâches d’écrit et d’oral de la vraie épreuve, avec le vrai minutage, au niveau ${level.id}.` })}
        </p>
      </section>

      <motion.button onClick={start} disabled={busy} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} className="ring-conic flex h-16 w-full items-center justify-center gap-3 rounded-[22px] bg-maple text-[17px] font-semibold text-white disabled:opacity-60">
        {busy ? <Loader2 className="animate-spin" /> : <Swords size={19} />} {t({ en: `Face ${boss.name}`, fr: `Affronter ${boss.name}` })}
      </motion.button>

      {mocks && mocks.length > 0 && (
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h3 className="font-semibold text-navy">{t({ en: "Your mocks", fr: "Vos examens blancs" })}</h3>
          <div className="mt-3 divide-y divide-navy/[0.06]">
            {mocks.map((m) => (
              <Link key={m.id} href={`/app/mock/${m.id}`} className="flex items-center gap-3 py-3 text-[13.5px] hover:text-teal">
                <span className={cn("grid h-9 w-9 place-items-center rounded-xl", m.finished_at ? "bg-gold/20 text-[#9a6b00]" : "bg-light text-navy")}>
                  <Trophy size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-navy">{m.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}</span>
                  <span className="text-slate-ink">
                    {" "}
                    · {m.kind === "full" ? t({ en: "full", fr: "complet" }) : t({ en: "writing + speaking", fr: "écrit + oral" })}
                    {m.level != null ? ` · ${mockLevelId(m.level)}` : ""}
                  </span>
                  <span className="block text-[12px] text-slate-ink">
                    {m.finished_at
                      ? (["listening", "reading", "writing", "speaking"] as const)
                          .filter((k) => m.sections.some((s) => s.skill === k))
                          .map((k) => `${SKILL_LABEL[k].code} ${m.result?.per_skill[k]?.toFixed(1) ?? "—"}`)
                          .join(" · ")
                      : t({ en: `In progress · section ${Math.min(m.sections.length, m.current + 1)} of ${m.sections.length}`, fr: `En cours · section ${Math.min(m.sections.length, m.current + 1)} sur ${m.sections.length}` })}
                  </span>
                </span>
                <span className="text-[12px] text-slate-ink">{new Date(m.started_at).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", day: "numeric" })}</span>
                <ChevronRight size={15} className="text-slate-ink" />
              </Link>
            ))}
          </div>
        </section>
      )}
      <Paywall open={paywall} trigger="mock" onClose={() => setPaywall(false)} onUnlocked={() => (setPaywall(false), start())} />
    </div>
  );
}
