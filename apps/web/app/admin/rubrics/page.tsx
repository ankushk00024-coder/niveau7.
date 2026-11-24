"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import type { Rubric } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function RubricsPage() {
  const [rubrics, setRubrics] = useState<Rubric[] | null>(null);
  const [sel, setSel] = useState<string>("TEF_EE");
  const [draft, setDraft] = useState<Rubric | null>(null);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    data.listRubrics().then((r) => {
      setRubrics(r);
      setDraft(structuredClone(r.find((x) => x.id === sel) ?? r[0]));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(id: string) {
    setSel(id);
    setDraft(structuredClone(rubrics!.find((x) => x.id === id)!));
  }
  if (!rubrics || !draft) return <div className="h-96 animate-pulse rounded-2xl bg-white" />;

  const original = rubrics.find((r) => r.id === draft.id)!;
  const dirty = JSON.stringify(original.criteria) !== JSON.stringify(draft.criteria);
  const weightSum = draft.criteria.reduce((s, c) => s + c.weight, 0);
  const weightsOk = Math.abs(weightSum - 1) < 0.001;
  const missing = draft.criteria.reduce((s, c) => s + (["4", "7", "10"] as const).filter((k) => !c.anchors[k].trim()).length, 0);

  async function save() {
    if (!draft || !weightsOk) return;
    setSaving(true);
    const next = await data.saveRubric(draft);
    const list = rubrics!.map((r) => (r.id === next.id ? next : r));
    setRubrics(list);
    setDraft(structuredClone(next));
    setSaving(false);
    setFlash(`Saved as version ${next.version}`);
    setTimeout(() => setFlash(null), 2400);
  }
  const upd = (i: number, patch: Partial<Rubric["criteria"][number]>) => setDraft({ ...draft, criteria: draft.criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  return (
    <div>
      <PageHead
        title="Rubrics"
        sub="Examiners write the anchors that graders and the examiner portal use. Saving creates a new version; scoring changes need an evals run."
        right={
          <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]">
            {rubrics.map((r) => (
              <button key={r.id} onClick={() => pick(r.id)} className={cn("rounded-lg px-3 py-1.5 font-mono text-[12.5px] font-semibold", sel === r.id ? "bg-navy text-white" : "text-navy/60 hover:text-navy")}>
                {r.id} <span className="opacity-60">v{r.version}</span>
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2 text-[12.5px]">
        <span className={cn("rounded-full px-3 py-1 font-medium", weightsOk ? "bg-mint/15 text-emerald-700" : "bg-maple/10 text-maple")}>Weights {Math.round(weightSum * 100)}% {weightsOk ? "✓" : "— must total 100%"}</span>
        <span className={cn("rounded-full px-3 py-1 font-medium", missing ? "bg-gold/20 text-amber-700" : "bg-mint/15 text-emerald-700")}>{missing ? `${missing} anchors to write` : "All anchors written"}</span>
        {draft.version === 0 && <span className="rounded-full bg-light px-3 py-1 text-slate-ink">Skeleton (v0) — not yet authored by examiners</span>}
      </div>

      <div className="space-y-4">
        {draft.criteria.map((c, i) => (
          <motion.section key={c.key} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-2xl border border-navy/[0.06] bg-white p-5">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem]">
              <Input label={`Label (EN) · ${c.key}`} value={c.label_en} onChange={(v) => upd(i, { label_en: v })} />
              <Input label="Libellé (FR)" value={c.label_fr} onChange={(v) => upd(i, { label_fr: v })} />
              <label className="block">
                <span className="mb-1 block text-[12px] font-medium text-slate-ink">Weight %</span>
                <input
                  inputMode="numeric"
                  value={Math.round(c.weight * 100)}
                  onChange={(e) => upd(i, { weight: Math.min(100, Number(e.target.value.replace(/\D/g, "") || 0)) / 100 })}
                  className="h-10 w-full rounded-lg border border-navy/10 bg-light/60 px-3 font-mono text-[14px] text-navy outline-none focus:border-teal/50 focus:bg-white"
                />
              </label>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {(["4", "7", "10"] as const).map((k) => (
                <label key={k} className="block">
                  <span className="mb-1 flex items-center gap-2 text-[12px] font-medium text-slate-ink">
                    <span className="grid h-5 w-7 place-items-center rounded bg-teal/10 font-mono text-[11px] font-semibold text-teal">{k}</span> Anchor
                  </span>
                  <textarea
                    value={c.anchors[k]}
                    onChange={(e) => upd(i, { anchors: { ...c.anchors, [k]: e.target.value } })}
                    rows={3}
                    placeholder={`What a level-${k} text looks like for ${c.label_en.toLowerCase()}`}
                    className={cn("w-full resize-none rounded-lg border bg-light/60 px-3 py-2 text-[13px] text-navy outline-none focus:border-teal/50 focus:bg-white", c.anchors[k].trim() ? "border-navy/10" : "border-gold/50")}
                  />
                </label>
              ))}
            </div>
          </motion.section>
        ))}
      </div>

      <AnimatePresence>
        {dirty && (
          <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed inset-x-3 bottom-5 z-40 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-2xl bg-ink-900 p-2 pl-5 text-white shadow-2xl lg:left-60">
            <span className="text-[13.5px]">{weightsOk ? "Unsaved rubric changes" : "Weights must total 100%"}</span>
            <div className="flex gap-1.5">
              <button onClick={() => setDraft(structuredClone(original))} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[13px] text-white/70 hover:text-white">
                <RotateCcw size={13} /> Reset
              </button>
              <button onClick={save} disabled={!weightsOk || saving} className="inline-flex items-center gap-1.5 rounded-xl bg-maple px-4 py-2 text-[13px] font-semibold hover:bg-maple-400 disabled:opacity-40">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save v{draft.version + 1}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {flash && (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} className="fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-xl">
            <Check size={14} className="text-mint" /> {flash}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Input({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-medium text-slate-ink">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-navy/10 bg-light/60 px-3 text-[14px] text-navy outline-none focus:border-teal/50 focus:bg-white" />
    </label>
  );
}
