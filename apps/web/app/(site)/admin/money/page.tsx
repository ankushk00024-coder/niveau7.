"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { data } from "@/lib/data";
import { cn } from "@/lib/cn";
import { RequirePerm } from "@/components/admin/control/context";
import { CHART } from "@/components/admin/control/charts";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, Segmented, Skeleton, Stat } from "@/components/admin/control/ui";
import { BudgetDialog, EntryDialog, FixDialog, PaidDialog, UnpaidDialog, type EntryStart } from "@/components/admin/money/Dialogs";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { fmtMoney } from "@/lib/admin/format";
import { addMonths, bySector, csvRows, dayLabel, monthLabel, monthOf, STARTERS, sum, type AdminMoney, type MoneyCreator, type MoneyLine } from "@/lib/admin/money";

export default function MoneyPage() {
  return (
    <RequirePerm perm="subs.finance">
      <Money />
    </RequirePerm>
  );
}

type Open = { entry: EntryStart } | { fix: MoneyLine } | { budget: true } | { paid: MoneyCreator } | { unpaid: AdminMoney["payouts"][number] };
const signed = (c: number) => (c < 0 ? `−${fmtMoney(-c)}` : fmtMoney(c));

function Money() {
  const [month, setMonth] = useState<string | null>(null); // null = this month
  const [m, setM] = useState<AdminMoney | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [show, setShow] = useState<"all" | "in" | "out">("all");
  const turn = useRef(0);

  const load = useCallback(() => {
    const mine = ++turn.current;
    setErr(null);
    data.admin
      .money(month)
      .then((r) => mine === turn.current && setM(r))
      .catch((e: Error) => mine === turn.current && setErr(e.message));
  }, [month]);
  useEffect(() => load(), [load]);
  const close = useCallback(() => setOpen(null), []);

  if (!m) return err ? <ErrorBox code={err} onRetry={load} /> : <div className="space-y-4"><Skeleton className="h-12" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div><Skeleton className="h-64" /></div>;

  const wanted = month ?? monthOf(m.today);
  const now = monthOf(m.today);
  const ins = m.lines.filter((l) => l.kind === "in");
  const outs = m.lines.filter((l) => l.kind === "out");
  const inC = sum(ins), outC = sum(outs), left = inC - outC;
  const later = sum(outs.filter((l) => l.day && l.day > m.today));
  const sectors = bySector(m.lines, m.budgets);
  const budget = Object.values(m.budgets).reduce((a, b) => a + b, 0);
  const budgeted = sectors.reduce((a, s) => a + (s.budget ? s.cents : 0), 0);
  const rows = m.lines.filter((l) => show === "all" || l.kind === show);
  const add = (entry: EntryStart) => setOpen({ entry });
  const total = m.total.in - m.total.out;

  return (
    <div className="space-y-5 sm:space-y-6" data-testid="admin-money" aria-busy={wanted !== m.month}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="text-[1.5rem] font-semibold tracking-[-0.02em] text-navy sm:text-[1.75rem]">Money</h1>
        <div className="flex items-center gap-1 rounded-xl border border-navy/15 bg-white p-0.5">
          <button type="button" onClick={() => setMonth(addMonths(wanted, -1))} className="grid h-10 w-10 place-items-center rounded-lg text-navy hover:bg-light" aria-label="Previous month"><ChevronLeft size={18} /></button>
          <span className="min-w-[8.75rem] text-center text-[14.5px] font-semibold text-navy" aria-live="polite" data-testid="money-month">{monthLabel(wanted)}</span>
          <button type="button" onClick={() => setMonth(addMonths(wanted, 1))} className="grid h-10 w-10 place-items-center rounded-lg text-navy hover:bg-light" aria-label="Next month"><ChevronRight size={18} /></button>
        </div>
        {wanted !== now && <button type="button" onClick={() => setMonth(null)} className="text-[14px] font-semibold text-navy-600 hover:underline">This month</button>}
        <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
          <button type="button" onClick={() => add({ kind: "in" })} className={`${btnGhost} h-11 flex-1 sm:flex-none`} data-testid="add-in"><Plus size={16} /> Add income</button>
          <button type="button" onClick={() => add({ kind: "out" })} className={`${btnPrimary} flex-1 sm:flex-none`} data-testid="add-out"><Plus size={16} /> Add a cost</button>
        </div>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}

      <div className={cn("space-y-5 transition-opacity sm:space-y-6", wanted !== m.month && "opacity-50")}>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <Stat label="Money in" value={fmtMoney(inC)} sub="After refunds" tone="navy" testId="money-in" />
          <Stat label="Money out" value={fmtMoney(outC)} sub={later > 0 && m.month === now ? `${fmtMoney(later)} of it still to come` : "Costs and bonuses"} tone="maple" testId="money-out" />
          <Stat label={left < 0 ? "Short this month" : "Left over"} value={signed(left)} sub="Money in minus money out" tone={left < 0 ? "maple" : "mint"} testId="money-left" />
          <Stat label="Left over so far" value={signed(total)} sub={m.total.since ? `Since ${monthLabel(m.total.since)}` : "Since the start"} tone={total < 0 ? "maple" : "mint"} testId="money-total" />
        </div>

        {!outs.some((l) => l.entry) && (
          <Card className="p-4 sm:p-5" data-testid="money-starters">
            <h2 className="text-[15px] font-semibold text-navy">Your own costs aren’t in yet</h2>
            <p className="mt-1 max-w-[70ch] text-[14px] text-slate-ink">Plan payments, creators’ bonuses and card fees fill in by themselves. Add what you pay yourself, so the amount left over is right. Start with one of these, or use Add a cost.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s.title} type="button" onClick={() => add({ kind: "out", ...s })} className={`${btnGhost} px-3`}><Plus size={14} /> {s.title}</button>
              ))}
            </div>
          </Card>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Card>
            <CardHead title="Where it goes" sub={budget ? `${fmtMoney(budgeted)} spent of your ${fmtMoney(budget)} budget` : "Set a budget to see when a sector costs too much"} right={<button type="button" onClick={() => setOpen({ budget: true })} className={`${btnGhost} h-9`} data-testid="edit-budget">{budget ? "Change budget" : "Set a budget"}</button>} />
            {sectors.length ? <ul className="space-y-4 p-4 sm:p-5" data-testid="money-sectors">{sectors.map((s) => <Sector key={s.sector} {...s} most={sectors[0].cents} />)}</ul> : <Empty title="No costs this month" />}
          </Card>
          <Card>
            <CardHead title="Where it comes from" sub="Plans, teachers and anything you add" />
            {ins.length ? (
              <ul className="space-y-4 p-4 sm:p-5" data-testid="money-sources">
                {ins.map((l) => (
                  <li key={l.key + (l.day ?? "")}>
                    <Row name={l.title} right={<>{fmtMoney(l.cents)} <span className="font-normal text-slate-ink">({inC > 0 ? Math.round((l.cents / inC) * 100) : 0}%)</span></>} />
                    <Bar part={inC > 0 ? l.cents / inC : 0} color={CHART.blue} />
                  </li>
                ))}
              </ul>
            ) : <Empty title={m.month > now ? "This month hasn’t started" : "No income this month"} />}
            {m.held > 0 && <p className="border-t border-navy/[0.06] px-4 py-3.5 text-[13.5px] text-slate-ink sm:px-5" data-testid="money-held"><strong className="font-semibold text-navy">{fmtMoney(m.held)}</strong> more is in your Stripe account but belongs to the teachers, so it isn’t counted as income. <Link href="/admin/instructors" className="font-semibold text-navy-600 underline">See teachers’ payments</Link></p>}
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHead title={`Everything in ${monthLabel(m.month)}`} sub="Automatic lines update by themselves. You can change any line." right={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "all", label: "All" }, { value: "in", label: "In" }, { value: "out", label: "Out" }]} />
              <button type="button" disabled={!m.lines.length} onClick={() => downloadCsv(`parle7-money-${m.month.slice(0, 7)}.csv`, toCsv(csvRows(m)))} className={`${btnGhost} h-9 px-3`}><Download size={15} /> CSV</button>
            </div>} />
          {rows.length ? (
            <ul className="divide-y divide-navy/[0.06]" data-testid="money-lines">
              {rows.map((l) => <Line key={l.key + (l.day ?? "")} l={l} today={m.today} onEdit={() => setOpen(l.entry ? { entry: { kind: l.kind, line: l } } : { fix: l })} />)}
            </ul>
          ) : <Empty title="Nothing here yet" sub="Use Add a cost or Add income at the top." />}
        </Card>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <History rows={m.history} now={m.month} onPick={setMonth} />
          <Card>
            <CardHead title="Coming months" sub="Costs that repeat or that you dated ahead" />
            <ul className="divide-y divide-navy/[0.06]" data-testid="money-ahead">
              {m.ahead.map((a) => (
                <li key={a.month} className="flex items-center justify-between gap-3 px-4 py-3.5 text-[14.5px] sm:px-5">
                  <button type="button" onClick={() => setMonth(a.month)} className="font-medium text-navy hover:underline">{monthLabel(a.month)}</button>
                  <span className="text-right tabular-nums"><span className="font-semibold text-navy">{fmtMoney(a.planned)}</span>{a.budget > 0 && <span className="text-slate-ink"> of {fmtMoney(a.budget)} budget</span>}</span>
                </li>
              ))}
            </ul>
            <p className="border-t border-navy/[0.06] px-4 py-3.5 text-[13px] text-slate-ink sm:px-5">Creators’ bonuses and card fees come on top: they depend on how much you sell.</p>
          </Card>
        </div>

        <Card>
          <CardHead title="Creators’ bonuses" sub="What they earned so far, and what you already sent them" />
          {m.not_set > 0 && <p className="border-b border-navy/[0.06] bg-gold/10 px-4 py-3 text-[13.5px] text-navy sm:px-5" data-testid="money-not-set">{m.not_set === 1 ? "1 creator brings paying learners but has" : `${m.not_set} creators bring paying learners but have`} no bonus set, so their share is missing here. <Link href="/admin/creators" className="font-semibold underline">Set it in Creators</Link></p>}
          {m.creators.length ? (
            <ul className="divide-y divide-navy/[0.06]" data-testid="money-creators">
              {m.creators.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-[14.5px] sm:px-5">
                  <Link href={`/admin/creators/${c.id}`} className="min-w-0 basis-full truncate font-medium text-navy hover:underline sm:flex-1 sm:basis-0">{c.name}</Link>
                  <span className="text-[13.5px] tabular-nums text-slate-ink">Earned {fmtMoney(c.owed)}, paid {fmtMoney(c.paid)}</span>
                  {c.owed > c.paid ? <Badge tone="gold">{fmtMoney(c.owed - c.paid)} to pay</Badge> : <Badge tone="mint">All paid</Badge>}
                  <button type="button" onClick={() => setOpen({ paid: c })} className={`${btnGhost} h-9`} data-testid="creator-paid">Write down a payment</button>
                </li>
              ))}
            </ul>
          ) : <Empty title="No bonuses earned yet" sub="They appear here when a creator’s learners pay." />}
          {m.payouts.length > 0 && (
            <div className="border-t border-navy/[0.06] px-4 py-4 sm:px-5">
              <h3 className="text-[13.5px] font-semibold text-navy">Payments written down</h3>
              <ul className="mt-1.5 text-[13.5px] text-slate-ink">
                {m.payouts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 py-1"><span className="font-semibold tabular-nums text-navy">{fmtMoney(p.cents)}</span> to {p.name}, {dayLabel(p.on)}{p.note ? ` (${p.note})` : ""}</span>
                    <button type="button" onClick={() => setOpen({ unpaid: p })} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg hover:bg-light hover:text-navy" aria-label={`Remove the payment of ${fmtMoney(p.cents)} to ${p.name}`}><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
        <p className="max-w-[85ch] text-[13px] text-slate-ink">All amounts are in Canadian dollars. Card fees are an estimate (3.6% plus 30¢ for each payment); Stripe’s own report has the exact amount, and you can correct the line here. This page helps you keep track. It doesn’t replace your accountant’s books.</p>
      </div>

      {open && "entry" in open && <EntryDialog start={open.entry} money={m} onClose={close} onDone={load} />}
      {open && "fix" in open && <FixDialog line={open.fix} money={m} onClose={close} onDone={load} />}
      {open && "budget" in open && <BudgetDialog money={m} onClose={close} onDone={load} />}
      {open && "paid" in open && <PaidDialog creator={open.paid} onClose={close} onDone={load} />}
      {open && "unpaid" in open && <UnpaidDialog payout={open.unpaid} onClose={close} onDone={load} />}
    </div>
  );
}

function Row({ name, right }: { name: string; right: React.ReactNode }) {
  return <div className="flex items-baseline justify-between gap-3 text-[14.5px]"><span className="min-w-0 truncate font-medium text-navy">{name}</span><span className="shrink-0 font-semibold tabular-nums text-navy">{right}</span></div>;
}
function Bar({ part, color }: { part: number; color: string }) {
  return <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy/[0.07]"><div className="h-full rounded-full" style={{ width: `${Math.min(1, Math.max(0, part)) * 100}%`, background: color }} /></div>;
}

/** With a budget the bar shows how much of it is used; without one, the size next to the biggest sector (grey, so the two aren't mixed up). */
function Sector({ sector, cents, budget, most }: { sector: string; cents: number; budget: number | null; most: number }) {
  const over = budget != null && cents > budget;
  return (
    <li>
      <Row name={sector} right={<>{fmtMoney(cents)}{budget != null && <span className="font-normal text-slate-ink"> of {fmtMoney(budget)}</span>}</>} />
      <Bar part={budget ? cents / budget : cents / Math.max(1, most)} color={budget == null ? CHART.slate : over ? CHART.red : CHART.blue} />
      <p className={cn("mt-1 text-[12.5px]", over ? "font-semibold text-maple" : "text-slate-ink")}>{budget == null ? "No budget set" : over ? `${fmtMoney(cents - budget)} over budget` : `${fmtMoney(budget - cents)} left`}</p>
    </li>
  );
}

function Line({ l, today, onEdit }: { l: MoneyLine; today: string; onEdit: () => void }) {
  const e = l.entry;
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5" data-testid="money-line">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[14.5px] font-medium text-navy">{l.title}</span>
          {!e && <Badge tone="navy">{l.fixed ? "Automatic, corrected" : l.key === "fees" ? "Automatic estimate" : "Automatic"}</Badge>}
          {e && e.repeats !== "once" && <Badge tone="slate">{e.repeats === "monthly" ? "Every month" : "Every year"}</Badge>}
          {l.day && l.day > today && <Badge tone="gold">To come</Badge>}
        </div>
        <p className="mt-0.5 text-[13px] text-slate-ink">
          {l.sector}
          {l.day && `, ${dayLabel(l.day)}`}
          {e?.orig_cents && `, billed ${fmtMoney(e.orig_cents, e.currency)}`}
          {l.fixed && `, worked out as ${fmtMoney(l.calc ?? 0)}`}
          {l.note && `. ${l.note}`}
        </p>
      </div>
      <span className="shrink-0 text-[14.5px] font-semibold tabular-nums text-navy">{l.kind === "in" ? "+" : "−"}{fmtMoney(l.cents)}</span>
      <button type="button" onClick={onEdit} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-ink hover:bg-light hover:text-navy" aria-label={`Change ${l.title}`} data-testid="money-edit"><Pencil size={16} /></button>
    </li>
  );
}

/** Six months, money in next to money out; tap a month to open it. */
function History({ rows, now, onPick }: { rows: AdminMoney["history"]; now: string; onPick: (m: string) => void }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.in, r.out]));
  const h = (v: number) => `${v > 0 ? Math.max(2, (v / max) * 100) : 0}%`;
  return (
    <Card>
      <CardHead title="Last six months" right={<div className="flex gap-4 text-[13px] text-slate-ink">{[["In", CHART.blue], ["Out", CHART.red]].map(([t, c]) => <span key={t} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />{t}</span>)}</div>} />
      <div className="grid grid-cols-6 gap-1 p-3 sm:p-4" data-testid="money-history">
        {rows.map((r) => (
          <button key={r.month} type="button" onClick={() => onPick(r.month)} aria-label={`${monthLabel(r.month)}: in ${fmtMoney(r.in)}, out ${fmtMoney(r.out)}`} aria-current={r.month === now ? "date" : undefined} title={`In ${fmtMoney(r.in)}, out ${fmtMoney(r.out)}`} className={cn("rounded-xl px-0.5 pb-2 pt-3 text-center hover:bg-light", r.month === now && "bg-light")}>
            <span className="mx-auto flex h-32 max-w-[52px] items-end justify-center gap-[3px] border-b border-navy/15">
              <span className="w-1/2 max-w-5 rounded-t" style={{ height: h(r.in), background: CHART.blue }} />
              <span className="w-1/2 max-w-5 rounded-t" style={{ height: h(r.out), background: CHART.red }} />
            </span>
            <span className="mt-2 block text-[12.5px] font-semibold text-navy">{monthLabel(r.month, true)}</span>
            <span className="block text-[11.5px] tabular-nums text-slate-ink">{r.in || r.out ? signed(Math.round((r.in - r.out) / 100) * 100) : "–"}</span>
          </button>
        ))}
      </div>
      <p className="border-t border-navy/[0.06] px-4 py-3 text-[13px] text-slate-ink sm:px-5">The number under each month is what was left over.</p>
    </Card>
  );
}
