"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, Minus, Search, ShieldCheck } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Dialog, Empty, ErrorBox, errorText, Field, inputCls, Skeleton, Spinner, UserAvatar, useToast } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate, ROLE_LABEL } from "@/lib/admin/format";
import type { AdminRole, FoundUser, StaffRow } from "@/lib/admin/types";

const MATRIX: [string, boolean, boolean, boolean][] = [
  ["View users, profiles and learning activity", true, true, true],
  ["View subscription status", true, true, true],
  ["See payment history and revenue", true, true, false],
  ["Platform analytics and CSV export", true, true, false],
  ["Grant / revoke complimentary Premium", true, true, false],
  ["Suspend, restore and deactivate accounts", true, true, false],
  ["Permanently delete accounts", true, false, false],
  ["Grant lifetime Premium", true, false, false],
  ["Manage administrators and roles", true, false, false],
  ["Read the full audit log (others see their own)", true, false, false],
];
const ROLES: AdminRole[] = ["super_admin", "admin", "support", "content_editor", "examiner", "learner"];

export default function AdministratorsPage() {
  return (
    <RequirePerm perm="users.view">
      <Admins />
    </RequirePerm>
  );
}

function Admins() {
  const { can, me } = useAdmin();
  const [rows, setRows] = useState<StaffRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ id: string; email: string; role: AdminRole } | null>(null);
  const [add, setAdd] = useState(false);
  const load = useCallback(() => {
    setErr(null);
    data.admin.staff().then(setRows).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  const manage = can("admins.manage");
  return (
    <div className="space-y-6" data-testid="admin-administrators">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Administrators</h1>
          <p className="mt-1 text-[14px] text-slate-ink">Staff accounts and what each role can do. Roles are checked by the database on every action.</p>
        </div>
        {manage && <button type="button" onClick={() => setAdd(true)} className={btnPrimary} data-testid="add-staff"><ShieldCheck size={16} /> Add staff member</button>}
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      <Card className="overflow-hidden">
        {!rows ? (
          <div className="p-5"><Skeleton className="h-40" /></div>
        ) : rows.length ? (
          <ul className="divide-y divide-navy/[0.06]" data-testid="staff-list">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <UserAvatar name={r.name} email={r.email} src={r.avatar} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{r.name || r.email}{r.id === me?.id && <span className="ml-1.5 text-[12.5px] font-normal text-slate-ink">(you)</span>}</p>
                  <p className="text-[13px] text-slate-ink">{r.email} · signed in {fmtAgo(r.last_sign_in_at)} · last admin action {r.last_action ? fmtAgo(r.last_action) : "never"}</p>
                </div>
                <Badge tone={r.role === "super_admin" ? "ink" : r.role === "admin" ? "navy" : "slate"}>{ROLE_LABEL[r.role] ?? r.role}</Badge>
                {r.status !== "active" && <Badge tone="maple">{r.status}</Badge>}
                {manage && r.id !== me?.id && <button type="button" onClick={() => setEdit({ id: r.id, email: r.email, role: r.role })} className={btnGhost + " h-9"}>Change role</button>}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="No staff accounts" />
        )}
      </Card>
      <Card>
        <CardHead title="Role permissions" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13.5px]">
            <thead className="bg-light/60 text-[12.5px] text-slate-ink">
              <tr><th className="px-5 py-2.5 font-semibold">Permission</th><th className="px-3 py-2.5 text-center font-semibold">Super admin</th><th className="px-3 py-2.5 text-center font-semibold">Admin</th><th className="px-3 py-2.5 text-center font-semibold">Support</th></tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {MATRIX.map(([k, ...v]) => (
                <tr key={k}>
                  <td className="px-5 py-2.5 text-navy">{k}</td>
                  {v.map((ok, i) => <td key={i} className="px-3 py-2.5 text-center">{ok ? <Check size={16} className="mx-auto text-mint" aria-label="yes" /> : <Minus size={16} className="mx-auto text-slate-ink/50" aria-label="no" />}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-navy/[0.06] px-5 py-3 text-[12.5px] text-slate-ink">The first super admin is created on the server (never from the browser). Nobody can change their own role, and the last super admin can't be removed.</p>
      </Card>
      <RoleDialog edit={edit} onClose={() => setEdit(null)} onDone={load} />
      <AddStaff open={add} onClose={() => setAdd(false)} onPick={(u) => { setAdd(false); setEdit({ id: u.id, email: u.email, role: "support" }); }} />
    </div>
  );
}

function RoleDialog({ edit, onClose, onDone }: { edit: { id: string; email: string; role: AdminRole } | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [role, setRole] = useState<AdminRole>("support");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (edit) {
      setRole(edit.role);
      setReason("");
      setErr(null);
    }
  }, [edit]);
  return (
    <Dialog open={!!edit} onClose={onClose} title={`Role for ${edit?.email ?? ""}`}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!edit) return;
          setBusy(true);
          setErr(null);
          try {
            await data.admin.setRole(edit.id, role, reason.trim());
            toast(`${edit.email} is now ${ROLE_LABEL[role]}.`);
            onDone();
            onClose();
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Role" htmlFor="role-select">
          <select id="role-select" value={role} onChange={(e) => setRole(e.target.value as AdminRole)} className={inputCls + " w-full"}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </Field>
        <Field label="Reason" htmlFor="role-reason">
          <input id="role-reason" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} required className={inputCls + " w-full"} />
        </Field>
        {role === "super_admin" && <p className="rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] text-[#6b4b00]">Super admins can delete accounts and manage every role. Grant this only to people who own the business.</p>}
        {err && <p role="alert" className="text-[13.5px] font-medium text-maple">{errorText(err)}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy || reason.trim().length < 3 || role === edit?.role} className={btnPrimary} data-testid="role-save">{busy && <Spinner />} Save role</button>
        </div>
      </form>
    </Dialog>
  );
}

function AddStaff({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (u: FoundUser) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<FoundUser[] | null>(null);
  return (
    <Dialog open={open} onClose={onClose} title="Add a staff member">
      <p className="mb-3 text-[14px] text-slate-ink">The person must already have a Parlé 7 account. Find them, then choose their role.</p>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setRows(await data.admin.findUser(q.trim()).catch(() => []));
        }}
      >
        <label htmlFor="staff-q" className="sr-only">E-mail or name</label>
        <input id="staff-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="E-mail or name" className={inputCls + " flex-1"} />
        <button type="submit" className={btnPrimary}><Search size={16} /> Find</button>
      </form>
      {rows && (
        <ul className="mt-3 divide-y divide-navy/[0.06] rounded-xl border border-navy/[0.08]">
          {rows.length ? rows.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => onPick(u)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-light">
                <UserAvatar name={u.name} email={u.email} src={u.avatar} size={30} />
                <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold text-navy">{u.name || u.email}</span><span className="block truncate text-[12.5px] text-slate-ink">{u.email}</span></span>
              </button>
            </li>
          )) : <li className="px-3 py-3 text-[13.5px] text-slate-ink">No account found.</li>}
        </ul>
      )}
      <p className="mt-4 text-[12.5px] text-slate-ink">Learners' profiles: <Link href="/admin/users" className="underline">Users</Link>.</p>
    </Dialog>
  );
}
