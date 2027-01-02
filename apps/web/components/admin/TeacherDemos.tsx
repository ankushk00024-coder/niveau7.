"use client";

/** Admin → Instructors → Demos: every free demo call, what happened, which e-mails went out, and a way to correct the teacher's answer. */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, Card, CardHead, Empty, ErrorBox, errorText, Segmented, Skeleton, Stat, useToast } from "@/components/admin/control/ui";
import { InstructorPhoto } from "@/components/instructors/bits";
import { demoCounts, demoState, DEMO_STATE, SENT_LABEL, type AdminDemo } from "@/lib/instructors/demos";

const SHOW = { open: ["waiting", "booked", "no_answer"], missed: ["missed", "unconfirmed"], all: null } as const;
const when = (iso: string) => new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(new Date(iso));

export function TeacherDemos() {
  const api = data.admin.teachers!;
  const { can } = useAdmin();
  const toast = useToast();
  const [rows, setRows] = useState<AdminDemo[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<keyof typeof SHOW>("open");
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => api.demos().then((r) => (setRows(r), setErr(null)), (e: Error) => setErr(e.message)), [api]);
  useEffect(() => void load(), [load]);
  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!rows) return <Skeleton className="h-64" />;
  const n = demoCounts(rows);
  const keep = SHOW[show] as readonly string[] | null;
  const list = rows.filter((d) => !keep || keep.includes(demoState(d)));
  if (show === "open") list.reverse(); // the next one first
  const fix = async (d: AdminDemo, outcome: "came" | "missed") => {
    setBusy(d.id);
    try {
      await api.demoSet(d.id, outcome);
      await load();
    } catch (e) {
      toast(errorText((e as Error).message)!, "error");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="space-y-4" data-testid="admin-demos">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Waiting for the teacher" value={n.waiting} sub="not confirmed yet" tone={n.waiting ? "maple" : "navy"} />
        <Stat label="Confirmed" value={n.booked} sub="coming up" />
        <Stat label="Took place" value={n.came} sub="last 30 days" tone="mint" />
        <Stat label="Didn’t show up" value={n.missed} sub="last 30 days" tone={n.missed ? "maple" : "navy"} />
      </div>
      <Card>
        <CardHead title="Demo calls" sub="Times are in Toronto time. Learners are reminded the day before, about 3 hours before and half an hour before." />
        <div className="border-b border-navy/[0.06] px-4 py-3">
          <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "open", label: `To follow (${n.waiting + n.booked + n.no_answer})` }, { value: "missed", label: "Missed" }, { value: "all", label: "All" }]} />
        </div>
        {list.length === 0 ? (
          <Empty title="Nothing here" sub="A demo shows here as soon as a learner books it." />
        ) : (
          <ul className="divide-y divide-navy/[0.06]">
            {list.map((d) => {
              const st = demoState(d);
              const canFix = can("users.manage") && ["came", "missed", "no_answer"].includes(st);
              return (
                <li key={d.id} className="flex flex-wrap gap-3 px-4 py-4 sm:px-5" data-testid="admin-demo" data-state={st}>
                  <InstructorPhoto name={d.instructor} path={d.photo_path} size={40} rounded="rounded-full" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold text-navy">
                      {when(d.starts_at)} <Badge tone={DEMO_STATE[st].tone}>{DEMO_STATE[st].label}</Badge>
                    </p>
                    <p className="mt-0.5 text-[14px] text-navy">
                      <Link href={`/admin/instructors/${d.instructor_id}`} className="font-semibold underline-offset-2 hover:underline">{d.instructor}</Link> with <Link href={`/admin/users/${d.learner_id}`} className="break-words font-semibold underline-offset-2 hover:underline">{d.learner}</Link>
                    </p>
                    <p className="mt-1 text-[12.5px] text-slate-ink">{d.sent.length ? `E-mails sent: ${d.sent.map((k) => SENT_LABEL[k] ?? k).join(", ")}` : "No e-mail sent yet"}</p>
                  </div>
                  {canFix && (
                    <div className="flex w-full gap-1.5 pl-[52px] sm:w-auto sm:items-start sm:pl-0">
                      {st !== "came" && <button type="button" disabled={busy === d.id} onClick={() => void fix(d, "came")} className={btnGhost} data-testid="set-came">They came</button>}
                      {st !== "missed" && <button type="button" disabled={busy === d.id} onClick={() => void fix(d, "missed")} className={btnGhost} data-testid="set-missed">Didn’t come</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
