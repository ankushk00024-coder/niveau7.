"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Search } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { RefundDialog } from "@/components/admin/control/RefundDialog";
import { Badge, btnGhost, Card, CardHead, Empty, ErrorBox, errorText, inputCls, Skeleton, Stat, UserAvatar } from "@/components/admin/control/ui";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/admin/format";
import type { AdminRefunds, RefundPayment, RefundPerson, RefundRow } from "@/lib/admin/types";
import { planShort, REFUND_REASON } from "@/lib/admin/refund";

const PAGE = 25;

export default function RefundsPage() {
  return (
    <RequirePerm perm="subs.refund">
      <Refunds />
    </RequirePerm>
  );
}

function Refunds() {
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<RefundPerson[] | null>(null);
  const [list, setList] = useState<AdminRefunds | null>(null);
  const [page, setPage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [open, setOpen] = useState<{ person: RefundPerson; payment: RefundPayment } | null>(null);
  const turn = useRef(0);

  // "Refund" on a learner's profile opens this page with that person already found
  useEffect(() => {
    const user = new URLSearchParams(window.location.search).get("user");
    if (user) setQ(user);
  }, []);

  const search = useCallback((text: string) => {
    const mine = ++turn.current;
    setSearchErr(null);
    data.admin
      .refundPeople(text.trim() || null)
      .then((r) => mine === turn.current && setPeople(r))
      .catch((e: Error) => mine === turn.current && setSearchErr(e.message));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => search(q), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, search]);

  const load = useCallback(() => {
    setErr(null);
    data.admin.refunds(PAGE, page * PAGE).then(setList).catch((e: Error) => setErr(e.message));
  }, [page]);
  useEffect(() => load(), [load]);

  const st = list?.stats;
  return (
    <div className="space-y-6" data-testid="admin-refunds">
      <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">Refunds</h1>

      {st ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <Stat label="Refunded in total" value={fmtMoney(st.total)} sub={`${fmtNum(st.count)} ${st.count === 1 ? "refund" : "refunds"}`} tone="maple" testId="refund-total" />
          <Stat label="Last 30 days" value={fmtMoney(st.last_30d)} tone="maple" />
          <Stat label="People refunded" value={fmtNum(st.people)} tone="slate" />
          <Stat label="Revenue after refunds" value={fmtMoney(st.revenue)} sub="Live payments, all time" tone="mint" testId="refund-revenue" />
        </div>
      ) : (
        !err && <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      )}

      <Card>
        <CardHead title="Refund someone" sub="Search everyone registered on Parlé 7. Without a search you see who paid last." />
        <div className="border-b border-navy/[0.06] p-4 sm:px-5">
          <label htmlFor="refund-q" className="sr-only">Name or e-mail</label>
          <div className="relative max-w-xl">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-ink" aria-hidden />
            <input id="refund-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or e-mail" autoComplete="off" className={`${inputCls} w-full pl-10`} data-testid="refund-search" />
          </div>
        </div>
        {searchErr && <div className="p-4"><ErrorBox code={searchErr} onRetry={() => search(q)} /></div>}
        {!people ? (
          !searchErr && <div className="p-4"><Skeleton className="h-20" /></div>
        ) : !people.length ? (
          <Empty title={q ? "Nobody matches" : "Nobody has paid yet"} sub={q ? "Check the spelling, or try their e-mail." : undefined} />
        ) : (
          <ul className="divide-y divide-navy/[0.06]" data-testid="refund-people">
            {people.map((p) => (
              <li key={p.id} className="px-4 py-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <UserAvatar name={p.name} email={p.email} src={p.avatar} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/users/${p.id}?tab=subscription`} className="block truncate text-[14.5px] font-semibold text-navy hover:underline">{p.name || p.email}</Link>
                    <p className="truncate text-[13px] text-slate-ink">{p.name ? p.email : `Joined ${fmtDate(p.joined)}`}</p>
                  </div>
                </div>
                {p.payments.length ? (
                  <ul className="mt-3 space-y-2 sm:pl-12">
                    {p.payments.map((x) => (
                      <PaymentLine key={x.id} p={x} onRefund={() => setOpen({ person: p, payment: x })} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[13px] text-slate-ink sm:pl-12">No payments, so there is nothing to refund.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="overflow-hidden">
        <CardHead title="Refund history" sub="Every refund, also those made inside Stripe" />
        {err && <div className="p-4"><ErrorBox code={err} onRetry={load} /></div>}
        {!list ? (
          !err && <div className="p-4"><Skeleton className="h-16" /></div>
        ) : !list.rows.length ? (
          <Empty title={page ? "No more refunds" : "No refunds yet"} sub={page ? undefined : "When you refund someone, it is saved here with the amount, the date and who sent it."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-[13.5px]" data-testid="refund-history">
              <thead className="bg-light/60 text-[12.5px] text-slate-ink">
                <tr><th className="px-5 py-2.5 font-semibold">User</th><th className="px-3 py-2.5 font-semibold">Amount</th><th className="px-3 py-2.5 font-semibold">Status</th><th className="px-3 py-2.5 font-semibold">Sent</th><th className="px-3 py-2.5 font-semibold">Reason</th><th className="px-3 py-2.5 font-semibold whitespace-nowrap">E-mail</th><th className="px-3 py-2.5 font-semibold">Stripe</th></tr>
              </thead>
              <tbody className="divide-y divide-navy/[0.06]">
                {list.rows.map((r) => <HistoryRow key={r.id} r={r} />)}
              </tbody>
            </table>
          </div>
        )}
        {list && (page > 0 || list.rows.length === PAGE) && (
          <div className="flex justify-end gap-1 border-t border-navy/[0.06] px-4 py-3">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button type="button" disabled={list.rows.length < PAGE} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}
      </Card>

      {open && (
        <RefundDialog
          key={open.payment.id}
          person={open.person}
          payment={open.payment}
          onClose={() => setOpen(null)}
          onDone={() => {
            search(q);
            load();
          }}
        />
      )}
    </div>
  );
}

function PaymentLine({ p, onRefund }: { p: RefundPayment; onRefund: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-light/60 px-3.5 py-2.5 text-[13.5px]" data-testid="refund-payment">
      <span className="font-semibold tabular-nums text-navy">{fmtMoney(p.amount, p.currency)}</span>
      <span className="text-slate-ink">{planShort(p.plan)}, {fmtDate(p.paid_at)}</span>
      {!p.livemode && <Badge tone="gold">test</Badge>}
      {p.disputed && <Badge tone="maple">Bank dispute</Badge>}
      {p.refunded > 0 && <Badge tone="slate">{p.refunded >= p.amount ? "Refunded" : `${fmtMoney(p.refunded, p.currency)} refunded`}</Badge>}
      {p.refundable > 0 && !p.disputed && (
        <button type="button" onClick={onRefund} className={`${btnGhost} ml-auto h-9`} data-testid="refund-open">Refund</button>
      )}
    </li>
  );
}

const STATUS: Record<string, { label: string; tone: "mint" | "gold" | "maple" | "slate" }> = {
  succeeded: { label: "Sent", tone: "mint" },
  pending: { label: "On its way", tone: "gold" },
  requires_action: { label: "Needs action in Stripe", tone: "gold" },
  started: { label: "Waiting for Stripe", tone: "gold" },
  sent: { label: "Sent", tone: "mint" },
  failed: { label: "Failed", tone: "maple" },
  canceled: { label: "Cancelled", tone: "slate" },
};
const EMAIL = { sent: "Sent", pending: "Sending", failed: "Will retry", skipped: "Not sent" } as const;

function HistoryRow({ r }: { r: RefundRow }) {
  const s = STATUS[r.status] ?? { label: r.status, tone: "slate" as const };
  return (
    <tr>
      <td className="px-5 py-2.5">
        {r.user_id ? <Link href={`/admin/users/${r.user_id}?tab=subscription`} className="font-medium text-navy hover:underline">{r.name || r.email}</Link> : <span className="text-slate-ink">(deleted account)</span>}
        {r.name && <span className="block text-[12px] text-slate-ink">{r.email}</span>}
      </td>
      <td className="px-3 py-2.5 tabular-nums text-navy"><div>
        {fmtMoney(r.amount, r.currency)}
        {r.paid != null && <span className="block text-[12px] text-slate-ink">of {fmtMoney(r.paid, r.currency)}</span>}
      </div></td>
      <td className="px-3 py-2.5"><div className="md:min-w-[180px]">
        <Badge tone={s.tone}>{s.label}</Badge>
        {!r.livemode && <Badge tone="gold" className="ml-1.5">test</Badge>}
        {r.error && <span className="mt-0.5 block max-w-[240px] text-[12px] text-slate-ink">{errorText(r.error)}</span>}
      </div></td>
      <td className="px-3 py-2.5 text-slate-ink"><div><span className="whitespace-nowrap">{fmtDate(r.at, true)}</span><span className="block text-[12px]">{r.by ? `by ${r.by}` : "inside Stripe"}</span></div></td>
      <td className="px-3 py-2.5 text-slate-ink"><div>
        {r.reason ? REFUND_REASON[r.reason] : "—"}
        {r.note && <span className="block max-w-[240px] text-[12px]">“{r.note}”</span>}
      </div></td>
      <td className="px-3 py-2.5 text-slate-ink">{r.email_status ? EMAIL[r.email_status] : "—"}</td>
      <td className="px-3 py-2.5">
        {r.payment_ref ? (
          <a href={`https://dashboard.stripe.com/${r.livemode ? "" : "test/"}payments/${r.payment_ref}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-navy-600 hover:underline">Open <ExternalLink size={12} /></a>
        ) : "—"}
      </td>
    </tr>
  );
}
