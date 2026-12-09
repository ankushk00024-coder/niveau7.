"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, FlaskConical, Loader2, Mic, Play, Sparkles, Upload, X } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { ACCENT_LABEL, QTYPE_LABEL } from "@/lib/mcq/bank";
import { GENERATOR_TEMPLATES } from "@/lib/mcq/generator";
import { itemB } from "@/lib/mcq/engine";
import { MIN_N_FOR_REFIT } from "@/lib/ml/irt";
import { playClip, saveItemAudio } from "@/lib/listening/player";
import type { IrtReportT } from "@/lib/data/source-types";
import type { ListenAccent, McqItem, McqSkill, Stimulus } from "@/lib/types";
import { cn } from "@/lib/cn";

const LAUNCH_TARGET = 300;
type Tab = "bank" | "qa" | "generate" | "irt";

export default function McqBankAdminPage() {
  const [tab, setTab] = useState<Tab>("bank");
  const [items, setItems] = useState<McqItem[] | null>(null);
  const [stim, setStim] = useState<Map<string, Stimulus>>(new Map());
  const [skill, setSkill] = useState<McqSkill | "all">("all");
  const [report, setReport] = useState<IrtReportT | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [gen, setGen] = useState({ templateKey: GENERATOR_TEMPLATES[0].key, count: 3, accent: "qc" as ListenAccent });
  const [genMsg, setGenMsg] = useState<string | null>(null);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);

  async function load() {
    const [i, s, r] = await Promise.all([data.listMcqItems({ status: "all" }), data.listStimuli(), data.getIrtReport()]);
    setItems(i);
    setStim(new Map(s.map((x) => [x.id, x])));
    setReport(r);
  }
  useEffect(() => {
    void load();
  }, []);

  const rows = useMemo(() => (items ?? []).filter((i) => skill === "all" || i.skill === skill), [items, skill]);
  const live = (s: McqSkill) => (items ?? []).filter((i) => i.skill === s && i.status === "live").length;
  const queue = (items ?? []).filter((i) => i.status === "draft" || i.status === "in_review");
  const levels = [4, 5, 6, 7, 8, 9, 10];
  const coverage = (s: McqSkill) => levels.map((l) => (items ?? []).filter((i) => i.skill === s && i.status === "live" && Math.round(i.level_target) === l).length);

  async function review(id: string, status: "live" | "retired") {
    setBusy(id);
    await data.reviewMcqItem(id, status);
    await load();
    setBusy(null);
  }
  async function generate() {
    setBusy("gen");
    const r = await data.generateMcq({ templateKey: gen.templateKey, count: gen.count, accent: gen.accent });
    setGenMsg(`${r.items.length} draft${r.items.length === 1 ? "" : "s"} added to the QA queue${r.rejected ? ` · ${r.rejected} rejected by the similarity check` : ""}.`);
    await load();
    setBusy(null);
  }
  async function pilot() {
    setBusy("pilot");
    await data.simulatePilot(40);
    setReport(await data.refitIrt());
    await load();
    setBusy(null);
  }
  async function refit() {
    setBusy("refit");
    setReport(await data.refitIrt());
    await load();
    setBusy(null);
  }
  /** Records every listening clip with the natural voice now (stored once, shared), so learners never wait for it. */
  async function warmVoices() {
    const clips = [...stim.values()].filter((x) => x.skill === "listening" || x.lines?.length);
    let ok = 0;
    for (const [n, c] of clips.entries()) {
      setVoiceMsg(`Recording ${n + 1} of ${clips.length}…`);
      if (await data.naturalClip(c).catch(() => null)) ok++;
    }
    setVoiceMsg(`${ok} of ${clips.length} clips have a natural voice.${ok < clips.length ? " Run it again later for the rest (busy model or daily limit)." : ""}`);
  }
  async function upload(stimulusId: string, f: File | undefined) {
    if (!f) return;
    await saveItemAudio(stimulusId, f);
    await data.markHumanAudio(stimulusId);
    await load();
  }

  const TABS: [Tab, string, number | null][] = [
    ["bank", "Bank", items?.length ?? null],
    ["qa", "QA queue", queue.length],
    ["generate", "Content Studio", null],
    ["irt", "IRT calibration", report?.fitted ?? null],
  ];

  return (
    <div>
      <PageHead title="Reading & listening bank" sub="MCQ items for Canada Ear and Reading Speed Lab — QA, generation, human audio and Rasch calibration." />
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <Kpi label="Live reading" value={`${live("reading")} / ${LAUNCH_TARGET}`} hint="launch target" tone="navy" i={0} />
        <Kpi label="Live listening" value={`${live("listening")} / ${LAUNCH_TARGET}`} hint="launch target" tone="teal" i={1} />
        <Kpi label="In QA" value={queue.length} hint="drafts awaiting review" tone="gold" i={2} />
        <Kpi label="IRT-fitted" value={report ? `${report.fitted}` : "0"} hint={`items with n ≥ ${MIN_N_FOR_REFIT}`} tone="mint" i={3} />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-navy/[0.06]">
        <button onClick={warmVoices} disabled={!!voiceMsg?.startsWith("Recording")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white disabled:opacity-60" data-testid="warm-voices">
          {voiceMsg?.startsWith("Recording") ? <Loader2 size={15} className="animate-spin" /> : <Mic size={15} />} Make natural voices for all listening clips
        </button>
        <span className="text-[13px] text-slate-ink" aria-live="polite">{voiceMsg ?? "Gemini speech, made once per clip and stored. Learners get them instantly; a new clip is made the first time someone opens it."}</span>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("rounded-full px-4 py-2 text-[13.5px] font-medium transition", tab === k ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-navy/10 hover:ring-navy/25")}>
            {l}
            {n != null && <span className="ml-1.5 font-mono text-[11.5px] opacity-70">{n}</span>}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === "bank" && (
          <motion.div key="bank" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-2">
              {(["reading", "listening"] as McqSkill[]).map((s) => {
                const c = coverage(s);
                const max = Math.max(1, ...c);
                return (
                  <div key={s} className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold capitalize text-navy">{s} coverage by level</h3>
                      <span className="text-[12px] text-slate-ink">{Math.round((live(s) / LAUNCH_TARGET) * 100)}% of launch bank</span>
                    </div>
                    <div className="mt-4 flex h-28 items-end gap-2">
                      {c.map((n, i) => (
                        <div key={i} className="flex flex-1 flex-col items-center gap-1">
                          <span className="font-mono text-[10.5px] text-slate-ink">{n}</span>
                          <motion.div className={cn("w-full rounded-t-md", s === "reading" ? "bg-navy-600" : "bg-teal")} initial={{ height: 0 }} animate={{ height: `${(n / max) * 80}px` }} transition={{ delay: i * 0.04 }} />
                          <span className="text-[11px] text-slate-ink">{levels[i]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2">
              {(["all", "reading", "listening"] as const).map((s) => (
                <button key={s} onClick={() => setSkill(s)} className={cn("rounded-full px-3 py-1.5 text-[12.5px] capitalize", skill === s ? "bg-teal text-white" : "bg-white text-navy ring-1 ring-navy/10")}>
                  {s}
                </button>
              ))}
            </div>
            <div className="overflow-x-auto rounded-[20px] border border-navy/[0.06] bg-white">
              <table className="w-full min-w-[760px] text-left text-[13px]">
                <thead className="border-b border-navy/[0.06] text-[11.5px] uppercase tracking-wider text-slate-ink">
                  <tr>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3">Question</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3">Accent</th>
                    <th className="px-4 py-3">b</th>
                    <th className="px-4 py-3">n</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((i) => {
                    const st = stim.get(i.stimulus_id);
                    return (
                      <tr key={i.id} className="border-b border-navy/[0.04] last:border-0">
                        <td className="px-4 py-2.5 font-mono text-[12px] text-navy">{i.id}</td>
                        <td className="max-w-[320px] truncate px-4 py-2.5 text-navy" title={i.stem}>
                          {i.stem}
                        </td>
                        <td className="px-4 py-2.5 text-slate-ink">{QTYPE_LABEL[i.qtype].en}</td>
                        <td className="px-4 py-2.5 font-mono">{i.level_target}</td>
                        <td className="px-4 py-2.5 text-slate-ink">{st?.accent ? ACCENT_LABEL[st.accent].en : "—"}</td>
                        <td className="px-4 py-2.5 font-mono">
                          {itemB(i).toFixed(2)}
                          {i.irt_b != null && <span className="ml-1 rounded bg-mint/15 px-1 text-[10px] text-emerald-800">fit</span>}
                        </td>
                        <td className="px-4 py-2.5 font-mono">{i.irt_n}</td>
                        <td className="px-4 py-2.5">
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", i.status === "live" ? "bg-mint/15 text-emerald-800" : i.status === "retired" ? "bg-navy/[0.06] text-slate-ink" : "bg-gold/20 text-[#7a5300]")}>{i.status}</span>
                          {i.has_human_audio && <Mic size={12} className="ml-1 inline text-teal" />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {tab === "qa" && (
          <motion.div key="qa" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {!queue.length && <div className="rounded-[20px] border border-dashed border-navy/15 bg-white p-10 text-center text-[14px] text-slate-ink">Nothing waiting for review. Generate drafts in Content Studio.</div>}
            {queue.map((i) => {
              const st = stim.get(i.stimulus_id);
              if (!st) return null;
              return (
                <motion.div key={i.id} layout className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-mono text-navy">{i.id}</span>
                    <span className="rounded-full bg-light px-2 py-0.5 capitalize text-navy">{i.skill}</span>
                    <span className="rounded-full bg-light px-2 py-0.5 text-navy">level {i.level_target}</span>
                    {st.accent && <span className="rounded-full bg-teal/10 px-2 py-0.5 text-teal">{ACCENT_LABEL[st.accent].en}</span>}
                    <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[#7a5300]">{i.source === "ai_generated" ? "AI draft" : "human"}</span>
                  </div>
                  <p className="mt-3 whitespace-pre-line rounded-xl bg-light/60 p-3 text-[13.5px] text-navy">{st.text}</p>
                  <div className="mt-3 font-medium text-navy">{i.stem}</div>
                  <ol className="mt-1.5 grid gap-1 text-[13px] sm:grid-cols-2">
                    {i.options.map((o, k) => (
                      <li key={k} className={cn("rounded-lg px-2.5 py-1.5", k === i.answer ? "bg-mint/15 font-medium text-emerald-800" : "bg-navy/[0.03] text-navy")}>
                        {"ABCD"[k]}. {o}
                      </li>
                    ))}
                  </ol>
                  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
                    {(i.qa_notes ?? []).map((n, k) => (
                      <li key={k} className={n.startsWith("✗") ? "text-maple" : n.startsWith("•") ? "text-[#7a5300]" : "text-emerald-800"}>
                        {n}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button onClick={() => review(i.id, "live")} disabled={busy === i.id} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-[13px] font-semibold text-white disabled:opacity-50">
                      <Check size={14} /> Approve
                    </button>
                    <button onClick={() => review(i.id, "retired")} disabled={busy === i.id} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-navy/10 px-3.5 text-[13px] font-semibold text-navy">
                      <X size={14} /> Reject
                    </button>
                    {st.skill === "listening" && (
                      <>
                        <button onClick={() => playClip(st, { speed: 1, noise: false })} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-teal/30 px-3.5 text-[13px] font-semibold text-teal">
                          <Play size={14} /> Listen (TTS)
                        </button>
                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-navy/10 px-3.5 text-[13px] font-semibold text-navy">
                          <Upload size={14} /> Human recording
                          <input type="file" accept="audio/*" className="hidden" onChange={(e) => upload(st.id, e.target.files?.[0])} />
                        </label>
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {tab === "generate" && (
          <motion.div key="gen" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-2xl rounded-[20px] border border-navy/[0.06] bg-white p-5">
            <h3 className="flex items-center gap-2 font-semibold text-navy">
              <Sparkles size={16} className="text-gold" /> Content Studio · MCQ
            </h3>
            <p className="mt-1 text-[13px] text-slate-ink">Preview generator: fills vetted templates, self-checks every draft (one key, evidence in text, distinct options) and rejects drafts too similar to the bank. The real agent writes free-form passages; every draft still needs human approval.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="text-[12.5px] font-semibold text-navy">
                Template
                <select value={gen.templateKey} onChange={(e) => setGen({ ...gen, templateKey: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2 text-[13.5px] font-normal">
                  {GENERATOR_TEMPLATES.map((g) => (
                    <option key={g.key} value={g.key}>
                      {g.title} ({g.skill}, {g.level})
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[12.5px] font-semibold text-navy">
                Accent (listening)
                <select value={gen.accent} onChange={(e) => setGen({ ...gen, accent: e.target.value as ListenAccent })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2 text-[13.5px] font-normal">
                  {(["qc", "acadian", "on", "west_africa", "fr_eu"] as ListenAccent[]).map((a) => (
                    <option key={a} value={a}>
                      {ACCENT_LABEL[a].en}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[12.5px] font-semibold text-navy">
                Count
                <input type="number" min={1} max={6} value={gen.count} onChange={(e) => setGen({ ...gen, count: Math.max(1, Math.min(6, Number(e.target.value))) })} className="mt-1 h-10 w-full rounded-xl border border-navy/10 px-2 text-[13.5px] font-normal" />
              </label>
            </div>
            <button onClick={generate} disabled={busy === "gen"} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-50">
              {busy === "gen" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Generate drafts
            </button>
            {genMsg && <p className="mt-3 text-[13px] text-emerald-800">{genMsg}</p>}
          </motion.div>
        )}

        {tab === "irt" && (
          <motion.div key="irt" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
            <div className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
              <h3 className="flex items-center gap-2 font-semibold text-navy">
                <FlaskConical size={16} className="text-teal" /> Rasch refit (JMLE)
              </h3>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-ink">Difficulty starts from the item’s level (v0 linear map: b = (level − 7) / 1.25). Once an item has {MIN_N_FOR_REFIT}+ responses, the nightly job refits b from real answers, anchored to the same scale.</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                <div className="rounded-xl bg-light/60 p-3">
                  <dt className="text-slate-ink">Responses</dt>
                  <dd className="font-mono text-lg text-navy">{report?.responses ?? 0}</dd>
                </div>
                <div className="rounded-xl bg-light/60 p-3">
                  <dt className="text-slate-ink">r (level-b vs fitted-b)</dt>
                  <dd className="font-mono text-lg text-navy">{report?.r != null ? report.r.toFixed(2) : "—"}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={pilot} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white disabled:opacity-50">
                  {busy === "pilot" ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Simulate pilot (40 learners)
                </button>
                <button onClick={refit} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-xl border border-navy/10 px-4 text-[13.5px] font-semibold text-navy disabled:opacity-50">
                  {busy === "refit" ? <Loader2 size={14} className="animate-spin" /> : <FlaskConical size={14} />} Refit now
                </button>
              </div>
              <p className="mt-3 text-[11.5px] text-slate-ink">Pilot simulation is for staging only — production refits use real learner responses.</p>
            </div>
            <div className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
              <h3 className="font-semibold text-navy">Level-based b vs fitted b</h3>
              <Scatter points={report?.points ?? []} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Scatter({ points }: { points: IrtReportT["points"] }) {
  const W = 360;
  const H = 260;
  const p = 30;
  const k = (v: number) => (Math.max(-3, Math.min(3, v)) + 3) / 6;
  const x = (v: number) => p + k(v) * (W - 2 * p);
  const y = (v: number) => H - p - k(v) * (H - 2 * p);
  if (!points.length) return <div className="grid h-56 place-items-center text-[13px] text-slate-ink">No fitted items yet — run the pilot simulation or wait for {MIN_N_FOR_REFIT} responses per item.</div>;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full" role="img" aria-label="IRT calibration scatter">
      <line x1={x(-3)} y1={y(-3)} x2={x(3)} y2={y(3)} stroke="#cbd5e1" strokeDasharray="4 4" />
      <line x1={p} y1={H - p} x2={W - p} y2={H - p} stroke="#e2e8f0" />
      <line x1={p} y1={p} x2={p} y2={H - p} stroke="#e2e8f0" />
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#64748b">
        level-based b
      </text>
      <text x={10} y={H / 2} textAnchor="middle" fontSize="10" fill="#64748b" transform={`rotate(-90 10 ${H / 2})`}>
        fitted b
      </text>
      {points.map((pt, i) => (
        <motion.circle key={pt.id} cx={x(pt.level_b)} cy={y(pt.fitted_b)} r={4} fill={pt.skill === "reading" ? "#14213d" : "#2a6f97"} fillOpacity={0.75} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * 0.01 }}>
          <title>{`${pt.id}: ${pt.level_b.toFixed(2)} → ${pt.fitted_b.toFixed(2)} (n=${pt.n})`}</title>
        </motion.circle>
      ))}
    </svg>
  );
}
