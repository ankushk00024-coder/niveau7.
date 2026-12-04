"use client";

import Link from "next/link";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Skeleton, UserAvatar } from "@/components/admin/control/ui";
import { ACTION_LABEL, fmtAgo, fmtDate, ROLE_LABEL } from "@/lib/admin/format";

/** The signed-in staff member: identity, role, permissions and their recent admin actions. */
export default function AdminProfilePage() {
  const { me, error, reload } = useAdmin();
  if (error) return <ErrorBox code={error} onRetry={reload} />;
  if (!me) return <Skeleton className="h-80" />;
  return (
    <div className="space-y-6" data-testid="admin-profile">
      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar name={me.name} email={me.email} src={me.avatar} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="text-[1.5rem] font-semibold text-navy">{me.name || me.email}</h1>
            <p className="text-[14px] text-slate-ink">{me.email}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="ink">{ROLE_LABEL[me.role] ?? me.role}</Badge>
              {me.blocked && <Badge tone="maple">blocked</Badge>}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[13.5px]">
            <dt className="text-slate-ink">Last sign-in</dt>
            <dd className="font-medium text-navy">{fmtDate(me.last_sign_in_at, true)}</dd>
            <dt className="text-slate-ink">Account created</dt>
            <dd className="font-medium text-navy">{fmtDate(me.created_at)}</dd>
          </dl>
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHead title="Your permissions" />
          <div className="flex flex-wrap gap-1.5 p-5">
            {me.perms.length ? me.perms.map((p) => <Badge key={p} tone="slate">{p}</Badge>) : <span className="text-[13.5px] text-slate-ink">Content tools only.</span>}
          </div>
        </Card>
        <Card>
          <CardHead title="Your recent actions" right={<Link href="/admin/audit" className="text-[13px] font-semibold text-navy-600 hover:underline">Audit log</Link>} />
          {me.recent.length ? (
            <ul className="divide-y divide-navy/[0.06] text-[13.5px]">
              {me.recent.map((r) => (
                <li key={r.id} className="flex justify-between gap-2 px-5 py-2.5">
                  <span className="text-navy">
                    {ACTION_LABEL[r.action] ?? r.action}
                    {r.target_user_id && r.target_email !== "(deleted account)" ? <> · <Link href={`/admin/users/${r.target_user_id}`} className="hover:underline">{r.target_email}</Link></> : r.target_email ? ` · ${r.target_email}` : ""}
                  </span>
                  <span className="shrink-0 text-slate-ink">{fmtAgo(r.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No admin actions yet" />
          )}
        </Card>
      </div>
    </div>
  );
}
