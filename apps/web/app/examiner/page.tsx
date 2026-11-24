"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock, Keyboard } from "lucide-react";
import { data } from "@/lib/data";
import { blueprintById } from "@/lib/blueprints";
import type { GoldSample } from "@/lib/types";

export default function ExaminerQueue() {
  const me = data.currentExaminerId();
  const [samples, setSamples] = useState<GoldSample[] | null>(null);
  useEffect(() => {
    data.listGoldSamples({ assignedTo: me }).then(setSamples);
  }, [me]);

  const todo = samples?.filter((s) => !s.marks.some((m) => m.examiner_id === me)) ?? [];
  const done = samples?.filter((s) => s.marks.some((m) => m.examiner_id === me)) ?? [];
  const myMarks = done.flatMap((s) => s.marks.filter((m) => m.examiner_id === me));
  const avg = myMarks.length ? Math.round(myMarks.reduce((a, m) => a + m.seconds_spent, 0) / myMarks.length) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <section className="grain relative isolate overflow-hidden rounded-[26px] bg-ink-900 p-7 text-white">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-teal/40 blur-3xl" />
          <div className="relative">
            <h1 className="text-[2rem] font-semibold tracking-[-0.03em]">
              Blind marking · <span className="font-display font-normal italic text-gold">gold set</span>
            </h1>
            <p className="mt-2 max-w-lg text-[14.5px] leading-relaxed text-white/65">
              Mark each sample against the rubric anchors. You never see the AI score or the writer’s first language. A second examiner marks independently; gaps over one level go to adjudication.
            </p>
            {todo[0] && (
              <Link href={`/examiner/${todo[0].id}`} className="ring-conic mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-ink-900 transition hover:scale-[1.02]">
                Start marking ({todo.length}) <ArrowRight size={16} />
              </Link>
            )}
          </div>
        </section>
        <section className="grid grid-cols-2 gap-3">
          <Stat label="To mark" value={samples ? String(todo.length) : "—"} />
          <Stat label="Marked by you" value={samples ? String(done.length) : "—"} />
          <Stat label="Avg time / sample" value={avg != null ? `${Math.floor(avg / 60)}:${String(avg % 60).padStart(2, "0")}` : "—"} hint="target ≤ 3:00" />
          <div className="rounded-2xl border border-navy/[0.07] bg-white p-4">
            <div className="flex items-center gap-1.5 text-[12px] text-slate-ink">
              <Keyboard size={14} /> Shortcuts
            </div>
            <div className="mt-2 space-y-1 font-mono text-[11.5px] text-navy">
              <div>↑ ↓ criterion</div>
              <div>1–9, 0=10 level</div>
              <div>⌘/Ctrl ↵ submit</div>
            </div>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-navy">Your queue</h2>
        {!samples && <div className="h-32 animate-pulse rounded-2xl bg-white" />}
        {samples && todo.length === 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-mint/30 bg-mint/[0.08] px-5 py-6 text-[14.5px] text-navy">
            <CheckCircle2 className="text-emerald-600" /> All caught up. New samples appear here when an admin assigns them.
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {todo.map((s, i) => (
            <SampleCard key={s.id} s={s} i={i} />
          ))}
        </div>
      </section>

      {done.length > 0 && (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-navy">Marked</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {done.map((s, i) => (
              <SampleCard key={s.id} s={s} i={i} done mark={s.marks.find((m) => m.examiner_id === me)!.overall_nclc} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SampleCard({ s, i, done, mark }: { s: GoldSample; i: number; done?: boolean; mark?: number }) {
  const bp = blueprintById(s.blueprint_id);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ y: -3 }}>
      <Link href={`/examiner/${s.id}`} className="block rounded-2xl border border-navy/[0.07] bg-white p-4 transition hover:border-navy/20">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase text-slate-ink">{bp?.name ?? s.blueprint_id}</span>
          {done ? <span className="rounded-full bg-mint/15 px-2 py-0.5 font-mono text-[12px] font-semibold text-emerald-700">{mark}</span> : <Clock size={14} className="text-slate-ink" />}
        </div>
        <p className="mt-2 line-clamp-3 font-display text-[1.02rem] leading-snug text-navy/80">{s.text}</p>
        <div className="mt-2 font-mono text-[10.5px] text-slate-ink">#{s.id}</div>
      </Link>
    </motion.div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-navy/[0.07] bg-white p-4">
      <div className="text-[12px] text-slate-ink">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-navy">{value}</div>
      {hint && <div className="text-[11px] text-slate-ink">{hint}</div>}
    </div>
  );
}
