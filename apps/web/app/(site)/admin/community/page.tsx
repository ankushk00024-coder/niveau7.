"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Beaker, Check, FlaskConical, Loader2, MessageSquareWarning, Play, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { moderate, REASON_LABEL } from "@/lib/social/moderation";
import { lintTone } from "@/lib/engage/nudges";
import { ALL_BUCKETS, choose, update, type BanditState } from "@/lib/ml/bandit";
import { mulberry32 } from "@/lib/ml/irt";
import { EXPERIMENTS } from "@/lib/experiments";
import type { AppNotification, BanditArmRow, ModerationItem } from "@/lib/types";
import { cn } from "@/lib/cn";

type Tab = "moderation" | "motivation" | "experiments";
const ARM_COLOR: Record<string, string> = { progress: "#2a6f97", weakest_link: "#c8102e", streak_kind: "#f6c453", tiny_step: "#34d399", social: "#9b8cff", fresh_start: "#5fd4f4", draw_day: "#f59e0b" };

export default function CommunityAdminPage() {
  const [tab, setTab] = useState<Tab>("moderation");
  const [queue, setQueue] = useState<ModerationItem[] | null>(null);
  const [rows, setRows] = useState<BanditArmRow[]>([]);
  const [log, setLog] = useState<AppNotification[]>([]);
  const [bucket, setBucket] = useState(ALL_BUCKETS[0]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [q, b] = await Promise.all([data.listModerationQueue(), data.getBanditState()]);
    setQueue(q);
    setRows(b.rows);
    setLog(b.log);
  }
  useEffect(() => {
    void load();
  }, []);

  const opened = log.filter((n) => n.opened_at).length;
  const rewarded = log.filter((n) => n.reward != null);
  const avgReward = rewarded.length ? rewarded.reduce((a, n) => a + (n.reward ?? 0), 0) / rewarded.length : null;

  return (
    <div>
      <PageHead title="Community & motivation" sub="Squad chat moderation, the Motivation agent’s bandit and nudge log, and the squad-vs-solo experiment." />
      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <Kpi label="Moderation queue" value={queue?.length ?? "—"} hint="hidden, flagged or reported" tone="maple" i={0} />
        <Kpi label="Nudges sent" value={log.length} hint="this learner (preview)" tone="navy" i={1} />
        <Kpi label="Open rate" value={log.length ? `${Math.round((opened / log.length) * 100)}%` : "—"} hint="opened ÷ sent" tone="teal" i={2} />
        <Kpi label="Mean reward" value={avgReward != null ? avgReward.toFixed(2) : "—"} hint="24 h after send" tone="mint" i={3} />
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ["moderation", "Moderation"],
            ["motivation", "Motivation bandit"],
            ["experiments", "Experiments"],
          ] as [Tab, string][]
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("rounded-full px-4 py-2 text-[13.5px] font-medium transition", tab === k ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-navy/10 hover:ring-navy/25")}>
            {l}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {tab === "moderation" && (
          <motion.div key="m" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <section className="space-y-3">
              {queue && !queue.length && <div className="rounded-[20px] border border-dashed border-navy/15 bg-white p-10 text-center text-[14px] text-slate-ink">Nothing to review.</div>}
              {queue?.map((q) => (
                <motion.div key={q.message.id} layout className="rounded-[20px] border border-navy/[0.06] bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-semibold text-navy">{q.message.author_name}</span>
                    <span className="text-slate-ink">in {q.squad_name}</span>
                    <span className="rounded-full bg-navy/[0.05] px-2 py-0.5 text-navy">{q.source === "report" ? "reported by a member" : "auto-moderated"}</span>
                    <span className={cn("rounded-full px-2 py-0.5 font-semibold", q.message.status === "flagged" ? "bg-gold/20 text-[#7a5300]" : "bg-maple/10 text-maple")}>{q.message.status}</span>
                    {q.message.reasons.map((r) => (
                      <span key={r} className="rounded-full bg-light px-2 py-0.5 text-navy">
                        {REASON_LABEL[r as keyof typeof REASON_LABEL]?.en ?? r}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 whitespace-pre-line rounded-xl bg-light/60 p-3 text-[13.5px] text-navy">{q.message.text}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={async () => {
                        await data.resolveModeration(q.message.id, "restore");
                        await load();
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-navy/10 px-3 text-[13px] font-semibold text-navy"
                    >
                      <RotateCcw size={14} /> Restore
                    </button>
                    <button
                      onClick={async () => {
                        await data.resolveModeration(q.message.id, "remove");
                        await load();
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-maple px-3 text-[13px] font-semibold text-white"
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </motion.div>
              ))}
            </section>
            <Playground />
          </motion.div>
        )}

        {tab === "motivation" && (
          <motion.div key="b" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
            <section className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-navy">Posterior P(reward) by arm</h3>
                <select value={bucket} onChange={(e) => setBucket(e.target.value)} className="h-9 rounded-xl border border-navy/10 px-2 text-[13px]" aria-label="context bucket">
                  {ALL_BUCKETS.map((b) => (
                    <option key={b} value={b}>
                      days {b.replace(/\|/g, " · ")}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-4 space-y-2.5">
                {rows
                  .filter((r) => r.bucket === bucket)
                  .map((r, i) => (
                    <div key={r.arm} className="flex items-center gap-3 text-[13px]">
                      <span className="w-28 shrink-0 font-medium text-navy">{r.arm}</span>
                      <span className="h-3 flex-1 overflow-hidden rounded-full bg-navy/[0.05]">
                        <motion.span className="block h-full rounded-full" style={{ background: ARM_COLOR[r.arm] }} initial={{ width: 0 }} animate={{ width: `${r.mean * 100}%` }} transition={{ delay: i * 0.04 }} />
                      </span>
                      <span className="hidden w-48 shrink-0 whitespace-nowrap text-right font-mono text-[12px] text-slate-ink sm:inline">
                        {r.mean.toFixed(2)} · α {r.a.toFixed(1)} β {r.b.toFixed(1)} · n {r.n}
                      </span>
                    </div>
                  ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  onClick={async () => {
                    setBusy("reward");
                    const n = await data.runRewardJob(24);
                    setMsg(`Reward job processed ${n} send${n === 1 ? "" : "s"} (simulated +24 h).`);
                    await load();
                    setBusy(null);
                  }}
                  disabled={!!busy}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13.5px] font-semibold text-white disabled:opacity-50"
                >
                  {busy === "reward" ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Run 24-h reward job now
                </button>
                {msg && <span className="text-[12.5px] text-emerald-800">{msg}</span>}
              </div>
              <p className="mt-2 text-[12px] text-slate-ink">Thompson sampling, Beta(α, β) per (arm, bucket); 10% exploration floor; reward = 0.3 × opened + 0.7 × practice within 24 h (≥ 15 min = 1).</p>
            </section>
            <div className="grid gap-5 lg:grid-cols-2">
              <Simulator />
              <section className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
                <h3 className="font-semibold text-navy">Nudge log</h3>
                <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                  {!log.length && <p className="text-[13px] text-slate-ink">No nudges yet. A nudge is sent when the app opens, if quiet hours, the daily cap and the 2-ignored pause allow it.</p>}
                  {log.map((n) => (
                    <div key={n.id} className="rounded-xl bg-light/60 p-3 text-[12.5px]">
                      <div className="flex flex-wrap items-center gap-2 text-slate-ink">
                        <span className="rounded px-1.5 font-semibold text-white" style={{ background: ARM_COLOR[n.arm ?? ""] ?? "#14213d" }}>
                          {n.arm}
                        </span>
                        <span>{n.bucket}</span>
                        <span>{new Date(n.sent_at).toLocaleString("en-CA")}</span>
                        <span>{n.channel}</span>
                        {n.opened_at && <span className="text-emerald-800">opened</span>}
                        {n.reward != null && <span className="font-mono">r = {n.reward}</span>}
                      </div>
                      <div className="mt-1 text-navy">{n.body_en}</div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </motion.div>
        )}

        {tab === "experiments" && (
          <motion.div key="e" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-2xl rounded-[20px] border border-navy/[0.06] bg-white p-5">
            {Object.entries(EXPERIMENTS).map(([k, e]) => (
              <div key={k}>
                <div className="flex items-center gap-2">
                  <Beaker size={17} className="text-teal" />
                  <h3 className="font-semibold text-navy">{k}</h3>
                  <span className="rounded-full bg-mint/15 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-800">configured</span>
                </div>
                <p className="mt-1 text-[13.5px] text-slate-ink">{e.description}</p>
                <dl className="mt-3 grid gap-2 text-[13px] sm:grid-cols-2">
                  <div className="rounded-xl bg-light/60 p-3">
                    <dt className="text-slate-ink">Variants</dt>
                    <dd className="font-mono text-navy">{e.variants.join(" / ")} · 50/50</dd>
                  </div>
                  <div className="rounded-xl bg-light/60 p-3">
                    <dt className="text-slate-ink">PostHog feature flag</dt>
                    <dd className="font-mono text-navy">{k}</dd>
                  </div>
                  <div className="rounded-xl bg-light/60 p-3 sm:col-span-2">
                    <dt className="text-slate-ink">Primary metrics</dt>
                    <dd className="text-navy">weekly effort minutes · D30 retention · qualified streak days · readiness gain per week</dd>
                  </div>
                </dl>
                <p className="mt-3 text-[12px] text-slate-ink">Assignment is a stable hash of the user id (FNV-1a), so a learner keeps the same variant on every device. Exposure is logged as <code>experiment_exposure</code> when the Squad tab opens.</p>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Playground() {
  const [text, setText] = useState("J'ai eu cette question au TEF hier : A) le train B) le bus C) la voiture");
  const r = moderate(text);
  const tone = lintTone(text);
  return (
    <section className="h-fit rounded-[20px] border border-navy/[0.06] bg-white p-5">
      <h3 className="flex items-center gap-2 font-semibold text-navy">
        <MessageSquareWarning size={16} className="text-maple" /> Moderator & tone-linter playground
      </h3>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-3 w-full rounded-xl border border-navy/10 p-3 text-[13.5px] text-navy outline-none focus:border-teal" aria-label="test message" />
      <div className="mt-2 flex flex-wrap gap-2 text-[12.5px]">
        <span className={cn("rounded-full px-2.5 py-1 font-semibold", r.action === "allow" ? "bg-mint/15 text-emerald-800" : r.action === "flag" ? "bg-gold/20 text-[#7a5300]" : "bg-maple/10 text-maple")}>chat: {r.action}</span>
        {r.reasons.map((x) => (
          <span key={x} className="rounded-full bg-light px-2.5 py-1 text-navy">
            {REASON_LABEL[x].en}
          </span>
        ))}
        <span className={cn("rounded-full px-2.5 py-1 font-semibold", tone.length ? "bg-maple/10 text-maple" : "bg-mint/15 text-emerald-800")}>{tone.length ? `nudge copy rejected: ${tone.join(", ")}` : "nudge tone: ok"}</span>
      </div>
    </section>
  );
}

/** Client-side bandit simulation on synthetic learners (no data is written). */
function Simulator() {
  const truth: Record<string, number> = { progress: 0.3, weakest_link: 0.55, streak_kind: 0.35, tiny_step: 0.45, social: 0.4, fresh_start: 0.25 };
  const [res, setRes] = useState<{ step: number; share: Record<string, number> }[] | null>(null);
  const arms = Object.keys(truth);
  const run = () => {
    const rand = mulberry32(Date.now() % 9999);
    let s: BanditState = {};
    const out: { step: number; share: Record<string, number> }[] = [];
    let window: string[] = [];
    for (let t = 1; t <= 1200; t++) {
      const { arm } = choose(s, "sim", arms, rand);
      window.push(arm);
      s = update(s, "sim", arm, rand() < truth[arm] ? 1 : 0);
      if (t % 100 === 0) {
        out.push({ step: t, share: Object.fromEntries(arms.map((a) => [a, window.filter((x) => x === a).length / window.length])) });
        window = [];
      }
    }
    setRes(out);
  };
  const best = Object.entries(truth).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  return (
    <section className="rounded-[20px] border border-navy/[0.06] bg-white p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-navy">
          <FlaskConical size={16} className="text-teal" /> Simulator
        </h3>
        <button onClick={run} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy px-3 text-[13px] font-semibold text-white">
          <Sparkles size={14} /> Simulate 1,200 sends
        </button>
      </div>
      <p className="mt-1 text-[12px] text-slate-ink">
        Synthetic reward rates; the best arm is <b>{best}</b> ({truth[best]}). Shows the share of picks per 100 sends.
      </p>
      {res && (
        <div className="mt-4 flex h-40 items-end gap-1" aria-label="bandit simulation">
          {res.map((r, i) => (
            <div key={r.step} className="flex h-full flex-1 flex-col justify-end overflow-hidden rounded-md">
              {arms.map((a) => (
                <motion.div key={a} initial={{ height: 0 }} animate={{ height: `${r.share[a] * 100}%` }} transition={{ delay: i * 0.03 }} style={{ background: ARM_COLOR[a] }} title={`${a} ${(r.share[a] * 100).toFixed(0)}%`} />
              ))}
            </div>
          ))}
        </div>
      )}
      {res && (
        <div className="mt-3 flex flex-wrap gap-2 text-[11.5px]">
          {arms.map((a) => (
            <span key={a} className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ARM_COLOR[a] }} />
              {a}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 text-emerald-800">
            <Check size={12} /> converges to {best}
          </span>
        </div>
      )}
    </section>
  );
}
