"use client";

/** Admin → Instructors → Updates: what teachers did (published, changed with before and after, sold) and what they ask for. */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import { useAdmin } from "@/components/admin/control/context";
import { Badge, btnGhost, btnPrimary, Card, CardHead, Empty, ErrorBox, inputCls, Segmented, Skeleton, useToast } from "@/components/admin/control/ui";
import { InstructorPhoto } from "@/components/instructors/bits";
import { fmtAgo } from "@/lib/admin/format";
import { FIELD, type TeacherEvent, type TeacherEventKind } from "@/lib/instructors/teacher";

const WHAT: Record<TeacherEventKind, string> = {
  account: "created their account", signed: "signed the agreement", review: "sent their profile for your check", published: "published their profile", changed: "changed their profile", hidden: "hid their profile", shown: "showed their profile again", request: "asks for something", sale: "sold a service", hosting: "paid the monthly fee", money: "a payment needs a look", video: "sent their marketing video", demo: "a demo needs a look",
};

export function TeacherUpdates({ onRead }: { onRead: () => void }) {
  const api = data.admin.teachers!;
  const [rows, setRows] = useState<TeacherEvent[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<"all" | "requests" | "changed">("all");
  const load = useCallback(async () => {
    try {
      const r = await api.events();
      setRows(r);
      setErr(null);
      const fresh = r.filter((e) => !e.read).map((e) => e.id);
      if (fresh.length) {
        await api.markRead(fresh);
        onRead();
      }
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [api, onRead]);
  useEffect(() => void load(), [load]);
  if (err) return <ErrorBox code={err} onRetry={load} />;
  if (!rows) return <Skeleton className="h-64" />;
  const waiting = rows.filter((e) => e.request && !e.request.done).length;
  const list = rows.filter((e) => show === "all" || (show === "requests" ? e.kind === "request" : e.kind === "changed"));
  return (
    <Card>
      <CardHead title="Updates from instructors" sub="Each one also reaches the team by e-mail. Changes made within half an hour of each other are one update." />
      <div className="border-b border-navy/[0.06] px-4 py-3">
        <Segmented label="Show" value={show} onChange={setShow} options={[{ value: "all", label: "Everything" }, { value: "requests", label: waiting ? `Requests (${waiting} waiting)` : "Requests" }, { value: "changed", label: "Profile changes" }]} />
      </div>
      {list.length === 0 ? (
        <Empty title="Nothing here yet" sub="When an instructor sends a profile to check, changes something, sells a service or asks for something, it shows here." />
      ) : (
        <ul className="divide-y divide-navy/[0.06]" data-testid="updates">
          {list.map((e) => (
            <li key={e.id} className="flex gap-3 px-4 py-4 sm:px-5" data-testid="update" data-kind={e.kind}>
              <InstructorPhoto name={e.instructor} path={e.photo_path} size={40} rounded="rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="text-[14.5px] text-navy">
                  <Link href={`/admin/instructors/${e.instructor_id}`} className="font-semibold underline-offset-2 hover:underline">{e.instructor}</Link> {WHAT[e.kind]} {!e.read && <Badge tone="maple">New</Badge>}
                </p>
                <p className="text-[12.5px] text-slate-ink">{fmtAgo(e.updated_at)}</p>
                {e.note && !e.request && <p className="mt-1.5 text-[14px] text-navy">{e.note}</p>}
                {e.kind === "review" && <Link href={`/admin/instructors/${e.instructor_id}`} className={`${btnGhost} mt-2.5`}>Open the profile</Link>}
                {e.changes.length > 0 && (
                  <dl className="mt-2.5 space-y-2.5">
                    {e.changes.map((c) => (
                      <div key={c.field} className="rounded-xl bg-light p-3 text-[13.5px] text-navy" data-testid="change">
                        <dt className="font-semibold">{FIELD[c.field].en}</dt>
                        <dd className="mt-1 grid gap-2 sm:grid-cols-2">
                          <span className="whitespace-pre-wrap break-words"><b className="block text-[12.5px] text-slate-ink">Before</b>{c.from}</span>
                          <span className="whitespace-pre-wrap break-words"><b className="block text-[12.5px] text-slate-ink">Now</b>{c.to}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {e.request && <Answer r={e.request} onDone={load} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Answer({ r, onDone }: { r: NonNullable<TeacherEvent["request"]>; onDone: () => Promise<void> }) {
  const { can } = useAdmin();
  const toast = useToast();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mt-2">
      <p className="whitespace-pre-wrap rounded-xl bg-light p-3 text-[14px] text-navy">{r.body}</p>
      {r.done ? (
        <p className="mt-2 whitespace-pre-wrap text-[14px] text-navy"><b>Answered:</b> {r.answer}</p>
      ) : !can("users.manage") ? null : !open ? (
        <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} mt-2`} data-testid="answer-open">Answer</button>
      ) : (
        <form
          className="mt-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await data.admin.teachers!.answer(r.id, text);
              toast("Answer sent: they get it by e-mail and in their dashboard");
              await onDone();
            } catch {
              toast("Not sent. Try again.", "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 2000))} rows={3} aria-label="Your answer" className={`${inputCls} h-auto py-2`} data-testid="answer-text" />
          <button type="submit" disabled={busy || text.trim().length < 2} className={`${btnPrimary} mt-2`} data-testid="answer-send">Send answer</button>
        </form>
      )}
    </div>
  );
}
