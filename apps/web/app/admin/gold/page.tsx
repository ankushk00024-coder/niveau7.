"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { AlertTriangle, Download, Gavel, Loader2, PenSquare, Plus, Users, X } from "lucide-react";
import { PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { needsAdjudication } from "@/lib/data/mock-writing";
import { WRITING_BLUEPRINTS } from "@/lib/writing/content";
import { L1_OPTIONS } from "@/lib/goals";
import { GOLD_TARGET } from "@/lib/ml/metrics";
import type { Examiner, GoldSample } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function GoldAdminPage() {
  const [samples, setSamples] = useState<GoldSample[] | null>(null);
  const [examiners, setExaminers] = useState<Examiner[]>([]);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [adj, setAdj] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [skill, setSkill] = useState<"writing" | "speaking">("writing");

  const load = () => data.listGoldSamples().then(setAll);
  const [all, setAll] = useState<GoldSample[] | null>(null);
  useEffect(() => {
    setSamples(all ? all.filter((g) => g.skill === skill) : null);
  }, [all, skill]);
  useEffect(() => {
    load();
    data.listExaminers().then(setExaminers);
  }, []);

  const name = (id: string) => examiners.find((e) => e.id === id)?.name ?? id;
  const markedTwice = samples?.filter((s) => s.marks.length >= 2).length ?? 0;
  const flagged = samples?.filter(needsAdjudication) ?? [];

  function exportCsv() {
    if (!samples) return;
    const rows = [["sample_id", "blueprint", "l1", "examiner", "overall_nclc", "task", "coherence", "lexicon", "grammar", "fluency", "seconds", "adjudicated_nclc"]];
    for (const s of samples) for (const m of s.marks) rows.push([s.id, s.blueprint_id, s.l1, m.examiner_id, String(m.overall_nclc), ...["task", "coherence", "lexicon", "grammar", "fluency"].map((k) => String(m.criteria[k] ?? "")), String(m.seconds_spent), s.adjudicated_nclc != null ? String(s.adjudicated_nclc) : ""]);
    const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `gold-marks-${skill}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHead
        title="Gold set"
        sub="Learner samples double-marked by certified examiners. They calibrate the AI and gate every scoring change."
        right={
          <div className="flex gap-2">
            <Link href="/examiner" className="inline-flex h-10 items-center gap-2 rounded-xl border border-navy/10 bg-white px-3.5 text-[13px] font-medium text-navy hover:border-navy/30">
              <PenSquare size={15} /> Examiner portal
            </Link>
            <button onClick={exportCsv} className="inline-flex h-10 items-center gap-2 rounded-xl border border-navy/10 bg-white px-3.5 text-[13px] font-medium text-navy hover:border-navy/30">
              <Download size={15} /> Export marks
            </button>
            <button onClick={() => setCreating(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-3.5 text-[13px] font-medium text-white hover:bg-navy-700">
              <Plus size={15} /> Add sample
            </button>
          </div>
        }
      />

      <div className="mb-4 flex gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06] w-fit">
        {(["writing", "speaking"] as const).map((k) => (
          <button key={k} onClick={() => setSkill(k)} className={cn("rounded-lg px-4 py-1.5 text-[13px] font-medium capitalize", skill === k ? "bg-navy text-white" : "text-navy/60 hover:text-navy")}>
            {k} <span className="opacity-60">{all?.filter((g) => g.skill === k).length ?? 0}</span>
          </button>
        ))}
      </div>
      {skill === "speaking" && samples?.length === 0 && (
        <div className="mb-4 rounded-2xl border border-dashed border-navy/15 bg-white/70 px-5 py-4 text-[13.5px] text-slate-ink">
          Speaking samples come from sessions whose learners opted in to “help calibrate” on their result page. Transcripts are shared with examiners; recordings stay with the learner until Storage is connected.
        </div>
      )}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-navy/[0.06] bg-white p-5 sm:col-span-2">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold text-navy">Progress to leaving “Beta”</span>
            <span className="font-mono text-[13px] text-slate-ink">
              {markedTwice}/{GOLD_TARGET} double-marked
            </span>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-navy/[0.06]">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-teal to-gold" initial={{ width: 0 }} animate={{ width: `${Math.max(2, (markedTwice / GOLD_TARGET) * 100)}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
          </div>
          <p className="mt-2 text-[12px] text-slate-ink">Scores stay labelled “Beta estimate” until 150 samples per skill are marked and the gates pass.</p>
        </div>
        <div className={cn("rounded-2xl p-5", flagged.length ? "bg-gold/15" : "border border-navy/[0.06] bg-white")}>
          <div className="flex items-center gap-2 text-[13px] font-semibold text-navy">
            <Gavel size={15} className={flagged.length ? "text-amber-600" : "text-slate-ink"} /> Needs adjudication
          </div>
          <div className="mt-1 font-mono text-3xl font-semibold text-navy">{flagged.length}</div>
          <div className="text-[12px] text-slate-ink">examiners differ by more than 1 level</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[13px]">
            <thead className="border-b border-navy/[0.06] bg-light/60 text-[11.5px] uppercase tracking-wider text-slate-ink">
              <tr>
                {["Sample", "Task", "L1", "Status", "Marks", "AI", "Assigned", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!samples && (
                <tr>
                  <td colSpan={8} className="p-6">
                    <div className="h-24 animate-pulse rounded bg-navy/[0.04]" />
                  </td>
                </tr>
              )}
              {samples?.map((s) => {
                const flag = needsAdjudication(s);
                return (
                  <motion.tr key={s.id} layout className={cn("border-b border-navy/[0.04] align-top", flag && "bg-gold/[0.07]")}>
                    <td className="px-4 py-3">
                      <div className="font-mono text-navy">{s.id}</div>
                      <div className="mt-0.5 line-clamp-1 max-w-[220px] text-[12px] text-slate-ink">{s.text}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-navy">{s.blueprint_id}</td>
                    <td className="px-4 py-3 font-mono uppercase text-slate-ink">{s.l1}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 font-mono text-[11px]", s.status === "adjudicated" ? "bg-mint/15 text-emerald-700" : s.status === "marked_twice" ? "bg-teal/10 text-teal" : s.status === "marked_once" ? "bg-gold/20 text-amber-700" : "bg-light text-slate-ink")}>{s.status}</span>
                      {flag && (
                        <div className="mt-1 flex items-center gap-1 text-[11.5px] font-medium text-amber-700">
                          <AlertTriangle size={12} /> gap &gt; 1
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.marks.map((m) => (
                          <span key={m.id} title={name(m.examiner_id)} className="rounded-md bg-navy/[0.05] px-1.5 py-0.5 font-mono text-[12px] text-navy">
                            {m.examiner_id.replace("ex-", "")}:{m.overall_nclc}
                          </span>
                        ))}
                        {s.adjudicated_nclc != null && <span className="rounded-md bg-mint/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold text-emerald-700">adj:{s.adjudicated_nclc}</span>}
                        {!s.marks.length && <span className="text-slate-ink/60">—</span>}
                      </div>
                      {flag && (
                        <div className="mt-2 flex items-center gap-1.5">
                          <select value={adj[s.id] ?? ""} onChange={(e) => setAdj({ ...adj, [s.id]: Number(e.target.value) })} className="h-8 rounded-lg border border-navy/10 bg-white px-2 font-mono text-[12px]" aria-label="Adjudicated level">
                            <option value="">level…</option>
                            {Array.from({ length: 23 }, (_, i) => 1 + i * 0.5).map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                          <button disabled={!adj[s.id]} onClick={async () => (await data.adjudicate(s.id, adj[s.id]), load())} className="h-8 rounded-lg bg-navy px-2.5 text-[12px] font-medium text-white disabled:opacity-40">
                            Settle
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-ink" title="Hidden from examiners">
                      {s.ai_overall?.toFixed(1) ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-[12px] text-navy">{s.assigned_to.length ? s.assigned_to.map(name).join(", ") : <span className="text-maple">unassigned</span>}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setAssigning(s.id)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[12.5px] text-navy hover:bg-light">
                        <Users size={13} /> Assign
                      </button>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {assigning && samples && (
          <AssignModal
            sample={samples.find((s) => s.id === assigning)!}
            examiners={examiners}
            onClose={() => setAssigning(null)}
            onSave={async (ids) => {
              await data.assignGold(assigning, ids);
              setAssigning(null);
              load();
            }}
          />
        )}
        {creating && (
          <CreateModal
            onClose={() => setCreating(false)}
            onCreate={async (input) => {
              await data.createGoldSample(input);
              setCreating(false);
              load();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm" />
      <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} className="fixed inset-x-4 top-[10vh] z-50 mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-navy">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-light" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </motion.div>
    </>
  );
}

function AssignModal({ sample, examiners, onClose, onSave }: { sample: GoldSample; examiners: Examiner[]; onClose: () => void; onSave: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>(sample.assigned_to);
  return (
    <Modal title={`Assign ${sample.id}`} onClose={onClose}>
      <p className="mb-3 text-[13px] text-slate-ink">Two independent examiners per sample. Examiners never see the AI score or the writer’s first language.</p>
      <div className="space-y-2">
        {examiners.map((e) => (
          <label key={e.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-navy/[0.08] px-4 py-3 hover:bg-light/60">
            <span className="text-[14px] text-navy">{e.name}</span>
            <input type="checkbox" className="h-4 w-4 accent-navy" checked={sel.includes(e.id)} onChange={(ev) => setSel(ev.target.checked ? [...sel, e.id] : sel.filter((x) => x !== e.id))} />
          </label>
        ))}
      </div>
      {sel.length !== 2 && <p className="mt-3 text-[12.5px] text-amber-700">Double-marking needs exactly two examiners ({sel.length} selected).</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-xl px-4 py-2 text-[13.5px] text-slate-ink hover:bg-light">
          Cancel
        </button>
        <button onClick={() => onSave(sel)} disabled={sel.length === 0} className="rounded-xl bg-navy px-4 py-2 text-[13.5px] font-medium text-white disabled:opacity-40">
          Save
        </button>
      </div>
    </Modal>
  );
}

function CreateModal({ onClose, onCreate }: { onClose: () => void; onCreate: (i: { text: string; blueprintId: string; l1: string; promptFr: string }) => void }) {
  const [f, setF] = useState({ text: "", blueprintId: "TCF_EE_T2", l1: "hi", promptFr: "" });
  const [busy, setBusy] = useState(false);
  const words = f.text.split(/\s+/).filter(Boolean).length;
  const valid = words >= 30 && f.promptFr.trim().length >= 10;
  return (
    <Modal title="Add a commissioned sample" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[12px] font-medium text-slate-ink">
            Task
            <select value={f.blueprintId} onChange={(e) => setF({ ...f, blueprintId: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-navy/10 bg-light/60 px-2 text-[13.5px] text-navy">
              {WRITING_BLUEPRINTS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[12px] font-medium text-slate-ink">
            Writer’s L1
            <select value={f.l1} onChange={(e) => setF({ ...f, l1: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-navy/10 bg-light/60 px-2 text-[13.5px] text-navy">
              {L1_OPTIONS.map(([c, l]) => (
                <option key={c} value={c}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-[12px] font-medium text-slate-ink">
          Prompt (French)
          <input value={f.promptFr} onChange={(e) => setF({ ...f, promptFr: e.target.value })} className="mt-1 h-10 w-full rounded-lg border border-navy/10 bg-light/60 px-3 text-[13.5px] text-navy outline-none focus:border-teal/50" />
        </label>
        <label className="block text-[12px] font-medium text-slate-ink">
          Learner text <span className="font-normal">({words} words, min 30)</span>
          <textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} rows={7} className="mt-1 w-full resize-none rounded-lg border border-navy/10 bg-light/60 px-3 py-2 font-display text-[15px] text-navy outline-none focus:border-teal/50" />
        </label>
        <p className="text-[12px] text-slate-ink">Only use consented attempts or commissioned samples. Remove names and personal details before adding.</p>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-xl px-4 py-2 text-[13.5px] text-slate-ink hover:bg-light">
          Cancel
        </button>
        <button
          disabled={!valid || busy}
          onClick={async () => {
            setBusy(true);
            await onCreate({ text: f.text.trim(), blueprintId: f.blueprintId, l1: f.l1, promptFr: f.promptFr.trim() });
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 text-[13.5px] font-medium text-white disabled:opacity-40"
        >
          {busy && <Loader2 size={14} className="animate-spin" />} Add sample
        </button>
      </div>
    </Modal>
  );
}
