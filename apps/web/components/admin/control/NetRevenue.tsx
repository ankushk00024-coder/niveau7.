"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { AdminNetRevenue, MoneySplit } from "@/lib/admin/types";
import { fmtMoney } from "@/lib/admin/format";
import { Card, CardHead } from "./ui";

/** Revenue - referral bonus to creators = actual revenue, for the chosen period and all time. */
export function NetRevenue({ net, period, currency = "cad" }: { net: AdminNetRevenue; period: string; currency?: string }) {
  return (
    <Card>
      <div data-testid="net-revenue">
        <CardHead
          title="Actual revenue"
          sub="What is left after the referral bonus promised to creators"
          right={<Link href="/admin/creators" className="inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-navy-600 hover:underline">Each creator <ArrowUpRight size={14} /></Link>}
        />
        <div className="divide-y divide-navy/[0.06] sm:grid sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <Split title={period} m={net.range} currency={currency} testId="net-range" />
          <Split title="All time" m={net.all_time} currency={currency} testId="net-all" />
        </div>
        {net.not_set > 0 && (
          <p className="border-t border-navy/[0.06] px-4 py-3 text-[13px] text-[#6b4b00] sm:px-5" data-testid="net-not-set">
            {net.not_set === 1 ? "1 creator who brings in money has" : `${net.not_set} creators who bring in money have`} no bonus set yet, so nothing is taken off for them.
          </p>
        )}
        <p className="border-t border-navy/[0.06] px-4 py-3 text-[12.5px] leading-relaxed text-slate-ink sm:px-5">
          Revenue is after refunds. Every bonus promised so far is taken off, whether or not you have paid it yet. Stripe fees are not taken off.
        </p>
      </div>
    </Card>
  );
}

function Split({ title, m, currency, testId }: { title: string; m: MoneySplit; currency: string; testId: string }) {
  return (
    <div className="p-4 sm:p-5" data-testid={testId}>
      <h3 className="text-[13px] font-medium text-slate-ink">{title}</h3>
      <dl className="mt-2 space-y-1.5 text-[14px]">
        <Line k="Revenue" v={fmtMoney(m.revenue, currency)} />
        <Line k="Referral bonus to creators" v={m.bonus ? `−${fmtMoney(m.bonus, currency)}` : fmtMoney(0, currency)} />
        <div className="flex items-baseline justify-between gap-3 border-t border-navy/10 pt-2">
          <dt className="font-semibold text-navy">Actual revenue</dt>
          <dd className="text-[1.4rem] font-semibold tabular-nums text-navy">{fmtMoney(m.net, currency)}</dd>
        </div>
      </dl>
    </div>
  );
}
const Line = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-slate-ink">{k}</dt>
    <dd className="tabular-nums text-navy">{v}</dd>
  </div>
);
