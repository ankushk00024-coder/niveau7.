"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Ban, BellRing, CalendarDays, CheckCircle2, Clock, ExternalLink, Gift, Mail, RotateCcw, ShieldOff, Trash2, UserX } from "lucide-react";
import { data } from "@/lib/data";
import { useAdmin } from "./context";
import { Badge, btnDanger, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, errorText, Segmented, Skeleton, Stat, UserAvatar, useToast } from "./ui";
import { ActivityCalendar, BarList, CHART, LevelBar, LineChart } from "./charts";
import { DeactivateDialog, DeleteDialog, GrantDialog, ReasonDialog, SuspendDialog } from "./actions";
import { ACTION_LABEL, fmtAgo, fmtDate, fmtDuration, fmtHours, fmtMoney, PLAN_LABEL, planLabel, ROLE_LABEL } from "@/lib/admin/format";
import { byModule, currentStreak, dayReport, engagementFromDays, moduleName, scoreSeries, splitTime, sumSince } from "@/lib/admin/activity";
import { STUDY_MODULES } from "@/lib/admin/modules";
import type { AdminDevice, AdminUserActivity, AdminUserDetail, AdminUserEngagement } from "@/lib/admin/types";
import { channelText, EVENT_LABEL, REASON_LABEL, SEGMENT_LABEL, SEGMENT_TONE, scoreBand } from "@/lib/admin/engage";
import { deviceName } from "@/lib/install/device";
import { cn } from "@/lib/cn";

type Tab = "personal" | "activity" | "daily" | "exams" | "behaviour" | "progress" | "subscription" | "account";
const TABS: { value: Tab; label: string }[] = [
  { value: "personal", label: "Personal" },
  { value: "activity", label: "Learning activity" },
  { value: "daily", label: "Daily report" },
  { value: "exams", label: "Examinations" },
  { value: "behaviour", label: "Behaviour" },
  { value: "progress", label: "Progress" },
  { value: "subscription", label: "Subscription" },
  { value: "account", label: "Account" },
];
const SKILLS = ["listening", "reading", "writing", "speaking"] as const;
const EXAM_NAME: Record<string, string> = { TEF_CANADA: "TEF Canada", TCF_CANADA: "TCF Canada", TEF: "TEF", TCF: "TCF" };

export function UserProfile({ id }: { id: string }) {
  const { can } = useAdmin();
  const router = useRouter();
  const [u, setU] = useState<AdminUserDetail | null>(null);
  const [a, setA] = useState<AdminUserActivity | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("personal");
  const [dialog, setDialog] = useState<null | "grant" | "suspend" | "restore" | "deactivate" | "delete" | { revoke: string }>(null);

  const load = useCallback(() => {
    setErr(null);
    data.admin.userDetail(id).then(setU).catch((e: Error) => setErr(e.message));
    if (can("users.activity")) data.admin.userActivity(id, null, null).then(setA).catch(() => {});
  }, [id, can]);
  useEffect(() => load(), [load]);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.value === t)) setTab(t);
  }, []);

  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!u) return <div className="space-y-4"><Skeleton className="h-36" /><Skeleton className="h-96" /></div>;
  const p = u.profile;
  const goal = u.goals.find((g) => g.is_active) ?? u.goals[0] ?? null;
  const blocked = u.status !== "active";
  const isStaff = !["learner", "b2b_admin"].includes(p.role);

  return (
    <div className="space-y-5" data-testid="user-profile">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> All users
      </Link>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <UserAvatar name={p.name} email={p.email} src={p.avatar} size={64} />
            <div className="min-w-0">
              <h1 className="truncate text-[1.5rem] font-semibold tracking-[-0.02em] text-navy" data-testid="profile-name">{p.name || p.email}</h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-slate-ink">
                <span className="inline-flex items-center gap-1"><Mail size={13} /> {p.email}</span>
                <span>Joined {fmtDate(p.created_at)}</span>
                <span>Last active {fmtAgo(u.last_active ?? p.last_sign_in_at)}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={u.status === "active" ? "mint" : "maple"}>{u.status}</Badge>
                <Badge tone={/^(premium|pro)/.test(u.plan) ? (/_comp$/.test(u.plan) ? "gold" : "navy") : "slate"}>{PLAN_LABEL[u.plan]}</Badge>
                {p.role !== "learner" && <Badge tone="ink">{ROLE_LABEL[p.role] ?? p.role}</Badge>}
                <Badge tone="slate">{providerLabel(p.provider)}</Badge>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2" data-testid="quick-actions">
            {can("users.manage") && <TestPushButton userId={id} />}
            {can("premium.grant") && (
              <button type="button" onClick={() => setDialog("grant")} className={btnPrimary} data-testid="action-grant">
                <Gift size={16} /> Give free access
              </button>
            )}
            {can("users.manage") && !isStaff && (blocked ? (
              <button type="button" onClick={() => setDialog("restore")} className={btnGhost} data-testid="action-restore">
                <RotateCcw size={16} /> Restore access
              </button>
            ) : (
              <button type="button" onClick={() => setDialog("suspend")} className={btnGhost} data-testid="action-suspend">
                <Ban size={16} /> Suspend
              </button>
            ))}
          </div>
        </div>
        <CancelBanner subs={u.subscriptions} />
        {u.block && (
          <div className="mt-4 rounded-xl bg-maple/[0.06] px-4 py-3 text-[13.5px] text-navy" data-testid="block-banner">
            <span className="font-semibold">{u.block.kind === "deactivation" ? "Deactivated" : "Suspended"}</span>
            {u.block.ends_at ? ` until ${fmtDate(u.block.ends_at, true)}` : " until restored"} · {u.block.reason}
          </div>
        )}
      </Card>

      <div className="overflow-x-auto">
        <Segmented label="Profile sections" value={tab} onChange={setTab} options={TABS.filter((t) => t.value !== "subscription" || can("subs.view"))} />
      </div>

      {tab === "personal" && <Personal u={u} goal={goal} />}
      {tab === "activity" && (a ? <Activity a={a} /> : <Skeleton className="h-96" />)}
      {tab === "daily" && (a ? <Daily a={a} goalMinutes={goal ? Math.round((goal.hours_per_week * 60) / 7) : null} /> : <Skeleton className="h-96" />)}
      {tab === "exams" && (a ? <Exams a={a} u={u} goal={goal} /> : <Skeleton className="h-96" />)}
      {tab === "behaviour" && (a ? <Behaviour a={a} u={u} /> : <Skeleton className="h-96" />)}
      {tab === "progress" && <Progress u={u} a={a} />}
      {tab === "subscription" && <Subscription u={u} onRevoke={(gid) => setDialog({ revoke: gid })} />}
      {tab === "account" && <Account u={u} isStaff={isStaff} onAction={setDialog} />}

      <GrantDialog open={dialog === "grant"} onClose={() => setDialog(null)} user={{ id, email: p.email, name: p.name }} canLifetime={can("users.delete")} onDone={load} />
      <SuspendDialog open={dialog === "suspend"} onClose={() => setDialog(null)} user={{ id, email: p.email }} onDone={load} />
      <DeactivateDialog open={dialog === "deactivate"} onClose={() => setDialog(null)} user={{ id, email: p.email }} onDone={load} />
      <DeleteDialog open={dialog === "delete"} onClose={() => setDialog(null)} user={{ id, email: p.email }} onDone={() => router.replace("/admin/users")} />
      <ReasonDialog
        open={dialog === "restore"}
        onClose={() => setDialog(null)}
        title={`Restore ${p.email}`}
        body="Lifts the active suspension or deactivation now. The learner can sign in again straight away."
        action="Restore access"
        done="Access restored."
        run={async (reason) => {
          await data.admin.lift(id, reason);
          load();
        }}
      />
      <ReasonDialog
        open={typeof dialog === "object" && dialog !== null}
        onClose={() => setDialog(null)}
        title="Remove free access"
        body="Ends this complimentary grant now. Paid Stripe subscriptions are never touched from here."
        action="Revoke"
        danger
        done="Free access removed."
        run={async (reason) => {
          if (typeof dialog === "object" && dialog) await data.admin.revokeGrant(dialog.revoke, reason);
          load();
        }}
      />
    </div>
  );
}

const providerLabel = (p: string | null) => (p === "google" ? "Google sign-in" : p === "email" ? "E-mail sign-in" : p ? `${p} sign-in` : "Sign-in unknown");

function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-navy/[0.06]">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(130px,40%)_1fr] gap-3 px-5 py-2.5 text-[13.5px]">
          <dt className="text-slate-ink">{k}</dt>
          <dd className="min-w-0 break-words font-medium text-navy">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Personal({ u, goal }: { u: AdminUserDetail; goal: AdminUserDetail["goals"][number] | null }) {
  const p = u.profile;
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="tab-personal">
      <Card>
        <CardHead title="Identity" sub="Passwords and tokens are never shown." />
        <KV
          rows={[
            ["Full name", p.name || "—"],
            ["E-mail", p.email],
            ["User ID", <span key="id" className="font-mono text-[12.5px]">{p.id}</span>],
            ["Account created", fmtDate(p.created_at, true)],
            ["Last sign-in", fmtDate(p.last_sign_in_at, true)],
            ["Last active", fmtDate(u.last_active, true)],
            ["Status", u.status],
            ["E-mail verified", p.email_confirmed_at ? `Yes · ${fmtDate(p.email_confirmed_at)}` : "No"],
            ["Sign-in method", (p.providers ?? [p.provider]).filter(Boolean).map((x) => providerLabel(x)).join(", ") || "—"],
            ["Role", ROLE_LABEL[p.role] ?? p.role],
          ]}
        />
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHead title="Learning goal" />
          <KV
            rows={[
              ["Goal", goal ? goal.goal.replace(/_/g, " ") : "Not set"],
              ["Exam", goal?.exam ? EXAM_NAME[goal.exam] ?? goal.exam : "Not chosen"],
              ["Exam month", goal?.exam_date ? new Date(goal.exam_date).toLocaleDateString("en-CA", { month: "long", year: "numeric" }) : "Not set"],
              ["Target", goal ? `NCLC ${Math.min(...Object.values(goal.target_nclc ?? { x: 7 }))}` : "—"],
              ["Self-reported level", goal?.french_estimate ?? "—"],
              ["Hours per week", goal ? `${goal.hours_per_week} h` : "—"],
              ["Goal created", fmtDate(goal?.created_at)],
            ]}
          />
        </Card>
        <Card>
          <CardHead title="Preferences" />
          <KV
            rows={[
              ["Current plan", PLAN_LABEL[u.plan]],
              ["Paid access until", u.entitlement?.expires_at ? fmtDate(u.entitlement.expires_at) : /^(premium|pro)/.test(u.plan) ? "No end date" : "—"],
              ["First language", p.l1 ?? "—"],
              ["App language", p.ui_locale ?? "—"],
              ["Time zone", p.timezone],
              ["Province", p.province ?? "—"],
              ["Consents", [p.consents.voice && "voice", p.consents.research && "research", p.consents.marketing && "marketing"].filter(Boolean).join(", ") || "none"],
              ["Squad", u.squad ? `${u.squad.name} (${u.squad.members} members${u.squad.owner ? ", owner" : ""})` : "—"],
            ]}
          />
        </Card>
        <Devices userId={p.id} />
        <Engagement userId={p.id} />
      </div>
    </div>
  );
}

function Activity({ a }: { a: AdminUserActivity }) {
  const [picked, setPicked] = useState<string | null>(null);
  const today = a.today;
  const shift = (n: number) => {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
  };
  const monthStart = today.slice(0, 8) + "01";
  const weekStart = (() => {
    const [y, m, d] = today.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
    return t.toISOString().slice(0, 10);
  })();
  const activeDays = a.days.filter((d) => d.seconds > 0);
  const firstDay = activeDays[0]?.day;
  const spanDays = firstDay ? Math.max(1, Math.round((Date.parse(today) - Date.parse(firstDay)) / 86_400_000) + 1) : 1;
  const top = byModule(a.sessions)[0];
  const sessionsByDay = useMemo(() => {
    const m = new Map<string, typeof a.sessions>();
    for (const s of a.sessions) m.set(s.day, [...(m.get(s.day) ?? []), s]);
    return [...m.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  }, [a]);
  const shown = picked ? sessionsByDay.filter(([d]) => d === picked) : sessionsByDay.slice(0, 7);
  return (
    <div className="space-y-4" data-testid="tab-activity">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Total learning" value={fmtHours(a.totals.seconds)} sub={`${Math.round(a.totals.seconds / 60)} minutes in all`} testId="total-learning" />
        <Stat label="Today" value={fmtDuration(sumSince(a.days, today))} sub={`This week ${fmtDuration(sumSince(a.days, weekStart))}`} tone="mint" />
        <Stat label="This month" value={fmtDuration(sumSince(a.days, monthStart))} sub={`Avg ${fmtDuration(a.totals.seconds / spanDays)} per day since first visit`} tone="gold" />
        <Stat label="Sessions" value={a.totals.sessions} sub={`${currentStreak(a.days, today)}-day streak · last ${fmtAgo(a.totals.last)}`} tone="navy" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHead title="Activity calendar" sub={`Minutes per day (${a.tz}). Click a day to see its sessions.`} />
          <div className="p-5">
            <ActivityCalendar days={a.days} today={today} onPick={(d) => setPicked(picked === d ? null : d)} picked={picked} />
          </div>
        </Card>
        <Card>
          <CardHead title="Time by module" sub="Last 30 days" />
          <div className="p-5">
            <BarList rows={byModule(a.sessions).slice(0, 7).map((m) => ({ label: moduleName(m.module), value: m.seconds, sub: `${m.sessions}×` }))} format={(v) => fmtDuration(v)} />
            {top && <p className="mt-4 text-[13px] text-slate-ink">Most used: <span className="font-semibold text-navy">{moduleName(top.module)}</span></p>}
          </div>
        </Card>
      </div>
      <Card>
        <CardHead title={picked ? `Sessions on ${fmtDate(picked)}` : "Daily timeline"} sub="Each row is a stretch of real activity in one module (idle time excluded)." right={picked ? <button type="button" onClick={() => setPicked(null)} className="text-[13px] font-semibold text-navy-600">Show recent days</button> : undefined} />
        {!shown.length ? (
          <Empty title="No learning recorded yet" sub="Sessions appear here as soon as the learner practises in the app." />
        ) : (
          <div className="divide-y divide-navy/[0.06]" data-testid="timeline">
            {shown.map(([day, ss]) => (
              <div key={day} className="px-5 py-4">
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 className="text-[14px] font-semibold text-navy">{new Date(`${day}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}</h3>
                  <span className="text-[13px] tabular-nums text-slate-ink">{fmtDuration(ss.reduce((x, s) => x + s.seconds, 0))}</span>
                </div>
                <ul className="space-y-1.5">
                  {[...ss].sort((x, y) => x.started_at.localeCompare(y.started_at)).map((s) => (
                    <li key={s.id} className="flex items-center gap-3 text-[13.5px]">
                      <span className="w-20 shrink-0 tabular-nums text-slate-ink">{new Date(s.started_at).toLocaleTimeString("en-CA", { hour: "2-digit", minute: "2-digit", timeZone: a.tz })}</span>
                      <span className={cn("h-2 w-2 shrink-0 rounded-full", STUDY_MODULES.has(s.module) ? "bg-navy-600" : "bg-slate-ink/40")} />
                      <span className="flex-1 font-medium text-navy">{moduleName(s.module)}</span>
                      <span className="tabular-nums text-slate-ink">{fmtDuration(s.seconds)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Daily({ a, goalMinutes }: { a: AdminUserActivity; goalMinutes: number | null }) {
  const days = useMemo(() => [...new Set([...a.days.map((d) => d.day), ...a.results.map((r) => r.day)])].sort().reverse().slice(0, 30), [a]);
  const [day, setDay] = useState(a.today);
  const r = dayReport(day, a.sessions, a.results);
  const split = splitTime(r.sessions);
  const met = goalMinutes != null ? r.seconds / 60 >= goalMinutes : null;
  return (
    <div className="space-y-4" data-testid="tab-daily">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="daily-day" className="text-[13.5px] font-semibold text-navy">Day</label>
        <select id="daily-day" value={day} onChange={(e) => setDay(e.target.value)} className="h-10 rounded-xl border border-navy/15 bg-white px-3 text-[14px] text-navy">
          <option value={a.today}>Today ({fmtDate(a.today)})</option>
          {days.filter((d) => d !== a.today).map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
        </select>
      </div>
      <Card>
        <CardHead title={day === a.today ? "Today's learning activity" : `Learning on ${fmtDate(day)}`} />
        <div className="grid grid-cols-2 gap-2.5 p-4 sm:gap-3 sm:p-5 lg:grid-cols-5">
          <Stat label="Active learning" value={fmtDuration(r.seconds)} sub={`${fmtDuration(split.study)} studying`} />
          <Stat label="Practice sessions" value={r.sessions.length} tone="mint" />
          <Stat label="Exercises completed" value={r.completed} tone="gold" />
          <Stat label="Exams / level tests" value={r.exams} tone="navy" />
          <Stat
            label="Daily goal"
            value={met == null ? "—" : met ? "Met" : "Not yet"}
            sub={goalMinutes != null ? `${Math.round(r.seconds / 60)} of ${goalMinutes} min` : "No weekly hours set"}
            tone={met ? "mint" : "maple"}
            testId="daily-goal"
          />
        </div>
        <div className="grid gap-6 border-t border-navy/[0.06] p-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-[13.5px] font-semibold text-navy">Modules used</h3>
            <BarList rows={r.modules.map((m) => ({ label: moduleName(m.module), value: m.seconds, sub: `${m.sessions}×` }))} format={(v) => fmtDuration(v)} empty="Nothing on this day." />
          </div>
          <div>
            <h3 className="mb-3 text-[13.5px] font-semibold text-navy">What was completed</h3>
            {r.results.length ? (
              <ul className="space-y-1.5 text-[13.5px]">
                {r.results.map((x) => (
                  <li key={x.id} className="flex items-center gap-2">
                    {x.completed ? <CheckCircle2 size={15} className="text-mint" /> : <Clock size={15} className="text-slate-ink" />}
                    <span className="flex-1 text-navy">{moduleName(x.module)}{x.kind !== "practice" ? ` · ${x.kind}` : ""}</span>
                    <span className="tabular-nums text-slate-ink">{x.score != null ? `NCLC ${x.score}` : x.correct != null && x.total ? `${x.correct}/${x.total}` : ""}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] text-slate-ink">No completed exercises on this day.</p>
            )}
          </div>
        </div>
      </Card>
      <Card>
        <CardHead title="Recent days" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead className="bg-light/60 text-[12.5px] text-slate-ink">
              <tr><th className="px-5 py-2.5 font-semibold">Day</th><th className="px-3 py-2.5 font-semibold">Active time</th><th className="px-3 py-2.5 font-semibold">Sessions</th><th className="px-3 py-2.5 font-semibold">Completed</th><th className="px-3 py-2.5 font-semibold">Top module</th></tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {days.slice(0, 14).map((d) => {
                const x = dayReport(d, a.sessions, a.results);
                return (
                  <tr key={d} className="cursor-pointer hover:bg-light/60" onClick={() => setDay(d)}>
                    <td className="px-5 py-2.5 text-navy">{fmtDate(d)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{fmtDuration(x.seconds)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{x.sessions.length}</td>
                    <td className="px-3 py-2.5 tabular-nums">{x.completed}</td>
                    <td className="px-3 py-2.5">{x.modules[0] ? moduleName(x.modules[0].module) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!days.length && <Empty title="No days with activity yet" />}
      </Card>
    </div>
  );
}

function Exams({ a, u, goal }: { a: AdminUserActivity; u: AdminUserDetail; goal: AdminUserDetail["goals"][number] | null }) {
  const exams = a.results.filter((r) => r.kind !== "practice");
  const scored = exams.filter((r) => r.score != null).map((r) => Number(r.score));
  const prepSecs = a.sessions.filter((s) => ["mock", "diagnostic", "ghost"].includes(s.module)).reduce((x, s) => x + s.seconds, 0);
  const series = scoreSeries(a.results, (r) => r.kind !== "practice");
  const bySkill = SKILLS.map((s) => {
    const xs = exams.filter((r) => r.skill === s && r.score != null).map((r) => Number(r.score));
    return { skill: s, n: xs.length, avg: xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null };
  });
  const target = goal ? Math.min(...Object.values(goal.target_nclc ?? { x: 7 })) : 7;
  const weak = bySkill.filter((s) => s.avg != null && s.avg < target).sort((x, y) => (x.avg ?? 0) - (y.avg ?? 0));
  return (
    <div className="space-y-4" data-testid="tab-exams">
      <p className="rounded-xl bg-light/80 px-4 py-2.5 text-[13px] text-slate-ink">Scores and activity only. Exam questions and the learner's answers are never shown here.</p>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Exam selected" value={goal?.exam ? EXAM_NAME[goal.exam] ?? goal.exam : "—"} sub={goal?.exam_date ? `Exam month ${new Date(goal.exam_date).toLocaleDateString("en-CA", { month: "long", year: "numeric" })}` : "No exam month"} />
        <Stat label="Attempts" value={exams.length} sub={`${fmtHours(prepSecs)} exam preparation`} tone="navy" />
        <Stat label="Average score" value={scored.length ? `NCLC ${(scored.reduce((x, y) => x + y, 0) / scored.length).toFixed(1)}` : "—"} sub={scored.length ? `Highest ${Math.max(...scored).toFixed(1)} · latest ${scored[0]?.toFixed(1)}` : "No scored attempts"} tone="gold" />
        <Stat label="Goal created" value={fmtDate(goal?.created_at)} sub={`Target NCLC ${target}`} tone="slate" />
      </div>
      <Card>
        <CardHead title="Score progression" sub="Practice exams and level tests" />
        <div className="p-5">
          {series.length ? (
            <LineChart area={false} data={series.map((x) => ({ day: x.at.slice(0, 10), score: x.score }))} series={[{ key: "score", label: "NCLC", color: CHART.red }]} />
          ) : (
            <Empty title="No scored exams yet" />
          )}
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHead title="By skill" />
          <div className="space-y-3 p-5">
            {bySkill.map((s) => <LevelBar key={s.skill} label={`${s.skill[0].toUpperCase()}${s.skill.slice(1)} (${s.n} attempt${s.n === 1 ? "" : "s"})`} value={s.avg} target={target} />)}
          </div>
        </Card>
        <Card>
          <CardHead title="Needs improvement" />
          <div className="p-5 text-[13.5px]">
            {weak.length ? (
              <ul className="space-y-2">{weak.map((s) => <li key={s.skill} className="flex justify-between"><span className="font-medium capitalize text-navy">{s.skill}</span><span className="text-slate-ink">avg NCLC {s.avg!.toFixed(1)} · {(target - s.avg!).toFixed(1)} below target</span></li>)}</ul>
            ) : (
              <p className="text-slate-ink">{scored.length ? "Every measured skill is at or above the target." : "Not enough exam results yet."}</p>
            )}
            <h3 className="mb-2 mt-5 font-semibold text-navy">Preparation timeline</h3>
            <ul className="space-y-1.5">
              {goal && <li className="flex gap-2"><CalendarDays size={15} className="text-slate-ink" /> {fmtDate(goal.created_at)} · goal set</li>}
              {exams.slice(0, 8).map((x) => (
                <li key={x.id} className="flex gap-2"><CheckCircle2 size={15} className="text-mint" /> {fmtDate(x.at)} · {moduleName(x.module)}{x.skill ? ` (${x.skill})` : ""}{x.score != null ? ` · NCLC ${x.score}` : ""}</li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
      {u.levels.length === 0 && exams.length === 0 && <Empty title="No examination activity yet" />}
    </div>
  );
}

function Behaviour({ a, u }: { a: AdminUserActivity; u: AdminUserDetail }) {
  const e = engagementFromDays(a.days, a.today, u.last_active);
  const shift = (n: number) => {
    const [y, m, d] = a.today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
  };
  const last7 = sumSince(a.days, shift(6));
  const last30 = a.days.filter((d) => d.day > shift(30));
  const activeDays30 = last30.filter((d) => d.seconds > 0).length;
  const completion = a.results.length ? Math.round((a.results.filter((r) => r.completed).length / a.results.length) * 100) : null;
  const incomplete = a.results.filter((r) => !r.completed).length;
  const daysSince = u.last_active ? Math.floor((Date.now() - new Date(u.last_active).getTime()) / 86_400_000) : null;
  const sessionsPerActiveDay = activeDays30 ? (a.sessions.length / activeDays30).toFixed(1) : "—";
  const tone = { high: "mint", moderate: "gold", low: "maple", inactive: "slate" } as const;
  return (
    <div className="space-y-4" data-testid="tab-behaviour">
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={tone[e.level]} className="px-3 py-1 text-[13.5px]">{e.label}</Badge>
          <span className="text-[13.5px] text-slate-ink">Why:</span>
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-[13.5px] text-navy" data-testid="engagement-reasons">
          {e.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </Card>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="App opens (30 days)" value={u.opens.last_30d} sub={`${u.opens.sign_ins_30d} sign-ins · on ${u.opens.days_30d} days`} />
        <Stat label="Active days (30 days)" value={activeDays30} sub={`${sessionsPerActiveDay} sessions per active day`} tone="mint" />
        <Stat label="Weekly active time" value={fmtDuration(last7)} sub={`Daily average ${fmtDuration(last7 / 7)}`} tone="gold" />
        <Stat label="Days since last activity" value={daysSince ?? "—"} sub={daysSince === 0 ? "Active today" : undefined} tone={daysSince != null && daysSince > 7 ? "maple" : "slate"} />
        <Stat label="Completion rate" value={completion != null ? `${completion}%` : "—"} sub={`${incomplete} left unfinished`} />
        <Stat label="Subscription" value={PLAN_LABEL[u.plan].split(" (")[0]} sub={/_paid$/.test(u.plan) ? "Paying" : /_comp$/.test(u.plan) ? "Complimentary" : undefined} tone="navy" />
        <Stat label="Translations used" value={u.translations ?? 0} sub="English translations of questions" tone="slate" />
        <Stat label="First seen" value={fmtDate(a.totals.first)} sub={`Returning on ${activeDays30} of the last 30 days`} tone="slate" />
      </div>
      <Card>
        <CardHead title="Most used features (30 days)" />
        <div className="p-5">
          <BarList rows={byModule(a.sessions).map((m) => ({ label: moduleName(m.module), value: m.sessions, sub: fmtDuration(m.seconds) }))} format={(v) => `${v} sessions`} />
        </div>
      </Card>
      <p className="text-[12.5px] text-slate-ink">Built from app opens, 15-second activity ticks and finished exercises only. Parlé 7 never records keystrokes, screens or private messages.</p>
    </div>
  );
}

function Progress({ u, a }: { u: AdminUserDetail; a: AdminUserActivity | null }) {
  const level = (s: string) => u.levels.find((l) => l.skill === s);
  const start = (s: string) => u.level_history.find((h) => h.skill === s)?.mean ?? null;
  const measured = u.levels.filter((l) => l.source !== "placement");
  const overall = measured.length ? measured.reduce((x, l) => x + Number(l.nclc_mean), 0) / measured.length : null;
  const firstOverall = (() => {
    const pts = SKILLS.map(start).filter((v): v is number => v != null);
    return pts.length ? pts.reduce((x, y) => x + y, 0) / pts.length : null;
  })();
  const pctToTarget = overall != null && firstOverall != null && 7 > firstOverall ? Math.max(0, Math.min(100, ((overall - firstOverall) / (7 - firstOverall)) * 100)) : overall != null && overall >= 7 ? 100 : 0;
  const practised = a ? byModule(a.sessions) : [];
  const completedByModule = new Map<string, number>();
  for (const r of a?.results ?? []) if (r.completed) completedByModule.set(r.module, (completedByModule.get(r.module) ?? 0) + 1);
  return (
    <div className="space-y-4" data-testid="tab-progress">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <Stat label="Current level" value={overall != null ? `NCLC ${overall.toFixed(1)}` : "Not measured"} sub={measured.length ? `${measured.length} of 4 skills measured` : "Only the starting estimate so far"} />
        <Stat label="Starting level" value={firstOverall != null ? `NCLC ${firstOverall.toFixed(1)}` : "—"} sub="First recorded estimate" tone="slate" />
        <Stat label="Progress to NCLC 7" value={`${Math.round(pctToTarget)}%`} sub="From first level to target" tone="gold" />
      </div>
      <Card>
        <CardHead title="Skills" sub="Grey tick = starting level, red tick = NCLC 7 target" />
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          {SKILLS.map((s) => {
            const l = level(s);
            return <LevelBar key={s} label={`${s[0].toUpperCase()}${s.slice(1)}${l?.source === "placement" ? " (estimate)" : ""}`} value={l ? Number(l.nclc_mean) : null} start={start(s)} />;
          })}
        </div>
        <p className="border-t border-navy/[0.06] px-5 py-3 text-[12.5px] text-slate-ink">
          Vocabulary and grammar are practised inside the four skills (Repeat mistakes covers grammar errors). Parlé 7 has no fixed lesson list, so progress is measured by level, not lessons.
        </p>
      </Card>
      <Card>
        <CardHead title="Practice by module" sub="Completed exercises and time (last 30 days)" />
        <div className="p-5">
          <BarList rows={practised.map((m) => ({ label: moduleName(m.module), value: completedByModule.get(m.module) ?? 0, sub: fmtDuration(m.seconds) }))} format={(v) => `${v} completed`} empty="No practice recorded yet." />
        </div>
      </Card>
    </div>
  );
}

/** Who stopped paying: auto-pay turned off (still has access until the period ends) or the paid subscription ended. */
function cancelOf(subs: AdminUserDetail["subscriptions"]) {
  const live = subs.find((x) => ["active", "trialing", "past_due"].includes(x.status));
  if (live) return live.cancel_at_period_end ? { state: "autopay_off" as const, sub: live } : null;
  const ended = subs.find((x) => ["canceled", "unpaid", "incomplete_expired"].includes(x.status) && (x.ended_at || x.canceled_at));
  return ended ? { state: "cancelled" as const, sub: ended } : null;
}

function CancelBanner({ subs }: { subs: AdminUserDetail["subscriptions"] }) {
  const c = cancelOf(subs);
  if (!c) return null;
  const test = c.sub.livemode ? "" : " (Stripe test mode)";
  return (
    <div className="mt-4 rounded-xl border border-maple/25 bg-maple/[0.06] px-4 py-3 text-[13.5px] text-navy" data-testid="cancel-banner">
      {c.state === "autopay_off" ? (
        <>
          <span className="font-semibold text-maple">Auto-pay turned off</span>
          {c.sub.canceled_at ? ` on ${fmtDate(c.sub.canceled_at, true)}` : ""} · still has access until {fmtDate(c.sub.current_period_end)}, then it stops{test}.
        </>
      ) : (
        <>
          <span className="font-semibold text-maple">Cancelled</span> · paid subscription ended
          {c.sub.ended_at ? ` on ${fmtDate(c.sub.ended_at, true)}` : c.sub.canceled_at ? ` on ${fmtDate(c.sub.canceled_at, true)}` : ""}{test}.
        </>
      )}{" "}
      The win-back e-mails and notifications go out by themselves (see the Engagement card).
    </div>
  );
}

function Subscription({ u, onRevoke }: { u: AdminUserDetail; onRevoke: (grantId: string) => void }) {
  const { can } = useAdmin();
  const sub = u.subscriptions[0] ?? null;
  const stripeBase = (live: boolean) => `https://dashboard.stripe.com/${live ? "" : "test/"}`;
  return (
    <div className="space-y-4" data-testid="tab-subscription">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHead title="Current plan" sub="Stripe is the source of truth for paid subscriptions." />
          <KV
            rows={[
              ["Plan", PLAN_LABEL[u.plan]],
              ["Billing term", sub?.plan_id ? planLabel(sub.plan_id) : "—"],
              ["Paid so far", u.payments ? fmtMoney(u.payments.filter((p) => ["succeeded", "partially_refunded"].includes(p.status)).reduce((a, p) => a + p.amount - (p.refunded ?? 0), 0)) : "—"],
              ["Provider", sub ? `Stripe${sub.livemode ? "" : " (test mode)"}` : /_comp$/.test(u.plan) ? "Complimentary (Parlé 7)" : "—"],
              ["Status", sub ? sub.status : "—"],
              ["Purchased", fmtDate(sub?.created_at)],
              ["Current period", sub ? `${fmtDate(sub.current_period_start)} – ${fmtDate(sub.current_period_end)}` : "—"],
              ["Auto-pay", sub ? (["active", "trialing", "past_due"].includes(sub.status) ? (sub.cancel_at_period_end ? `Off · access ends ${fmtDate(sub.current_period_end)}` : `On · renews ${fmtDate(sub.current_period_end)}`) : "Off · subscription ended") : "—"],
              ["Auto-pay turned off", sub?.canceled_at ? fmtDate(sub.canceled_at, true) : "—"],
              ["Subscription ended", sub?.ended_at ? fmtDate(sub.ended_at, true) : "—"],
              ["Customer", u.customer_id ? <span key="c" className="font-mono text-[12.5px]">{u.customer_id}</span> : "—"],
              ["Subscription", sub ? <span key="s" className="font-mono text-[12.5px]">{sub.stripe_subscription_id}</span> : "—"],
            ]}
          />
          {can("subs.finance") && (u.customer_id || sub) && (
            <div className="flex flex-wrap gap-2 border-t border-navy/[0.06] px-5 py-3">
              {u.customer_id && <a href={`${stripeBase(sub?.livemode ?? false)}customers/${u.customer_id}`} target="_blank" rel="noreferrer" className={btnGhost}><ExternalLink size={14} /> Customer in Stripe</a>}
              {sub && <a href={`${stripeBase(sub.livemode)}subscriptions/${sub.stripe_subscription_id}`} target="_blank" rel="noreferrer" className={btnGhost}><ExternalLink size={14} /> Subscription in Stripe</a>}
            </div>
          )}
        </Card>
        <Card>
          <CardHead title="Access grants" sub="Paid (Stripe) and complimentary (staff) entitlements" />
          {u.grants.length ? (
            <ul className="divide-y divide-navy/[0.06]" data-testid="grants">
              {u.grants.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13.5px]">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-semibold text-navy">
                      {g.type === "manual" ? "Complimentary" : g.type === "subscription" ? "Subscription" : "One-time"}
                      <Badge tone={g.active ? "mint" : g.status === "revoked" ? "maple" : "slate"}>{g.active ? "active" : g.starts_at > new Date().toISOString() && g.status === "active" ? "scheduled" : g.status}</Badge>
                    </div>
                    <div className="text-slate-ink">
                      {fmtDate(g.starts_at)} → {g.expires_at ? fmtDate(g.expires_at) : "no end"}
                      {g.granted_by && ` · by ${g.granted_by}`}
                      {g.reason && ` · “${g.reason}”`}
                    </div>
                    {g.revoked_at && <div className="text-maple">Revoked {fmtDate(g.revoked_at)}{g.revoked_by ? ` by ${g.revoked_by}` : ""}{g.revoke_reason ? ` · “${g.revoke_reason}”` : ""}</div>}
                  </div>
                  {g.type === "manual" && g.status === "active" && !g.revoked_at && can("premium.revoke") && (
                    <button type="button" onClick={() => onRevoke(g.id)} className={btnGhost} data-testid="revoke-grant">
                      <ShieldOff size={15} /> Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No Premium grants" />
          )}
        </Card>
      </div>
      {u.payments && (
        <Card>
          <CardHead title="Payments" sub="Read from Stripe webhooks; amounts after refunds" right={can("subs.refund") && u.payments.some((p) => p.amount > (p.refunded ?? 0) && ["succeeded", "partially_refunded"].includes(p.status)) ? <Link href={`/admin/refunds?user=${u.profile.id}`} className={btnGhost}>Refund</Link> : undefined} />
          {u.payments.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13.5px]">
                <thead className="bg-light/60 text-[12.5px] text-slate-ink">
                  <tr><th className="px-5 py-2.5 font-semibold">Date</th><th className="px-3 py-2.5 font-semibold">Amount</th><th className="px-3 py-2.5 font-semibold">Status</th><th className="px-3 py-2.5 font-semibold">Refunded</th><th className="px-3 py-2.5 font-semibold">Invoice</th></tr>
                </thead>
                <tbody className="divide-y divide-navy/[0.06]">
                  {u.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-2.5">{fmtDate(p.paid_at ?? p.created_at)}</td>
                      <td className="px-3 py-2.5 tabular-nums">{fmtMoney(p.amount, p.currency)}{!p.livemode && <Badge tone="gold" className="ml-2">test</Badge>}</td>
                      <td className="px-3 py-2.5"><Badge tone={p.status === "succeeded" ? "mint" : p.status === "failed" ? "maple" : "slate"}>{p.status}</Badge>{p.failure && <span className="ml-2 text-slate-ink">{p.failure}</span>}</td>
                      <td className="px-3 py-2.5 tabular-nums">{p.refunded ? fmtMoney(p.refunded, p.currency) : "—"}</td>
                      <td className="px-3 py-2.5 font-mono text-[12px] text-slate-ink">{p.invoice ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No payments" />
          )}
          {u.refunds && u.refunds.length > 0 && (
            <div className="border-t border-navy/[0.06] px-5 py-3 text-[13.5px]">
              <h3 className="mb-1 font-semibold text-navy">Refunds</h3>
              {u.refunds.map((f, i) => <div key={i} className="text-slate-ink">{fmtDate(f.created_at)} · {fmtMoney(f.amount, f.currency)} · {f.status}{f.reason ? ` · ${f.reason}` : ""}</div>)}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function Account({ u, isStaff, onAction }: { u: AdminUserDetail; isStaff: boolean; onAction: (d: "suspend" | "restore" | "deactivate" | "delete") => void }) {
  const { can } = useAdmin();
  const blocked = u.status !== "active";
  return (
    <div className="space-y-4" data-testid="tab-account">
      {isStaff && <p className="rounded-xl bg-light/80 px-4 py-3 text-[13.5px] text-navy">This is a staff account. Change its role in Administrators before suspending or deleting it.</p>}
      {can("users.manage") && !isStaff && (
        <Card>
          <CardHead title="Access" />
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {blocked ? (
              <ActionCard icon={RotateCcw} title="Restore access" body="Lift the suspension or deactivation now." button="Restore" onClick={() => onAction("restore")} />
            ) : (
              <ActionCard icon={Ban} title="Suspend" body="Block access for a set time or until restored. Lifts automatically." button="Suspend…" onClick={() => onAction("suspend")} />
            )}
            <ActionCard icon={UserX} title="Deactivate" body="Stop sign-in and app access until restored. Data is kept." button="Deactivate…" onClick={() => onAction("deactivate")} disabled={u.status === "deactivated"} />
            {can("users.delete") && <ActionCard icon={Trash2} title="Delete permanently" body="Erase the account and personal data. Two confirmations." button="Delete…" danger onClick={() => onAction("delete")} />}
          </div>
        </Card>
      )}
      <Card>
        <CardHead title="Suspension history" />
        {u.suspensions.length ? (
          <ul className="divide-y divide-navy/[0.06]">
            {u.suspensions.map((s) => (
              <li key={s.id} className="px-5 py-3 text-[13.5px]">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                  {s.kind === "deactivation" ? "Deactivated" : "Suspended"} · {fmtDate(s.starts_at, true)} → {s.ends_at ? fmtDate(s.ends_at, true) : "until restored"}
                  {s.lifted_at ? <Badge tone="mint">restored</Badge> : s.ends_at && s.ends_at < new Date().toISOString() ? <Badge tone="slate">expired</Badge> : <Badge tone="maple">active</Badge>}
                </div>
                <div className="text-slate-ink">“{s.reason}”{s.created_by ? ` · by ${s.created_by}` : ""}</div>
                {s.notes && <div className="text-slate-ink">Note: {s.notes}</div>}
                {s.lifted_at && <div className="text-slate-ink">Restored {fmtDate(s.lifted_at, true)}{s.lifted_by ? ` by ${s.lifted_by}` : ""}{s.lift_reason ? ` · “${s.lift_reason}”` : ""}</div>}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Never suspended" />
        )}
      </Card>
      <Card>
        <CardHead title="Admin actions on this account" />
        {u.audit.length ? (
          <ul className="divide-y divide-navy/[0.06]" data-testid="user-audit">
            {u.audit.map((x) => (
              <li key={x.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5 text-[13.5px]">
                <span className="font-medium text-navy">{ACTION_LABEL[x.action] ?? x.action}{x.reason ? <span className="font-normal text-slate-ink"> · “{x.reason}”</span> : null}</span>
                <span className="text-slate-ink">{x.admin_email ?? "system"} · {fmtDate(x.created_at, true)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No admin actions yet" />
        )}
      </Card>
    </div>
  );
}

function ActionCard({ icon: Icon, title, body, button, onClick, danger, disabled }: { icon: typeof Ban; title: string; body: string; button: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <div className="flex flex-col rounded-xl border border-navy/[0.08] p-4">
      <Icon size={18} className={danger ? "text-maple" : "text-navy-600"} />
      <h3 className="mt-2 text-[14.5px] font-semibold text-navy">{title}</h3>
      <p className="mt-1 flex-1 text-[13px] text-slate-ink">{body}</p>
      <button type="button" onClick={onClick} disabled={disabled} className={cn("mt-3", danger ? btnDanger : btnGhost)} data-testid={`account-${title.split(" ")[0].toLowerCase()}`}>
        {button}
      </button>
    </div>
  );
}

/** Sends a real push from the server to this person's registered phones/browsers, so staff can check delivery with the app closed. */
function TestPushButton({ userId }: { userId: string }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={btnGhost}
      disabled={busy}
      data-testid="action-test-push"
      onClick={async () => {
        setBusy(true);
        try {
          const r = await data.admin.testPush(userId);
          if (!r.devices) toast("No phone or browser is registered for notifications on this account yet. Open Parlé 7 on the phone and tap Turn on.", "error");
          else if (r.sent) toast(`Test notification sent to ${r.sent} of ${r.devices} device${r.devices === 1 ? "" : "s"}. Close the app and check the phone.`);
          else toast("The phone didn't accept it. Notifications may be blocked or the registration expired; open Parlé 7 on the phone to renew it.", "error");
        } catch (e) {
          toast(errorText((e as Error).message) ?? "Couldn't send it. Try again.", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <BellRing size={16} /> {busy ? "Sending…" : "Send test notification"}
    </button>
  );
}

const METHOD_HOW: Record<string, string> = {
  ios_safari_26: "Safari ••• › Share › Add to Home Screen",
  ios_safari: "Safari Share › Add to Home Screen",
  ipad_safari: "Safari Share › Add to Home Screen",
  ios_chrome: "Chrome Share › Add to Home Screen",
  ios_other: "Must open in Safari first",
  android_chrome: "⋮ › Add to home screen / Install app",
  android_samsung: "≡ › Add page to › Home screen",
  android_firefox: "⋮ › Add to Home screen",
  desktop_chromium: "Install icon in the address bar",
  mac_safari: "File › Add to Dock",
  inapp: "In-app browser: must open in Safari/Chrome",
  none: "This browser can't install apps",
};

/** Which phones / computers the learner uses and whether Parlé 7 is on the home screen of any of them. */
function Devices({ userId }: { userId: string }) {
  const [d, setD] = useState<{ devices: AdminDevice[]; reminded_at: string | null; push_devices: number } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    data.admin.userDevices(userId).then(setD).catch(() => setErr(true));
  }, [userId]);
  const installed = d?.devices.some((x) => x.installed) ?? false;
  return (
    <Card data-testid="user-devices">
      <CardHead
        title="Devices and app"
        sub={d ? (installed ? "Parlé 7 is on a home screen." : d.devices.length ? "Uses Parlé 7 in a browser only (not on a home screen yet)." : "No device reported yet.") : undefined}
        right={
          d ? (
            <span className="flex flex-wrap gap-1">
              <Badge tone={installed ? "mint" : "slate"}>{installed ? "App on home screen" : "No app"}</Badge>
              <Badge tone={d.push_devices > 0 ? "mint" : "maple"}>{d.push_devices > 0 ? `Notifications on · ${d.push_devices}` : "Notifications off"}</Badge>
            </span>
          ) : undefined
        }
      />
      {err && <p className="px-5 py-3 text-[13.5px] text-slate-ink">Couldn&apos;t load devices.</p>}
      {!d && !err && <Skeleton className="m-5 h-20" />}
      {d && (
        <>
          <ul className="divide-y divide-navy/[0.06] border-b border-navy/[0.06] px-5">
            {d.devices.map((x) => (
              <li key={x.id} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold text-navy">{x.model ? `${x.model} · ` : ""}
                    {deviceName({ os: x.os as never, browser: x.browser as never, safari: x.browser_version })}</span>
                  <span className="block text-[12.5px] text-slate-ink">
                    {x.form} · {x.opens} open{x.opens === 1 ? "" : "s"} · last {fmtAgo(x.last_seen)}
                    {!x.installed && METHOD_HOW[x.method] ? ` · ${METHOD_HOW[x.method]}` : ""}
                  </span>
                </span>
                <Badge tone={x.installed ? "mint" : "slate"}>{x.installed ? `App${x.installed_at ? ` · ${fmtDate(x.installed_at)}` : ""}` : "Browser"}</Badge>
              </li>
            ))}
          </ul>
          <KV
            rows={[
              ["Notifications", d.push_devices > 0 ? `On — ${d.push_devices} device${d.push_devices > 1 ? "s" : ""} can receive them (use “Send test notification” in Account to check)` : "Off — this learner hasn’t allowed notifications on any device yet"],
              ["Home-screen reminder", d.reminded_at ? `Sent ${fmtDate(d.reminded_at, true)}` : installed ? "Not needed" : "Not sent (after 1 week without the app)"],
            ]}
          />
        </>
      )}
    </Card>
  );
}

/** What the engagement engine knows and did for this learner: segment, score, usage, pop-ups, pauses and messages. */
function Engagement({ userId }: { userId: string }) {
  const [e, setE] = useState<AdminUserEngagement | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    data.admin.userEngagement(userId).then(setE).catch(() => setErr(true));
  }, [userId]);
  const band = e ? scoreBand(e.score) : null;
  return (
    <Card data-testid="user-engagement">
      <CardHead
        title="Engagement"
        sub="From the engagement engine (Admin → Growth)."
        right={e ? <Badge tone={SEGMENT_TONE[e.segment]}>{SEGMENT_LABEL[e.segment]}</Badge> : undefined}
      />
      {err && <p className="px-5 py-3 text-[13.5px] text-slate-ink">Couldn&apos;t load engagement.</p>}
      {!e && !err && <Skeleton className="m-5 h-24" />}
      {e && (
        <>
          <KV
            rows={[
              ["Likely to pay", band ? <Badge key="s" tone={band.tone}>{`${e.score} / 100 · ${band.label}`}</Badge> : "—"],
              ["Practice sessions", `${e.practice_sessions} (free features: ${e.free_sessions})`],
              ["Minutes", `${e.minutes_today} today · ${e.minutes_7d} in 7 days`],
              ["Days active (14 days)", String(e.active_days_14)],
              ["Paid features tried", String(e.paid_feature_tries)],
              ["Plans page views", String(e.premium_views)],
              ["Last active", e.last_active ? fmtAgo(e.last_active) : "never"],
              ["Squad", e.squad ? <Link key="sq" href={`/admin/squads/${e.squad.id}`} className="text-navy underline">{`${e.squad.name}${e.squad.owner ? " (owner)" : ""}`}</Link> : "—"],
              ...(e.cancel_feedback.length ? ([["Why they cancelled", e.cancel_feedback.map((c) => `${REASON_LABEL[c.reason] ?? c.reason}${c.details ? `: ${c.details}` : ""}`).join(" · ")]] as [string, string][]) : []),
            ]}
          />
          <div className="border-t border-navy/[0.06] px-5 py-3">
            <div className="text-[13px] font-semibold text-navy">Pop-ups, pauses and messages</div>
            {!e.events.length && <p className="mt-1 text-[13px] text-slate-ink">Nothing sent yet.</p>}
            <ul className="mt-1 divide-y divide-navy/[0.05]">
              {e.events.map((x, i) => (
                <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 text-[13px]">
                  <span className="text-navy">{EVENT_LABEL[x.kind] ?? x.kind}</span>
                  <span className="text-slate-ink">
                    {x.kind.startsWith("msg_") ? `${channelText(x.data)} · ` : ""}
                    {fmtDate(x.created_at, true)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}
