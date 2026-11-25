"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BookHeart, Check, CircleDot, Flag, GitBranch, Loader2, Mic, PenLine, Radio, Save, Headphones, Clapperboard } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { CITY_LABEL } from "@/lib/story/season1";
import { successors } from "@/lib/story/director";
import type { FeatureFlag, StoryEpisode, StoryNode } from "@/lib/types";
import { cn } from "@/lib/cn";

type Row = Awaited<ReturnType<typeof data.listEpisodes>>[number];

const KIND_STYLE: Record<StoryNode["kind"], { c: string; icon: typeof CircleDot }> = {
  scene: { c: "#2a6f97", icon: Clapperboard },
  choice: { c: "#f6c453", icon: GitBranch },
  task: { c: "#c8102e", icon: PenLine },
  end: { c: "#34d399", icon: Flag },
};
const TASK_ICON = { speaking: Mic, writing: PenLine, listening: Headphones };

/** successors() that tolerates half-edited JSON */
function succ(n: StoryNode): string[] {
  try {
    return successors(n).filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

/** Lay nodes out in columns by BFS depth from the start node. */
function layout(ep: StoryEpisode) {
  const depth: Record<string, number> = {};
  if (ep.nodes[ep.start]) {
    depth[ep.start] = 0;
    const q = [ep.start];
    while (q.length) {
      const id = q.shift()!;
      const n = ep.nodes[id];
      if (!n) continue;
      for (const s of succ(n)) if (ep.nodes[s] && depth[s] == null) ((depth[s] = depth[id] + 1), q.push(s));
    }
  }
  const unreached = Object.keys(ep.nodes).filter((id) => depth[id] == null);
  const max = Math.max(0, ...Object.values(depth));
  unreached.forEach((id) => (depth[id] = max + 1));
  const cols: string[][] = [];
  for (const [id, d] of Object.entries(depth)) (cols[d] ??= []).push(id);
  const pos: Record<string, { x: number; y: number }> = {};
  cols.forEach((c, x) => c.forEach((id, y) => (pos[id] = { x, y })));
  return { pos, cols: cols.length, rows: Math.max(1, ...cols.map((c) => c?.length ?? 0)), unreached };
}

export default function StoryAdminPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [sel, setSel] = useState("s1e1");
  const [draft, setDraft] = useState<StoryEpisode | null>(null);
  const [json, setJson] = useState("");
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [node, setNode] = useState<string | null>(null);

  async function load(keep?: string) {
    const [r, f] = await Promise.all([data.listEpisodes(), data.listFeatureFlags()]);
    setRows(r);
    setFlags(f);
    const ep = r.find((x) => x.episode.id === (keep ?? sel))?.episode ?? r[0].episode;
    setDraft(ep);
    setJson(JSON.stringify(ep, null, 2));
    setParseErr(null);
    setErrors(await data.validateStoryEpisode(ep));
  }
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pick(id: string) {
    setSel(id);
    setNode(null);
    setMsg(null);
    const ep = rows?.find((x) => x.episode.id === id)?.episode;
    if (!ep) return;
    setDraft(ep);
    setJson(JSON.stringify(ep, null, 2));
    setParseErr(null);
    setErrors(await data.validateStoryEpisode(ep));
  }
  async function onJson(v: string) {
    setJson(v);
    try {
      const ep = JSON.parse(v) as StoryEpisode;
      if (!ep || typeof ep !== "object" || !ep.nodes || typeof ep.nodes !== "object") throw new Error("Missing “nodes” object");
      setParseErr(null);
      setDraft(ep);
      setErrors(await data.validateStoryEpisode(ep));
    } catch (e) {
      setParseErr((e as Error).message);
    }
  }
  async function save() {
    if (!draft || parseErr) return;
    setBusy("save");
    const r = await data.saveEpisode(draft);
    setErrors(r.errors);
    setMsg(r.errors.length ? `Saved v${r.episode.version} as a draft — fix ${r.errors.length} issue(s) before going live.` : `Saved v${r.episode.version}.`);
    await load(draft.id);
    setBusy(null);
  }
  async function live(on: boolean) {
    if (!draft) return;
    setBusy("live");
    const r = await data.setEpisodeLive(draft.id, on);
    setMsg(r.errors.length ? "Can’t go live — the saved version has validation errors." : on ? "Episode is live for learners." : "Episode hidden from learners.");
    await load(draft.id);
    setBusy(null);
  }
  async function toggleFlag(on: boolean) {
    setFlags(await data.setFeatureFlag("story_s1", on));
    setRows(await data.listEpisodes());
  }

  const lay = useMemo(() => (draft ? layout(draft) : null), [draft]);
  const storyFlag = flags.find((f) => f.key === "story_s1");
  const completed = rows?.filter((r) => r.progress?.status === "completed").length ?? 0;
  const started = rows?.filter((r) => r.progress).length ?? 0;
  const savedRow = rows?.find((r) => r.episode.id === draft?.id);
  const dirty = !!draft && !!savedRow && JSON.stringify(savedRow.episode) !== JSON.stringify(draft);
  const W = 150;
  const H = 66;

  return (
    <div>
      <PageHead
        title="Story · Canada Life"
        sub="Season 1 episode graphs, validation and go-live. Episodes unlock through completed missions — never payment."
        right={
          storyFlag && (
            <label className="inline-flex cursor-pointer items-center gap-3 rounded-2xl border border-navy/[0.08] bg-white px-4 py-2.5 text-[13px] text-navy">
              <span className="font-mono text-[12px]">story_s1</span>
              <button role="switch" aria-checked={storyFlag.on} aria-label="story_s1 flag" onClick={() => toggleFlag(!storyFlag.on)} className={cn("relative h-6 w-11 rounded-full transition", storyFlag.on ? "bg-mint" : "bg-navy/15")}>
                <motion.span layout className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", storyFlag.on ? "right-0.5" : "left-0.5")} />
              </button>
            </label>
          )
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Episodes live" value={rows ? `${rows.filter((r) => r.episode.live).length}/${rows.length}` : "—"} i={0} />
        <Kpi label="Started (you)" value={started} tone="teal" i={1} />
        <Kpi label="Completed (you)" value={completed} tone="mint" i={2} />
        <Kpi label="Unlock rule" value="+2" hint="missions after the previous episode" tone="gold" i={3} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[260px_1fr]">
        <aside className="h-fit space-y-1 rounded-[22px] border border-navy/[0.06] bg-white p-2">
          {!rows && <div className="h-60 animate-pulse rounded-xl bg-light" />}
          {rows?.map((r) => (
            <button key={r.episode.id} onClick={() => pick(r.episode.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition", sel === r.episode.id ? "bg-navy text-white" : "hover:bg-light")}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-[12px] font-semibold text-white" style={{ background: `hsl(${CITY_LABEL[r.episode.city].hue} 55% 42%)` }}>
                {r.episode.number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{r.episode.title_fr}</span>
                <span className={cn("block text-[11px]", sel === r.episode.id ? "text-white/60" : "text-slate-ink")}>
                  {CITY_LABEL[r.episode.city].fr} · v{r.episode.version}
                </span>
              </span>
              <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", r.episode.live ? "bg-mint/20 text-emerald-700" : Object.keys(r.episode.nodes).length ? "bg-gold/25 text-[#7a5300]" : "bg-navy/10 text-slate-ink", sel === r.episode.id && "bg-white/15 text-white")}>
                {r.episode.live ? "live" : Object.keys(r.episode.nodes).length ? "draft" : "outline"}
              </span>
            </button>
          ))}
        </aside>

        {draft && lay && (
          <div className="min-w-0 space-y-4">
            <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
                    S{draft.season}·E{draft.number} · {CITY_LABEL[draft.city]?.fr ?? draft.city} · {draft.minutes} min
                  </div>
                  <h2 className="mt-1 font-display text-2xl text-navy">{draft.title_fr}</h2>
                  <p className="text-[13px] text-slate-ink">{draft.title_en}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={save} disabled={!!parseErr || busy != null || !dirty} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy px-4 text-[13px] font-semibold text-white disabled:opacity-35" data-testid="story-save">
                    {busy === "save" ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save draft
                  </button>
                  {savedRow?.episode.live ? (
                    <button onClick={() => live(false)} disabled={busy != null} className="inline-flex h-10 items-center gap-2 rounded-xl border border-navy/10 px-4 text-[13px] font-semibold text-navy">
                      {busy === "live" ? <Loader2 size={14} className="animate-spin" /> : <Radio size={14} />} Unpublish
                    </button>
                  ) : (
                    <button onClick={() => live(true)} disabled={busy != null || dirty || !!errors?.length} title={dirty ? "Save first" : errors?.length ? "Fix validation errors first" : ""} className="inline-flex h-10 items-center gap-2 rounded-xl bg-mint px-4 text-[13px] font-semibold text-white disabled:opacity-35" data-testid="story-live">
                      {busy === "live" ? <Loader2 size={14} className="animate-spin" /> : <Radio size={14} />} Go live
                    </button>
                  )}
                </div>
              </div>
              <AnimatePresence>
                {msg && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-xl bg-light px-3 py-2 text-[13px] text-navy" role="status">
                    {msg}
                  </motion.p>
                )}
              </AnimatePresence>
            </section>

            <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-navy">Episode graph</h3>
                <div className="flex flex-wrap gap-3 text-[11.5px] text-slate-ink">
                  {(Object.keys(KIND_STYLE) as StoryNode["kind"][]).map((k) => (
                    <span key={k} className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: KIND_STYLE[k].c }} /> {k}
                    </span>
                  ))}
                </div>
              </div>
              {Object.keys(draft.nodes).length === 0 ? (
                <p className="rounded-xl bg-light px-4 py-8 text-center text-[13px] text-slate-ink">Outline only — this episode has no nodes yet. Add them in the JSON below.</p>
              ) : (
                <div className="overflow-x-auto">
                  <svg width={lay.cols * (W + 40)} height={lay.rows * (H + 22) + 10} className="block" data-testid="story-graph">
                    {Object.values(draft.nodes).filter((n) => n && typeof n === "object").map((n) =>
                      succ(n).map((s) => {
                        const a = lay.pos[n.id];
                        const b = lay.pos[s];
                        if (!a || !b) return null;
                        const x1 = a.x * (W + 40) + W;
                        const y1 = a.y * (H + 22) + H / 2 + 5;
                        const x2 = b.x * (W + 40);
                        const y2 = b.y * (H + 22) + H / 2 + 5;
                        return <motion.path key={`${n.id}-${s}`} d={`M${x1},${y1} C${x1 + 24},${y1} ${x2 - 24},${y2} ${x2},${y2}`} fill="none" stroke="rgba(20,33,61,0.25)" strokeWidth={1.5} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6 }} />;
                      }),
                    )}
                    {Object.values(draft.nodes).filter((n) => n && typeof n === "object").map((n, i) => {
                      const p = lay.pos[n.id];
                      if (!p) return null;
                      const st = KIND_STYLE[n.kind] ?? KIND_STYLE.scene;
                      const bad = lay.unreached.includes(n.id);
                      const label = n.kind === "task" ? n.task?.type : n.kind === "choice" ? `${n.options?.length ?? 0} options` : n.kind === "scene" ? `${n.lines?.length ?? 0} lines` : "teaser";
                      return (
                        <motion.g key={n.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} onClick={() => setNode(n.id)} className="cursor-pointer">
                          <rect x={p.x * (W + 40)} y={p.y * (H + 22) + 5} width={W} height={H} rx={14} fill={node === n.id ? "#14213d" : "white"} stroke={bad ? "#c8102e" : st.c} strokeWidth={bad ? 2 : 1.5} strokeDasharray={bad ? "5 4" : undefined} />
                          <rect x={p.x * (W + 40)} y={p.y * (H + 22) + 5} width={6} height={H} rx={3} fill={st.c} />
                          <text x={p.x * (W + 40) + 16} y={p.y * (H + 22) + 30} fontSize={13} fontWeight={600} fill={node === n.id ? "white" : "#14213d"}>
                            {n.id.length > 16 ? n.id.slice(0, 15) + "…" : n.id}
                            {n.id === draft.start ? " ▸" : ""}
                          </text>
                          <text x={p.x * (W + 40) + 16} y={p.y * (H + 22) + 50} fontSize={11} fill={node === n.id ? "rgba(255,255,255,0.65)" : "#5b6478"}>
                            {n.kind} · {label}
                          </text>
                        </motion.g>
                      );
                    })}
                  </svg>
                </div>
              )}
              {node && draft.nodes[node] && <NodeDetail n={draft.nodes[node]} />}
            </section>

            <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
              <section className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-navy">Episode graph JSON</h3>
                  {dirty && <span className="rounded-full bg-gold/25 px-2 py-0.5 text-[11px] font-semibold text-[#7a5300]">unsaved</span>}
                </div>
                <textarea value={json} onChange={(e) => onJson(e.target.value)} spellCheck={false} aria-label="Episode JSON" className={cn("h-[420px] w-full resize-y rounded-xl border bg-ink-900 p-4 font-mono text-[12px] leading-relaxed text-[#d7e3ff] outline-none", parseErr ? "border-maple" : "border-transparent focus:border-teal")} data-testid="story-json" />
                {parseErr && <p className="mt-2 text-[12.5px] text-maple">JSON: {parseErr}</p>}
              </section>
              <section className="h-fit rounded-[22px] border border-navy/[0.06] bg-white p-5" data-testid="story-validation">
                <h3 className="mb-3 font-semibold text-navy">Validation</h3>
                {errors == null ? (
                  <Loader2 className="animate-spin text-slate-ink" size={16} />
                ) : errors.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl bg-mint/10 px-3 py-2.5 text-[13px] font-medium text-emerald-800">
                    <Check size={15} /> All checks pass
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {errors.map((e, i) => (
                      <motion.li key={e + i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex gap-2 rounded-xl bg-maple/[0.06] px-3 py-2 text-[12.5px] text-maple">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {e}
                      </motion.li>
                    ))}
                  </ul>
                )}
                <ul className="mt-4 space-y-1 text-[11.5px] text-slate-ink">
                  <li>· every link points to a node; every node is reachable</li>
                  <li>· no loops; every path has 2–3 exam tasks</li>
                  <li>· tasks reference real scenarios / items</li>
                  <li>· templates are only {"{{name}}"} or {"{{mem.key}}"}</li>
                  <li>· ends with a cliffhanger and next-episode teaser</li>
                </ul>
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NodeDetail({ n }: { n: StoryNode }) {
  const st = KIND_STYLE[n.kind] ?? KIND_STYLE.scene;
  return (
    <motion.div key={n.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-light/70 p-4 text-[13px]">
      <div className="mb-2 flex items-center gap-2 font-semibold text-navy">
        <st.icon size={15} style={{ color: st.c }} /> {n.id} <span className="font-normal text-slate-ink">· {n.kind}</span>
      </div>
      {n.kind === "scene" && (
        <ul className="space-y-1.5">
          {n.lines?.map((l, i) => (
            <li key={i}>
              <b className="text-navy">{l.who}</b>
              {l.when && <span className="ml-1 rounded bg-gold/25 px-1 font-mono text-[10.5px]">if {l.when.key}={l.when.eq}</span>}: {l.fr}
            </li>
          ))}
        </ul>
      )}
      {n.kind === "choice" && (
        <ul className="space-y-1">
          <li className="text-navy">{n.prompt_fr}</li>
          {n.options?.map((o, i) => (
            <li key={i}>
              → {o.label_fr} <span className="text-slate-ink">→ {o.next}</span>
              {o.remember && <span className="ml-1 rounded bg-teal/15 px-1 font-mono text-[10.5px] text-teal">remember {o.remember.key}={o.remember.value}</span>}
              {o.bond && <span className="ml-1 rounded bg-[#9b8cff]/15 px-1 font-mono text-[10.5px] text-[#6d5bd0]">bond {o.bond.who} {o.bond.delta > 0 ? "+" : ""}{o.bond.delta}</span>}
            </li>
          ))}
        </ul>
      )}
      {n.kind === "task" && n.task && (
        <p className="flex items-center gap-2">
          {(() => {
            const I = TASK_ICON[n.task.type] ?? BookHeart;
            return <I size={14} />;
          })()}
          <b className="text-navy">{n.task.type}</b>
          <span className="font-mono text-[12px] text-slate-ink">{n.task.type === "speaking" ? n.task.scenario_id : n.task.type === "writing" ? n.task.item_id : n.task.listening?.stimulus?.id}</span> — {n.intro_fr}
        </p>
      )}
      {n.kind === "end" && (
        <div className="space-y-1">
          <p className="italic text-navy">{n.cliffhanger_fr}</p>
          <p className="text-slate-ink">Teaser: {n.teaser_en}</p>
        </div>
      )}
    </motion.div>
  );
}
