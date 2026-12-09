"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search, Sprout, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { RequirePerm } from "@/components/admin/control/context";
import { Badge, Card, CardHead, Empty, ErrorBox, Segmented, Skeleton, Stat, btnGhost, inputCls } from "@/components/admin/control/ui";
import { BarList } from "@/components/admin/control/charts";
import { downloadCsv, toCsv } from "@/lib/admin/csv";
import { fmtAgo, fmtDate, fmtNum } from "@/lib/admin/format";
import type { AdminBeginnerRow, AdminBeginners, BeginnerFilter } from "@/lib/admin/types";
import { ALL_LESSONS, LESSON_COUNT, UNITS } from "@/lib/course/content";
import { cn } from "@/lib/cn";

const PAGE = 25;

export default function BeginnersPage() {
  return (
    <RequirePerm perm="users.view">
      <Beginners />
    </RequirePerm>
  );
}

/** Where the learner is on the path: the first lesson (in course order) they haven't done. */
function position(r: AdminBeginnerRow) {
  const done = new Set(r.lessons ?? []);
  const next = ALL_LESSONS.find((l) => !done.has(l.id)) ?? null;
  const unit = next ? UNITS.find((u) => u.lessons.some((l) => l.id === next.id)) : null;
  const units = UNITS.map((u) => ({ n: u.n, done: u.lessons.filter((l) => done.has(l.id)).length, total: u.lessons.length }));
  return { next, unit, units };
}

function Beginners() {
  const [filter, setFilter] = useState<BeginnerFilter>("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [b, setB] = useState<AdminBeginners | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    setErr(null);
    data.admin
      .beginners(filter, q || null, PAGE, page * PAGE)
      .then(setB)
      .catch((e: Error) => setErr(e.message));
  }, [filter, q, page]);
  useEffect(() => load(), [load]);
  useEffect(() => {
    const id = setTimeout(() => {
      setQ(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [search]);
  const st = b?.stats;

  async function exportCsv() {
    const all = await data.admin.beginners(filter, q || null, 200, 0);
    downloadCsv(
      `parle7-french-from-zero-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        all.rows.map((r) => {
          const p = position(r);
          return {
            name: r.display_name, email: r.email, started_from_zero: r.start_mode === "zero" ? "yes" : "", lessons_done: r.done, of: LESSON_COUNT,
            next_lesson: p.next?.title ?? "", unit: p.unit?.n ?? "", final_checkpoint: r.passed ? "passed" : r.final_score != null ? `tried (${Math.round(r.final_score * 100)}%)` : "",
            avg_accuracy: r.accuracy == null ? "" : Math.round(r.accuracy * 100) + "%", streak: r.streak ?? 0, last_lesson: r.last_at?.slice(0, 10) ?? "", joined: r.joined.slice(0, 10),
          };
        }),
      ),
    );
  }

  return (
    <div className="space-y-6" data-testid="admin-beginners">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">French from zero</h1>
          <p className="mt-1 text-[14px] text-slate-ink">
            Learners who chose “I’m starting from zero”, or took any beginner lesson: how far they are on the {LESSON_COUNT}-lesson path, their accuracy and the final checkpoint.
          </p>
        </div>
        <button type="button" onClick={exportCsv} disabled={!b?.rows.length} className={btnGhost}>
          <Download size={16} /> Export CSV
        </button>
      </div>
      {err && <ErrorBox code={err} onRetry={load} />}

      {!st ? (
        !err && <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[92px]" />)}</div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Beginner learners" value={fmtNum(st.learners)} sub={`${fmtNum(st.from_zero)} chose “starting from zero”`} tone="navy" testId="beginners-total" />
            <Stat label="Finished the course" value={fmtNum(st.completed)} sub="Passed the final checkpoint" tone="mint" />
            <Stat label="In progress" value={fmtNum(st.in_progress)} sub={`Average ${st.avg_done ?? 0} of ${LESSON_COUNT} lessons`} tone="gold" />
            <Stat label="Not started yet" value={fmtNum(st.not_started)} sub={`${fmtNum(st.active_7d)} took a lesson in the last 7 days`} tone="slate" />
          </div>
          <Card>
            <CardHead title="Units completed" sub="Learners who finished all 4 lessons of each unit" />
            <div className="px-5 pb-5">
              <BarList rows={UNITS.map((u, i) => ({ label: `Unit ${u.n} · ${u.title}`, value: st.by_unit?.[i] ?? 0 }))} format={(v) => fmtNum(v)} />
            </div>
          </Card>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHead
          title="Learners"
          sub="Most recent lesson first. Open a learner for their full activity."
          right={
            <Segmented
              label="Show"
              value={filter}
              onChange={(v) => {
                setFilter(v);
                setPage(0);
              }}
              options={[
                { value: "all", label: "All" },
                { value: "zero", label: "From zero" },
                { value: "in_progress", label: "In progress" },
                { value: "completed", label: "Finished" },
                { value: "not_started", label: "Not started" },
                { value: "inactive", label: "Inactive 7+ days" },
              ]}
            />
          }
        />
        <div className="px-5 pb-3">
          <label className="relative block max-w-sm">
            <span className="sr-only">Search by name or e-mail</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-ink" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or e-mail" className={cn(inputCls, "w-full pl-9")} data-testid="beginners-search" />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-[13.5px]" data-testid="beginners-table">
            <thead className="bg-light/60 text-[12.5px] text-slate-ink">
              <tr>
                <th className="px-5 py-2.5 font-semibold">Learner</th>
                <th className="px-3 py-2.5 font-semibold">Progress</th>
                <th className="px-3 py-2.5 font-semibold">Units</th>
                <th className="px-3 py-2.5 font-semibold">Next lesson</th>
                <th className="px-3 py-2.5 font-semibold">Accuracy</th>
                <th className="px-3 py-2.5 font-semibold">Final test</th>
                <th className="px-3 py-2.5 font-semibold">Last lesson</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/[0.06]">
              {!b ? (
                <tr><td colSpan={7} className="p-4"><Skeleton className="h-10" /></td></tr>
              ) : (
                b.rows.map((r) => {
                  const p = position(r);
                  return (
                    <tr key={r.user_id} data-testid="beginner-row">
                      <td className="px-5 py-3">
                        <Link href={`/admin/users/${r.user_id}`} className="font-semibold text-navy hover:underline">{r.display_name || r.email}</Link>
                        <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-ink">
                          {r.display_name && <span>{r.email}</span>}
                          {r.start_mode === "zero" && <Badge tone="mint"><Sprout size={11} /> From zero</Badge>}
                          {r.streak ? <Badge tone="maple">{r.streak}-day streak</Badge> : null}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-mist" role="img" aria-label={`${r.done} of ${LESSON_COUNT} lessons`}>
                            <div className="h-full rounded-full bg-gold" style={{ width: `${(r.done / LESSON_COUNT) * 100}%` }} />
                          </div>
                          <span className="font-semibold tabular-nums text-navy">{r.done}/{LESSON_COUNT}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1" aria-label="Units">
                          {p.units.map((u) => (
                            <span
                              key={u.n}
                              title={`Unit ${u.n}: ${u.done}/${u.total}`}
                              className={cn("grid h-6 w-6 place-items-center rounded-md text-[11px] font-bold", u.done === u.total ? "bg-gold text-navy" : u.done > 0 ? "bg-gold/30 text-navy" : "bg-mist text-slate-ink")}
                            >
                              {u.n}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-navy">{p.next ? <>{p.next.title}<div className="text-[12px] text-slate-ink">Unit {p.unit?.n}</div></> : <span className="font-semibold text-[#245c06]">All lessons done</span>}</td>
                      <td className="px-3 py-3 tabular-nums text-navy">{r.accuracy == null ? "—" : `${Math.round(r.accuracy * 100)}%`}</td>
                      <td className="px-3 py-3">
                        {r.passed ? <Badge tone="mint"><Trophy size={11} /> Passed {r.final_score != null ? `${Math.round(r.final_score * 100)}%` : ""}</Badge> : r.final_score != null ? <Badge tone="gold">Tried · {Math.round(r.final_score * 100)}%</Badge> : <span className="text-slate-ink">—</span>}
                      </td>
                      <td className="px-3 py-3 text-slate-ink" title={r.last_at ? fmtDate(r.last_at, true) : undefined}>{r.last_at ? fmtAgo(r.last_at) : `Joined ${fmtDate(r.joined)}`}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {b && !b.rows.length && <Empty title="No beginner learners here yet" sub="Learners appear when they choose “I’m starting from zero” or take a beginner lesson." icon={<Sprout size={22} />} />}
        {b && (page > 0 || (page + 1) * PAGE < b.total) && (
          <div className="flex items-center justify-end gap-2 border-t border-navy/[0.06] px-4 py-3 text-[13px] text-slate-ink">
            {page * PAGE + 1}–{Math.min(b.total, (page + 1) * PAGE)} of {b.total}
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button type="button" disabled={(page + 1) * PAGE >= b.total} onClick={() => setPage(page + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-navy/15 bg-white disabled:opacity-40" aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        )}
      </Card>
    </div>
  );
}
