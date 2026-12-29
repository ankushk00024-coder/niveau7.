"use client";

import { useId, useState, type ReactNode } from "react";
import { data } from "@/lib/data";
import { fmtMoney, isoDay } from "@/lib/admin/format";
import { asInput, CREATORS, CURRENCIES, dayLabel, FEES, monthLabel, parseMoney, sectorsFor, type AdminMoney, type MoneyCreator, type MoneyKind, type MoneyLine, type Repeats } from "@/lib/admin/money";
import { btnGhost, btnPrimary, Dialog, ErrorBox, Field, inputCls, Segmented, Spinner, useToast } from "@/components/admin/control/ui";

type Done = { onClose: () => void; onDone: () => void };

/** Runs one save: busy state, the error in the window, then a message and a fresh page. */
function useSave({ onClose, onDone }: Done) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const run = async (job: () => Promise<unknown>, text: string) => {
    setBusy(true);
    setErr(null);
    try {
      await job();
      toast(text);
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return { busy, err, run };
}

function Buttons({ busy, disabled, label, left }: { busy: boolean; disabled: boolean; label: string; left?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <div>{left}</div>
      <button type="submit" disabled={busy || disabled} className={btnPrimary} data-testid="money-save">
        {busy && <Spinner />} {label}
      </button>
    </div>
  );
}

export type EntryStart = { kind: MoneyKind; line?: MoneyLine; title?: string; sector?: string };

/** Add or change a line. A repeating one can be changed (or stopped) from the open month on, so earlier months stay right. */
export function EntryDialog({ start, money, onClose, onDone }: { start: EntryStart; money: AdminMoney } & Done) {
  const { busy, err, run } = useSave({ onClose, onDone });
  const id = useId();
  const { line, kind } = start;
  const old = line?.entry;
  const known = sectorsFor(kind, money.sectors[kind]);
  const [title, setTitle] = useState(line?.title ?? start.title ?? "");
  const [sector, setSector] = useState(line?.sector ?? start.sector ?? "");
  const [own, setOwn] = useState(false);
  const [currency, setCurrency] = useState(old?.currency ?? "CAD");
  const [amount, setAmount] = useState(line ? asInput(old?.orig_cents ?? line.cents) : "");
  const [cad, setCad] = useState(old?.orig_cents ? asInput(line!.cents) : "");
  const [repeats, setRepeats] = useState<Repeats>(old?.repeats ?? "once");
  // a new line starts today, or on the 1st when another month is open
  const [starts, setStarts] = useState(old?.starts ?? (money.today.startsWith(money.month.slice(0, 7)) ? money.today : money.month));
  const [ends, setEnds] = useState(old?.ends ?? "");
  const [note, setNote] = useState(line?.note ?? "");
  const running = !!old && old.repeats !== "once" && old.starts < money.month; // it already counted in earlier months
  const [scope, setScope] = useState<"from" | "all">(running ? "from" : "all");
  const [asking, setAsking] = useState(false);

  const month = monthLabel(money.month);
  const paid = parseMoney(amount);
  const cents = currency === "CAD" ? paid : parseMoney(cad);
  const ok = title.trim().length >= 2 && sector.trim().length >= 2 && paid && cents && starts && !(repeats !== "once" && ends && ends < starts);
  const from = running && scope === "from" ? money.month : null;
  const what = kind === "in" ? "income" : "cost";
  return (
    <Dialog open onClose={onClose} title={line ? `Change ${what}` : `Add ${kind === "in" ? "income" : "a cost"}`}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok || busy) return;
          void run(
            () => data.admin.moneySave({ id: old?.id, from, kind, sector, title, cents: cents!, currency, orig_cents: currency === "CAD" ? null : paid, starts, repeats, ends: repeats === "once" ? null : ends || null, note: note || null }),
            line ? "Changed" : "Added",
          );
        }}
      >
        <Field label={kind === "in" ? "What is it?" : "What did you pay for?"} htmlFor={`${id}t`}>
          <input id={`${id}t`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={kind === "in" ? "For example: consultant licence" : "For example: Canva"} className={`${inputCls} w-full`} data-testid="money-title" />
        </Field>
        <Field label="Sector" htmlFor={`${id}s`} hint={!line && (sector === CREATORS || sector === FEES) ? `${sector === CREATORS ? "Creators’ bonuses" : "Stripe’s card fees"} are already counted for you. Add here only what comes on top, or it counts twice.` : undefined}>
          {own ? (
            <input id={`${id}s`} value={sector} onChange={(e) => setSector(e.target.value)} maxLength={40} placeholder="Name of the new sector" autoFocus className={`${inputCls} w-full`} data-testid="money-sector-new" />
          ) : (
            <select id={`${id}s`} value={sector} onChange={(e) => (e.target.value === "+" ? (setOwn(true), setSector("")) : setSector(e.target.value))} className={`${inputCls} w-full`} data-testid="money-sector">
              <option value="" disabled>Choose</option>
              {known.map((s) => <option key={s}>{s}</option>)}
              <option value="+">New sector…</option>
            </select>
          )}
        </Field>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field label="Amount" htmlFor={`${id}a`}>
            <input id={`${id}a`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className={`${inputCls} w-full tabular-nums`} data-testid="money-amount" />
          </Field>
          <Field label="Currency" htmlFor={`${id}c`}>
            <select id={`${id}c`} value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls} data-testid="money-currency">
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        {currency !== "CAD" && (
          <Field label="The same amount in Canadian dollars" htmlFor={`${id}d`} hint="Your bank or card statement shows it. The page adds everything up in Canadian dollars.">
            <input id={`${id}d`} inputMode="decimal" value={cad} onChange={(e) => setCad(e.target.value)} placeholder="0.00" className={`${inputCls} w-full tabular-nums`} data-testid="money-cad" />
          </Field>
        )}
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-navy">How often?</p>
          <Segmented label="How often" value={repeats} onChange={setRepeats} options={[{ value: "once", label: "One time" }, { value: "monthly", label: "Every month" }, { value: "yearly", label: "Every year" }]} />
        </div>
        {!from && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={repeats === "once" ? "Date" : "First date"} htmlFor={`${id}f`}>
              <input id={`${id}f`} type="date" value={starts} onChange={(e) => setStarts(e.target.value)} className={`${inputCls} w-full`} data-testid="money-date" />
            </Field>
            {repeats !== "once" && (
              <Field label="Last date (optional)" htmlFor={`${id}e`}>
                <input id={`${id}e`} type="date" min={starts} value={ends} onChange={(e) => setEnds(e.target.value)} className={`${inputCls} w-full`} />
              </Field>
            )}
          </div>
        )}
        <Field label="Note (optional)" htmlFor={`${id}n`}>
          <input id={`${id}n`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={`${inputCls} w-full`} />
        </Field>
        {running && (
          <fieldset className="space-y-2 rounded-xl bg-light/70 p-3.5 text-[14px] text-navy">
            <legend className="sr-only">Which months does this change?</legend>
            {([["from", `From ${month} on. Earlier months stay as they were.`], ["all", "Every month, also the past ones."]] as const).map(([v, text]) => (
              <label key={v} className="flex items-start gap-2.5">
                <input type="radio" name={`${id}scope`} checked={scope === v} onChange={() => setScope(v)} className="mt-1 accent-ink-900" /> {text}
              </label>
            ))}
          </fieldset>
        )}
        {err && <ErrorBox code={err} />}
        {asking ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-maple/20 bg-maple/[0.05] p-3.5 text-[14px] text-navy" role="alert">
            <span>{from ? `Stop it from ${month} on? Earlier months stay.` : "Delete it from every month?"}</span>
            <span className="flex gap-2">
              <button type="button" className={btnGhost} onClick={() => setAsking(false)}>Keep it</button>
              <button type="button" disabled={busy} className={`${btnGhost} text-maple`} onClick={() => void run(() => data.admin.moneyDelete(old!.id, from), from ? "Stopped" : "Deleted")} data-testid="money-delete-yes">{from ? "Stop it" : "Delete"}</button>
            </span>
          </div>
        ) : (
          <Buttons busy={busy} disabled={!ok} label={line ? "Save changes" : `Add ${what}`} left={old && <button type="button" className={`${btnGhost} text-maple`} onClick={() => setAsking(true)} data-testid="money-delete">{from ? "Stop it" : "Delete"}</button>} />
        )}
      </form>
    </Dialog>
  );
}

/** Correct an automatic number for one month. */
export function FixDialog({ line, money, onClose, onDone }: { line: MoneyLine; money: AdminMoney } & Done) {
  const { busy, err, run } = useSave({ onClose, onDone });
  const id = useId();
  const [amount, setAmount] = useState(asInput(Math.max(0, line.cents)));
  const [note, setNote] = useState(line.note ?? "");
  const cents = parseMoney(amount, true);
  return (
    <Dialog open onClose={onClose} title={line.title}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (cents != null && !busy) void run(() => data.admin.moneyFix(money.month, line.key, cents, note || null), "Changed"); }}>
        <p className="text-[14px] text-slate-ink">
          We worked out <strong className="font-semibold text-navy">{fmtMoney(line.calc ?? line.cents)}</strong> for {monthLabel(money.month)}. Is the real number different? Type it here. New payments in this month still get added on top.
        </p>
        <Field label="What it should be (CAD)" htmlFor={`${id}a`}>
          <input id={`${id}a`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} w-full tabular-nums`} data-testid="fix-amount" />
        </Field>
        <Field label="Why? (optional)" htmlFor={`${id}n`}>
          <input id={`${id}n`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={`${inputCls} w-full`} />
        </Field>
        {err && <ErrorBox code={err} />}
        <Buttons busy={busy} disabled={cents == null} label="Save" left={line.fixed && <button type="button" disabled={busy} className={btnGhost} onClick={() => void run(() => data.admin.moneyFix(money.month, line.key, null, null), "Back to the automatic number")}>Use the automatic number</button>} />
      </form>
    </Dialog>
  );
}

/** Monthly budget per sector, from the open month on. */
export function BudgetDialog({ money, onClose, onDone }: { money: AdminMoney } & Done) {
  const { busy, err, run } = useSave({ onClose, onDone });
  const id = useId();
  const sectors = sectorsFor("out", [...money.sectors.out, ...money.lines.filter((l) => l.kind === "out").map((l) => l.sector)]);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(sectors.map((s) => [s, money.budgets[s] ? asInput(money.budgets[s]) : ""])));
  const read = (s: string) => (v[s].trim() ? parseMoney(v[s], true) : 0);
  const bad = sectors.some((s) => read(s) == null);
  const total = sectors.reduce((a, s) => a + (read(s) ?? 0), 0);
  return (
    <Dialog open onClose={onClose} title="Monthly budget">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (bad || busy) return;
          const changed = Object.fromEntries(sectors.filter((s) => read(s) !== (money.budgets[s] ?? 0)).map((s) => [s, read(s)!]));
          void run(() => data.admin.moneyBudget(money.month, changed), "Budget saved");
        }}
      >
        <p className="text-[14px] text-slate-ink">The most you want to spend each month, in Canadian dollars. It counts from {monthLabel(money.month)} on, until you change it. Leave a sector empty for no limit.</p>
        <ul className="mt-3 divide-y divide-navy/[0.06]">
          {sectors.map((s, i) => (
            <li key={s} className="flex items-center justify-between gap-3 py-2">
              <label htmlFor={`${id}${i}`} className="min-w-0 text-[14.5px] font-medium text-navy">{s}</label>
              <input id={`${id}${i}`} inputMode="decimal" value={v[s]} onChange={(e) => setV({ ...v, [s]: e.target.value })} aria-invalid={read(s) == null} placeholder="No limit" className={`${inputCls} w-32 shrink-0 text-right tabular-nums`} data-testid="budget-input" />
            </li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-navy/15 py-3 text-[14.5px] font-semibold text-navy"><span>Together each month</span><span className="tabular-nums" data-testid="budget-total">{fmtMoney(total)}</span></p>
        {err && <ErrorBox code={err} />}
        <Buttons busy={busy} disabled={bad} label="Save budget" />
      </form>
    </Dialog>
  );
}

/** Write down a bonus that was sent to a creator (no money moves here). */
export function PaidDialog({ creator, onClose, onDone }: { creator: MoneyCreator } & Done) {
  const { busy, err, run } = useSave({ onClose, onDone });
  const id = useId();
  const left = creator.owed - creator.paid;
  const [amount, setAmount] = useState(left > 0 ? asInput(left) : "");
  const [on, setOn] = useState(isoDay(new Date()));
  const [note, setNote] = useState("");
  const cents = parseMoney(amount);
  return (
    <Dialog open onClose={onClose} title={`Payment to ${creator.name}`}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (cents && on && !busy) void run(() => data.admin.moneyCreatorPaid(creator.id, cents, on, note || null), "Payment written down"); }}>
        <p className="text-[14px] text-slate-ink">Send the money yourself first, then write it down here. This doesn’t move any money.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount (CAD)" htmlFor={`${id}a`} hint={left > 0 ? `Left to pay: ${fmtMoney(left)}` : "Nothing left to pay"}>
            <input id={`${id}a`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputCls} w-full tabular-nums`} data-testid="paid-amount" />
          </Field>
          <Field label="Date" htmlFor={`${id}d`}>
            <input id={`${id}d`} type="date" value={on} onChange={(e) => setOn(e.target.value)} className={`${inputCls} w-full`} />
          </Field>
        </div>
        <Field label="Note (optional)" htmlFor={`${id}n`}>
          <input id={`${id}n`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="For example: Interac" className={`${inputCls} w-full`} />
        </Field>
        {err && <ErrorBox code={err} />}
        <Buttons busy={busy} disabled={!cents || !on} label="Write it down" />
      </form>
    </Dialog>
  );
}

/** Take back a payment written down by mistake. */
export function UnpaidDialog({ payout, onClose, onDone }: { payout: AdminMoney["payouts"][number] } & Done) {
  const { busy, err, run } = useSave({ onClose, onDone });
  return (
    <Dialog open onClose={onClose} title="Remove this payment?">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) void run(() => data.admin.moneyCreatorUnpaid(payout.id), "Removed"); }}>
        <p className="text-[14px] text-slate-ink">{fmtMoney(payout.cents)} to {payout.name} on {dayLabel(payout.on)} is taken off this list, and shows as left to pay again.</p>
        {err && <ErrorBox code={err} />}
        <Buttons busy={busy} disabled={false} label="Remove" />
      </form>
    </Dialog>
  );
}
