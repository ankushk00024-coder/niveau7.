"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowUpRight, Beaker, CheckCircle2, CircleDashed, Crown, Eye, FileBarChart, Loader2, Play, Trash2, XCircle } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { applyIso, promotionBlockers } from "@/lib/ml/calibrator";
import { l1Name } from "@/components/trust/bits";
import type { GoldSample, ModelVersion, ResultPair, ShadowEntry } from "@/lib/types";
import { cn } from "@/lib/cn";

type Skill2 = "writing" | "speaking";
const STATUS: Record<ModelVersion["status"], string> = {
  active: "bg-mint/20 text-emerald-800",
  shadow: "bg-teal-400/20 text-[#5b4bc4]",
  candidate: "bg-gold/20 text-[#7a5300]",
  retired: "bg-navy/10 text-slate-ink",
};
const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function ModelsAdminPage() {
  const [skill, setSkill] = useState<Skill2>("writing");
  const [models, setModels] = useState<ModelVersion[] | null>(null);
  const [gold, setGold] = useState<GoldSample[]>([]);
  const [pairs, setPairs] = useState<ResultPair[]>([]);
  const [shadow, setShadow] = useState<ShadowEntry[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; lines: string[] } | null>(null);
  const [reportAt, setReportAt] = useState<string | null>(null);

  async function load() {
    const [m, g, p, s, r] = await Promise.all([data.listModelVersions(), data.listGoldSamples(), data.listResultPairs(), data.listShadowLog(), data.getAccuracyReport()]);
    setModels(m);
    setGold(g);
    setPairs(p);
    setShadow(s);
    setReportAt(r?.generated_at ?? null);
    return m;
  }
  useEffect(() => {
    void load();
  }, []);

  const mine = (models ?? []).filter((m) => m.kind === `calibrator_${skill}`);
  const active = mine.find((m) => m.status === "active");
  const sh = mine.find((m) => m.status === "shadow");
  const cur = mine.find((m) => m.id === sel) ?? mine.find((m) => m.status === "candidate") ?? active ?? null;
  const goldN = gold.filter((g) => g.skill === skill && g.marks.length > 0).length;
  const certN = pairs.filter((p) => p.verified && p.skill === skill && p.predicted != null).length;

  async function fit(version: "v1" | "v2", simulate = false) {
    setBusy(`fit-${version}-${simulate}`);
    setMsg(null);
    const m = await data.fitCalibrator(skill, version, { simulate });
    await load();
    setSel(m.id);
    setBusy(null);
  }
  async function setStatus(id: string, status: ModelVersion["status"]) {
    setBusy(`${status}-${id}`);
    const r = await data.setModelStatus(id, status);
    setMsg(r.blockers.length ? { ok: false, lines: r.blockers } : { ok: true, lines: [status === "active" ? "Promoted — new scores now use this calibrator." : status === "shadow" ? "Running in shadow mode — both are computed, learners see the active one." : "Updated."] });
    await load();
    setBusy(null);
  }
  async function publish() {
    setBusy("report");
    const r = await data.generateAccuracyReport();
    setReportAt(r.generated_at);
    setBusy(null);
  }

  return (
    <div>
      <PageHead
        title="Models · Calibrators"
        sub="Calibrator v1 (isotonic on gold marks) and v2 (+ verified certificates, per-L1 offsets). Fit → candidate → shadow → active. Promotion is blocked unless every gate passes."
        right={
          <div className="flex flex-wrap items-center gap-2">
            {reportAt && (
              <Link href="/accuracy" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-navy/10 bg-white px-3 text-[12.5px] font-medium text-navy">
                Public report <ArrowUpRight size={13} />
              </Link>
            )}
            <button onClick={publish} disabled={busy != null} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-40" data-testid="publish-report">
              {busy === "report" ? <Loader2 size={14} className="animate-spin" /> : <FileBarChart size={14} />} {reportAt ? "Regenerate" : "Generate"} accuracy report
            </button>
          </div>
        }
      />
      {reportAt && <p className="-mt-3 mb-4 text-[12px] text-slate-ink">Last published {reportAt.slice(0, 16).replace("T", " ")} UTC.</p>}

      <div className="mb-5 inline-grid grid-cols-2 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]" role="tablist">
        {(["writing", "speaking"] as Skill2[]).map((s) => (
          <button key={s} role="tab" aria-selected={skill === s} onClick={() => (setSkill(s), setSel(null), setMsg(null))} className={cn("rounded-lg px-5 py-2 text-[13.5px] font-medium capitalize transition", skill === s ? "bg-navy text-white" : "text-slate-ink")}>
            {s}
          </button>
        ))}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active" value={active ? active.version : "—"} hint={active?.id} tone="mint" i={0} />
        <Kpi label="Shadow" value={sh ? sh.version : "none"} hint={sh?.id} tone="teal" i={1} />
        <Kpi label="Gold pairs" value={goldN} hint="marked samples (Beta label until 150)" tone="gold" i={2} />
        <Kpi label="Certificate pairs" value={certN} hint="verified, with a prediction" i={3} />
      </div>

      <section className="mb-5 rounded-[22px] border border-navy/[0.06] bg-white p-5">
        <h3 className="mb-3 font-semibold text-navy">Run the calibrate job</h3>
        <div className="flex flex-wrap gap-2">
          <FitBtn label="Fit v1 · gold marks" busy={busy === "fit-v1-false"} disabled={busy != null} onClick={() => fit("v1")} testId="fit-v1" />
          <FitBtn label="Fit v2 · gold + certificates" busy={busy === "fit-v2-false"} disabled={busy != null} onClick={() => fit("v2")} testId="fit-v2" />
          <span className="mx-1 hidden h-10 w-px bg-navy/10 sm:block" />
          <FitBtn label="Simulated pilot · v2 (n=400)" busy={busy === "fit-v2-true"} disabled={busy != null} onClick={() => fit("v2", true)} sim testId="fit-sim" />
        </div>
        <p className="mt-2 text-[12px] text-slate-ink">Metrics are cross-validated (5-fold, or leave-one-out under 10 pairs). Simulated pilots demonstrate the pipeline and may run in shadow mode — they can never be promoted.</p>
      </section>

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <aside className="h-fit space-y-1.5 rounded-[22px] border border-navy/[0.06] bg-white p-2" data-testid="versions">
          {!models && <div className="h-40 animate-pulse rounded-xl bg-light" />}
          {mine.map((m) => (
            <button key={m.id} onClick={() => (setSel(m.id), setMsg(null))} className={cn("w-full rounded-xl px-3 py-2.5 text-left transition", cur?.id === m.id ? "bg-navy text-white" : "hover:bg-light")}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[12px]">{m.id}</span>
                <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold", STATUS[m.status], cur?.id === m.id && "bg-white/15 text-white")}>{m.status}</span>
              </div>
              <div className={cn("mt-1 flex flex-wrap gap-x-3 text-[11.5px]", cur?.id === m.id ? "text-white/65" : "text-slate-ink")}>
                <span>{m.version}</span>
                {m.metrics ? (
                  <>
                    <span>n {m.metrics.n}</span>
                    <span>±1 {pct(m.metrics.within1)}</span>
                    <span>MAE {m.metrics.mae.toFixed(2)}</span>
                  </>
                ) : (
                  <span>identity</span>
                )}
                {m.simulated && <span className="font-semibold text-teal-400">simulated</span>}
              </div>
            </button>
          ))}
        </aside>

        {cur && <Detail m={cur} busy={busy} msg={msg} onStatus={setStatus} />}
      </div>

      <section className="mt-5 rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="shadow-log">
        <h3 className="flex items-center gap-2 font-semibold text-navy">
          <Eye size={16} /> Shadow comparisons
        </h3>
        <p className="mb-3 text-[12.5px] text-slate-ink">Every new {skill} score while a shadow calibrator runs: what learners saw (active) vs what the shadow would have shown.</p>
        {shadow.filter((x) => x.skill === skill).length === 0 ? (
          <p className="rounded-xl bg-light/60 px-4 py-6 text-center text-[13px] text-slate-ink">{sh ? "No scores yet since the shadow started — submit a " + skill + " task to see one." : "No shadow calibrator running."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[12.5px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                  <th className="pb-2 font-medium">When</th>
                  <th className="pb-2 font-medium">L1</th>
                  <th className="pb-2 font-medium">Raw</th>
                  <th className="pb-2 font-medium">Active</th>
                  <th className="pb-2 font-medium">Shadow</th>
                  <th className="pb-2 font-medium">Δ</th>
                </tr>
              </thead>
              <tbody>
                {shadow
                  .filter((x) => x.skill === skill)
                  .slice(0, 12)
                  .map((x, i) => (
                    <motion.tr key={x.attempt_id + i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-t border-navy/[0.05]">
                      <td className="py-2 text-slate-ink">{x.at.slice(5, 16).replace("T", " ")}</td>
                      <td className="py-2">{l1Name(x.l1) ?? "—"}</td>
                      <td className="py-2 font-mono">{x.raw.toFixed(1)}</td>
                      <td className="py-2 font-mono font-semibold text-navy">{x.active.toFixed(1)}</td>
                      <td className="py-2 font-mono text-[#5b4bc4]">{x.shadow.toFixed(1)}</td>
                      <td className={cn("py-2 font-mono", Math.abs(x.shadow - x.active) > 0.5 ? "text-maple" : "text-slate-ink")}>{(x.shadow - x.active > 0 ? "+" : "") + (x.shadow - x.active).toFixed(1)}</td>
                    </motion.tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function FitBtn({ label, busy, disabled, onClick, sim, testId }: { label: string; busy: boolean; disabled: boolean; onClick: () => void; sim?: boolean; testId: string }) {
  return (
    <button onClick={onClick} disabled={disabled} data-testid={testId} className={cn("inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold disabled:opacity-40", sim ? "border border-teal-400/40 bg-teal-400/10 text-[#5b4bc4]" : "bg-navy text-white")}>
      {busy ? <Loader2 size={14} className="animate-spin" /> : sim ? <Beaker size={14} /> : <Play size={14} />} {label}
    </button>
  );
}

function Detail({ m, busy, msg, onStatus }: { m: ModelVersion; busy: string | null; msg: { ok: boolean; lines: string[] } | null; onStatus: (id: string, s: ModelVersion["status"]) => void }) {
  const blockers = useMemo(() => (m.version === "v0" ? [] : promotionBlockers(m.metrics, m.simulated)), [m]);
  const W = 260;
  const P = 26;
  const sx = (v: number) => P + ((v - 1) / 11) * (W - 2 * P);
  const sy = (v: number) => W - P - ((v - 1) / 11) * (W - 2 * P);
  const curve = Array.from({ length: 45 }, (_, i) => 1 + (i * 11) / 44).map((x) => [sx(x), sy(applyIso(m.params.iso, x))]);
  return (
    <motion.section key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="min-w-0 space-y-4 rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="model-detail">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="font-mono text-[12px] text-slate-ink">{m.id}</div>
          <h2 className="mt-0.5 flex items-center gap-2 text-xl font-semibold text-navy">
            Calibrator {m.version}
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[m.status])}>{m.status}</span>
            {m.simulated && <span className="rounded-full bg-teal-400/15 px-2 py-0.5 text-[11px] font-semibold text-[#5b4bc4]">simulated data</span>}
          </h2>
          <p className="text-[12.5px] text-slate-ink">
            {m.version === "v0" ? "Identity mapping, CI ±(0.5 + disagreement/2)." : `${m.simulated ? "Simulated pilot" : `Data ${m.data_from ?? "—"} → ${m.data_to ?? "—"}`} · ${m.metrics?.n_gold ?? 0} gold + ${m.metrics?.n_cert ?? 0} certificate pairs · ${m.metrics?.validation}`}
            {m.promoted_at && m.status === "active" && ` · promoted ${m.promoted_at.slice(0, 10)} by ${m.promoted_by}`}
          </p>
        </div>
        {m.version !== "v0" && m.status !== "active" && m.status !== "retired" && (
          <div className="flex flex-wrap gap-2">
            {m.status !== "shadow" && (
              <button onClick={() => onStatus(m.id, "shadow")} disabled={busy != null} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-teal-400/40 px-3.5 text-[13px] font-semibold text-[#5b4bc4]" data-testid="to-shadow">
                {busy === `shadow-${m.id}` ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} Run in shadow
              </button>
            )}
            <button onClick={() => onStatus(m.id, "active")} disabled={busy != null} className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold", blockers.length ? "bg-navy/10 text-slate-ink" : "bg-mint text-white")} data-testid="promote" title={blockers.join("\n")}>
              {busy === `active-${m.id}` ? <Loader2 size={14} className="animate-spin" /> : <Crown size={14} />} Promote to active
            </button>
            <button onClick={() => onStatus(m.id, "retired")} disabled={busy != null} aria-label="retire" className="grid h-10 w-10 place-items-center rounded-xl text-slate-ink hover:bg-light">
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
      <AnimatePresence>
        {msg && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn("rounded-2xl px-4 py-3 text-[13px]", msg.ok ? "bg-mint/10 text-emerald-800" : "bg-maple/[0.06] text-maple")} role="status" data-testid="model-msg">
            {msg.lines.map((l) => (
              <div key={l} className="flex items-start gap-2">
                {msg.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />} {l}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {m.metrics ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0 space-y-4">
            <table className="w-full text-[13px]" data-testid="gates" data-keep-table>
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                  <th className="pb-2 font-medium">Gate</th>
                  <th className="pb-2 font-medium">Value</th>
                  <th className="pb-2 font-medium">Threshold</th>
                  <th className="pb-2 text-right font-medium">Result</th>
                </tr>
              </thead>
              <tbody>
                {m.metrics.gates.map((g, i) => (
                  <motion.tr key={g.name} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="border-t border-navy/[0.05]">
                    <td className="py-2 text-navy">{g.name}</td>
                    <td className="py-2 font-mono">{g.pass == null && g.value === 0 ? "—" : g.name.startsWith("Within") || g.name.startsWith("Re-score") ? pct(g.value) : g.name.startsWith("Enough") ? g.value : g.value.toFixed(2)}</td>
                    <td className="py-2 text-slate-ink">{g.threshold}</td>
                    <td className="py-2 text-right">
                      {g.pass === true ? <CheckCircle2 size={16} className="ml-auto text-mint" /> : g.pass === false ? <XCircle size={16} className="ml-auto text-maple" /> : <CircleDashed size={16} className="ml-auto text-slate-ink/50" aria-label="not evaluable yet" />}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            <div className="grid grid-cols-2 gap-2 text-[12.5px]">
              <div className="rounded-xl bg-light/60 px-3 py-2">
                Within ±1: <b className="font-mono">{pct(m.metrics.baseline.within1)}</b> → <b className="font-mono text-navy">{pct(m.metrics.within1)}</b>
                <span className="block text-[11px] text-slate-ink">identity → calibrated</span>
              </div>
              <div className="rounded-xl bg-light/60 px-3 py-2">
                MAE: <b className="font-mono">{m.metrics.baseline.mae.toFixed(2)}</b> → <b className="font-mono text-navy">{m.metrics.mae.toFixed(2)}</b>
                <span className="block text-[11px] text-slate-ink">identity → calibrated</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-[12.5px]" data-testid="by-l1">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-ink">
                    <th className="pb-1.5 font-medium">First language</th>
                    <th className="pb-1.5 font-medium">n</th>
                    <th className="pb-1.5 font-medium">Within ±1</th>
                    <th className="pb-1.5 font-medium">Bias</th>
                    <th className="pb-1.5 font-medium">v2 offset</th>
                  </tr>
                </thead>
                <tbody>
                  {m.metrics.bias_by_l1.map((b) => (
                    <tr key={b.l1} className="border-t border-navy/[0.05]">
                      <td className="py-1.5 text-navy">{l1Name(b.l1) ?? b.l1}</td>
                      <td className="py-1.5 font-mono">{b.n}</td>
                      <td className="py-1.5 font-mono">{pct(b.within1)}</td>
                      <td className={cn("py-1.5 font-mono", b.n >= 20 && Math.abs(b.bias) > 0.3 ? "text-maple" : "")}>{(b.bias > 0 ? "+" : "") + b.bias.toFixed(2)}</td>
                      <td className="py-1.5 font-mono text-teal">{m.params.l1_offsets[b.l1] != null ? (m.params.l1_offsets[b.l1] > 0 ? "+" : "") + m.params.l1_offsets[b.l1].toFixed(2) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <figure className="mx-auto">
            <svg width={W} height={W} className="block" role="img" aria-label="isotonic calibration curve">
              <rect x={P} y={P} width={W - 2 * P} height={W - 2 * P} rx={10} fill="#f4f6fb" />
              {[3, 5, 7, 9, 11].map((v) => (
                <g key={v}>
                  <line x1={sx(v)} x2={sx(v)} y1={P} y2={W - P} stroke="rgba(20,33,61,0.06)" />
                  <line y1={sy(v)} y2={sy(v)} x1={P} x2={W - P} stroke="rgba(20,33,61,0.06)" />
                  <text x={sx(v)} y={W - 8} fontSize={10} textAnchor="middle" fill="#5b6478">
                    {v}
                  </text>
                  <text x={10} y={sy(v) + 3} fontSize={10} fill="#5b6478">
                    {v}
                  </text>
                </g>
              ))}
              <line x1={sx(1)} y1={sy(1)} x2={sx(12)} y2={sy(12)} stroke="rgba(20,33,61,0.25)" strokeDasharray="4 4" />
              {m.params.ci.length > 0 && (
                <motion.path d={`M${curve.map((p) => p.join(",")).join(" L")}`} fill="none" stroke="#2a6f97" strokeWidth={14} strokeOpacity={0.12} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
              )}
              <motion.path d={`M${curve.map((p) => p.join(",")).join(" L")}`} fill="none" stroke="#2a6f97" strokeWidth={2.5} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
              {m.params.iso?.xs.map((x, i) => <motion.circle key={i} cx={sx(Math.min(12, Math.max(1, x)))} cy={sy(m.params.iso!.ys[i])} r={3} fill="#14213d" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5 + i * 0.02 }} />)}
            </svg>
            <figcaption className="mt-1 text-center text-[11px] text-slate-ink">raw AI consensus → calibrated NCLC (dashed = identity)</figcaption>
          </figure>
        </div>
      ) : (
        <p className="rounded-2xl bg-light/60 px-4 py-6 text-center text-[13px] text-slate-ink">v0 has no fitted metrics. Run the evals in /admin/evals for the identity baseline, or fit v1/v2 above.</p>
      )}
      {m.version !== "v0" && m.status !== "active" && blockers.length > 0 && (
        <ul className="space-y-1 rounded-2xl bg-light/60 px-4 py-3 text-[12.5px] text-slate-ink" data-testid="blockers">
          <li className="font-semibold text-navy">Why it can’t be promoted yet</li>
          {blockers.map((b) => (
            <li key={b}>· {b}</li>
          ))}
        </ul>
      )}
    </motion.section>
  );
}
