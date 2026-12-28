"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { data } from "@/lib/data";
import { Badge, Dialog, Empty, ErrorBox, Skeleton, UserAvatar } from "@/components/admin/control/ui";
import { fmtDate, PLAN_LABEL, ROLE_LABEL } from "@/lib/admin/format";
import type { TeacherWaitlistRow } from "@/lib/admin/types";

/** Everyone who tapped "Notify me" for the French teachers, newest first. */
export function TeacherWaitlist({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<TeacherWaitlistRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin.teacherWaitlist().then(setRows).catch((e: Error) => setErr(e.message));
  }, []);
  useEffect(() => {
    if (open) load();
  }, [open, load]);
  return (
    <Dialog open={open} onClose={onClose} title={rows ? `Waiting for launch (${rows.length})` : "Waiting for launch"} wide>
      <div data-testid="waitlist">
        <p className="text-[13.5px] text-slate-ink">People who tapped “Notify me” for the French teachers, newest first. They get the launch e-mail first.</p>
        {err ? (
          <div className="mt-4"><ErrorBox code={err} onRetry={load} /></div>
        ) : !rows ? (
          <div className="mt-4 space-y-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !rows.length ? (
          <Empty title="Nobody yet" sub="People appear here as soon as they tap Notify me." />
        ) : (
          <ul className="mt-3 divide-y divide-navy/[0.06]">
            {rows.map((r) => (
              <li key={r.user_id}>
                <Link href={`/admin/users/${r.user_id}`} className="flex items-center gap-3 rounded-xl py-3 transition hover:bg-light/70 sm:px-2">
                  <UserAvatar name={r.name} email={r.email} src={r.avatar} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold text-navy">{r.name || "No name yet"}</p>
                    <p className="truncate text-[13px] text-slate-ink">{r.email}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-slate-ink">
                      {r.role !== "learner" && <Badge tone="ink">{ROLE_LABEL[r.role as keyof typeof ROLE_LABEL] ?? r.role}</Badge>}
                      <Badge tone={r.plan === "free" || r.plan === "expired" ? "slate" : "navy"}>{PLAN_LABEL[r.plan] ?? r.plan}</Badge>
                      <span>{r.level == null ? "Level not known yet" : r.level_measured ? `NCLC ${r.level}` : `About NCLC ${r.level} (first guess)`}</span>
                      <span className="sm:hidden">{fmtDate(r.at)}</span>
                    </div>
                  </div>
                  <span className="hidden shrink-0 text-[13px] text-slate-ink sm:block">{fmtDate(r.at)}</span>
                  <ChevronRight size={18} className="shrink-0 text-slate-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
