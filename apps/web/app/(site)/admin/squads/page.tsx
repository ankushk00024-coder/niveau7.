"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Skeleton, Stat } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate, fmtNum, PLAN_LABEL } from "@/lib/admin/format";
import type { AdminSquadRow } from "@/lib/admin/types";

export default function SquadsPage() {
  return (
    <RequirePerm perm="users.view">
      <Squads />
    </RequirePerm>
  );
}

function Squads() {
  const [rows, setRows] = useState<AdminSquadRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.squads().then(setRows).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  const members = rows?.reduce((a, r) => a + r.members, 0) ?? 0;
  const active = rows?.filter((r) => r.last_active && Date.now() - Date.parse(r.last_active) < 7 * 86_400_000).length ?? 0;

  return (
    <div className="space-y-6" data-testid="admin-squads">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Squads" value={rows ? fmtNum(rows.length) : "…"} />
        <Stat label="Members" value={rows ? fmtNum(members) : "…"} />
        <Stat label="Active this week" value={rows ? fmtNum(active) : "…"} sub="a member practised in the last 7 days" />
        <Stat label="Minutes this week" value={rows ? fmtNum(rows.reduce((a, r) => a + r.minutes_week, 0)) : "…"} />
      </div>
      <Card>
        <CardHead title="All squads" sub="Private invite-link groups. Open one to see its leaderboard." />
        {err && <ErrorBox code={err} onRetry={load} />}
        {!rows && !err && <Skeleton className="m-5 h-48" />}
        {rows && !rows.length && <Empty title="No squads yet" sub="A Premium or Pro learner creates one from the Squad tab and shares the link." />}
        {rows && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13.5px]">
              <thead className="border-b border-navy/[0.07] bg-light/60 text-[12.5px] text-slate-ink">
                <tr>
                  <th className="px-4 py-3 font-semibold">Squad</th>
                  <th className="px-3 py-3 font-semibold">Owner</th>
                  <th className="px-3 py-3 text-right font-semibold">Members</th>
                  <th className="px-3 py-3 text-right font-semibold">Minutes (week)</th>
                  <th className="px-3 py-3 font-semibold">Last active</th>
                  <th className="px-3 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy/[0.06]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <Link href={`/admin/squads/${r.id}`} className="font-semibold text-navy hover:underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      {r.owner_id ? (
                        <Link href={`/admin/users/${r.owner_id}`} className="text-navy hover:underline">
                          {r.owner_name || r.owner_email}
                        </Link>
                      ) : (
                        "—"
                      )}
                      <Badge tone={r.owner_plan.startsWith("pro") || r.owner_plan.startsWith("premium") ? "mint" : "slate"} className="ml-1.5">
                        {PLAN_LABEL[r.owner_plan] ?? r.owner_plan}
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {r.members} / {r.max_members}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{fmtNum(r.minutes_week)}</td>
                    <td className="px-3 py-3 text-slate-ink">{r.last_active ? fmtAgo(r.last_active) : "—"}</td>
                    <td className="px-3 py-3 text-slate-ink">{fmtDate(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
