"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Ban, CreditCard, Gift, Settings, Star, UserPlus, XCircle, GraduationCap } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { btnGhost, Card, Empty, ErrorBox, Skeleton } from "@/components/admin/control/ui";
import { fmtAgo, fmtDate } from "@/lib/admin/format";
import type { AdminNotification, AdminNotificationKind, AdminSubscriptions } from "@/lib/admin/types";
import { cn } from "@/lib/cn";

const ICON: Record<AdminNotificationKind, typeof UserPlus> = {
  registration: UserPlus,
  purchase: CreditCard,
  cancellation: XCircle,
  payment_failed: AlertTriangle,
  suspension: Ban,
  premium_grant: Gift,
  unusual_activity: AlertTriangle,
  review: Star,
  instructor: GraduationCap,
};

export default function AdminNotificationsPage() {
  return (
    <RequirePerm perm="notifications.view">
      <Notifications />
    </RequirePerm>
  );
}

function Notifications() {
  const [n, setN] = useState<{ unread: number; rows: AdminNotification[] } | null>(null);
  const [exp, setExp] = useState<AdminSubscriptions["expiring"]>([]);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback((markSeen = false) => {
    setErr(null);
    data.admin
      .notifications(100)
      .then(async (r) => {
        setN(r); // new items stay highlighted for this visit
        if (markSeen && r.unread > 0) {
          // opening the page counts as reading it: clear the bell dot and the sidebar count right away
          await data.admin.markNotificationsRead(null).catch(() => {});
          window.dispatchEvent(new Event("n7:admin-notifications"));
        }
      })
      .catch((e: Error) => setErr(e.message));
    data.admin.subscriptions("all", 1, 0).then((s) => setExp(s.expiring)).catch(() => {});
  }, []);
  useEffect(() => load(true), [load]);
  async function readAll() {
    await data.admin.markNotificationsRead(null);
    window.dispatchEvent(new Event("n7:admin-notifications"));
    load();
  }
  return (
    <div className="space-y-6" data-testid="admin-notifications">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Notifications</h1>
          <p className="mt-1 text-[14px] text-slate-ink">{n ? `${n.unread} unread` : "Loading…"} · choose what you receive in Settings.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={readAll} disabled={!n?.unread} className={btnGhost} data-testid="read-all">Mark all read</button>
          <Link href="/admin/settings" className={btnGhost}><Settings size={15} /> Settings</Link>
        </div>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {exp.length > 0 && (
        <Card className="border-gold/40 bg-gold/[0.06] p-4">
          <p className="text-[14px] font-semibold text-navy">{exp.length} Premium {exp.length === 1 ? "access ends" : "accesses end"} in the next 7 days</p>
          <ul className="mt-1.5 space-y-0.5 text-[13.5px] text-slate-ink">
            {exp.slice(0, 5).map((e, i) => (
              <li key={i}><Link href={`/admin/users/${e.user_id}`} className="font-medium text-navy hover:underline">{e.email}</Link> · {e.source === "stripe" ? "paid, not renewing" : "complimentary"} · {fmtDate(e.ends_at)}</li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="overflow-hidden">
        {!n ? (
          <div className="p-5"><Skeleton className="h-60" /></div>
        ) : !n.rows.length ? (
          <Empty title="No notifications" sub="New registrations, purchases, cancellations, failed payments and suspensions appear here." />
        ) : (
          <ul className="divide-y divide-navy/[0.06]" data-testid="admin-notification-list">
            {n.rows.map((x) => {
              const Icon = ICON[x.kind];
              return (
                <li key={x.id} className={cn("flex items-start gap-3 px-5 py-3.5", !x.read && "bg-navy-600/[0.04]")}>
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", x.kind === "payment_failed" || x.kind === "unusual_activity" ? "bg-maple/10 text-maple" : "bg-light text-navy")}>
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-[14px] text-navy", !x.read && "font-semibold")}>{x.title}</p>
                    <p className="truncate text-[13px] text-slate-ink">
                      {x.user_id ? <Link href={`/admin/users/${x.user_id}`} className="hover:underline">{x.body}</Link> : x.body}
                    </p>
                  </div>
                  <span className="shrink-0 text-[12.5px] text-slate-ink" title={fmtDate(x.created_at, true)}>{fmtAgo(x.created_at)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
