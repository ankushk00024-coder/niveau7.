"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, Card, Empty, ErrorBox, inputCls, Skeleton } from "@/components/admin/control/ui";
import { ACTION_LABEL, fmtDate, fmtNum } from "@/lib/admin/format";
import type { AuditRow } from "@/lib/admin/types";

const PAGE = 50;
const ACTIONS = [
  { value: "", label: "All actions" },
  { value: "premium.", label: "Premium grants / revokes" },
  { value: "account.suspend", label: "Suspensions" },
  { value: "account.deactivate", label: "Deactivations" },
  { value: "account.restore", label: "Restorations" },
  { value: "account.delete", label: "Deletions" },
  { value: "admin.", label: "Role changes" },
];

export default function AuditPage() {
  return (
    <RequirePerm perm="users.view">
      <Audit />
    </RequirePerm>
  );
}

function Audit() {
  const { can } = useAdmin();
  const [admin, setAdmin] = useState("");
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [res, setRes] = useState<{ total: number; rows: AuditRow[]; admins: { id: string | null; email: string | null }[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin
      .audit({ adminId: admin || null, userId: /^[0-9a-f-]{36}$/i.test(user) ? user : null, action: action || null, from: from ? new Date(`${from}T00:00:00`).toISOString() : null, to: to ? new Date(`${to}T23:59:59`).toISOString() : null, limit: PAGE, offset: page * PAGE })
      .then(setRes)
      .catch((e: Error) => setErr(e.message));
  }, [admin, user, action, from, to, page]);
  useEffect(() => load(), [load]);
  return (
    <div className="space-y-5" data-testid="admin-audit">
      <div>
        <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Audit logs</h1>
        <p className="mt-1 text-[14px] text-slate-ink">
          Every administrative action, append-only. {can("audit.view") ? "You see all staff." : "You see your own actions."}
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label className="sr-only" htmlFor="audit-admin">Administrator</label>
        <select id="audit-admin" value={admin} onChange={(e) => { setAdmin(e.target.value); setPage(0); }} className={inputCls}>
          <option value="">All administrators</option>
          {res?.admins.filter((a) => a.id).map((a) => <option key={a.id!} value={a.id!}>{a.email}</option>)}
        </select>
        <label className="sr-only" htmlFor="audit-action">Action</label>
        <select id="audit-action" value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} className={inputCls}>
          {ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
        <label className="sr-only" htmlFor="audit-user">User ID</label>
        <input id="audit-user" value={user} onChange={(e) => { setUser(e.target.value.trim()); setPage(0); }} placeholder="Target user ID" className={inputCls} />
        <label className="sr-only" htmlFor="audit-from">From</label>
        <input id="audit-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} className={inputCls} />
        <label className="sr-only" htmlFor="audit-to">To</label>
        <input id="audit-to" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} className={inputCls} />
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      <Card className="overflow-hidden">
        {!res ? (
          <div className="p-5"><Skeleton className="h-60" /></div>
        ) : !res.rows.length ? (
          <Empty title="No matching actions" />
        ) : (
          <ul className="divide-y divide-navy/[0.06]" data-testid="audit-list">
            {res.rows.map((r) => (
              <li key={r.id} className="px-5 py-3 text-[13.5px]">
                <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1">
                  <Badge tone={r.action.startsWith("account.delete") || r.action.startsWith("account.suspend") || r.action.startsWith("account.deactivate") ? "maple" : r.action.startsWith("premium") ? "gold" : "navy"}>{ACTION_LABEL[r.action] ?? r.action}</Badge>
                  <span className="text-navy">
                    {r.target_user_id && r.target_email !== "(deleted account)" ? <Link href={`/admin/users/${r.target_user_id}`} className="font-medium hover:underline">{r.target_email ?? r.target_user_id}</Link> : <span className="font-medium">{r.target_email ?? "—"}</span>}
                  </span>
                  <span className="ml-auto text-slate-ink">{r.admin_email ?? "system"} · {fmtDate(r.created_at, true)}</span>
                  <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id} className="rounded-lg px-2 py-1 text-[12.5px] font-semibold text-navy-600 hover:bg-light">
                    {open === r.id ? "Hide" : "Details"}
                  </button>
                </div>
                {open === r.id && (
                  <div className="mt-2 grid gap-2 rounded-xl bg-light/70 p-3 font-mono text-[12px] text-navy sm:grid-cols-2">
                    <div><span className="text-slate-ink">reason:</span> {r.reason ?? "—"}</div>
                    <div><span className="text-slate-ink">role:</span> {r.admin_role ?? "—"} <span className="text-slate-ink">ref:</span> {r.ref ?? "—"}</div>
                    <div><span className="text-slate-ink">before:</span> {JSON.stringify(r.before)}</div>
                    <div><span className="text-slate-ink">after:</span> {JSON.stringify(r.after)}</div>
                    <div className="sm:col-span-2"><span className="text-slate-ink">request:</span> {r.meta?.ip ?? "—"} · {r.meta?.ua ?? "—"}</div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {res && res.total > PAGE && (
          <div className="flex items-center justify-between border-t border-navy/[0.06] px-4 py-3 text-[13.5px] text-slate-ink">
            <span>{page * PAGE + 1}–{Math.min(res.total, (page + 1) * PAGE)} of {fmtNum(res.total)}</span>
            <span className="flex gap-1">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
              <button type="button" disabled={(page + 1) * PAGE >= res.total} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
            </span>
          </div>
        )}
      </Card>
    </div>
  );
}
