"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Segmented, Skeleton, Stat, btnGhost } from "@/components/admin/control/ui";
import { Campaigns } from "@/components/admin/Campaigns";
import { ThankYouPrice } from "@/components/admin/ThankYouPrice";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { fmtAgo, fmtDate, fmtNum } from "@/lib/admin/format";
import { EVENT_LABEL, REASON_LABEL, SEGMENT_LABEL, SEGMENT_ORDER, SEGMENT_TONE, scoreBand } from "@/lib/admin/engage";
import type { AdminGrowth, EngageSegment } from "@/lib/admin/types";

export default function GrowthPage() {
  return (
    <RequirePerm perm="users.view">
      <Growth />
    </RequirePerm>
  );
}

type Filter = "potential" | EngageSegment;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "potential", label: "Potential customers" },
  { value: "power", label: "Power" },
  { value: "heavy", label: "Heavy" },
  { value: "regular", label: "Regular" },
  { value: "light", label: "Light" },
  { value: "dormant", label: "Dormant" },
  { value: "paying", label: "Paying" },
];

function Growth() {
  const [filter, setFilter] = useState<Filter>("potential");
  const [g, setG] = useState<AdminGrowth | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin
      .growth(filter === "potential" ? null : filter, 200)
      .then(setG)
      .catch((e: Error) => setErr(e.message));
  }, [filter]);
  useEffect(() => load(), [load]);

  const ev = g?.events_7d ?? {};
  const rules = (g?.rules ?? {}) as Record<string, number | number[] | string[]>;

  return (
    <div className="space-y-6" data-testid="admin-growth">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {SEGMENT_ORDER.map((s) => (
          <Stat key={s} label={SEGMENT_LABEL[s]} value={g ? fmtNum(g.segments[s] ?? 0) : "…"} />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pop-ups shown (7 days)" value={g ? fmtNum(ev.nudge ?? 0) : "…"} sub={g ? `${ev.nudge_upgrade ?? 0} tapped “See Premium”` : undefined} />
        <Stat label="30-min pauses (7 days)" value={g ? fmtNum(ev.cap ?? 0) : "…"} sub={g ? `${g.pauses_active} running now` : undefined} />
        <Stat label="Messages sent (7 days)" value={g ? fmtNum((ev.msg_install ?? 0) + (ev.msg_upgrade ?? 0) + (ev.msg_winback ?? 0) + (ev.msg_cancel ?? 0)) : "…"} sub={g ? `install ${ev.msg_install ?? 0} · upgrade ${ev.msg_upgrade ?? 0} · come back ${ev.msg_winback ?? 0} · why cancel ${ev.msg_cancel ?? 0}` : undefined} />
        <Stat label="Renewal turned off" value={g ? fmtNum(g.cancelling_now) : "…"} sub={g ? `${g.cancellations.length} told us why` : undefined} />
      </div>

      <Campaigns />
      <ThankYouPrice />

      <Card>
        <CardHead
          title={filter === "potential" ? "Potential customers" : SEGMENT_LABEL[filter]}
          sub={filter === "potential" ? "Free learners, most likely to pay first. Score 0–100 from practice sessions, active days, paid features tried, plans viewed and the app on the home screen; it falls after 2 days away." : "Learners in this segment, highest score first."}
          right={
            g?.people.length ? (
              <button
                type="button"
                className={btnGhost}
                onClick={() =>
                  downloadCsv(
                    `parle7-${filter}-${new Date().toISOString().slice(0, 10)}.csv`,
                    toCsv(g.people.map((p) => ({ name: p.name, email: p.email, segment: p.segment, score: p.score, practice_sessions: p.practice_sessions, free_sessions: p.free_sessions, minutes_7d: p.minutes_7d, active_days_14: p.active_days_14, last_active: p.last_active, installed: p.installed ? "yes" : "no" }))),
                  )
                }
              >
                <Download size={15} /> CSV
              </button>
            ) : undefined
          }
        />
        <div className="border-b border-navy/[0.06] px-4 py-3 sm:px-5">
          <Segmented label="Show" value={filter} onChange={setFilter} options={FILTERS} />
        </div>
        {err && <ErrorBox code={err} onRetry={load} />}
        {!g && !err && <Skeleton className="m-5 h-64" />}
        {g && !g.people.length && <Empty title="Nobody here yet" sub="As learners practise, they move between segments by themselves." />}
        {g && g.people.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-[13.5px]">
              <thead className="border-b border-navy/[0.07] bg-light/60 text-[12.5px] text-slate-ink">
                <tr>
                  <th className="px-4 py-3 font-semibold">Learner</th>
                  <th className="px-3 py-3 font-semibold">Score</th>
                  <th className="px-3 py-3 font-semibold">Segment</th>
                  <th className="px-3 py-3 text-right font-semibold">Sessions</th>
                  <th className="px-3 py-3 text-right font-semibold">Free sessions</th>
                  <th className="px-3 py-3 text-right font-semibold">Min. (7 d)</th>
                  <th className="px-3 py-3 text-right font-semibold">Days active (14 d)</th>
                  <th className="px-3 py-3 font-semibold">App</th>
                  <th className="px-3 py-3 font-semibold">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy/[0.06]">
                {g.people.map((p) => {
                  const b = scoreBand(p.score);
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <Link href={`/admin/users/${p.id}`} className="font-semibold text-navy hover:underline">
                          {p.name || p.email.split("@")[0]}
                        </Link>
                        <span className="block text-[12.5px] text-slate-ink">{p.email}</span>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={b.tone}>
                          {p.score} · {b.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={SEGMENT_TONE[p.segment]}>{SEGMENT_LABEL[p.segment]}</Badge>
                        {p.cancelling && <Badge tone="maple" className="ml-1">renewal off</Badge>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{fmtNum(p.practice_sessions)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{fmtNum(p.free_sessions)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{fmtNum(p.minutes_7d)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{p.active_days_14}</td>
                      <td className="px-3 py-3">{p.installed ? <Badge tone="mint">on home screen</Badge> : <span className="text-slate-ink">browser</span>}</td>
                      <td className="px-3 py-3 text-slate-ink">{p.last_active ? fmtAgo(p.last_active) : "never"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHead title="Why people turn off renewal" sub="Answers from the in-app question and the follow-up e-mail." />
          {g && !g.cancellations.length && <Empty title="No answers yet" />}
          {g && g.cancellations.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1.5 px-5 pt-4">
                {Object.entries(g.reasons).map(([r, n]) => (
                  <Badge key={r} tone="navy">
                    {REASON_LABEL[r] ?? r}: {n}
                  </Badge>
                ))}
              </div>
              <ul className="divide-y divide-navy/[0.06] px-5">
                {g.cancellations.map((c, i) => (
                  <li key={i} className="py-3 text-[13.5px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/users/${c.user_id}`} className="font-semibold text-navy hover:underline">
                        {c.name || c.email}
                      </Link>
                      <Badge tone="maple">{REASON_LABEL[c.reason] ?? c.reason}</Badge>
                      <span className="text-slate-ink">{fmtDate(c.created_at)}</span>
                    </div>
                    {c.details && <p className="mt-1 text-slate-ink">{c.details}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card>
          <CardHead title="The rules" sub="Set in the database (private.engage_config); ask a developer to change a number." />
          <ul className="space-y-2 px-5 py-4 text-[13.5px] text-slate-ink">
            <li>
              <b className="text-navy">Free features:</b> {(rules.free_modules as string[] | undefined)?.join(", ") ?? "writing, listening, vocab, basics"}. They stay free for everyone.
            </li>
            <li>
              <b className="text-navy">Pop-up</b> after {String(rules.nudge_sessions ?? 15)} free sessions or {String(rules.nudge_minutes_today ?? 60)} free minutes in a day; at most {String(rules.nudge_max_per_day ?? 3)} a day, {String(rules.nudge_gap_minutes ?? 45)} minutes apart. Never on a question screen.
            </li>
            <li>
              <b className="text-navy">30-minute pause</b> only after {String(rules.heavy_sessions ?? 23)} free sessions and {String(rules.cap_minutes ?? 120)} free minutes within {String(rules.cap_window_hours ?? 3)} hours. Free again after {String(rules.cap_length_minutes ?? 30)} minutes.
            </li>
            <li>
              <b className="text-navy">Install reminder</b> after {String(rules.install_min_sessions ?? 8)} sessions (or 7 days): every {String(rules.install_every_days ?? 3)} days, at most {String(rules.install_max ?? 6)}, until the app is on the home screen. E-mail has the steps for their own phone.
            </li>
            <li>
              <b className="text-navy">Notifications off</b>: “Turn on notifications” e-mail every {String(rules.push_on_every_days ?? 2)} days, at most {String(rules.push_on_max ?? 15)}, to learners who practised today or yesterday and have no device registered (with the home-screen steps). From the second day away, the come-back e-mail carries the same steps instead. Stops as soon as one device is on.
            </li>
            <li>
              <b className="text-navy">Upgrade message</b> (“Ready for your NCLC 7?”) only once, after {String(rules.upgrade_min_sessions ?? 15)} sessions or {String(rules.upgrade_min_minutes_7d ?? 120)} minutes of practice in a week.
            </li>
            <li>
              <b className="text-navy">Every day, at most 2 notifications:</b> a morning one (8–11 am) for everyone who hasn’t practised yet that day, worded from their streak and how long they’ve been away, and an evening one at the time they chose (their streak reminder), or a “come back” note once they’ve been away 7+ days. Come-back e-mails on days {(rules.winback_email_days as number[] | undefined)?.join(", ") ?? "2, 4, 7, 14, 21, 30"}, moved by up to 2 days when the day’s e-mails are used up. A streak that can still be saved gets an e-mail every day, first in line. Nobody gets more than one reminder e-mail a day; everything stops after {String(rules.winback_stop_days ?? 30)} days.
            </li>
            <li>
              <b className="text-navy">Why did you cancel?</b> In the app once a day, plus an e-mail and a notification, then once more after {String(rules.cancel_every_days ?? 2)} days, until they answer.
            </li>
            <li>All messages go out in the learner’s own time zone, respect their e-mail and notification settings, and never reach blocked accounts.</li>
          </ul>
        </Card>
      </div>

      <Card>
        <CardHead title="Last 24 hours" />
        <ul className="grid grid-cols-1 gap-x-6 px-5 py-4 text-[13.5px] sm:grid-cols-2">
          {Object.keys(EVENT_LABEL).map((k) => (
            <li key={k} className="flex justify-between border-b border-navy/[0.05] py-1.5">
              <span className="text-slate-ink">{EVENT_LABEL[k]}</span>
              <span className="font-semibold tabular-nums text-navy">{g ? fmtNum(g.events_today[k] ?? 0) : "…"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
