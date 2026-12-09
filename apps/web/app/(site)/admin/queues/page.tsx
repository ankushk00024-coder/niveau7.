"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { PageHead, fmtAgo } from "@/components/admin/bits";
import { data } from "@/lib/data";
import type { DlqMessage, QueueName, QueueStat } from "@/lib/types";
import { cn } from "@/lib/cn";

const DESCRIPTIONS: Record<QueueName, string> = {
  score_writing: "Grader Panel → Calibrator → Coach → Error Genome",
  score_speaking: "Signals → Grader Panel → Calibrator → Coach",
  plan_refresh: "Planner agent → missions",
  content_generate: "Content Studio → draft items",
  notify: "Motivation agent → push",
  calibrate: "Calibrator fit → model_versions",
  media: "Render share cards",
};

export default function QueuesPage() {
  const [queues, setQueues] = useState<QueueStat[] | null>(null);
  const [selected, setSelected] = useState<QueueName>("score_speaking");
  const [dlq, setDlq] = useState<DlqMessage[] | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [retrying, setRetrying] = useState(false);
  const [live, setLive] = useState(true);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => data.listQueues().then(setQueues), []);
  useEffect(() => {
    load();
    if (!live) return;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load, live]);

  useEffect(() => {
    setDlq(null);
    setChecked([]);
    data.listDlq(selected).then(setDlq);
  }, [selected]);

  async function retry(ids: number[]) {
    setRetrying(true);
    await data.retryDlq(selected, ids);
    setDlq(await data.listDlq(selected));
    setChecked([]);
    await load();
    setRetrying(false);
    setFlash(`${ids.length} job${ids.length > 1 ? "s" : ""} re-queued`);
    setTimeout(() => setFlash(null), 2500);
  }

  const maxDepth = Math.max(10, ...(queues?.map((q) => q.depth) ?? [0]));

  return (
    <div>
      <PageHead
        title="Queues"
        sub="Supabase Queues (pgmq). Worker: POST /api/jobs/run — retries 3× with backoff, then dead-letter."
        right={
          <button onClick={() => setLive(!live)} className={cn("inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium transition", live ? "bg-mint/15 text-emerald-800" : "bg-white text-slate-ink ring-1 ring-navy/10")}>
            <span className="relative flex h-2 w-2">
              {live && <span className="absolute inset-0 rounded-full bg-mint animate-pulse-ring" />}
              <span className={cn("relative h-2 w-2 rounded-full", live ? "bg-mint" : "bg-slate-ink/40")} />
            </span>
            {live ? "Live" : "Paused"}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {(queues ?? Array.from({ length: 7 }).map(() => null)).map((q, i) =>
          q ? (
            <motion.button
              key={q.name}
              layout
              onClick={() => setSelected(q.name)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-white p-4 text-left transition",
                selected === q.name ? "border-navy shadow-[0_10px_30px_-15px_rgba(20,33,61,0.5)]" : "border-navy/[0.06] hover:border-navy/20",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[13.5px] font-semibold text-navy">{q.name}</span>
                {q.dlq_depth > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-maple/10 px-2 py-0.5 text-[11px] font-semibold text-maple">
                    <AlertTriangle size={11} /> {q.dlq_depth} DLQ
                  </span>
                )}
              </div>
              <div className="mt-1 truncate text-[11.5px] text-slate-ink">{DESCRIPTIONS[q.name]}</div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <motion.div key={q.depth} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-mono text-2xl font-semibold tabular-nums text-navy">
                    {q.depth}
                  </motion.div>
                  <div className="text-[11px] text-slate-ink">waiting · {q.in_flight} in flight</div>
                </div>
                <div className="text-right text-[11px] text-slate-ink">
                  <div>{q.processed_24h.toLocaleString()} done 24h</div>
                  <div>avg {(q.avg_ms / 1000).toFixed(1)}s</div>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy/[0.05]">
                <motion.div className={cn("h-full rounded-full", q.depth > 8 ? "bg-gold" : "bg-teal")} animate={{ width: `${(q.depth / maxDepth) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
              </div>
            </motion.button>
          ) : (
            <div key={i} className="h-[150px] animate-pulse rounded-2xl bg-white" />
          ),
        )}
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-navy/[0.06] p-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-navy">
              Dead-letter · <span className="font-mono">{selected}_dlq</span>
            </h2>
            <p className="text-[12.5px] text-slate-ink">Jobs that failed 3 times. Their attempts are marked failed until retried.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => data.listDlq(selected).then(setDlq)} className="inline-flex items-center gap-1.5 rounded-xl border border-navy/10 px-3 py-2 text-[13px] text-navy hover:bg-light">
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              disabled={!dlq?.length || retrying}
              onClick={() => retry(checked.length ? checked : dlq!.map((m) => m.msg_id))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-navy-700 disabled:opacity-40"
            >
              {retrying ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
              {checked.length ? `Retry ${checked.length}` : "Retry all"}
            </button>
          </div>
        </div>
        {!dlq && (
          <div className="grid h-32 place-items-center">
            <Loader2 className="animate-spin text-slate-ink" size={18} />
          </div>
        )}
        {dlq && dlq.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-14 text-center">
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="grid h-12 w-12 place-items-center rounded-full bg-mint/15 text-emerald-600">
              <Check size={22} />
            </motion.span>
            <div className="font-medium text-navy">Dead-letter queue is empty</div>
            <div className="text-[13px] text-slate-ink">Nothing has failed permanently in this queue.</div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {dlq?.map((m) => (
            <motion.label
              key={m.msg_id}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: 40, height: 0 }}
              className="flex cursor-pointer items-start gap-3 border-b border-navy/[0.04] px-4 py-3.5 hover:bg-light/60"
            >
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-navy"
                checked={checked.includes(m.msg_id)}
                onChange={(e) => setChecked(e.target.checked ? [...checked, m.msg_id] : checked.filter((x) => x !== m.msg_id))}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                  <span className="font-mono font-semibold text-navy">msg {m.msg_id}</span>
                  <span className="text-slate-ink">{m.attempts} attempts</span>
                  <span className="text-slate-ink">{fmtAgo(m.enqueued_at)}</span>
                </div>
                <div className="mt-1 font-mono text-[12.5px] text-maple">{m.last_error}</div>
                <div className="mt-1 truncate font-mono text-[11.5px] text-slate-ink">{JSON.stringify(m.payload)}</div>
              </div>
            </motion.label>
          ))}
        </AnimatePresence>
      </section>

      <AnimatePresence>
        {flash && (
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {flash}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
