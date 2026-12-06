"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Ear, GraduationCap, Loader2, Mic, PenLine, Play, Sparkles, Target, Trophy, Wrench } from "lucide-react";
import { data } from "@/lib/data";
import { FULL_MCQ, MOCK_LEVELS, mockLevelId, taskOf } from "@/lib/mock/full";
import { MOCK_MCQ_SIZE } from "@/lib/mcq/engine";
import { useI18n } from "@/lib/i18n";
import { PERSONAS } from "@/lib/speaking/content";
import { ExaminerAvatar } from "@/components/speaking/Avatar";
import { SetRunner } from "@/components/mcq/SetRunner";
import { ReadinessCard } from "@/components/readiness/ReadinessCard";
import { SKILL_LABEL } from "@/lib/goals";
import type { McqSet, Mock, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

const ICON: Record<Skill, typeof Ear> = { listening: Ear, reading: BookOpen, writing: PenLine, speaking: Mic };

export default function MockRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [mock, setMock] = useState<Mock | null | undefined>(undefined);
  const [set, setSet] = useState<McqSet | null>(null);
  const [justDone, setJustDone] = useState<Skill | null>(null);
  const [busy, setBusy] = useState(false);
  const tracked = useRef(false);

  const load = useCallback(async () => {
    const m = await data.getMock(id);
    setMock(m);
    if (m && !m.finished_at) {
      const s = m.sections[m.current];
      if (s && s.status === "active" && (s.skill === "listening" || s.skill === "reading") && s.ref_id) {
        const st = await data.getMcqSet(s.ref_id);
        setSet(st && !st.finished_at ? st : null);
      } else setSet(null);
    }
    if (m?.finished_at && m.result && !tracked.current) {
      tracked.current = true;
      try {
        if (!sessionStorage.getItem(`n7.mockTracked.${m.id}`)) {
          sessionStorage.setItem(`n7.mockTracked.${m.id}`, "1");
          data.track({ name: "mock_completed", props: { exam: m.exam, readiness: m.result.readiness } });
        }
      } catch {}
    }
    return m;
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // waiting for writing/speaking scores → poll
  const scoring = !!mock && !mock.finished_at && mock.current >= mock.sections.length;
  useEffect(() => {
    if (!scoring) return;
    const iv = setInterval(() => void load(), 1500);
    return () => clearInterval(iv);
  }, [scoring, load]);

  async function startSection() {
    if (!mock) return;
    setBusy(true);
    setJustDone(null);
    const idx = mock.current;
    const m = await data.startMockSection(mock.id, idx);
    const s = m.sections[idx];
    // writing/speaking tasks are served at the level chosen for this paper
    const lv = m.level != null ? `&level=${m.level}` : "";
    if (s.skill === "writing") return router.push(`/app/write/${s.blueprint_id}?mock=${m.id}${lv}`);
    if (s.skill === "speaking") return router.push(`/app/speak/${s.blueprint_id}?mock=${m.id}${lv}`);
    setMock(m);
    if (s.ref_id) setSet(await data.getMcqSet(s.ref_id));
    setBusy(false);
  }

  async function sectionFinished(s: McqSet) {
    setSet(null);
    setJustDone(s.skill);
    await load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (mock === undefined) return <div className="h-[560px] animate-pulse rounded-[28px] bg-white" />;
  if (mock === null)
    return (
      <div className="rounded-[24px] bg-white p-10 text-center text-navy">
        {t({ en: "This mock doesn’t exist.", fr: "Cet examen blanc n’existe pas." })}{" "}
        <Link href="/app/mock" className="text-teal hover:underline">
          Practice exams
        </Link>
      </div>
    );

  const boss = PERSONAS.find((p) => p.id === mock.persona_id) ?? PERSONAS[0];
  const cur = mock.sections[mock.current];
  const examName = mock.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada";
  const curTask = cur ? taskOf(mock.exam, cur.blueprint_id) : null;
  const levelInfo = mock.level != null ? MOCK_LEVELS.find((l) => l.id === mockLevelId(mock.level)) : null;
  const mcqCount = cur && (cur.skill === "listening" || cur.skill === "reading") ? (mock.kind === "full" ? FULL_MCQ[mock.exam][cur.skill].questions : MOCK_MCQ_SIZE) : 0;

  return (
    <div className="space-y-5">
      <Link href="/app/mock" className="hidden items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy lg:inline-flex">
        <ArrowLeft size={15} /> Practice exams
      </Link>

      {/* stepper */}
      <div className="flex flex-wrap items-center gap-3 rounded-[22px] bg-ink-900 px-4 py-3 text-white">
        <ExaminerAvatar persona={boss} state={set ? "listening" : "idle"} size={44} />
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold">
            {examName} · {mock.kind === "full" ? t({ en: "full mock", fr: "examen complet" }) : t({ en: "output-only mock", fr: "mini examen" })}
          </div>
          <div className="text-[11.5px] text-white/55">
            {levelInfo ? `${t({ en: "Level", fr: "Niveau" })} ${levelInfo.id} · ` : ""}
            {t({ en: `with ${boss.name}`, fr: `avec ${boss.name}` })}
          </div>
        </div>
        <ol className="ml-auto flex items-center gap-1.5" aria-label="sections">
          {mock.sections.map((s, i) => {
            const Icon = ICON[s.skill];
            const done = s.status === "done" || s.status === "submitted";
            const on = i === mock.current && !mock.finished_at;
            return (
              <li key={i} className="flex items-center gap-1.5">
                <motion.span animate={on ? { scale: [1, 1.08, 1] } : {}} transition={{ duration: 1.8, repeat: Infinity }} className={cn("grid h-9 w-9 place-items-center rounded-xl", done ? "bg-mint text-white" : on ? "bg-white text-ink-900" : "bg-white/10 text-white/60")} title={taskOf(mock.exam, s.blueprint_id) ? t(taskOf(mock.exam, s.blueprint_id)!) : t(SKILL_LABEL[s.skill])}>
                  {done ? <Check size={16} strokeWidth={3} /> : <Icon size={16} />}
                </motion.span>
                {i < mock.sections.length - 1 && <span className={cn("h-0.5 w-4 rounded-full", done ? "bg-mint" : "bg-white/15")} />}
              </li>
            );
          })}
        </ol>
      </div>

      {mock.finished_at && mock.result ? (
        <Debrief mock={mock} />
      ) : scoring ? (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid place-items-center rounded-[28px] border border-navy/[0.06] bg-white p-12 text-center">
          <Loader2 size={30} className="animate-spin text-teal" />
          <h2 className="mt-4 text-xl font-semibold text-navy">{t({ en: "All sections done. Scoring your writing and speaking…", fr: "Toutes les sections sont faites. Notation de l’écrit et de l’oral…" })}</h2>
          <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "Three graders, a judge and the calibrator — about a minute.", fr: "Trois correcteurs, un juge et le calibreur — environ une minute." })}</p>
        </motion.section>
      ) : set ? (
        <SetRunner initial={set} onFinished={sectionFinished} showEstimate={false} />
      ) : cur ? (
        <AnimatePresence mode="wait">
          <motion.section key={mock.current} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-7 text-white sm:p-10">
            <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                {justDone && (
                  <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mb-4 inline-flex items-center gap-2 rounded-full bg-mint/20 px-3 py-1 text-[12.5px] font-semibold text-mint">
                    <Check size={14} strokeWidth={3} /> {t({ en: `${SKILL_LABEL[justDone].en} section complete`, fr: `Section ${SKILL_LABEL[justDone].fr.toLowerCase()} terminée` })}
                  </motion.div>
                )}
                <div className="text-[11px] font-semibold text-gold">
                  {t({ en: `Section ${mock.current + 1} of ${mock.sections.length}`, fr: `Section ${mock.current + 1} sur ${mock.sections.length}` })}
                </div>
                <h1 className="mt-2 text-[2.2rem] font-semibold leading-[1.05] tracking-[-0.03em]">{t(SKILL_LABEL[cur.skill])}</h1>
                {curTask && <div className="mt-1 text-[15px] font-semibold text-white/85" data-testid="mock-task">{t(curTask)}</div>}
                <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65">
                  {mock.current === 0 && !justDone
                    ? t({ en: `${boss.name} doesn’t give hints. Each section is timed and starts when you press start — no pausing, no feedback until the debrief.`, fr: `${boss.name} ne donne pas d’indices. Chaque section est chronométrée et commence quand vous appuyez — pas de pause, pas de correction avant le bilan.` })
                    : cur.skill === "listening"
                      ? t({ en: "Each clip plays once. Read the question before you press play.", fr: "Chaque extrait passe une fois. Lisez la question avant d’appuyer." })
                      : cur.skill === "reading"
                        ? t({ en: "Questions go from easier to harder. Don’t get stuck — move on and come back to your pace.", fr: "Les questions vont du plus facile au plus difficile. Ne bloquez pas — avancez." })
                        : cur.skill === "writing"
                          ? t({ en: "Exam timing is on. Plan two minutes, write, and keep three to reread.", fr: "Le chrono d’examen est activé. Deux minutes de plan, la rédaction, trois minutes pour relire." })
                          : t({ en: `${boss.name} will push back. Hold your position with reasons and examples.`, fr: `${boss.name} va vous contredire. Tenez votre position avec des raisons et des exemples.` })}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button onClick={startSection} disabled={busy} className="ring-conic inline-flex h-14 items-center gap-2 rounded-2xl bg-white px-7 text-[16px] font-semibold text-ink-900 disabled:opacity-60">
                    {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={17} className="fill-current" />}
                    {cur.status === "active" ? t({ en: "Resume section", fr: "Reprendre la section" }) : t({ en: `Start · ${Math.round(cur.time_limit_sec / 60)} min`, fr: `Commencer · ${Math.round(cur.time_limit_sec / 60)} min` })}
                  </button>
                  {busy && mock.kind === "full" && cur.status === "todo" && (cur.skill === "listening" || cur.skill === "reading") && (
                    <p className="order-last w-full text-[13.5px] text-white/85" role="status" data-testid="mock-writing-questions">
                      {t({ en: "Writing new questions at your level… this takes up to a minute.", fr: "Rédaction de nouvelles questions à votre niveau… jusqu’à une minute." })}
                    </p>
                  )}
                  <span className="text-[12.5px] text-white/60">
                    {cur.skill === "listening" || cur.skill === "reading" ? t({ en: `${mcqCount} questions`, fr: `${mcqCount} questions` }) : levelInfo ? t({ en: `Task at level ${levelInfo.id}`, fr: `Sujet de niveau ${levelInfo.id}` }) : ""}
                  </span>
                </div>
              </div>
              <ExaminerAvatar persona={boss} state="idle" size={140} className="mx-auto" />
            </div>
          </motion.section>
        </AnimatePresence>
      ) : null}
    </div>
  );
}

function Debrief({ mock }: { mock: Mock }) {
  const { t } = useI18n();
  const r = mock.result!;
  const steps = [
    { icon: Sparkles, tone: "bg-gold/30 ring-gold/30", iconCls: "bg-gold text-ink-900", label: t({ en: "Your best moment", fr: "Votre meilleur moment" }), body: t(r.best) },
    { icon: Wrench, tone: "bg-maple/15 ring-maple/20", iconCls: "bg-maple text-white", label: t({ en: "One thing to fix", fr: "Une chose à corriger" }), body: t(r.fix) },
    { icon: Target, tone: "bg-teal/15 ring-teal/20", iconCls: "bg-teal text-white", label: t({ en: "Next step", fr: "Prochaine étape" }), body: t(r.next) },
  ];
  return (
    <div className="space-y-5">
      <section className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-7 text-white sm:p-10">
        {/* confetti burst */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {Array.from({ length: 18 }).map((_, i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-1/3 h-2 w-2 rounded-[2px]"
              style={{ background: ["#f6c453", "#ff4458", "#5fd4f4", "#34d399"][i % 4] }}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
              animate={{ x: Math.cos((i / 18) * Math.PI * 2) * (140 + (i % 3) * 50), y: Math.sin((i / 18) * Math.PI * 2) * (90 + (i % 4) * 30) + 60, opacity: 0, rotate: 260 }}
              transition={{ duration: 1.8, ease: "easeOut", delay: 0.2 }}
            />
          ))}
        </div>
        <div className="relative">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-gold">
            <Trophy size={14} /> {t({ en: "Mock complete", fr: "Examen blanc terminé" })}
          </div>
          <h1 className="mt-2 text-[2.3rem] font-semibold leading-[1.04] tracking-[-0.03em]">
            {t({ en: "You faced the boss.", fr: "Vous avez affronté le boss." })}{" "}
            {r.readiness != null && <span>{t({ en: `Readiness ${Math.round(r.readiness * 100)}%.`, fr: `Préparation ${Math.round(r.readiness * 100)} %.` })}</span>}
          </h1>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {mock.sections.map((s, i) => {
              const Icon = ICON[s.skill];
              return (
                <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.1 }} className={cn("rounded-2xl p-4 ring-1", s.skill === r.best.skill ? "bg-gold/15 ring-gold/40" : "bg-white/[0.06] ring-white/10")}>
                  <Icon size={16} className={s.skill === r.best.skill ? "text-gold" : "text-white/60"} />
                  <div className="mt-2 text-[12px] text-white/60">{t(SKILL_LABEL[s.skill])}</div>
                  {taskOf(mock.exam, s.blueprint_id) && <div className="mb-1 text-[11px] leading-snug text-white/50">{t(taskOf(mock.exam, s.blueprint_id)!).split(" · ")[0]}</div>}
                  <div className="font-display text-3xl leading-none">{s.nclc?.toFixed(1) ?? "—"}</div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.25 }} className={cn("rounded-[24px] p-5 ring-1", s.tone)}>
            <span className={cn("grid h-10 w-10 place-items-center rounded-xl", s.iconCls)}>
              <s.icon size={18} />
            </span>
            <div className="mt-3 text-[11.5px] font-semibold text-slate-ink">
              {i + 1}. {s.label}
            </div>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-navy">{s.body}</p>
            {i === 2 && (
              <Link href={r.next.href} className="mt-4 inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
                {t({ en: "Go", fr: "Y aller" })} <ArrowRight size={15} />
              </Link>
            )}
          </motion.div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ReadinessCard />
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
          <h3 className="font-semibold text-navy">{t({ en: "Section details", fr: "Détails des sections" })}</h3>
          <div className="mt-3 space-y-2">
            {mock.sections.filter((s) => s.ref_id).map((s, i) => (
              <Link key={i} href={s.skill === "listening" || s.skill === "reading" ? `/app/sets/${s.ref_id}?view=1` : `/app/attempts/${s.ref_id}`} className="flex items-center justify-between rounded-2xl bg-light/60 px-4 py-3 text-[13.5px] text-navy hover:bg-light">
                <span>
                  {t(SKILL_LABEL[s.skill])}
                  {taskOf(mock.exam, s.blueprint_id) && <span className="text-slate-ink"> · {t(taskOf(mock.exam, s.blueprint_id)!).split(" · ")[0]}</span>}
                </span>
                <span className="inline-flex items-center gap-1 text-teal">
                  {t({ en: "Review", fr: "Revoir" })} <ArrowRight size={14} />
                </span>
              </Link>
            ))}
          </div>
          {mock.sections.some((s) => (s.skill === "writing" || s.skill === "speaking") && s.ref_id) && (
            <Link href="/app/reviews" className="mt-3 flex items-center justify-between rounded-2xl bg-teal/10 px-4 py-3 text-[13.5px] font-medium text-navy ring-1 ring-teal/20 hover:ring-teal/40" data-testid="book-human-review">
              <span className="inline-flex items-center gap-2">
                <GraduationCap size={16} className="text-teal" /> {t({ en: "Get a certified examiner’s view", fr: "Obtenir l’avis d’un examinateur certifié" })}
              </span>
              <ArrowRight size={14} />
            </Link>
          )}
          <p className="mt-3 text-[12px] text-slate-ink">{t({ en: "Mock results count with a lower measurement SD — they move your estimates more than practice does.", fr: "Les résultats d’examen blanc comptent avec un écart de mesure plus faible — ils pèsent plus que la pratique." })}</p>
        </section>
      </div>
    </div>
  );
}
