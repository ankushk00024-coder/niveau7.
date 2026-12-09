"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, Loader2, Play, Terminal, XCircle } from "lucide-react";
import { PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import type { EvalReport, GoldSample } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function EvalsPage() {
  const [report, setReport] = useState<EvalReport | null>(null);
  const [samples, setSamples] = useState<GoldSample[]>([]);
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    const [r, s] = await Promise.all([data.runEvals("writing"), data.listGoldSamples()]);
    setReport(r);
    setSamples(s);
    setRunning(false);
  }
  useEffect(() => {
    run();
  }, []);

  const pts = samples.filter((s) => s.marks.length && s.ai_overall != null).map((s) => ({ id: s.id, ai: s.ai_overall!, human: s.adjudicated_nclc ?? s.marks.reduce((a, m) => a + m.overall_nclc, 0) / s.marks.length }));

  return (
    <div>
      <PageHead
        title="Evals · writing"
        sub="Scorer vs examiner marks on the gold set (PRD §12). A candidate prompt or calibrator is blocked if any gate fails."
        right={
          <button onClick={run} disabled={running} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-medium text-white hover:bg-navy-700 disabled:opacity-60">
            {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} Run evals
          </button>
        }
      />

      {report?.beta_label && (
        <div className="mb-5 rounded-2xl bg-gold/15 px-5 py-3.5 text-[13.5px] text-navy">
          <strong>Beta.</strong> Only {report.n} marked samples (target 150). Metrics are shown for transparency but are not yet statistically meaningful — learner scores stay labelled “Beta estimate”.
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
        {(report?.gates ?? Array.from({ length: 5 }).map(() => null)).map((g, i) =>
          g ? (
            <motion.div key={g.name} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className={cn("rounded-2xl border bg-white p-5", g.pass === false ? "border-maple/30" : g.pass ? "border-mint/40" : "border-navy/[0.06]")}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-[12.5px] font-medium text-slate-ink">{g.name}</span>
                {g.pass === null ? <CircleDashed size={18} className="shrink-0 text-slate-ink" /> : g.pass ? <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> : <XCircle size={18} className="shrink-0 text-maple" />}
              </div>
              <div className="mt-2 font-mono text-[1.8rem] font-semibold text-navy">{g.name.startsWith("Within") || g.name.startsWith("Re-score") ? `${Math.round(g.value * 100)}%` : g.value.toFixed(2)}</div>
              <div className="text-[12px] text-slate-ink">
                target {g.threshold}
                {g.pass === null && " · not enough data"}
              </div>
            </motion.div>
          ) : (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />
          ),
        )}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <section className="rounded-2xl border border-navy/[0.06] bg-white p-5">
          <h2 className="text-[14px] font-semibold text-navy">AI vs examiner (n = {pts.length})</h2>
          <svg viewBox="0 0 320 240" className="mt-3 w-full">
            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
              const x = 30 + ((n - 3) / 7) * 280;
              const y = 220 - ((n - 3) / 7) * 200;
              return (
                <g key={n}>
                  <line x1={x} y1={20} x2={x} y2={220} stroke="rgba(20,33,61,0.06)" />
                  <line x1={30} y1={y} x2={310} y2={y} stroke="rgba(20,33,61,0.06)" />
                  <text x={x} y={234} fontSize="9" textAnchor="middle" fill="#5b6782" fontFamily="monospace">
                    {n}
                  </text>
                  <text x={20} y={y + 3} fontSize="9" textAnchor="end" fill="#5b6782" fontFamily="monospace">
                    {n}
                  </text>
                </g>
              );
            })}
            <polygon points={[[3, 4], [9, 10], [10, 10], [10, 9], [4, 3], [3, 3]].map(([x, y]) => `${30 + ((x - 3) / 7) * 280},${220 - ((y - 3) / 7) * 200}`).join(" ")} fill="rgba(52,211,153,0.10)" />
            <line x1={30} y1={220} x2={310} y2={20} stroke="#34d399" strokeDasharray="4 4" />
            {pts.map((p, i) => (
              <motion.circle
                key={p.id}
                cx={30 + ((Math.min(10, Math.max(3, p.human)) - 3) / 7) * 280}
                cy={220 - ((Math.min(10, Math.max(3, p.ai)) - 3) / 7) * 200}
                r={5}
                fill={Math.abs(p.ai - p.human) <= 1 ? "#2a6f97" : "#ff4458"}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2 + i * 0.05 }}
              >
                <title>{`${p.id}: AI ${p.ai.toFixed(1)} / examiner ${p.human.toFixed(1)}`}</title>
              </motion.circle>
            ))}
          </svg>
          <div className="mt-1 flex justify-between text-[11.5px] text-slate-ink">
            <span>x: examiner · y: AI</span>
            <span>green band = within ±1</span>
          </div>
        </section>
        <section className="space-y-4">
          <div className="rounded-2xl border border-navy/[0.06] bg-white p-5">
            <h2 className="text-[14px] font-semibold text-navy">Bias by first language</h2>
            <p className="text-[12px] text-slate-ink">Mean AI − examiner. Gate applies to groups with n ≥ 20.</p>
            <div className="mt-4 space-y-2.5">
              {report?.bias_by_l1.map((b) => (
                <div key={b.l1} className="grid grid-cols-[2.5rem_1fr_4.5rem] items-center gap-3 text-[12.5px]">
                  <span className="font-mono uppercase text-navy">{b.l1}</span>
                  <div className="relative h-2.5 rounded-full bg-navy/[0.05]">
                    <div className="absolute inset-y-[-3px] left-1/2 w-px bg-navy/20" />
                    <motion.div
                      className={cn("absolute inset-y-0 rounded-full", Math.abs(b.bias) <= 0.3 ? "bg-teal" : "bg-maple")}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(50, Math.abs(b.bias) * 25)}%` }}
                      style={b.bias >= 0 ? { left: "50%" } : { right: "50%" }}
                    />
                  </div>
                  <span className="text-right font-mono text-slate-ink">
                    {b.bias > 0 ? "+" : ""}
                    {b.bias.toFixed(2)} <span className="opacity-60">n{b.n}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-ink-900 p-5 font-mono text-[12.5px] text-white/80">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-white/60">
              <Terminal size={13} /> CLI
            </div>
            <div className="mt-2">
              <span className="text-mint">$</span> pnpm -F web evals --suite writing
            </div>
            <div className="mt-1 text-white/60">Runs the scorer over the gold set, prints these gates and exits non-zero if one fails (enforced once n ≥ 30, or with --strict).</div>
          </div>
        </section>
      </div>
    </div>
  );
}
