"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BellRing } from "lucide-react";
import { Kpi, PageHead, Sparkline } from "@/components/admin/bits";
import { alertsFrom } from "@/lib/ops/alerts";
import { data } from "@/lib/data";
import type { AgentRun, QueueStat } from "@/lib/types";

export default function AdminOverview() {
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [queues, setQueues] = useState<QueueStat[]>([]);
  useEffect(() => {
    data.listAgentRuns({}).then(setRuns);
    data.listQueues().then(setQueues);
  }, []);

  const stats = useMemo(() => {
    if (!runs.length) return null;
    const cost = runs.reduce((a, r) => a + r.cost_cents, 0);
    const lat = runs.map((r) => r.latency_ms).sort((a, b) => a - b);
    const bad = runs.filter((r) => !["ok", "retried", "fallback"].includes(r.status)).length;
    const byAgent = new Map<string, { n: number; cost: number }>();
    for (const r of runs) {
      const v = byAgent.get(r.agent) ?? { n: 0, cost: 0 };
      byAgent.set(r.agent, { n: v.n + 1, cost: v.cost + r.cost_cents });
    }
    const oldest = Math.min(...runs.map((r) => +new Date(r.created_at)));
    const span = Date.now() - oldest;
    const buckets = Array.from({ length: 24 }, () => 0);
    for (const r of runs) {
      const idx = Math.min(23, Math.floor(((+new Date(r.created_at) - oldest) / span) * 24));
      buckets[idx]++;
    }
    return {
      cost,
      p50: lat[Math.floor(lat.length / 2)],
      p95: lat[Math.floor(lat.length * 0.95)],
      errRate: bad / runs.length,
      byAgent: [...byAgent.entries()].sort((a, b) => b[1].cost - a[1].cost),
      buckets,
    };
  }, [runs]);

  const depth = queues.reduce((a, q) => a + q.depth, 0);
  const dlq = queues.reduce((a, q) => a + q.dlq_depth, 0);

  return (
    <div>
      <PageHead title="AI &amp; jobs" sub="Model Gateway and job health. Preview data until agent runs are recorded in the database." />
      {alertsFrom(queues).length > 0 && (
        <Link href="/admin/launch" className="mb-4 flex items-center gap-3 rounded-2xl bg-gold/15 px-4 py-3 text-[13.5px] text-[#7a5300] ring-1 ring-gold/30 transition hover:ring-gold/60" data-testid="alert-banner">
          <BellRing size={16} className="shrink-0" />
          <span className="flex-1">
            <b>{alertsFrom(queues).length} alert{alertsFrom(queues).length > 1 ? "s" : ""}</b> — {alertsFrom(queues)[0].title}
          </span>
          <span className="text-[12px] font-semibold underline">View</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <Kpi i={0} label="AI calls" value={runs.length || "—"} hint="logged in agent_runs" />
        <Kpi i={1} tone="gold" label="AI cost" value={stats ? `$${(stats.cost / 100).toFixed(2)}` : "—"} hint="sum of cost_cents" />
        <Kpi i={2} tone="teal" label="Latency p50" value={stats ? `${(stats.p50 / 1000).toFixed(1)}s` : "—"} hint={stats ? `p95 ${(stats.p95 / 1000).toFixed(1)}s` : undefined} />
        <Kpi i={3} tone={stats && stats.errRate > 0.05 ? "maple" : "mint"} label="Failure rate" value={stats ? `${(stats.errRate * 100).toFixed(1)}%` : "—"} hint="timeout · invalid · error · budget" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-navy/[0.06] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-navy">Cost by agent</h2>
            <Link href="/admin/agent-runs" className="inline-flex items-center gap-1 text-[13px] text-teal hover:underline">
              All runs <ArrowRight size={13} />
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {stats?.byAgent.map(([agent, v]) => {
              const max = stats.byAgent[0][1].cost;
              return (
                <div key={agent} className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-3 text-[13px] sm:grid-cols-[8.5rem_1fr_4.5rem]">
                  <span className="truncate font-mono text-navy">{agent}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-navy/[0.05]">
                    <div className="h-full rounded-full bg-teal" style={{ width: `${(v.cost / max) * 100}%` }} />
                  </div>
                  <span className="text-right font-mono tabular-nums text-slate-ink">${(v.cost / 100).toFixed(2)}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="rounded-2xl border border-navy/[0.06] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-navy">Queues</h2>
            <Link href="/admin/queues" className="inline-flex items-center gap-1 text-[13px] text-teal hover:underline">
              Manage <ArrowRight size={13} />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-light p-4">
              <div className="text-[12px] text-slate-ink">Waiting</div>
              <div className="font-mono text-2xl font-semibold text-navy">{depth}</div>
            </div>
            <div className={`rounded-xl p-4 ${dlq ? "bg-maple/[0.07]" : "bg-light"}`}>
              <div className="text-[12px] text-slate-ink">Dead-letter</div>
              <div className={`font-mono text-2xl font-semibold ${dlq ? "text-maple" : "text-navy"}`}>{dlq}</div>
            </div>
          </div>
          <div className="mt-5">
            <div className="text-[12px] text-slate-ink">Calls over time</div>
            {stats && <Sparkline values={stats.buckets} className="mt-2 h-14 w-full" />}
          </div>
        </section>
      </div>
    </div>
  );
}
