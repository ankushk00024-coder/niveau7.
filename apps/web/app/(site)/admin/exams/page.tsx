"use client";

import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Card, CardHead, Empty, ErrorBox, RangePicker, Skeleton, Stat, useRange } from "@/components/admin/control/ui";
import { BarList, CHART, LineChart } from "@/components/admin/control/charts";
import { fmtHours, fmtNum } from "@/lib/admin/format";
import { moduleName } from "@/lib/admin/activity";
import type { AdminExams } from "@/lib/admin/types";

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Toronto";
const EXAM: Record<string, string> = { TEF_CANADA: "TEF Canada", TCF_CANADA: "TCF Canada" };

export default function ExamsPage() {
  return (
    <RequirePerm perm="analytics.view">
      <Exams />
    </RequirePerm>
  );
}

function Exams() {
  const [range, setRange] = useRange("90d");
  const [x, setX] = useState<AdminExams | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    setX(null);
    data.admin.exams(range.from, range.to, tz()).then(setX).catch((e: Error) => setErr(e.message));
  }, [range.from, range.to]);
  useEffect(() => load(), [load]);
  const goalRows = (x?.goals ?? []).reduce<Record<string, number>>((acc, g) => ({ ...acc, [g.exam ? EXAM[g.exam] ?? g.exam : "Not chosen"]: (acc[g.exam ? EXAM[g.exam] ?? g.exam : "Not chosen"] ?? 0) + g.n }), {});
  return (
    <div className="space-y-6" data-testid="admin-exams">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Examinations</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Exam goals, practice exams and level tests. Scores only, never exam content.</p>
        </div>
        <RangePicker value={range} onChange={setRange} />
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {!x && !err ? (
        <Skeleton className="h-80" />
      ) : x ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <Stat label="Exam attempts" value={fmtNum(x.totals.attempts)} sub={`${x.totals.learners} learners`} />
            <Stat label="Average score" value={x.totals.avg != null ? `NCLC ${x.totals.avg}` : "—"} tone="gold" />
            <Stat label="Exam preparation" value={fmtHours(x.prep_seconds)} sub="Practice exams, level tests, beat your score" tone="mint" />
            <Stat label="Learners with an exam goal" value={fmtNum(x.goals.filter((g) => g.exam).reduce((a, g) => a + g.n, 0))} sub={`${x.exam_months.reduce((a, m) => a + m.n, 0)} chose an exam month`} tone="navy" />
          </div>
          <Card>
            <CardHead title="Exam participation" sub={`${x.from} to ${x.to}`} />
            <div className="p-5">
              <LineChart data={x.series} series={[{ key: "attempts", label: "Attempts", color: CHART.blue }, { key: "learners", label: "Learners", color: CHART.teal }]} />
            </div>
          </Card>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHead title="Chosen exam" />
              <div className="p-5">
                <BarList rows={Object.entries(goalRows).map(([label, value]) => ({ label, value }))} format={(v) => `${v} learners`} />
              </div>
            </Card>
            <Card>
              <CardHead title="Exam months" sub="When learners plan to sit the exam" />
              <div className="p-5">
                <BarList rows={x.exam_months.map((m) => ({ label: new Date(`${m.month}-01T12:00:00`).toLocaleDateString("en-CA", { month: "long", year: "numeric" }), value: m.n }))} color={CHART.gold} format={(v) => `${v} learners`} empty="No exam months set yet." />
              </div>
            </Card>
            <Card>
              <CardHead title="By module and skill" />
              {x.by_module.length ? (
                <ul className="divide-y divide-navy/[0.06] text-[13.5px]">
                  {x.by_module.map((m, i) => (
                    <li key={i} className="flex justify-between gap-2 px-5 py-2.5">
                      <span className="text-navy">{moduleName(m.module)}{m.skill ? ` · ${m.skill}` : ""}</span>
                      <span className="tabular-nums text-slate-ink">{m.n}× · avg {m.avg ?? "—"} · best {m.best ?? "—"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No exam attempts in this period" />
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
