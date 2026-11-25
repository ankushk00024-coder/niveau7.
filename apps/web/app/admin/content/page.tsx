"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Pencil, Sparkles, X } from "lucide-react";
import { PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { THEME_LABEL, WRITING_BLUEPRINTS } from "@/lib/writing/content";
import type { ContentItem, ItemStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

const TABS: { key: ItemStatus | "all"; label: string }[] = [
  { key: "in_review", label: "Review queue" },
  { key: "live", label: "Live" },
  { key: "retired", label: "Rejected / retired" },
  { key: "all", label: "All" },
];
const GEN_THEMES = ["health", "work", "transport", "environment", "education", "housing"];

export default function ContentAdminPage() {
  const [tab, setTab] = useState<ItemStatus | "all">("in_review");
  const [all, setAll] = useState<ContentItem[] | null>(null);
  const [bpFilter, setBpFilter] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [gen, setGen] = useState({ blueprintId: "TEF_EE_B", theme: "health", level: 7, count: 2 });
  const [generating, setGenerating] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);
  const [radarHint, setRadarHint] = useState<string | null>(null);
  // Theme Radar (M10): an explicit ?theme= wins; otherwise default to the top radar theme we can generate
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("theme");
    data.getThemeRadar().then((r) => {
      const top = r.weights.map((w) => w.theme as string).find((th) => GEN_THEMES.includes(th));
      const pick = q && GEN_THEMES.includes(q) ? q : r.bias_on ? top : null;
      if (pick) {
        setGen((g) => ({ ...g, theme: pick }));
        setRadarHint(pick);
      }
    });
  }, []);

  const load = () => data.listItems({ status: "all" }).then(setAll);
  useEffect(() => {
    load();
  }, []);

  const rows = useMemo(() => (all ?? []).filter((i) => (tab === "all" || i.status === tab) && (bpFilter === "all" || i.blueprint_id === bpFilter)), [all, tab, bpFilter]);
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, (all ?? []).filter((i) => t.key === "all" || i.status === t.key).length])), [all]);
  const perBp = useMemo(() => WRITING_BLUEPRINTS.map((b) => ({ b, n: (all ?? []).filter((i) => i.blueprint_id === b.id && i.status === "live").length })), [all]);

  async function setStatus(id: string, status: ItemStatus) {
    await data.updateItem(id, { status });
    await load();
  }
  async function saveEdit(item: ContentItem) {
    await data.updateItem(item.id, { content: { ...item.content, prompt_fr: editText.trim() } });
    setEditing(null);
    await load();
  }
  async function generate() {
    setGenerating(true);
    const created = await data.generateItems(gen);
    setFresh(created.map((c) => c.id));
    await load();
    setGenerating(false);
    setTab(created.some((c) => c.status === "in_review") ? "in_review" : "retired");
  }

  return (
    <div>
      <PageHead title="Content" sub="Content Studio drafts original prompts in public task formats. Nothing goes live without human review." />

      <div className="mb-5 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="grain relative isolate overflow-hidden rounded-2xl bg-ink-900 p-5 text-white">
          <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gold/30 blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <Sparkles size={16} className="text-gold" /> Content Studio · writing prompts
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Sel label="Blueprint" value={gen.blueprintId} onChange={(v) => setGen({ ...gen, blueprintId: v })} options={WRITING_BLUEPRINTS.map((b) => [b.id, b.name])} />
              <Sel label="Theme" value={gen.theme} onChange={(v) => setGen({ ...gen, theme: v })} options={GEN_THEMES.map((t) => [t, THEME_LABEL[t]?.en ?? t])} />
              <Sel label="Level" value={String(gen.level)} onChange={(v) => setGen({ ...gen, level: Number(v) })} options={[5, 6, 7, 8, 9].map((n) => [String(n), `NCLC ${n}`])} />
              <Sel label="Count" value={String(gen.count)} onChange={(v) => setGen({ ...gen, count: Number(v) })} options={[1, 2, 3].map((n) => [String(n), String(n)])} />
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {radarHint && <span className="rounded-full bg-aqua/15 px-2.5 py-0.5 text-[11.5px] font-medium text-aqua" data-testid="radar-hint">Theme Radar: {THEME_LABEL[radarHint]?.en ?? radarHint}</span>}
              <span className="text-[12px] text-white/50">generate → self-critique → similarity check (reject &gt; 0.90) → review</span>
              <button onClick={generate} disabled={generating} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13.5px] font-semibold text-ink-900 transition hover:scale-[1.02] disabled:opacity-60">
                {generating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {generating ? "Generating…" : "Generate drafts"}
              </button>
            </div>
          </div>
        </section>
        <section className="rounded-2xl border border-navy/[0.06] bg-white p-5">
          <div className="text-[13px] font-semibold text-navy">Live bank · target 20 per blueprint</div>
          <div className="mt-3 space-y-2">
            {perBp.map(({ b, n }) => (
              <div key={b.id} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-[12.5px]">
                <span className="font-mono text-navy">{b.name}</span>
                <div className="h-2 overflow-hidden rounded-full bg-navy/[0.06]">
                  <motion.div className={cn("h-full rounded-full", n >= 20 ? "bg-mint" : "bg-teal")} animate={{ width: `${Math.min(100, (n / 20) * 100)}%` }} />
                </div>
                <span className="text-right font-mono text-slate-ink">{n}/20</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-navy/[0.06] no-scrollbar">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={cn("relative shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors", tab === t.key ? "text-white" : "text-navy/60 hover:text-navy")}>
              {tab === t.key && <motion.span layoutId="content-tab" className="absolute inset-0 rounded-lg bg-navy" transition={{ type: "spring", stiffness: 450, damping: 34 }} />}
              <span className="relative">
                {t.label} <span className="opacity-60">{counts[t.key] ?? 0}</span>
              </span>
            </button>
          ))}
        </div>
        <Sel label="Blueprint" value={bpFilter} onChange={setBpFilter} options={[["all", "All"], ...WRITING_BLUEPRINTS.map((b) => [b.id, b.name] as [string, string])]} light />
      </div>

      {!all && <div className="h-40 animate-pulse rounded-2xl bg-white" />}
      {all && rows.length === 0 && <div className="rounded-2xl border border-dashed border-navy/15 bg-white/60 py-14 text-center text-[14px] text-slate-ink">Nothing here.</div>}
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {rows.map((it) => {
            const bp = WRITING_BLUEPRINTS.find((b) => b.id === it.blueprint_id);
            const isNew = fresh.includes(it.id);
            return (
              <motion.article
                key={it.id}
                layout
                initial={{ opacity: 0, y: 10, scale: isNew ? 0.97 : 1 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40 }}
                className={cn("rounded-2xl border bg-white p-5", isNew ? "border-gold/60 shadow-[0_12px_30px_-18px_rgba(246,196,83,0.9)]" : "border-navy/[0.06]")}
              >
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded-full bg-navy/[0.05] px-2.5 py-0.5 font-mono font-semibold text-navy">{bp?.name}</span>
                  <span className="rounded-full bg-light px-2.5 py-0.5 text-slate-ink">{THEME_LABEL[it.theme]?.en ?? it.theme}</span>
                  <span className="rounded-full bg-light px-2.5 py-0.5 text-slate-ink">NCLC {it.level_target}</span>
                  <span className={cn("rounded-full px-2.5 py-0.5 font-medium", it.source === "ai_generated" ? "bg-gold/15 text-amber-700" : "bg-teal/10 text-teal")}>{it.source === "ai_generated" ? "AI draft" : "Human-written"}</span>
                  <StatusPill s={it.status} />
                  {isNew && <span className="rounded-full bg-gold px-2 py-0.5 text-[10.5px] font-bold uppercase text-ink-900">new</span>}
                </div>
                {it.content.lead_fr && <p className="mt-3 border-l-2 border-gold pl-3 font-display text-[1.05rem] italic text-navy/80">{it.content.lead_fr}</p>}
                {editing === it.id ? (
                  <div className="mt-3">
                    <textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={4} className="w-full rounded-xl border border-teal/40 bg-white p-3 text-[14.5px] text-navy outline-none ring-4 ring-teal/10" />
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => saveEdit(it)} disabled={editText.trim().length < 20} className="rounded-lg bg-navy px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-40">
                        Save
                      </button>
                      <button onClick={() => setEditing(null)} className="rounded-lg px-3 py-1.5 text-[13px] text-slate-ink hover:bg-light">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-[15px] leading-relaxed text-navy">{it.content.prompt_fr}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {it.content.required_elements.map((r) => (
                    <span key={r} className="rounded-md bg-light px-2 py-0.5 text-[12px] text-slate-ink">
                      {r}
                    </span>
                  ))}
                </div>
                {it.qa_notes.length > 0 && (
                  <ul className="mt-3 grid gap-1 text-[12px] sm:grid-cols-2">
                    {it.qa_notes.map((n) => (
                      <li key={n} className={n.startsWith("✗") ? "text-maple" : "text-emerald-700"}>
                        {n}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-navy/[0.05] pt-3">
                  <span className="text-[11.5px] text-slate-ink">{it.reviewed_by ? `Reviewed by ${it.reviewed_by}` : "Not reviewed"}</span>
                  <div className="flex gap-1.5">
                    {editing !== it.id && it.status !== "retired" && (
                      <button onClick={() => (setEditing(it.id), setEditText(it.content.prompt_fr))} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12.5px] text-navy hover:bg-light">
                        <Pencil size={13} /> Edit
                      </button>
                    )}
                    {it.status !== "retired" && (
                      <button onClick={() => setStatus(it.id, "retired")} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12.5px] text-maple hover:bg-maple/[0.06]">
                        <X size={13} /> {it.status === "live" ? "Retire" : "Reject"}
                      </button>
                    )}
                    {it.status !== "live" && (
                      <button onClick={() => setStatus(it.id, "live")} className="inline-flex items-center gap-1 rounded-lg bg-mint/15 px-2.5 py-1.5 text-[12.5px] font-medium text-emerald-700 hover:bg-mint/25">
                        <Check size={13} /> Approve
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

function StatusPill({ s }: { s: ItemStatus }) {
  const c = { draft: "bg-light text-slate-ink", in_review: "bg-gold/20 text-amber-700", live: "bg-mint/15 text-emerald-700", retired: "bg-maple/10 text-maple" }[s];
  return <span className={cn("rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium", c)}>{s}</span>;
}

function Sel({ label, value, onChange, options, light }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; light?: boolean }) {
  return (
    <label className={cn("flex flex-col gap-1 rounded-xl px-3 py-2 text-[11px]", light ? "flex-row items-center bg-white ring-1 ring-navy/[0.06]" : "bg-white/[0.07]")}>
      <span className={light ? "text-slate-ink" : "text-white/50"}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn("bg-transparent text-[13px] font-medium outline-none", light ? "text-navy" : "text-white [&>option]:text-navy")}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
