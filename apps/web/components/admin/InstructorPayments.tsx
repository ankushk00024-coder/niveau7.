"use client";

/** Admin → Instructors → Payments: what learners paid, Parlé 7's commission, reported problems to settle, and payouts. */
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, inputCls, Skeleton, Stat, useToast } from "@/components/admin/control/ui";
import { InstructorPhoto } from "@/components/instructors/bits";
import { PAY_LABEL } from "@/components/instructors/Earnings";
import { fmtDate } from "@/lib/admin/format";
import type { AdminInstructorMoney } from "@/lib/admin/types";
import { money, split, type PayStatus } from "@/lib/instructors/money";

const TONE: Record<PayStatus, "slate" | "navy" | "mint" | "gold" | "maple"> = { awaiting: "slate", held: "gold", released: "navy", paid_out: "mint", refunded: "slate", disputed: "maple" };
const $ = (c: number) => money(c, "en");

export function InstructorPayments() {
  const api = data.admin.instructorMoney!;
  const { can } = useAdmin();
  const edit = can("users.manage");
  const toast = useToast();
  const [d, setD] = useState<AdminInstructorMoney | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pct, setPct] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await api.load();
      setD(r);
      setErr(null);
      setPct(String(r.commission_pct));
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [api]);
  useEffect(() => void load(), [load]);
  const run = async (key: string, fn: () => Promise<void>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      toast(ok);
      await load();
    } catch {
      toast("That didn’t work. Refresh the page and try again.", "error");
    } finally {
      setBusy(null);
    }
  };
  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!d) return <Skeleton className="h-64" />;
  const problems = d.rows.filter((r) => r.pay.status === "disputed");
  const due = d.instructors.filter((i) => i.totals.ready > 0 || i.totals.held > 0 || i.totals.paid_out > 0);
  return (
    <div className="space-y-4" data-testid="instructor-payments">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Paid by learners" value={$(d.totals.paid)} sub="after refunds" />
        <Stat label="Parlé 7 commission" value={<span data-testid="adm-commission">{$(d.totals.commission)}</span>} sub="finished sessions, before Stripe’s card fees" tone="mint" />
        <Stat label="Ready to pay out" value={<span data-testid="adm-ready">{$(d.totals.ready)}</span>} sub="instructors’ share" />
        <Stat label="On hold" value={$(d.totals.held)} sub={d.totals.refunded ? `${$(d.totals.refunded)} refunded so far` : "until sessions are confirmed"} />
      </div>

      {problems.length > 0 && (
        <Card>
          <CardHead title="Problems to settle" sub="The money is on hold. Ask both sides, then choose who gets it." />
          <ul className="divide-y divide-navy/[0.06]">
            {problems.map((r) => (
              <li key={r.id} className="space-y-2 px-4 py-3.5 sm:px-5" data-testid="problem-row">
                <p className="text-[14.5px] font-semibold text-navy">
                  {r.title}: {r.learner} with {r.instructor}, {$(r.pay.price_cents)}
                </p>
                <p className="rounded-xl bg-light px-3 py-2 text-[13.5px] text-navy">{r.pay.problem || "No details given"}</p>
                {edit && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnGhost} disabled={!!busy} onClick={() => run(r.id, () => api.settle(r.id, "refund"), "Learner refunded in full")} data-testid="settle-refund">
                      Refund {r.learner}
                    </button>
                    <button type="button" className={btnGhost} disabled={!!busy} onClick={() => run(r.id, () => api.settle(r.id, "release"), "Released to the instructor")} data-testid="settle-release">
                      Pay {r.instructor.split(" ")[0]}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHead title="Payouts" sub="Only released money can be paid out, and only to a connected bank account." />
          {due.length === 0 ? (
            <Empty title="No paid sessions yet" />
          ) : (
            <ul className="divide-y divide-navy/[0.06]">
              {due.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <InstructorPhoto name={i.name} path={i.photo_path} size={40} rounded="rounded-full" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-navy">{i.name}</span>
                    <span className="block text-[12.5px] text-slate-ink">
                      {$(i.totals.ready)} ready, {$(i.totals.held)} on hold, {$(i.totals.paid_out)} paid{i.commission_pct != null ? `, ${i.commission_pct}% commission` : ""}
                    </span>
                    {!i.payouts_ready && <span className="block text-[12.5px] font-semibold text-maple">No bank account connected</span>}
                  </span>
                  {edit && i.totals.ready > 0 && (
                    <button type="button" className={btnPrimary} disabled={!!busy || !i.payouts_ready} onClick={() => run(i.id, () => api.payOut(i.id), `${$(i.totals.ready)} paid to ${i.name}`)} data-testid="pay-out">
                      {busy === i.id && <Loader2 size={15} className="animate-spin" />} Pay {$(i.totals.ready)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-4 sm:p-5">
          <label htmlFor="commission" className="text-[15px] font-semibold text-navy">Commission</label>
          <p className="mt-1 text-[13px] text-slate-ink">Parlé 7’s part of each session. Applies to sessions offered from now on; one instructor can have a different rate on their profile.</p>
          <div className="mt-3 flex items-center gap-2">
            <input id="commission" type="number" min={0} max={60} value={pct} onChange={(e) => setPct(e.target.value)} disabled={!edit} className={`${inputCls} w-20`} />
            <span className="text-[15px] font-semibold text-navy">%</span>
            {edit && (
              <button type="button" className={btnGhost} disabled={!!busy || pct === "" || Number(pct) === d.commission_pct || Number(pct) < 0 || Number(pct) > 60} onClick={() => run("pct", () => api.setCommission(Number(pct)), `Commission set to ${pct}%`)} data-testid="save-commission">
                Save
              </button>
            )}
          </div>
          {pct !== "" && <p className="mt-3 text-[13px] text-navy">On a $50 session: Parlé 7 keeps <b>{$(split(5000, Number(pct)).commission)}</b>, the instructor gets <b>{$(split(5000, Number(pct)).instructor)}</b>.</p>}
        </Card>
      </div>

      <Card>
        <CardHead title="Every session" sub="Newest first." />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="text-[12.5px] text-slate-ink">
              <tr>
                {["Session", "Learner", "Instructor", "Price", "Parlé 7", "Instructor gets", "Status"].map((h) => (
                  <th key={h} className="px-4 py-2.5 font-semibold sm:px-5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {d.rows.map((r) => {
                const s = split(r.pay.price_cents, r.pay.commission_pct);
                const none = r.pay.status === "refunded" || r.pay.status === "awaiting";
                return (
                  <tr key={r.id} data-testid="pay-row">
                    <td className="px-4 py-3 sm:px-5">
                      <span className="block font-semibold text-navy">{r.title}</span>
                      <span className="text-[12.5px] text-slate-ink">{fmtDate(r.starts_at, true)}</span>
                    </td>
                    <td className="px-4 py-3 text-navy sm:px-5">{r.learner}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{r.instructor}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{$(r.pay.price_cents)}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{none ? "None" : `${$(s.commission)} (${r.pay.commission_pct}%)`}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{none ? "None" : $(s.instructor)}</td>
                    <td className="px-4 py-3 sm:px-5"><Badge tone={TONE[r.pay.status]}>{PAY_LABEL[r.pay.status].en}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
