"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Crown } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, CardHead, ErrorBox, Skeleton, Stat } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate, fmtNum, PLAN_LABEL } from "@/lib/admin/format";
import type { AdminSquad } from "@/lib/admin/types";

export default function SquadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <RequirePerm perm="users.view">
      <Squad id={id} />
    </RequirePerm>
  );
}

const SKILL: Record<string, string> = { listening: "Listening", reading: "Reading", writing: "Writing", speaking: "Speaking" };

function Squad({ id }: { id: string }) {
  const [s, setS] = useState<AdminSquad | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.squad(id).then(setS).catch((e: Error) => setErr(e.message));
  }, [id]);
  useEffect(() => load(), [load]);
  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!s) return <Skeleton className="h-96" />;
  const week = s.members.reduce((a, m) => a + (m.minutes_week ?? 0), 0);
  const today = s.members.reduce((a, m) => a + (m.minutes_today ?? 0), 0);

  return (
    <div className="space-y-6" data-testid="admin-squad">
      <Link href="/admin/squads" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-navy">
        <ArrowLeft size={16} /> All squads
      </Link>
      <div>
        <h1 className="text-[1.6rem] font-bold text-navy">{s.name}</h1>
        <p className="text-[13.5px] text-slate-ink">
          Created {fmtDate(s.created_at)}
          {s.exam ? ` · ${s.exam.replace("_", " ")}` : ""}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Members" value={`${s.members.length} / ${s.max_members}`} />
        <Stat label="Minutes today" value={fmtNum(today)} />
        <Stat label="Minutes this week" value={fmtNum(week)} />
        <Stat label="Paying members" value={fmtNum(s.members.filter((m) => /^(premium|pro)/.test(m.plan)).length)} />
      </div>
      <Card>
        <CardHead title="Leaderboard" sub="The same ranking members see in the app (minutes this week). Members choose whether their level is shown to each other; staff always see it." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13.5px]">
            <thead className="border-b border-navy/[0.07] bg-light/60 text-[12.5px] text-slate-ink">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-3 py-3 font-semibold">Member</th>
                <th className="px-3 py-3 font-semibold">Plan</th>
                <th className="px-3 py-3 text-right font-semibold">Level</th>
                <th className="px-3 py-3 font-semibold">Best skill</th>
                <th className="px-3 py-3 text-right font-semibold">Today</th>
                <th className="px-3 py-3 text-right font-semibold">Week</th>
                <th className="px-3 py-3 text-right font-semibold">Streak</th>
                <th className="px-3 py-3 font-semibold">Joined</th>
                <th className="px-3 py-3 font-semibold">Last active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {s.members.map((m, i) => (
                <tr key={m.user_id}>
                  <td className="px-4 py-3 font-bold text-navy">{i + 1}</td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/users/${m.user_id}`} className="inline-flex items-center gap-1.5 font-semibold text-navy hover:underline">
                      {m.name || m.email.split("@")[0]}
                      {m.owner && <Crown size={14} className="text-[#a87900]" aria-label="Owner" />}
                    </Link>
                    <span className="block text-[12.5px] text-slate-ink">{m.email}</span>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={/^(premium|pro)/.test(m.plan) ? "mint" : "slate"}>{PLAN_LABEL[m.plan] ?? m.plan}</Badge>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{m.level != null ? `NCLC ${m.level}` : "—"}</td>
                  <td className="px-3 py-3">{m.best_skill ? SKILL[m.best_skill] ?? m.best_skill : "—"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{fmtNum(m.minutes_today ?? 0)} min</td>
                  <td className="px-3 py-3 text-right tabular-nums">{fmtNum(m.minutes_week ?? 0)} min</td>
                  <td className="px-3 py-3 text-right tabular-nums">{m.streak ?? 0}</td>
                  <td className="px-3 py-3 text-slate-ink">{fmtDate(m.joined_at)}</td>
                  <td className="px-3 py-3 text-slate-ink">{m.last_active ? fmtAgo(m.last_active) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
