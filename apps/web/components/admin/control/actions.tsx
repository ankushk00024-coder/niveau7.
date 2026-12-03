"use client";

import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { data } from "@/lib/data";
import { durationLabel, fmtDate } from "@/lib/admin/format";
import { btnDanger, btnGhost, btnPrimary, Dialog, errorText, Field, inputCls, Spinner, useToast } from "./ui";

export const GRANT_DAYS: (number | null)[] = [7, 15, 30, 90, 180, 365, null];

const today = () => new Date().toISOString().slice(0, 10);
const startIso = (day: string) => (day === today() ? null : new Date(`${day}T00:00:00`).toISOString());

/** Grant complimentary Premium to an existing account (never creates accounts or payments). */
export function GrantForm({ user, canLifetime, onDone, onCancel }: { user: { id: string; email: string; name?: string | null }; canLifetime: boolean; onDone: () => void; onCancel?: () => void }) {
  const toast = useToast();
  const [days, setDays] = useState<number | null>(30);
  const [plan, setPlan] = useState<"premium" | "pro">("premium");
  const [start, setStart] = useState(today());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = days == null ? null : new Date(new Date(`${start}T00:00:00`).getTime() + days * 86_400_000).toISOString();
  return (
    <form
      className="space-y-4"
      data-testid="grant-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        try {
          await data.admin.grantPremium(user.id, days, startIso(start), reason.trim(), plan);
          toast(`${plan === "pro" ? "Pro" : "Premium"} granted to ${user.email} (${durationLabel(days)}).`);
          onDone();
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-navy">Plan</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Plan">
          {(["premium", "pro"] as const).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={plan === p} onClick={() => setPlan(p)} data-testid={`grant-plan-${p}`} className={plan === p ? "rounded-xl bg-ink-900 px-3.5 py-2 text-[13.5px] font-semibold text-white" : "rounded-xl border border-navy/15 bg-white px-3.5 py-2 text-[13.5px] font-semibold text-navy hover:border-navy/35"}>
              {p === "pro" ? "Pro (+ mock tests, PDF packs)" : "Premium"}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-navy">Duration</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Duration">
          {GRANT_DAYS.filter((d) => d != null || canLifetime).map((d) => (
            <button key={String(d)} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={days === d ? "rounded-xl bg-ink-900 px-3.5 py-2 text-[13.5px] font-semibold text-white" : "rounded-xl border border-navy/15 bg-white px-3.5 py-2 text-[13.5px] font-semibold text-navy hover:border-navy/35"}>
              {durationLabel(d)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Starts" htmlFor="grant-start" hint="Today unless you schedule it.">
          <input id="grant-start" type="date" value={start} min={today()} onChange={(e) => setStart(e.target.value || today())} className={inputCls + " w-full"} />
        </Field>
        <div className="rounded-xl bg-light/70 px-3 py-2.5 text-[13.5px]">
          <div className="text-slate-ink">Ends</div>
          <div className="font-semibold text-navy">{end ? fmtDate(end) : "Never (lifetime)"}</div>
        </div>
      </div>
      <Field label="Internal reason" htmlFor="grant-reason" hint="Only staff see this. It's saved in the audit log.">
        <textarea id="grant-reason" required minLength={3} maxLength={500} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Beta tester thank-you, support compensation" className={inputCls + " h-auto w-full py-2.5"} />
      </Field>
      <p className="rounded-xl bg-gold/15 px-3 py-2 text-[12.5px] text-[#6b4b00]">Complimentary access is separate from Stripe: no payment, invoice or subscription is created.</p>
      {err && <p role="alert" className="text-[13.5px] font-medium text-maple">{errorText(err)}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && <button type="button" onClick={onCancel} className={btnGhost}>Cancel</button>}
        <button type="submit" disabled={busy || reason.trim().length < 3} className={btnPrimary} data-testid="grant-confirm">
          {busy && <Spinner />} Grant {plan === "pro" ? "Pro" : "Premium"}
        </button>
      </div>
    </form>
  );
}

export function GrantDialog({ open, onClose, user, canLifetime, onDone }: { open: boolean; onClose: () => void; user: { id: string; email: string; name?: string | null }; canLifetime: boolean; onDone: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={`Grant Premium to ${user.name || user.email}`}>
      <GrantForm user={user} canLifetime={canLifetime} onCancel={onClose} onDone={() => (onDone(), onClose())} />
    </Dialog>
  );
}

/** Reason-only confirmation (revoke a grant, restore an account). */
export function ReasonDialog({ open, onClose, title, body, action, danger, run, done }: { open: boolean; onClose: () => void; title: string; body: string; action: string; danger?: boolean; run: (reason: string) => Promise<unknown>; done: string }) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await run(reason.trim());
            toast(done);
            setReason("");
            onClose();
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="text-[14px] text-slate-ink">{body}</p>
        <Field label="Reason" htmlFor="reason-dialog">
          <textarea id="reason-dialog" required minLength={3} maxLength={500} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls + " h-auto w-full py-2.5"} />
        </Field>
        {err && <p role="alert" className="text-[13.5px] font-medium text-maple">{errorText(err)}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy || reason.trim().length < 3} className={danger ? btnDanger : btnPrimary} data-testid="reason-confirm">
            {busy && <Spinner />} {action}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const SUSPEND_OPTIONS: { label: string; hours: number | null }[] = [
  { label: "24 hours", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "15 days", hours: 360 },
  { label: "30 days", hours: 720 },
  { label: "Custom", hours: -1 },
  { label: "Indefinite", hours: null },
];

export function SuspendDialog({ open, onClose, user, onDone }: { open: boolean; onClose: () => void; user: { id: string; email: string }; onDone: () => void }) {
  const toast = useToast();
  const [opt, setOpt] = useState(2);
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const o = SUSPEND_OPTIONS[opt];
  const startAt = start === today() ? new Date() : new Date(`${start}T00:00:00`);
  const endAt = o.hours == null ? null : o.hours === -1 ? (end ? new Date(`${end}T23:59:00`) : null) : new Date(startAt.getTime() + o.hours * 3_600_000);
  const invalid = o.hours === -1 && (!endAt || endAt <= startAt);
  return (
    <Dialog open={open} onClose={onClose} title={`Suspend ${user.email}`}>
      <form
        className="space-y-4"
        data-testid="suspend-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            const r = await data.admin.suspend(user.id, "suspension", reason.trim(), notes.trim() || null, start === today() ? null : startAt.toISOString(), endAt ? endAt.toISOString() : null);
            toast(r.ban_synced ? "Account suspended. Sessions ended and new sign-ins blocked." : "Account suspended. (Sign-in ban couldn't be synced; the app still blocks access.)", r.ban_synced ? "ok" : "error");
            onDone();
            onClose();
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-navy">Duration</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Suspension duration">
            {SUSPEND_OPTIONS.map((x, i) => (
              <button key={x.label} type="button" role="radio" aria-checked={opt === i} onClick={() => setOpt(i)} className={opt === i ? "rounded-xl bg-ink-900 px-3.5 py-2 text-[13.5px] font-semibold text-white" : "rounded-xl border border-navy/15 bg-white px-3.5 py-2 text-[13.5px] font-semibold text-navy hover:border-navy/35"}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts" htmlFor="susp-start">
            <input id="susp-start" type="date" value={start} min={today()} onChange={(e) => setStart(e.target.value || today())} className={inputCls + " w-full"} />
          </Field>
          {o.hours === -1 ? (
            <Field label="Ends" htmlFor="susp-end">
              <input id="susp-end" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={inputCls + " w-full"} />
            </Field>
          ) : (
            <div className="rounded-xl bg-light/70 px-3 py-2.5 text-[13.5px]">
              <div className="text-slate-ink">Ends</div>
              <div className="font-semibold text-navy">{endAt ? fmtDate(endAt.toISOString(), true) : "Until restored"}</div>
            </div>
          )}
        </div>
        <Field label="Reason (shown to the learner)" htmlFor="susp-reason">
          <textarea id="susp-reason" required minLength={3} maxLength={500} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Repeated abusive messages in squad chat" className={inputCls + " h-auto w-full py-2.5"} />
        </Field>
        <Field label="Internal notes (staff only, optional)" htmlFor="susp-notes">
          <textarea id="susp-notes" maxLength={2000} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls + " h-auto w-full py-2.5"} />
        </Field>
        <p className="text-[12.5px] text-slate-ink">The learner is signed out everywhere, can't sign in until the suspension ends, and sees the reason. Temporary suspensions lift automatically.</p>
        {err && <p role="alert" className="text-[13.5px] font-medium text-maple">{errorText(err)}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
          <button type="submit" disabled={busy || invalid || reason.trim().length < 3} className={btnDanger} data-testid="suspend-confirm">
            {busy && <Spinner />} Suspend account
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Deactivation (reversible) or permanent deletion (two steps, typed e-mail). */
export function DeactivateDialog({ open, onClose, user, onDone }: { open: boolean; onClose: () => void; user: { id: string; email: string }; onDone: () => void }) {
  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      title={`Deactivate ${user.email}`}
      body="Deactivation stops sign-in and all app access until a staff member restores the account. Records are kept under the retention policy."
      action="Deactivate account"
      danger
      done="Account deactivated."
      run={async (reason) => {
        await data.admin.suspend(user.id, "deactivation", reason, null, null, null);
        onDone();
      }}
    />
  );
}

export function DeleteDialog({ open, onClose, user, onDone }: { open: boolean; onClose: () => void; user: { id: string; email: string }; onDone: () => void }) {
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const close = () => {
    setStep(1);
    setTyped("");
    setAck(false);
    setErr(null);
    onClose();
  };
  return (
    <Dialog open={open} onClose={close} title="Permanently delete account">
      {step === 1 ? (
        <div className="space-y-4" data-testid="delete-step-1">
          <div className="flex gap-3 rounded-xl bg-maple/[0.07] p-3 text-[13.5px] text-navy">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-maple" />
            <div>
              <p className="font-semibold">This can't be undone.</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-ink">
                <li>The sign-in identity (Google or e-mail) and profile are deleted.</li>
                <li>Learning history, levels, sessions, squads and uploaded files are deleted.</li>
                <li>Payment and invoice records are kept for tax law, unlinked from the person.</li>
                <li>The audit log keeps that a deletion happened, without the e-mail.</li>
              </ul>
              <p className="mt-1.5 text-slate-ink">Accounts with a live paid subscription can't be deleted. Cancel it in Stripe first.</p>
            </div>
          </div>
          <Field label="Reason" htmlFor="delete-reason">
            <textarea id="delete-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. User asked to be forgotten (support ticket #…)" className={inputCls + " h-auto w-full py-2.5"} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className={btnGhost}>Cancel</button>
            <button type="button" disabled={reason.trim().length < 3} onClick={() => setStep(2)} className={btnDanger} data-testid="delete-next">
              Continue
            </button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4"
          data-testid="delete-step-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr(null);
            try {
              const r = await data.admin.deleteAccount(user.id, typed.trim(), reason.trim());
              toast(`Account deleted${r.files_deleted ? ` (${r.files_deleted} stored files removed)` : ""}.`);
              close();
              onDone();
            } catch (x) {
              setErr((x as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label={`Type the account's e-mail to confirm: ${user.email}`} htmlFor="delete-email">
            <input id="delete-email" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={inputCls + " w-full"} />
          </Field>
          <label className="flex items-start gap-2.5 text-[13.5px] text-navy">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#d3121c]" />
            I understand this permanently deletes this person's Parlé 7 account and data.
          </label>
          {err && <p role="alert" className="text-[13.5px] font-medium text-maple">{errorText(err)}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStep(1)} className={btnGhost}>Back</button>
            <button type="submit" disabled={busy || !ack || typed.trim().toLowerCase() !== user.email.toLowerCase()} className={btnDanger} data-testid="delete-confirm">
              {busy && <Spinner />} Delete permanently
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
