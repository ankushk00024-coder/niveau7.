"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, Ban, BellRing, CheckCircle2, CircleDashed, FileText, Gauge, Loader2, Play, Rocket } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { alertsFrom } from "@/lib/ops/alerts";
import type { LaunchItem, LoadTestResult, OpsAlert } from "@/lib/types";
import { cn } from "@/lib/cn";

const DOCS = [
  ["On-call runbook", "docs/ops/runbook.md"],
  ["Law 25 privacy impact assessment", "docs/privacy/pia-checklist.md"],
  ["Vendors & DPAs", "docs/privacy/vendors.md"],
  ["RLS & storage test plan", "docs/security/rls-test-plan.md"],
  ["Accessibility audit", "docs/a11y/audit.md"],
  ["Store listings & review notes", "docs/store/listing.md"],
  ["Load test (k6)", "apps/web/scripts/loadtest.k6.js"],
] as const;

export default function LaunchPage() {
  const [items, setItems] = useState<LaunchItem[] | null>(null);
  const [alerts, setAlerts] = useState<OpsAlert[]>([]);
  const [lt, setLt] = useState<LoadTestResult | null>(null);
  const [running, setRunning] = useState(false);
  const load = async () => {
    const [i, q, l] = await Promise.all([data.getLaunchChecklist(), data.listQueues(), data.getLastLoadTest()]);
    setItems(i);
    setAlerts(alertsFrom(q));
    setLt(l);
  };
  useEffect(() => {
    void load();
  }, []);
  const done = items?.filter((i) => i.status === "done").length ?? 0;

  return (
    <div>
      <PageHead title="Launch" sub="Appendix E launch checklist, live alerting and the scoring-pipeline load test. Items that need production accounts are marked blocked — honestly." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Checklist" value={items ? `${done}/${items.length}` : "—"} tone="mint" i={0} />
        <Kpi label="Blocked on accounts" value={items ? items.filter((i) => i.status === "blocked").length : "—"} hint="Supabase · Stripe/RevenueCat · PostHog" tone="maple" i={1} />
        <Kpi label="Open alerts" value={alerts.length} tone={alerts.length ? "gold" : "teal"} i={2} />
        <Kpi label="Load test p95" value={lt ? `${lt.p95_ms} ms` : "—"} hint={lt ? `${lt.ok}/${lt.n} ok` : "not run"} i={3} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="checklist">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy">
            <Rocket size={16} /> Appendix E — launch checklist
          </h3>
          {!items && <div className="h-64 animate-pulse rounded-xl bg-light" />}
          <ul className="space-y-2">
            {items?.map((it, i) => (
              <motion.li key={it.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3 rounded-2xl bg-light/50 px-4 py-3">
                {it.status === "done" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-mint" /> : it.status === "blocked" ? <Ban size={18} className="mt-0.5 shrink-0 text-maple" /> : <CircleDashed size={18} className="mt-0.5 shrink-0 text-gold" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-medium text-navy">{it.label}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase", it.status === "done" ? "bg-mint/15 text-emerald-800" : it.status === "blocked" ? "bg-maple/[0.06] text-[#b00f17]" : "bg-gold/20 text-[#7a5300]")} data-testid={`status-${it.key}`}>
                      {it.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-slate-ink">{it.evidence}</p>
                </div>
                {it.href && (
                  <Link href={it.href} className="self-center text-slate-ink hover:text-navy" aria-label={`open ${it.key}`}>
                    <ArrowUpRight size={15} />
                  </Link>
                )}
              </motion.li>
            ))}
          </ul>
        </section>

        <div className="space-y-5">
          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="alerts">
            <h3 className="mb-2 flex items-center gap-2 font-semibold text-navy">
              <BellRing size={16} /> Alerts
            </h3>
            <p className="mb-3 text-[12px] text-slate-ink">DLQ depth &gt; 0, oldest job &gt; 5 min (critical &gt; 15 min), failure rate &gt; 5%. The same rules page on-call in production.</p>
            {alerts.length === 0 ? (
              <p className="rounded-xl bg-mint/10 px-4 py-3 text-[13px] text-emerald-800">All quiet.</p>
            ) : (
              <ul className="space-y-2">
                {alerts.map((a) => (
                  <li key={a.id} className={cn("rounded-xl px-3.5 py-2.5 text-[13px]", a.severity === "critical" ? "bg-maple/[0.06] text-[#b00f17]" : "bg-gold/15 text-[#7a5300]")}>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle size={14} /> {a.title}
                    </div>
                    <div className="text-[12px]">{a.detail}</div>
                    {a.queue && (
                      <Link href="/admin/queues" className="text-[12px] font-medium underline">
                        Open queues
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="loadtest">
            <h3 className="mb-2 flex items-center gap-2 font-semibold text-navy">
              <Gauge size={16} /> Load test · 100 concurrent submissions
            </h3>
            <p className="mb-3 text-[12px] text-slate-ink">Runs the preview scoring pipeline (queue hop → 3 graders in parallel → judge → calibrator → coach) 100× at once in this browser. Production uses k6 against /api/attempts.</p>
            <button
              onClick={async () => {
                setRunning(true);
                setLt(await data.runLoadTest(100));
                setRunning(false);
                void load();
              }}
              disabled={running}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-50"
              data-testid="run-loadtest"
            >
              {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} {running ? "Running…" : "Run load test"}
            </button>
            <AnimatePresence>
              {lt && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 grid grid-cols-3 gap-2 text-center" data-testid="loadtest-result">
                  {[
                    ["ok", `${lt.ok}/${lt.n}`],
                    ["p50", `${lt.p50_ms} ms`],
                    ["p95", `${lt.p95_ms} ms`],
                    ["max", `${lt.max_ms} ms`],
                    ["wall", `${(lt.wall_ms / 1000).toFixed(2)} s`],
                    ["throughput", `${lt.throughput_per_s}/s`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-light/70 px-2 py-2">
                      <div className="text-[10.5px] uppercase tracking-wider text-slate-ink">{k}</div>
                      <div className="font-mono text-[13.5px] font-semibold text-navy">{v}</div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <h3 className="mb-2 flex items-center gap-2 font-semibold text-navy">
              <FileText size={16} /> Launch documents
            </h3>
            <ul className="space-y-1.5 text-[13px]">
              {DOCS.map(([l, p]) => (
                <li key={p} className="flex justify-between gap-3">
                  <span className="text-navy">{l}</span>
                  <span className="truncate font-mono text-[11.5px] text-slate-ink">{p}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2 text-[12.5px]">
              {[
                ["/status", "Status page"],
                ["/privacy", "Privacy"],
                ["/terms", "Terms"],
                ["/ai-disclosure", "AI disclosure"],
              ].map(([h, l]) => (
                <Link key={h} href={h} className="rounded-full bg-light px-3 py-1 text-navy hover:bg-mist">
                  {l}
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
