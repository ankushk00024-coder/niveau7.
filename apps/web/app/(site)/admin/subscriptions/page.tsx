"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm, useAdmin } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Segmented, Skeleton, Stat } from "@/components/admin/control/ui";
import { BarList } from "@/components/admin/control/charts";
import { fmtDate, fmtMoney, fmtNum, pct, planLabel } from "@/lib/admin/format";
import type { AdminCancellation, AdminSubscriptions } from "@/lib/admin/types";
import { REASON_LABEL } from "@/lib/admin/engage";

type Status = "all" | "paid" | "complimentary" | "cancelled" | "failed";
const PAGE = 25;

export default function SubscriptionsPage() {
  return (
    <RequirePerm perm="subs.view">
      <Subs />
    </RequirePerm>
  );
}

function Subs() {
  const { can } = useAdmin();
  const [status, setStatus] = useState<Status>("all");
  const [page, setPage] = useState(0);
  const [s, setS] = useState<AdminSubscriptions | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.subscriptions(status, PAGE, page * PAGE).then(setS).catch((e: Error) => setErr(e.message));
  }, [status, page]);
  useEffect(() => load(), [load]);
  const st = s?.stats;
  const live = (st?.paying_live ?? 0) > 0;
  return (
    <div className="space-y-6" data-testid="admin-subscriptions">
      <div>
        <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">Subscriptions</h1>
        <p className="mt-1 text-[14px] text-slate-ink">Paid subscriptions come from Stripe webhooks (Stripe is the source of truth). Complimentary access is granted by staff.</p>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}
      {!st ? (
        !err && <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
            <Stat label="Paying subscribers" value={fmtNum(st.paying)} sub={live ? `${st.paying_live} live` : st.paying ? "all in Stripe test mode" : undefined} />
            <Stat label="Complimentary" value={fmtNum(st.complimentary)} sub="Granted by staff" tone="gold" />
            <Stat label="MRR" value={st.mrr == null ? "—" : fmtMoney(live ? st.mrr : st.mrr_test ?? 0)} sub={st.mrr == null ? "Finance access needed" : live ? "Live subscriptions" : "Test mode"} tone="navy" />
            <Stat label="Conversion" value={pct(st.ever_paid, st.users)} sub={`${st.ever_paid} of ${st.users} users ever paid`} tone="mint" />
            <Stat label="Active" value={fmtNum(st.active)} sub={`${st.cancelling} with auto-pay off`} tone="mint" />
            <Stat label="Past due" value={fmtNum(st.past_due)} sub={`${st.failed_payments_30d} failed payments (30 days)`} tone="maple" />
            <Stat label="Cancelled" value={fmtNum(st.cancelled)} tone="slate" />
            <Stat label="Expired grants" value={fmtNum(st.expired)} tone="slate" />
          </div>
          {st.by_plan && (
            <Card>
              <CardHead title="Revenue by plan" sub="Succeeded payments minus refunds" />
              <div className="p-5">
                <BarList rows={st.by_plan.map((p) => ({ label: `${planLabel(p.plan)}${p.livemode ? "" : " (test)"}`, value: p.revenue, sub: `${p.subs} subscriptions` }))} format={(v) => fmtMoney(v)} />
              </div>
            </Card>
          )}
        </>
      )}
      {s && s.expiring.length > 0 && (
        <Card>
          <CardHead title="Expiring in the next 7 days" />
          <ul className="divide-y divide-navy/[0.06] text-[13.5px]">
            {s.expiring.map((e, i) => (
              <li key={i} className="flex justify-between gap-2 px-5 py-2.5">
                <Link href={`/admin/users/${e.user_id}`} className="font-medium text-navy hover:underline">{e.email}</Link>
                <span className="text-slate-ink">{e.source === "stripe" ? "Paid, not renewing" : "Complimentary"} · {fmtDate(e.ends_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="overflow-hidden">
        <CardHead
          title="All subscriptions and grants"
          right={
            <Segmented
              label="Status"
              value={status}
              onChange={(v) => {
                setStatus(v);
                setPage(0);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "paid", label: "Paid" },
                { value: "complimentary", label: "Complimentary" },
                { value: "cancelled", label: "Cancelled" },
                { value: "failed", label: "Failed / past due" },
              ]}
            />
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-[13.5px]" data-testid="subs-table">
            <thead className="bg-light/60 text-[12.5px] text-slate-ink">
              <tr><th className="px-5 py-2.5 font-semibold">User</th><th className="px-3 py-2.5 font-semibold">Source</th><th className="px-3 py-2.5 font-semibold">Plan</th><th className="px-3 py-2.5 font-semibold">Status</th><th className="px-3 py-2.5 font-semibold">Started</th><th className="px-3 py-2.5 font-semibold">Paid so far</th><th className="px-3 py-2.5 font-semibold">Ends / renews</th><th className="px-3 py-2.5 font-semibold">Reference</th></tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {!s ? (
                <tr><td colSpan={8} className="p-4"><Skeleton className="h-10" /></td></tr>
              ) : (
                s.rows.map((r) => (
                  <tr key={`${r.source}${r.id}`}>
                    <td className="px-5 py-2.5">{r.user_id ? <Link href={`/admin/users/${r.user_id}`} className="font-medium text-navy hover:underline">{r.email}</Link> : <span className="text-slate-ink">(deleted account)</span>}</td>
                    <td className="px-3 py-2.5">{r.source === "stripe" ? <>Stripe{!r.livemode && <Badge tone="gold" className="ml-1.5">test</Badge>}</> : <Badge tone="gold">Complimentary</Badge>}</td>
                    <td className="px-3 py-2.5 text-navy">{planLabel(r.plan_id)}</td>
                    <td className="px-3 py-2.5"><Badge tone={["active", "trialing"].includes(r.status) ? (r.cancel_at_period_end ? "gold" : "mint") : ["canceled", "revoked", "expired"].includes(r.status) ? "slate" : "maple"}>{r.cancel_at_period_end ? "auto-pay off" : r.status === "canceled" ? "cancelled" : r.status}</Badge></td>
                    <td className="px-3 py-2.5 text-slate-ink">{fmtDate(r.created_at)}</td>
                    <td className="px-3 py-2.5 tabular-nums text-navy">{r.source === "stripe" && r.paid_total != null ? fmtMoney(r.paid_total) : "—"}</td>
                    <td className="px-3 py-2.5 text-slate-ink">{r.ends_at ? fmtDate(r.ends_at) : r.source === "complimentary" ? "No end" : "—"}</td>
                    <td className="px-3 py-2.5">
                      {r.source === "stripe" && can("subs.finance") ? (
                        <a href={`https://dashboard.stripe.com/${r.livemode ? "" : "test/"}subscriptions/${r.ref}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[12px] text-navy-600 hover:underline">{r.ref} <ExternalLink size={12} /></a>
                      ) : (
                        <span className="text-[12.5px] text-slate-ink">{r.reason ? `“${r.reason}”` : r.source === "stripe" ? r.ref : "—"}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {s && !s.rows.length && <Empty title="Nothing here yet" />}
        {s && (page > 0 || s.rows.length === PAGE) && (
          <div className="flex justify-end gap-1 border-t border-navy/[0.06] px-4 py-3">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button type="button" disabled={s.rows.length < PAGE} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}
      </Card>
      <Cancellations />
    </div>
  );
}

/** Everyone who stopped paying: auto-pay off (still has access) first, then cancelled. Same list as Users → "Cancelled or auto-pay off". */
function Cancellations() {
  const [rows, setRows] = useState<AdminCancellation[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.cancellations().then(setRows).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => load(), [load]);
  const off = rows?.filter((r) => r.cancel.state === "autopay_off") ?? [];
  const ended = rows?.filter((r) => r.cancel.state === "cancelled") ?? [];
  return (
    <Card data-testid="cancellations">
      <CardHead
        title="Cancellations"
        sub={rows ? `${off.length} with auto-pay off (still have access) · ${ended.length} cancelled. Win-back e-mails and notifications go out by themselves.` : "People who turned auto-pay off or whose paid subscription ended"}
        right={<Link href="/admin/users?filter=cancelled_any" className="text-[13px] font-medium text-navy-600 hover:underline">Open in Users</Link>}
      />
      {err && <div className="p-4"><ErrorBox code={err} onRetry={load} /></div>}
      {!rows ? (
        !err && <div className="p-4"><Skeleton className="h-16" /></div>
      ) : !rows.length ? (
        <Empty title="Nobody has cancelled" sub="When someone turns auto-pay off or their subscription ends, they appear here." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13.5px]" data-testid="cancellations-table">
            <thead className="bg-light/60 text-[12.5px] text-slate-ink">
              <tr><th className="px-5 py-2.5 font-semibold">User</th><th className="px-3 py-2.5 font-semibold">What happened</th><th className="px-3 py-2.5 font-semibold">Access</th><th className="px-3 py-2.5 font-semibold">Paid so far</th><th className="px-3 py-2.5 font-semibold">Why (their answer)</th><th className="px-3 py-2.5 font-semibold">Win-back sent</th></tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {[...off, ...ended].map((r) => (
                <tr key={r.user_id}>
                  <td className="px-5 py-2.5">
                    <Link href={`/admin/users/${r.user_id}?tab=subscription`} className="font-medium text-navy hover:underline">{r.name || r.email}</Link>
                    {r.name && <span className="block text-[12px] text-slate-ink">{r.email}</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge tone="maple">{r.cancel.state === "autopay_off" ? "Auto-pay off" : "Cancelled"}</Badge>
                    {!r.cancel.live && <Badge tone="gold" className="ml-1.5">test</Badge>}
                    <span className="mt-0.5 block text-[12px] text-slate-ink">{r.at ? fmtDate(r.at, true) : "—"} · {planLabel(r.cancel.plan)}</span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-ink">{r.cancel.state === "autopay_off" ? `Until ${fmtDate(r.cancel.ends_at)}` : "Ended"}</td>
                  <td className="px-3 py-2.5 tabular-nums text-navy">{fmtMoney(r.paid)}</td>
                  <td className="px-3 py-2.5 text-slate-ink">{r.reason ? `${REASON_LABEL[r.reason.reason] ?? r.reason.reason}${r.reason.details ? `: “${r.reason.details}”` : ""}` : "Not answered yet"}</td>
                  <td className="px-3 py-2.5 tabular-nums text-navy">{r.messages}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
