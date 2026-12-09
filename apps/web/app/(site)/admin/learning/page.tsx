"use client";

import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { btnGhost, Card, CardHead, Empty, ErrorBox, RangePicker, Skeleton, Stat, useRange } from "@/components/admin/control/ui";
import { BarList, CHART, LineChart } from "@/components/admin/control/charts";
import { fmtHours, fmtNum, pct } from "@/lib/admin/format";
import { moduleName } from "@/lib/admin/activity";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import type { AdminLearning } from "@/lib/admin/types";

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Toronto";

export default function LearningPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Learning />
    </RequirePerm>
  );
}

function Learning() {
  const { can } = useAdmin();
  const [range, setRange] = useRange("30d");
  const [l, setL] = useState<AdminLearning | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    setL(null);
    data.admin.learning(range.from, range.to, tz()).then(setL).catch((e: Error) => setErr(e.message));
  }, [range.from, range.to]);
  useEffect(() => load(), [load]);

  const exportCsv = () => {
    if (!l) return;
    // aggregate only — no names, e-mails or ids
    const daily = toCsv(l.series.map((d) => ({ day: d.day, learners: d.learners, minutes: d.minutes, sessions: d.sessions, completions: d.completions, exams: d.exams, avg_exam_score: d.avg_score })));
    downloadCsv(`parle7-learning-daily-${l.from}-${l.to}.csv`, daily);
    const mods = toCsv(l.modules.map((m) => ({ module: moduleName(m.module), hours: (m.seconds / 3600).toFixed(2), learners: m.learners, sessions: m.sessions, completions: m.completions, avg_score: m.avg_score })));
    downloadCsv(`parle7-learning-modules-${l.from}-${l.to}.csv`, mods);
  };

  const sorted = l ? [...l.modules].filter((m) => !["home", "plan", "profile", "notifications", "premium", "other", "tools", "streak", "results", "squad"].includes(m.module)) : [];
  const byCompletion = [...sorted].sort((a, b) => b.completions - a.completions);

  return (
    <div className="space-y-6" data-testid="admin-learning">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Learning analytics</h1>
          <p className="mt-1 text-[14px] text-slate-ink">How much French people practise, where, and whether they come back.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RangePicker value={range} onChange={setRange} />
          {can("analytics.export") && (
            <button type="button" onClick={exportCsv} disabled={!l} className={btnGhost} data-testid="export-csv">
              <Download size={15} /> Export CSV
            </button>
          )}
        </div>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {!l && !err ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : l ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <Stat label="Hours learned" value={fmtHours(l.totals.seconds)} sub={`${fmtNum(l.totals.sessions)} sessions`} />
            <Stat label="Learners" value={fmtNum(l.totals.learners)} sub={`Avg ${l.totals.learners ? fmtHours(l.totals.seconds / l.totals.learners) : "—"} each`} tone="mint" />
            <Stat label="Daily / weekly / monthly" value={`${l.totals.dau} / ${l.totals.wau} / ${l.totals.mau}`} sub="Active learners now" tone="gold" />
            <Stat label="Streaks" value={l.streaks ? `${l.streaks.with_streak}` : "—"} sub={l.streaks ? `on a 2+ day streak · best ${l.streaks.best} days` : undefined} tone="maple" />
          </div>
          <Card>
            <CardHead title="Activity over time" sub={`${l.from} to ${l.to}`} />
            <div className="p-5">
              <LineChart data={l.series} series={[{ key: "learners", label: "Active learners", color: CHART.teal }, { key: "sessions", label: "Sessions", color: CHART.blue }, { key: "completions", label: "Completed exercises", color: CHART.gold }]} />
            </div>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHead title="Most popular modules" sub="By time spent" />
              <div className="p-5">
                <BarList testId="modules-by-time" rows={sorted.map((m) => ({ label: moduleName(m.module), value: m.seconds, sub: `${m.learners} learners` }))} format={(v) => fmtHours(v)} />
              </div>
            </Card>
            <Card>
              <CardHead title="Most and least completed" sub="Finished exercises, exams and level tests" />
              <div className="p-5">
                <BarList rows={byCompletion.map((m) => ({ label: moduleName(m.module), value: m.completions, sub: m.avg_score != null ? `avg NCLC ${m.avg_score}` : undefined }))} color={CHART.teal} />
                {byCompletion.length > 1 && (
                  <p className="mt-4 text-[13px] text-slate-ink">
                    Least completed: <span className="font-semibold text-navy">{moduleName(byCompletion[byCompletion.length - 1].module)}</span>
                  </p>
                )}
              </div>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHead title="Retention by sign-up week" sub="Share of each week's new learners active in week 1, 2 and 4 after joining" />
              {l.cohorts.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[360px] text-left text-[13.5px]" data-testid="cohorts" data-keep-table>
                    <thead className="bg-light/60 text-[12.5px] text-slate-ink">
                      <tr><th className="px-5 py-2.5 font-semibold">Week of</th><th className="px-3 py-2.5 font-semibold">New</th><th className="px-3 py-2.5 font-semibold">Week 1</th><th className="px-3 py-2.5 font-semibold">Week 2</th><th className="px-3 py-2.5 font-semibold">Week 4</th></tr>
                    </thead>
                    <tbody className="divide-y divide-navy/[0.06]">
                      {l.cohorts.map((c) => (
                        <tr key={c.week}>
                          <td className="px-5 py-2.5 text-navy">{c.week}</td>
                          <td className="px-3 py-2.5 tabular-nums">{c.size}</td>
                          {[c.w1, c.w2, c.w4].map((v, i) => <td key={i} className="px-3 py-2.5 tabular-nums" style={{ background: `rgba(31,78,158,${c.size ? (v / c.size) * 0.35 : 0})` }}>{pct(v, c.size, 0)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="No sign-ups in the last 12 weeks" />
              )}
            </Card>
            <Card>
              <CardHead title="Learning streaks" sub="Consecutive days with activity" />
              <div className="p-5">
                {l.streaks ? (
                  <>
                    <BarList rows={Object.entries(l.streaks.buckets).map(([k, v]) => ({ label: k === "1" ? "0–1 day" : `${k} days`, value: v }))} color={CHART.red} format={(v) => `${v} learners`} />
                    <p className="mt-4 text-[13px] text-slate-ink">Average current streak {l.streaks.avg_current ?? 0} days · longest ever {l.streaks.best} days.</p>
                  </>
                ) : (
                  <Empty title="No streaks yet" />
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
