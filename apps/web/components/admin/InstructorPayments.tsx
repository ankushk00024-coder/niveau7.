"use client";

/** Admin → Instructors → Payments: what learners paid, Parlé 7's commission, reported problems to settle, and payouts. */
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Dialog, Empty, ErrorBox, inputCls, Skeleton, Stat, useToast } from "@/components/admin/control/ui";
import { InstructorPhoto } from "@/components/instructors/bits";
import { PAY_LABEL } from "@/components/instructors/Earnings";
import { fmtDate } from "@/lib/admin/format";
import { inZone, myZone } from "@/lib/instructors/zones";
import type { AdminInstructorMoney } from "@/lib/admin/types";
import { PAYOUT_METHOD } from "@/lib/instructors/teacher";
import { FOUNDING_TEACHERS, HOSTING_CENTS, money, monthOf, PAYOUT_WAIT_DAYS, split, type PayStatus } from "@/lib/instructors/money";

const TONE: Record<PayStatus, "slate" | "navy" | "mint" | "gold" | "maple"> = { awaiting: "slate", held: "gold", released: "navy", paid_out: "mint", refunded: "slate", disputed: "maple" };
const $ = (c: number) => money(c, "en");

export function InstructorPayments() {
  const api = data.admin.instructorMoney!;
  const { can } = useAdmin();
  const edit = can("users.manage");
  const boss = can("settings.manage");
  const [ask, setAsk] = useState(false);
  const toast = useToast();
  const [d, setD] = useState<AdminInstructorMoney | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pct, setPct] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [pay, setPay] = useState<{ id: string; ref: string } | null>(null);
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
    } catch (e) {
      toast((e as Error).message === "amount_changed" ? "The amount has changed since you opened this. Look at the new one before you mark it." : "That didn’t work. Refresh the page and try again.", "error");
    } finally {
      setBusy(null);
    }
  };
  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!d) return <Skeleton className="h-64" />;
  const problems = d.rows.filter((r) => r.pay.status === "disputed");
  const due = d.instructors.filter((i) => i.totals.ready > 0 || i.totals.waiting > 0 || i.totals.held > 0 || i.totals.paid_out > 0);
  const next = fmtDate(`${d.next_payout}T12:00:00`);
  const paying = pay && d.instructors.find((i) => i.id === pay.id);
  return (
    <div className="space-y-4" data-testid="instructor-payments">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Paid by learners" value={$(d.totals.paid)} sub="after refunds" />
        <Stat label="Parlé 7 commission" value={<span data-testid="adm-commission">{$(d.totals.commission)}</span>} sub="finished sessions, before Stripe’s card fee" tone="mint" />
        <Stat label="Owed to instructors now" value={<span data-testid="adm-ready">{$(d.totals.ready)}</span>} sub={`next payout ${next}`} />
        <Stat label="Owed later" value={$(d.totals.held + d.totals.waiting)} sub={d.totals.refunded ? `${$(d.totals.refunded)} refunded so far` : "sessions to come, or finished this week"} />
      </div>

      {(!d.payments_on_at || boss) && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-navy" data-testid="payments-state">{d.payments_on_at ? "Learners can pay instructors" : "Payments are switched off"}</p>
            <p className="mt-0.5 text-[13.5px] text-slate-ink">
              {d.payments_on_at ? `Since ${fmtDate(d.payments_on_at)}. Payments go to Parlé 7’s Stripe account.` : "Learners see services and prices, and can message instructors and book a free demo. Nobody can pay yet, and no monthly fee runs."}
              {!boss && " A super admin can switch them on."}
            </p>
          </div>
          {boss && <button type="button" className={d.payments_on_at ? btnGhost : btnPrimary} disabled={!!busy} onClick={() => setAsk(true)} data-testid="payments-switch">{d.payments_on_at ? "Switch off" : "Switch on"}</button>}
        </Card>
      )}
      {d.refunds_failed > 0 && <p className="rounded-2xl bg-maple/10 px-4 py-3 text-[14px] font-semibold text-maple">{d.refunds_failed} {d.refunds_failed === 1 ? "refund" : "refunds"} did not reach the learner. Open Updates for the reason, then refund it by hand in Stripe.</p>}
      {ask && (
        <Dialog open onClose={() => setAsk(false)} title={d.payments_on_at ? "Stop learners from paying?" : "Let learners pay instructors?"}>
          <p className="text-[14px] leading-relaxed text-navy">
            {d.payments_on_at
              ? "Nobody can buy a service until you switch it on again. What is already paid stays as it is: sessions, refunds and payouts go on."
              : `Real cards are charged into Parlé 7’s Stripe account. Parlé 7 keeps ${d.commission_pct}%, and you pay instructors yourself on the 1st and the 15th. The free first month starts today for instructors who are already live.`}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setAsk(false)}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={!!busy} onClick={async () => { await run("switch", () => api.setOpen(!d.payments_on_at), d.payments_on_at ? "Payments switched off" : "Payments switched on"); setAsk(false); }} data-testid="payments-confirm">{d.payments_on_at ? "Switch off" : "Switch on"}</button>
          </div>
        </Dialog>
      )}

      {problems.length > 0 && (
        <Card>
          <CardHead title="Problems to settle" sub="The money is on hold. Ask both sides, then choose who gets it." />
          <ul className="divide-y divide-navy/[0.06]">
            {problems.map((r) => (
              <li key={r.id} className="space-y-2 px-4 py-3.5 sm:px-5" data-testid="problem-row">
                <p className="text-[14.5px] font-semibold text-navy">
                  {r.title}{r.month ? `, ${monthOf(r, false)!.toLowerCase()}` : ""}: {r.learner} with {r.instructor}, {$(r.pay.price_cents)}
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
          <CardHead title="What we owe each instructor" sub={`Learners pay into Parlé 7’s Stripe account. On the 1st and 15th, send each instructor their amount yourself (Interac or bank), then mark it as paid here. A session counts ${PAYOUT_WAIT_DAYS} days after it’s done.`} />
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
                      {$(i.totals.waiting)} finished this week, {$(i.totals.held)} for sessions to come, {$(i.totals.paid_out)} already paid{i.commission_pct != null ? `, ${i.commission_pct}% commission` : ""}
                    </span>
                    {i.payout ? <span className="block break-words text-[13px] text-navy">{PAYOUT_METHOD[i.payout.method].en}: {i.payout.details}</span> : <span className="block text-[12.5px] font-semibold text-maple">They haven’t said how to be paid yet</span>}
                  </span>
                  <span className="text-right">
                    <span className="block text-[18px] font-bold text-navy" data-testid="owed">{$(i.totals.ready)}</span>
                    <span className="block text-[12.5px] text-slate-ink">to pay now</span>
                  </span>
                  {edit && i.totals.ready > 0 && (
                    <button type="button" className={btnPrimary} disabled={!!busy || !i.payout} onClick={() => setPay({ id: i.id, ref: "" })} data-testid="pay-out">
                      Mark as paid
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-4 sm:p-5">
          <label htmlFor="commission" className="text-[15px] font-semibold text-navy">Commission</label>
          <p className="mt-1 text-[13px] text-slate-ink">Parlé 7’s part of each session. Applies to sales from now on; one instructor can have a different rate on their profile.</p>
          <div className="mt-3 flex items-center gap-2">
            <input id="commission" type="number" min={0} max={60} value={pct} onChange={(e) => setPct(e.target.value)} disabled={!edit} className={`${inputCls} w-20`} />
            <span className="text-[15px] font-semibold text-navy">%</span>
            {edit && (
              <button type="button" className={btnGhost} disabled={!!busy || pct === "" || Number(pct) === d.commission_pct || Number(pct) < 0 || Number(pct) > 60} onClick={() => run("pct", () => api.setCommission(Number(pct)), `Commission set to ${pct}%`)} data-testid="save-commission">
                Save
              </button>
            )}
          </div>
          {pct !== "" && <p className="mt-3 text-[13px] text-navy">On a $50 session: Parlé 7 keeps <b>{$(split(5000, Number(pct)).commission)}</b>, the instructor gets <b>{$(split(5000, Number(pct)).instructor)}</b>. Stripe’s card fee comes out of Parlé 7’s part.</p>}
          <p className="mt-3 border-t border-navy/[0.06] pt-3 text-[13px] text-slate-ink">Monthly profile fee: {$(HOSTING_CENTS)} after a free first month. The first {FOUNDING_TEACHERS} to publish never pay it.</p>
        </Card>
      </div>

      {d.payouts.length > 0 && (
        <Card>
          <CardHead title="Payouts made" sub="Newest first." />
          <ul className="divide-y divide-navy/[0.06]">
            {d.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[14px] text-navy sm:px-5" data-testid="payout-row">
                <span className="min-w-0"><b className="block truncate font-semibold">{p.instructor}</b><span className="block truncate text-[12.5px] text-slate-ink">{fmtDate(p.at)}, {p.sessions} {p.sessions === 1 ? "session" : "sessions"}{p.reference ? `, ${p.reference}` : ""}</span></span>
                <b className="shrink-0">{$(p.amount_cents)}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {pay && paying && (
        <Dialog open onClose={() => setPay(null)} title={`Mark ${$(paying.totals.ready)} as paid to ${paying.name}`}>
          <p className="text-[14px] leading-relaxed text-navy">First send the money yourself: {paying.payout && <b className="break-words">{PAYOUT_METHOD[paying.payout.method].en}, {paying.payout.details}</b>}. This button doesn’t move any money. It records the payout and e-mails {paying.name.split(" ")[0]}.</p>
          <label className="mt-4 block text-[13px] font-semibold text-navy">
            Reference (optional), so you can find it later
            <input value={pay.ref} onChange={(e) => setPay({ ...pay, ref: e.target.value.slice(0, 120) })} placeholder="e.g. Interac CA1234" className={`${inputCls} mt-1`} data-testid="pay-ref" />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setPay(null)}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={!!busy} onClick={async () => { await run(pay.id, () => api.payOut(pay.id, pay.ref, paying.totals.ready), `${$(paying.totals.ready)} marked as paid to ${paying.name}`); setPay(null); }} data-testid="pay-confirm">
              {busy === pay.id && <Loader2 size={15} className="animate-spin" />} I’ve sent it
            </button>
          </div>
        </Dialog>
      )}

      <Card>
        <CardHead title="Every sale" sub="Newest first. A service with several sessions is split over them, a full course over its months." />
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
                      <span className="text-[12.5px] text-slate-ink">{monthOf(r, false) ?? (r.unscheduled ? (r.months ? `${r.unscheduled} ${r.unscheduled === 1 ? "month" : "months"} to come` : `${r.unscheduled} left to plan`) : r.starts_at ? inZone(r.starts_at, myZone(), false) : "")}</span>
                    </td>
                    <td className="px-4 py-3 text-navy sm:px-5">{r.learner}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{r.instructor}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{$(r.pay.price_cents)}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{none ? "None" : `${$(s.commission)} (${r.pay.commission_pct}%)`}</td>
                    <td className="px-4 py-3 text-navy sm:px-5">{none ? "None" : $(s.instructor)}</td>
                    <td className="px-4 py-3 sm:px-5"><Badge tone={TONE[r.pay.status]}>{r.pay.status === "paid_out" ? "Paid out" : r.pay.status === "held" ? "Paid, to come" : PAY_LABEL[r.pay.status].en}</Badge></td>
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
