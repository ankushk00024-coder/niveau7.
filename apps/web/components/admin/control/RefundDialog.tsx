"use client";

import { useCallback, useRef, useState } from "react";
import { data } from "@/lib/data";
import { fmtDate, fmtMoney } from "@/lib/admin/format";
import { planShort, REFUND_REASON, toCents } from "@/lib/admin/refund";
import type { RefundPayment, RefundPerson, RefundReason } from "@/lib/admin/types";
import { btnDanger, btnGhost, btnPrimary, Dialog, ErrorBox, errorText, Field, inputCls, Segmented, Spinner, useToast } from "./ui";

const PLAN_RESULT = {
  ended: "Their plan has ended and they won't be charged again.",
  autopay_off: "Auto-pay is off. They keep access until the period they paid for ends.",
  unchanged: "Their plan didn't change.",
  check_stripe: "The refund was sent, but their subscription couldn't be stopped. Cancel it in Stripe so they aren't charged again.",
} as const;

/** Amount and reason, then one check with the exact sum, then Stripe. The id stays the same on a retry, so nothing is sent twice. */
export function RefundDialog({ person, payment, onClose, onDone }: { person: RefundPerson; payment: RefundPayment; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const id = useRef(crypto.randomUUID());
  const [mode, setMode] = useState<"full" | "part">("full");
  const [text, setText] = useState("");
  const [reason, setReason] = useState<RefundReason>("requested");
  const [note, setNote] = useState("");
  const [stop, setStop] = useState(true);
  const [step, setStep] = useState<"form" | "check" | "done">("form");
  const [busy, setBusy] = useState(false);
  /** no clear answer: only the same request can be sent again (not another amount) */
  const [unsure, setUnsure] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [plan, setPlan] = useState<keyof typeof PLAN_RESULT>("unchanged");

  const money = (c: number) => fmtMoney(c, payment.currency);
  const amount = mode === "full" ? payment.refundable : toCents(text);
  const tooMuch = amount != null && amount > payment.refundable;
  const endsPlan = payment.latest && amount != null && amount + payment.refunded >= payment.amount;
  const who = person.name || person.email;
  const close = useCallback(() => !busy && onClose(), [busy, onClose]);

  const send = async () => {
    if (!amount || busy) return;
    setBusy(true);
    setErr(null);
    setUnsure(false);
    try {
      const r = await data.admin.refund({ id: id.current, payment_id: payment.id, amount, reason, note: note.trim(), stop_autopay: payment.renews && (endsPlan || stop) });
      setPlan(r.plan);
      setStep("done");
      toast(`${money(amount)} refunded to ${who}`);
      onDone();
    } catch (e) {
      const code = (e as Error).message;
      setErr(code);
      // a clear no is closed for good: the next try is a new request. "stripe_unsure" and network errors keep the same id.
      if (errorText(code) !== errorText("unknown") && code !== "stripe_unsure") {
        id.current = crypto.randomUUID();
        onDone();
      } else setUnsure(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={close} title={step === "done" ? "Refund sent" : `Refund ${who}`}>
      <div data-testid="refund-dialog">
        {step !== "done" && (
          <p className="mb-4 text-[13.5px] text-slate-ink">
            {planShort(payment.plan)}, paid {money(payment.amount)} on {fmtDate(payment.paid_at)}.{payment.refunded > 0 && ` ${money(payment.refunded)} already refunded.`}
          </p>
        )}
        {step === "form" && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (amount && !tooMuch) setStep("check");
            }}
          >
            <Segmented label="How much" value={mode} onChange={setMode} options={[{ value: "full", label: `Everything, ${money(payment.refundable)}` }, { value: "part", label: "Another amount" }]} />
            {mode === "part" && (
              <Field label={`Amount (${payment.currency.toUpperCase()})`} htmlFor="refund-amount" hint={tooMuch ? undefined : `Up to ${money(payment.refundable)}`}>
                <input id="refund-amount" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} placeholder="10.00" autoComplete="off" aria-invalid={tooMuch} className={`${inputCls} w-full tabular-nums`} data-testid="refund-amount" />
                {tooMuch && <p role="alert" className="mt-1 text-[12.5px] text-maple">{money(payment.refundable)} is the most you can refund on this payment.</p>}
              </Field>
            )}
            <Field label="Reason" htmlFor="refund-reason">
              <select id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value as RefundReason)} className={`${inputCls} w-full`}>
                {Object.entries(REFUND_REASON).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Note for the team (optional)" htmlFor="refund-note" hint="The learner doesn't see this.">
              <textarea id="refund-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} rows={2} className={`${inputCls} h-auto w-full py-2.5`} />
            </Field>
            {endsPlan ? (
              <p className="text-[13.5px] text-navy">This is the whole latest payment, so their plan ends now and they won&apos;t be charged again.</p>
            ) : (
              payment.renews && (
                <label className="flex items-start gap-2.5 text-[13.5px] text-navy">
                  <input type="checkbox" checked={stop} onChange={(e) => setStop(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#002654]" data-testid="refund-stop" />
                  <span>Turn off auto-pay too. They keep access until the period they paid for ends.</span>
                </label>
              )
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className={`${btnGhost} h-11`}>Cancel</button>
              <button type="submit" disabled={!amount || tooMuch} className={btnPrimary} data-testid="refund-next">Continue</button>
            </div>
          </form>
        )}
        {step === "check" && amount && (
          <div className="space-y-4">
            <p className="text-[1.6rem] font-semibold tabular-nums text-navy" data-testid="refund-sum">{money(amount)}</p>
            <p className="text-[14px] text-navy">
              This goes back to {person.email}, to the card or account they paid with. Banks show it within 5–10 business days. It can&apos;t be undone.
            </p>
            <p className="text-[13.5px] text-slate-ink">
              {endsPlan ? "Their plan ends now." : payment.renews && stop ? "Auto-pay will be turned off." : payment.renews ? "Auto-pay stays on: they will be charged again at the next renewal." : "Their plan doesn't change."} They get an e-mail about the refund.
            </p>
            {err && <ErrorBox code={err} />}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={busy || unsure} onClick={() => setStep("form")} className={`${btnGhost} h-11`}>Back</button>
              <button type="button" disabled={busy} onClick={send} className={btnDanger} data-testid="refund-send">{busy && <Spinner />} {busy ? "Sending" : `Refund ${money(amount)}`}</button>
            </div>
          </div>
        )}
        {step === "done" && amount && (
          <div className="space-y-4" data-testid="refund-done">
            <p className="text-[14.5px] text-navy">{money(amount)} is on its way to {who}. Their bank shows it within 5–10 business days, and an e-mail tells them so.</p>
            <p className={plan === "check_stripe" ? "text-[14px] font-semibold text-maple" : "text-[13.5px] text-slate-ink"}>{PLAN_RESULT[plan]}</p>
            <div className="flex justify-end"><button type="button" onClick={onClose} className={btnPrimary}>Close</button></div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
