"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Beaker, Info, ToggleRight, Zap } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { RealtimeProvider, TurnBasedProvider } from "@/lib/speaking/voice-provider";
import { mulberry32 } from "@/lib/ml/irt";
import type { FeatureFlag, LatencyLog } from "@/lib/types";
import { cn } from "@/lib/cn";

type Arm = "turn" | "realtime";
type Stat = { n: number; sessions: number; p50: number; p90: number; turnsPerSession: number };

function pct(xs: number[], p: number) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}
function stat(logs: LatencyLog[]): Stat {
  const t = logs.map((l) => l.total_ms);
  const sessions = new Set(logs.map((l) => l.session_id)).size;
  return { n: logs.length, sessions, p50: pct(t, 0.5), p90: pct(t, 0.9), turnsPerSession: sessions ? logs.length / sessions : 0 };
}

export default function FlagsAdminPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [logs, setLogs] = useState<LatencyLog[] | null>(null);
  const [sim, setSim] = useState<Record<Arm, Stat> | null>(null);

  useEffect(() => {
    Promise.all([data.listFeatureFlags(), data.listLatency()]).then(([f, l]) => {
      setFlags(f);
      setLogs(l);
    });
  }, []);

  async function toggle(f: FeatureFlag) {
    setFlags(await data.setFeatureFlag(f.key, !f.on));
  }
  function simulate() {
    const r = mulberry32(Date.now() % 100000);
    const run = (p: typeof TurnBasedProvider) =>
      stat(
        Array.from({ length: 200 }, (_, i) => {
          const l = p.latency([r(), r(), r()], false);
          return { session_id: `sim-${i % 25}`, blueprint_id: "sim", at: "", ...l };
        }),
      );
    setSim({ turn: run(TurnBasedProvider), realtime: run(RealtimeProvider) });
  }

  const real: Record<Arm, Stat> | null = logs ? { turn: stat(logs.filter((l) => (l.provider ?? "turn") === "turn")), realtime: stat(logs.filter((l) => l.provider === "realtime")) } : null;
  const arms: Arm[] = ["turn", "realtime"];
  const show = sim ?? real;
  const maxP90 = show ? Math.max(1, ...arms.map((a) => show[a].p90)) : 1;

  return (
    <div>
      <PageHead title="Feature flags" sub="Staff toggles (PostHog flags in production). Preview flags are stored in this browser." />
      <div className="mb-6 space-y-2">
        {flags.map((f, i) => (
          <motion.div key={f.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="flex items-center gap-4 rounded-2xl border border-navy/[0.06] bg-white px-5 py-4">
            <ToggleRight size={18} className={f.on ? "text-mint" : "text-slate-ink"} />
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[13.5px] font-semibold text-navy">{f.key}</div>
              <div className="text-[12.5px] text-slate-ink">{f.description}</div>
            </div>
            <button role="switch" aria-checked={f.on} aria-label={`${f.key} flag`} onClick={() => toggle(f)} className={cn("relative h-7 w-12 shrink-0 rounded-full transition", f.on ? "bg-mint" : "bg-navy/15")} data-testid={`flag-${f.key}`}>
              <motion.span layout className={cn("absolute top-0.5 h-6 w-6 rounded-full bg-white shadow", f.on ? "right-0.5" : "left-0.5")} />
            </button>
          </motion.div>
        ))}
      </div>

      <section className="rounded-[22px] border border-navy/[0.06] bg-white p-6" data-testid="ab-panel">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-navy">
              <Zap size={17} className="text-gold" /> Realtime voice A/B
            </h2>
            <p className="text-[13px] text-slate-ink">Examiner turn latency by provider. Arm = the provider that served the session (realtime_voice flag at session start).</p>
          </div>
          <div className="flex gap-2">
            {sim && (
              <button onClick={() => setSim(null)} className="h-9 rounded-xl border border-navy/10 px-3 text-[12.5px] font-semibold text-navy">
                Show logged data
              </button>
            )}
            <button onClick={simulate} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy px-3 text-[12.5px] font-semibold text-white">
              <Beaker size={14} /> Simulate 200 turns / arm
            </button>
          </div>
        </div>
        {sim && <p className="mb-3 rounded-xl bg-gold/15 px-3 py-2 text-[12px] font-medium text-[#7a5300]">Simulated with the preview provider latency models — not learner data.</p>}
        {!show ? (
          <div className="h-40 animate-pulse rounded-xl bg-light" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Turn-based p50" value={show.turn.n ? `${show.turn.p50} ms` : "—"} hint={`${show.turn.n} turns · ${show.turn.sessions} sessions`} i={0} />
              <Kpi label="Realtime p50" value={show.realtime.n ? `${show.realtime.p50} ms` : "—"} hint={`${show.realtime.n} turns · ${show.realtime.sessions} sessions`} tone="gold" i={1} />
              <Kpi label="Δ p50" value={show.turn.n && show.realtime.n ? `${Math.round(((show.realtime.p50 - show.turn.p50) / show.turn.p50) * 100)}%` : "—"} tone="mint" i={2} />
              <Kpi label="Turns / session" value={show.realtime.n ? `${show.turn.turnsPerSession.toFixed(1)} vs ${show.realtime.turnsPerSession.toFixed(1)}` : "—"} hint="turn vs realtime" tone="teal" i={3} />
            </div>
            <div className="mt-5 space-y-3">
              {arms.map((a) => (
                <div key={a}>
                  <div className="mb-1 flex justify-between text-[12px] text-slate-ink">
                    <span className="font-semibold text-navy">{a === "turn" ? "Turn-based (STT → LLM → TTS)" : "Realtime speech-to-speech"}</span>
                    <span className="font-mono">p50 {show[a].p50 || "—"} · p90 {show[a].p90 || "—"} ms</span>
                  </div>
                  <div className="relative h-4 overflow-hidden rounded-full bg-light">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full opacity-35" style={{ background: a === "turn" ? "#2a6f97" : "#f6c453" }} initial={{ width: 0 }} animate={{ width: `${(show[a].p90 / maxP90) * 100}%` }} transition={{ duration: 0.8 }} />
                    <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: a === "turn" ? "#2a6f97" : "#f6c453" }} initial={{ width: 0 }} animate={{ width: `${(show[a].p50 / maxP90) * 100}%` }} transition={{ duration: 0.8, delay: 0.1 }} />
                  </div>
                </div>
              ))}
            </div>
            {!sim && !show.realtime.n && <p className="mt-4 text-[12.5px] text-slate-ink">No realtime sessions yet — turn on <span className="font-mono">realtime_voice</span> and run an Examiner Twin session to log one.</p>}
            <p className="mt-4 flex items-start gap-2 text-[12px] text-slate-ink">
              <Info size={13} className="mt-0.5 shrink-0" /> Completion rate and score deltas by arm come from PostHog once analytics is connected; the preview logs latency only. The realtime provider is a simulated latency profile until a vendor is chosen.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
