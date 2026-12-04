"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { PageHead, StatusPill, fmtAgo } from "@/components/admin/bits";
import { data } from "@/lib/data";
import type { AgentName, AgentRun, AgentRunStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

const AGENTS: (AgentName | "all")[] = ["all", "grader", "judge", "coach", "examiner", "orchestrator", "planner", "strategist", "content_studio", "motivation", "moderator"];
const STATUSES: (AgentRunStatus | "all")[] = ["all", "ok", "retried", "fallback", "timeout", "invalid_output", "error", "over_budget"];
const PAGE = 25;

export default function AgentRunsPage() {
  const [agent, setAgent] = useState<AgentName | "all">("all");
  const [status, setStatus] = useState<AgentRunStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<AgentRun[] | null>(null);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<AgentRun | null>(null);

  useEffect(() => {
    setRows(null);
    const id = setTimeout(() => data.listAgentRuns({ agent, status, search }).then((r) => (setRows(r), setPage(0))), 150);
    return () => clearTimeout(id);
  }, [agent, status, search]);

  const view = useMemo(() => rows?.slice(page * PAGE, page * PAGE + PAGE) ?? [], [rows, page]);
  const pages = rows ? Math.max(1, Math.ceil(rows.length / PAGE)) : 1;

  return (
    <div>
      <PageHead title="Agent runs" sub="Every Model Gateway call: model, prompt version, tokens, cost, latency and status." />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-navy/[0.06] bg-white p-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-ink" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search run id, user, model or input hash"
            className="h-10 w-full rounded-xl bg-light pl-9 pr-3 text-[14px] text-navy outline-none focus:ring-2 focus:ring-teal/20"
          />
        </div>
        <div className="flex gap-2">
          <Select label="Agent" value={agent} options={AGENTS} onChange={(v) => setAgent(v as AgentName | "all")} />
          <Select label="Status" value={status} options={STATUSES} onChange={(v) => setStatus(v as AgentRunStatus | "all")} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[13px]">
            <thead className="border-b border-navy/[0.06] bg-light/60 text-[11.5px] uppercase tracking-wider text-slate-ink">
              <tr>
                {["Run", "When", "Agent", "Prompt", "Model", "Tokens in/out", "Cost", "Latency", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!rows &&
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-navy/[0.04]">
                    <td colSpan={9} className="px-4 py-3">
                      <div className="h-4 animate-pulse rounded bg-navy/[0.05]" style={{ width: `${60 + ((i * 13) % 40)}%` }} />
                    </td>
                  </tr>
                ))}
              {rows && view.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center text-slate-ink">
                    No runs match these filters.
                  </td>
                </tr>
              )}
              {view.map((r, i) => (
                <motion.tr
                  key={r.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.012 }}
                  onClick={() => setOpen(r)}
                  className="cursor-pointer border-b border-navy/[0.04] transition-colors hover:bg-light/70"
                >
                  <td className="px-4 py-3 font-mono text-slate-ink">#{r.id}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-ink">{fmtAgo(r.created_at)}</td>
                  <td className="px-4 py-3 font-mono font-medium text-navy">{r.agent}</td>
                  <td className="px-4 py-3 font-mono text-slate-ink">{r.prompt_version}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-navy">{r.model}</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-slate-ink">
                    {r.tokens_in.toLocaleString()} / {r.tokens_out.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-navy">{r.cost_cents.toFixed(2)}¢</td>
                  <td className={cn("px-4 py-3 font-mono tabular-nums", r.latency_ms > 20000 ? "text-maple" : "text-navy")}>{(r.latency_ms / 1000).toFixed(1)}s</td>
                  <td className="px-4 py-3">
                    <StatusPill s={r.status} />
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-navy/[0.06] px-4 py-3 text-[13px] text-slate-ink">
          <span>{rows ? `${rows.length} runs` : <Loader2 size={14} className="animate-spin" />}</span>
          <div className="flex items-center gap-2">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded-lg border border-navy/10 px-3 py-1.5 disabled:opacity-40">
              Prev
            </button>
            <span className="font-mono">
              {page + 1}/{pages}
            </span>
            <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="rounded-lg border border-navy/10 px-3 py-1.5 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)} className="fixed inset-0 z-50 bg-ink-900/40 backdrop-blur-sm" />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-lg font-semibold text-navy">Run #{open.id}</h2>
                <button onClick={() => setOpen(null)} className="rounded-lg p-2 hover:bg-light" aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <div className="mt-2">
                <StatusPill s={open.status} />
              </div>
              <dl className="mt-6 divide-y divide-navy/[0.06] text-[13.5px]">
                {(
                  [
                    ["Agent", open.agent],
                    ["Prompt version", open.prompt_version],
                    ["Provider", open.provider],
                    ["Model", open.model],
                    ["User (hashed)", open.user_id ?? "system"],
                    ["Input hash", open.input_hash],
                    ["Tokens in", open.tokens_in.toLocaleString()],
                    ["Tokens out", open.tokens_out.toLocaleString()],
                    ["Cost", `${open.cost_cents.toFixed(4)}¢`],
                    ["Latency", `${open.latency_ms.toLocaleString()} ms`],
                    ["Created", new Date(open.created_at).toLocaleString()],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-slate-ink">{k}</dt>
                    <dd className="text-right font-mono text-navy">{v}</dd>
                  </div>
                ))}
              </dl>
              {open.error && (
                <div className="mt-5 rounded-xl bg-maple/[0.06] p-4">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-maple">Error</div>
                  <p className="mt-1 font-mono text-[12.5px] text-navy">{open.error}</p>
                </div>
              )}
              <div className="mt-5 rounded-xl bg-light p-4 text-[12.5px] text-slate-ink">Full trace (prompt, raw output, validation) appears here once Langfuse / the agent_runs trace column is connected.</div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <label className="flex h-10 items-center gap-2 rounded-xl bg-light px-3 text-[13px]">
      <span className="text-slate-ink">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="bg-transparent font-mono text-navy outline-none">
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
