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
import { MOCK_MCQ_SIZE } from "@/lib/mcq/engine";
import type { Mock, MockKind } from "@/lib/types";
import { cn } from "@/lib/cn";

type Exam = "TEF_CANADA" | "TCF_CANADA";

const MOCK_TIMES: Record<Exam, { writing: number; speaking: number }> = {
  TEF_CANADA: { writing: 35, speaking: 10 },
  TCF_CANADA: { writing: 30, speaking: 4.5 },
};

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

  useEffect(() => {
    if (goal?.exam) setExam(goal.exam === "TCF_CANADA" || goal.exam === "TCF_QUEBEC" ? "TCF_CANADA" : "TEF_CANADA");
  }, [goal?.exam]);
  useEffect(() => {
    data.listMocks().then(setMocks);
  }, []);

  const boss = PERSONAS.find((p) => p.id === (exam === "TEF_CANADA" ? "marc" : "nadia"))!;
  const times = MOCK_TIMES[exam];
  const sections = [
    ...(kind === "full"
      ? [
          { icon: Ear, skill: "listening" as const, min: 15, what: t({ en: `${MOCK_MCQ_SIZE} questions · one listen`, fr: `${MOCK_MCQ_SIZE} questions · une écoute` }) },
          { icon: BookOpen, skill: "reading" as const, min: 18, what: t({ en: `${MOCK_MCQ_SIZE} questions, easy → hard`, fr: `${MOCK_MCQ_SIZE} questions, du facile au difficile` }) },
        ]
      : []),
    { icon: PenLine, skill: "writing" as const, min: times.writing, what: exam === "TEF_CANADA" ? t({ en: "Section B · argued letter", fr: "Section B · lettre argumentée" }) : t({ en: "Task 3 · opinion text", fr: "Tâche 3 · texte d’opinion" }) },
    { icon: Mic, skill: "speaking" as const, min: times.speaking, what: exam === "TEF_CANADA" ? t({ en: "Section B · convince the boss", fr: "Section B · convaincre le boss" }) : t({ en: "Task 3 · defend your view", fr: "Tâche 3 · défendre votre avis" }) },
  ];
  const total = Math.round(sections.reduce((a, s) => a + s.min, 0));

  async function start() {
    setBusy(true);
    try {
      const m = await data.createMock({ exam, kind, missionId });
      router.push(`/app/mock/${m.id}`);
    } catch (e) {
      setBusy(false);
      if ((e as Error).message === "ENTITLEMENT_REQUIRED") setPaywall(true);
    }
  }

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Train", fr: "Pratique" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-maple/35 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
              <Trophy size={14} /> Boss Mocks
            </div>
            <h1 className="mt-3 text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              {t({ en: "The full exam, before the exam.", fr: "L’examen complet, avant l’examen." })} <span className="font-display font-normal italic text-gold">{t({ en: `Meet ${boss.name}.`, fr: `Voici ${boss.name}.` })}</span>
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

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
          <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "Exam format", fr: "Format d’examen" })}</div>
          <div className="grid grid-cols-2 gap-2">
            {(["TEF_CANADA", "TCF_CANADA"] as Exam[]).map((e) => (
              <button key={e} onClick={() => setExam(e)} aria-pressed={exam === e} className={cn("rounded-2xl border-2 px-4 py-3 text-left font-semibold transition", exam === e ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/25")}>
                {e === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
          <div className="mb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "Length", fr: "Durée" })}</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["full", t({ en: "Full mock", fr: "Examen complet" }), t({ en: "All 4 skills", fr: "Les 4 compétences" })],
                ["output", t({ en: "Output-only", fr: "Production seule" }), t({ en: "Writing + speaking", fr: "Écrit + oral" })],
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
            <motion.li key={s.skill} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="relative rounded-2xl bg-light/70 p-4">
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
            ? t({ en: "Preview length: listening and reading sections use 12 questions with proportional time while the item bank grows to full exam length. Writing and speaking use the real task timing.", fr: "Durée d’aperçu : l’écoute et la lecture comptent 12 questions avec un temps proportionnel, le temps que la banque atteigne la longueur réelle. L’écrit et l’oral suivent le minutage réel." })
            : t({ en: "The mini mock covers the two scored production tasks with real timing.", fr: "Le mini examen couvre les deux tâches de production notées, avec le minutage réel." })}
        </p>
      </section>

      <motion.button onClick={start} disabled={busy} whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} className="ring-conic flex h-16 w-full items-center justify-center gap-3 rounded-[22px] bg-gradient-to-r from-maple to-maple-400 text-[17px] font-semibold text-white shadow-[0_20px_50px_-20px_rgba(200,16,46,0.9)] disabled:opacity-60">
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
                  <span className="text-slate-ink"> · {m.kind === "full" ? t({ en: "full", fr: "complet" }) : t({ en: "output-only", fr: "production" })}</span>
                  <span className="block text-[12px] text-slate-ink">
                    {m.finished_at
                      ? m.sections.map((s) => `${SKILL_LABEL[s.skill].code} ${s.nclc?.toFixed(1) ?? "—"}`).join(" · ")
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
