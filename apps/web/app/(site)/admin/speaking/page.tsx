"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { ExaminerAvatar } from "@/components/speaking/Avatar";
import { data } from "@/lib/data";
import { ACCENTS, PERSONAS, VOICES } from "@/lib/speaking/content";
import type { LatencyLog } from "@/lib/types";
import { cn } from "@/lib/cn";

const TARGET_MS = 2500;
const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

export default function SpeakingAdminPage() {
  const [logs, setLogs] = useState<LatencyLog[] | null>(null);
  const [tab, setTab] = useState<"latency" | "voices">("latency");
  useEffect(() => {
    data.listLatency().then(setLogs);
  }, []);

  const stats = useMemo(() => {
    if (!logs?.length) return null;
    const tot = logs.map((l) => l.total_ms);
    const byBp = new Map<string, number[]>();
    logs.forEach((l) => byBp.set(l.blueprint_id, [...(byBp.get(l.blueprint_id) ?? []), l.total_ms]));
    return {
      p50: pct(tot, 0.5),
      p95: pct(tot, 0.95),
      under: tot.filter((x) => x <= TARGET_MS).length / tot.length,
      stt: pct(logs.map((l) => l.stt_ms), 0.5),
      llm: pct(logs.map((l) => l.llm_ms), 0.5),
      tts: pct(logs.map((l) => l.tts_ms), 0.5),
      byBp: [...byBp.entries()].map(([bp, xs]) => ({ bp, p50: pct(xs, 0.5), p95: pct(xs, 0.95), n: xs.length })).sort((a, b) => a.bp.localeCompare(b.bp)),
      recent: logs.slice(0, 48).reverse(),
      max: Math.max(...logs.slice(0, 48).map((l) => l.total_ms), TARGET_MS * 1.2),
    };
  }, [logs]);

  return (
    <div>
      <PageHead
        title="Speaking"
        sub="Examiner Twin turn latency (STT → examiner LLM → first TTS audio) and the persona × accent voice table."
        right={
          <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]">
            {(["latency", "voices"] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={cn("rounded-lg px-4 py-1.5 text-[13px] font-medium capitalize", tab === k ? "bg-navy text-white" : "text-navy/60 hover:text-navy")}>
                {k}
              </button>
            ))}
          </div>
        }
      />

      {tab === "latency" ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            <Kpi i={0} tone={stats && stats.p50 <= TARGET_MS ? "mint" : "maple"} label="Reply latency p50" value={stats ? `${(stats.p50 / 1000).toFixed(2)}s` : "—"} hint="target < 2.5 s (PRD M4)" />
            <Kpi i={1} tone="gold" label="p95" value={stats ? `${(stats.p95 / 1000).toFixed(2)}s` : "—"} hint="long tail to watch" />
            <Kpi i={2} tone="teal" label="Turns under target" value={stats ? `${Math.round(stats.under * 100)}%` : "—"} hint={`${logs?.length ?? 0} turns`} />
            <Kpi i={3} label="p50 split" value={stats ? `${stats.stt}/${stats.llm}/${stats.tts}` : "—"} hint="STT / LLM / TTS ms" />
          </div>

          <section className="mt-5 rounded-2xl border border-navy/[0.06] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold text-navy">Last 48 turns</h2>
              <div className="flex gap-3 text-[12px] text-slate-ink">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-teal" /> STT
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-navy" /> LLM
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> TTS
                </span>
              </div>
            </div>
            <div className="relative mt-5 flex h-56 items-end gap-[3px]">
              {stats && (
                <div className="absolute inset-x-0 border-t-2 border-dashed border-maple/60" style={{ bottom: `${(TARGET_MS / stats.max) * 100}%` }}>
                  <span className="absolute -top-5 right-0 rounded bg-maple px-1.5 text-[10px] font-semibold text-white">2.5 s</span>
                </div>
              )}
              {stats?.recent.map((l, i) => (
                <motion.div
                  key={`${l.at}-${i}`}
                  initial={{ height: 0 }}
                  animate={{ height: `${(l.total_ms / stats.max) * 100}%` }}
                  transition={{ delay: i * 0.012, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  className="flex min-w-0 flex-1 flex-col-reverse overflow-hidden rounded-t-[3px]"
                  title={`${l.blueprint_id} · ${l.total_ms} ms`}
                >
                  <div className="bg-teal" style={{ height: `${(l.stt_ms / l.total_ms) * 100}%` }} />
                  <div className="bg-navy" style={{ height: `${(l.llm_ms / l.total_ms) * 100}%` }} />
                  <div className="bg-gold" style={{ height: `${(l.tts_ms / l.total_ms) * 100}%` }} />
                </motion.div>
              ))}
              {!stats && <div className="h-full w-full animate-pulse rounded bg-navy/[0.04]" />}
            </div>
          </section>

          <section className="mt-5 overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
            <table className="w-full text-left text-[13px]" data-keep-table>
              <thead className="border-b border-navy/[0.06] bg-light/60 text-[11.5px] uppercase tracking-wider text-slate-ink">
                <tr>
                  {["Task", "Turns", "p50", "p95", ""].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats?.byBp.map((b) => (
                  <tr key={b.bp} className="border-b border-navy/[0.04]">
                    <td className="px-4 py-3 font-mono text-navy">{b.bp}</td>
                    <td className="px-4 py-3 font-mono text-slate-ink">{b.n}</td>
                    <td className={cn("px-4 py-3 font-mono", b.p50 <= TARGET_MS ? "text-emerald-800" : "text-maple")}>{(b.p50 / 1000).toFixed(2)}s</td>
                    <td className="px-4 py-3 font-mono text-navy">{(b.p95 / 1000).toFixed(2)}s</td>
                    <td className="w-1/3 px-4 py-3">
                      <div className="h-2 overflow-hidden rounded-full bg-navy/[0.05]">
                        <div className={cn("h-full rounded-full", b.p50 <= TARGET_MS ? "bg-mint" : "bg-maple")} style={{ width: `${Math.min(100, (b.p50 / 4000) * 100)}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-navy/[0.05] px-4 py-3 text-[12px] text-slate-ink">Preview values are simulated per turn; real STT, LLM and ElevenLabs timings are logged here once the voice pipeline is connected.</p>
          </section>
        </>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-navy/[0.06] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead className="border-b border-navy/[0.06] bg-light/60 text-[11.5px] uppercase tracking-wider text-slate-ink">
                <tr>
                  {["Persona", "Temperament", ...ACCENTS.map((a) => a.en)].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERSONAS.map((p, i) => (
                  <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }} className="border-b border-navy/[0.04]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ExaminerAvatar persona={p} state="idle" size={40} />
                        <div>
                          <div className="font-medium text-navy">{p.name}</div>
                          <div className="text-[12px] text-slate-ink">{p.role_en}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-ink">{p.temperament}</td>
                    {ACCENTS.map((a) => {
                      const v = VOICES.find((x) => x.persona === p.id && x.accent === a.id)!;
                      return (
                        <td key={a.id} className="px-4 py-3">
                          <div className="font-mono text-[12px] text-navy">{v.voice_id}</div>
                          <div className="text-[11.5px] text-slate-ink">
                            {v.gender === "f" ? "female" : "male"} · {v.speed}×
                          </div>
                        </td>
                      );
                    })}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-navy/[0.05] px-4 py-3 text-[12px] text-slate-ink">The voice each character really speaks with, and its recordings, are on the Voices page. The play button here uses the browser’s own French voice.</p>
        </section>
      )}
    </div>
  );
}
