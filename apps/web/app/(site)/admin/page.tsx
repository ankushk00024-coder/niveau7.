"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Card, CardHead, ErrorBox, RangePicker, Segmented, Skeleton, Stat, useRange, Badge } from "@/components/admin/control/ui";
import { NetRevenue } from "@/components/admin/control/NetRevenue";
import { BarList, CHART, Donut, LineChart } from "@/components/admin/control/charts";
import { fmtHours, fmtMoney, fmtNum, pct } from "@/lib/admin/format";
import { moduleName } from "@/lib/admin/activity";
import type { AdminNetRevenue, AdminOverview } from "@/lib/admin/types";

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Toronto";

/** Platform overview: users, revenue and learning for the chosen window. Everything comes from database records. */
export default function AdminOverviewPage() {
  const { me, can, error: meErr } = useAdmin();
  const router = useRouter();
  const [range, setRange] = useRange("30d");
  const [o, setO] = useState<AdminOverview | null>(null);
  const [net, setNet] = useState<AdminNetRevenue | null>(null);
  const [netErr, setNetErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [chart, setChart] = useState<"growth" | "active" | "revenue" | "learning">("growth");

  // staff without analytics land where they can work
  useEffect(() => {
    if (!me) return;
    if (!can("analytics.view")) router.replace(can("users.view") ? "/admin/users" : "/admin/ops");
  }, [me, can, router]);

  const load = useCallback(() => {
    setErr(null);
    data.admin.overview(range.from, range.to, tz()).then(setO).catch((e: Error) => setErr(e.message));
    setNetErr(null);
    data.admin.netRevenue(range.from, range.to, tz()).then(setNet).catch((e: Error) => (setNet(null), setNetErr(e.message)));
  }, [range.from, range.to]);
  useEffect(() => {
    if (me && can("analytics.view")) load();
  }, [me, can, load]);

  if (meErr) return <ErrorBox code={meErr} />;
  const cur = o?.revenue.currency ?? "cad";
  const live = o ? o.revenue.all_time > 0 || o.revenue.mrr > 0 : false;
  const money = (v: number, test: number) => (live || !test ? fmtMoney(v, cur) : `${fmtMoney(test, cur)}`);
  const netByDay = new Map((net?.series ?? []).map((p) => [p.day, p.net]));
  const conversion = o ? pct(o.revenue.ever_paid, o.users.total) : "—";

  return (
    <div className="space-y-6" data-testid="admin-overview">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">Overview</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Users, revenue and learning on Parlé 7. All figures come from live records.</p>
        </div>
        <RangePicker value={range} onChange={setRange} />
      </div>

      {err && <ErrorBox code={err} onRetry={load} />}
      {!o && !err ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : o ? (
        <>
          <section aria-label="Users" className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <Stat label="Registered users" value={fmtNum(o.users.total)} sub={`+${o.users.new_today} today · +${o.users.new_week} this week`} testId="kpi-users" />
            <Stat label="Active users" value={fmtNum(o.users.active_in_range)} sub={`DAU ${o.users.dau} · WAU ${o.users.wau} · MAU ${o.users.mau}`} tone="mint" />
            <Stat label="Premium" value={fmtNum(o.users.premium)} sub={`${o.users.paid} paying · ${o.users.complimentary} complimentary`} tone="gold" />
            <Stat label="Free" value={fmtNum(o.users.free)} sub={`${pct(o.users.free, o.users.total)} of users`} tone="slate" />
            <Stat label={`Revenue (${rangeLabel(range.key)})`} value={money(o.revenue.in_range, o.revenue.in_range_test)} sub={live ? `${fmtMoney(o.revenue.all_time, cur)} all time` : <TestNote />} tone="navy" testId="kpi-revenue" />
            <Stat label="MRR" value={live ? fmtMoney(o.revenue.mrr, cur) : fmtMoney(o.revenue.mrr_test, cur)} sub={live ? "active subscriptions" : <TestNote />} tone="navy" />
            <Stat label="Conversion" value={conversion} sub={`${o.revenue.ever_paid} ever paid · ${o.revenue.cancellations} ${o.revenue.cancellations === 1 ? "cancellation" : "cancellations"}`} tone="gold" />
            <Stat label="Suspended / deactivated" value={`${o.users.suspended} / ${o.users.deactivated}`} sub={`${o.users.deleted} deleted ${o.users.deleted === 1 ? "account" : "accounts"}`} tone="maple" />
          </section>

          {netErr ? <ErrorBox code={netErr} onRetry={load} /> : live && net && <NetRevenue net={net} period={rangeLabel(range.key)} currency={cur} />}

          <Card>
            <CardHead
              title="Trends"
              sub={`${o.from} to ${o.to} · ${o.tz}`}
              right={
                <Segmented
                  label="Chart"
                  value={chart}
                  onChange={setChart}
                  options={[
                    { value: "growth", label: "Registrations" },
                    { value: "active", label: "Active users" },
                    { value: "revenue", label: "Revenue" },
                    { value: "learning", label: "Learning" },
                  ]}
                />
              }
            />
            <div className="p-4 sm:p-5">
              {chart === "growth" && <LineChart testId="chart" data={o.series} series={[{ key: "registrations", label: "Registrations", color: CHART.blue }, { key: "new_paid", label: "New subscriptions", color: CHART.red }]} />}
              {chart === "active" && <LineChart testId="chart" data={o.series} series={[{ key: "active", label: "Active learners", color: CHART.teal }]} />}
              {chart === "revenue" && (
                <LineChart
                  testId="chart"
                  data={o.series.map((p) => ({ ...p, net: netByDay.get(p.day) ?? p.revenue }))}
                  series={live ? [{ key: "revenue", label: "Revenue", color: CHART.blue, format: (v) => fmtMoney(v, cur) }, ...(net ? [{ key: "net" as const, label: "After creator bonus", color: CHART.teal, format: (v: number) => fmtMoney(v, cur) }] : [])] : [{ key: "revenue_test", label: "Revenue (test mode)", color: CHART.slate, format: (v) => fmtMoney(v, cur) }]}
                />
              )}
              {chart === "learning" && <LineChart testId="chart" data={o.series} series={[{ key: "minutes", label: "Minutes learned", color: CHART.blue }, { key: "exams", label: "Exam attempts", color: CHART.red }]} />}
            </div>
          </Card>

          {/* phones: swipe between learning and plans; laptops: side by side */}
          <div className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-3 px-3 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0" aria-label="Learning and plans">
            <Card className="w-[90%] shrink-0 snap-start sm:w-[75%] lg:col-span-2 lg:w-auto">
              <CardHead title="Learning" sub="Real active time (idle tabs don't count)" right={<Link href="/admin/learning" className="inline-flex items-center gap-1 text-[13px] font-semibold text-navy-600 hover:underline">Details <ArrowUpRight size={14} /></Link>} />
              <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-4 sm:gap-3 sm:p-5">
                <Mini label="Hours in period" value={fmtHours(o.learning.seconds_range)} />
                <Mini label="All-time hours" value={fmtHours(o.learning.seconds_all)} />
                <Mini label="Sessions" value={fmtNum(o.learning.sessions_range)} />
                <Mini label="Avg per active user" value={o.users.active_in_range ? fmtHours(o.learning.seconds_range / o.users.active_in_range) : "—"} />
                <Mini label="Practice completed" value={fmtNum(o.learning.practice_range)} />
                <Mini label="Exam attempts" value={fmtNum(o.learning.exams_range)} />
                <Mini label="Avg exam score" value={o.learning.avg_exam_score != null ? `NCLC ${o.learning.avg_exam_score}` : "—"} />
                <Mini label="7-day retention" value={o.learning.retention_7d != null ? `${o.learning.retention_7d}%` : "—"} />
              </div>
              <div className="grid gap-5 border-t border-navy/[0.06] p-4 sm:grid-cols-2 sm:gap-6 sm:p-5">
                <div>
                  <h3 className="mb-3 text-[13.5px] font-semibold text-navy">Most used modules</h3>
                  <BarList testId="top-modules" rows={o.learning.modules.slice(0, 6).map((m) => ({ label: moduleName(m.module), value: m.seconds, sub: `${m.users} learners` }))} format={(v) => fmtHours(v)} />
                </div>
                <div>
                  <h3 className="mb-3 text-[13.5px] font-semibold text-navy">Most completed activities</h3>
                  <BarList rows={o.learning.activities.slice(0, 6).map((a) => ({ label: `${moduleName(a.module)}${a.kind !== "practice" ? ` (${a.kind})` : ""}`, value: a.n }))} color={CHART.teal} />
                </div>
              </div>
            </Card>
            <Card className="w-[90%] shrink-0 snap-start sm:w-[60%] lg:w-auto">
              <CardHead title="Premium vs free" />
              <div className="p-5">
                <Donut
                  center={pct(o.users.premium, o.users.total, 0)}
                  sub="Premium"
                  parts={[
                    { label: "Paying", value: o.users.paid, color: CHART.blue },
                    { label: "Complimentary", value: o.users.complimentary, color: CHART.gold },
                    { label: "Other Premium", value: Math.max(0, o.users.premium - o.users.paid - o.users.complimentary), color: CHART.teal },
                    { label: "Free", value: o.users.free, color: "#c9d0de" },
                  ]}
                />
                <div className="mt-5 space-y-2 text-[13.5px]">
                  <Row k="Failed payments (period)" v={o.revenue.failed_payments} warn={o.revenue.failed_payments > 0} />
                  <Row k="Cancellations (period)" v={o.revenue.cancellations} />
                  <Row k="New registrations (period)" v={o.users.new_in_range} />
                </div>
                {!live && (o.revenue.all_time_test > 0 || o.revenue.mrr_test > 0) && (
                  <p className="mt-4 rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] text-[#6b4b00]">
                    Stripe is in test mode: revenue shown is test money, not real income.
                  </p>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function rangeLabel(k: string) {
  return k === "today" ? "today" : k === "7d" ? "7 days" : k === "30d" ? "30 days" : k === "90d" ? "90 days" : k === "year" ? "this year" : "period";
}
function TestNote() {
  return <Badge tone="gold">test mode</Badge>;
}
function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-light/70 px-3 py-2.5">
      <div className="text-[12px] text-slate-ink">{label}</div>
      <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-navy">{value}</div>
    </div>
  );
}
function Row({ k, v, warn }: { k: string; v: number; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-ink">{k}</span>
      <span className={warn ? "font-semibold text-maple" : "font-semibold text-navy"}>{fmtNum(v)}</span>
    </div>
  );
}
