"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Save, Timer } from "lucide-react";
import { data } from "@/lib/data";
import { blueprintById } from "@/lib/blueprints";
import type { GoldSample, Rubric } from "@/lib/types";
import { cn } from "@/lib/cn";

type Draft = { criteria: Record<string, number | null>; notes: string; overrideOverall: number | null; seconds: number };
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function MarkSamplePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const me = data.currentExaminerId();
  const draftKey = `n7.examiner.draft.${id}`;
  const [sample, setSample] = useState<GoldSample | null | undefined>(undefined);
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({ criteria: {}, notes: "", overrideOverall: null, seconds: 0 });
  const [active, setActive] = useState(0);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const started = useRef(Date.now());
  const notesRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    Promise.all([data.getGoldSample(id), data.listRubrics(), data.listGoldSamples({ assignedTo: me })]).then(([s, rubrics, mine]) => {
      setSample(s);
      setQueue(mine.filter((x) => !x.marks.some((m) => m.examiner_id === me) && x.id !== id).map((x) => x.id));
      if (!s) return;
      const bp = blueprintById(s.blueprint_id);
      const r = rubrics.find((x) => x.id === bp?.rubric_id) ?? rubrics[0];
      setRubric(r);
      const existing = s.marks.find((m) => m.examiner_id === me);
      let d: Draft | null = null;
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) d = JSON.parse(raw);
      } catch {}
      if (d) setDraft(d);
      else if (existing) setDraft({ criteria: existing.criteria, notes: existing.notes, overrideOverall: null, seconds: existing.seconds_spent });
      else setDraft({ criteria: Object.fromEntries(r.criteria.map((c) => [c.key, null])), notes: "", overrideOverall: null, seconds: 0 });
      started.current = Date.now();
    });
  }, [id, me, draftKey]);

  // autosave
  useEffect(() => {
    if (!sample) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ ...draft, seconds: draft.seconds + Math.round((Date.now() - started.current) / 1000) }));
        setSaved(true);
      } catch {}
    }, 500);
    return () => clearTimeout(t);
  }, [draft, sample, draftKey]);

  const [, force] = useState(0);
  useEffect(() => {
    const i = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(i);
  }, []);
  const seconds = draft.seconds + Math.round((Date.now() - started.current) / 1000);

  const computed = useMemo(() => {
    if (!rubric) return null;
    const vals = rubric.criteria.map((c) => draft.criteria[c.key]);
    if (vals.some((v) => v == null)) return null;
    const w = rubric.criteria.reduce((s, c) => s + c.weight * (draft.criteria[c.key] as number), 0);
    return Math.round(w * 2) / 2;
  }, [draft, rubric]);
  const overall = draft.overrideOverall ?? computed;
  const complete = overall != null;

  const setLevel = useCallback(
    (key: string, n: number) => {
      setSaved(false);
      setDraft((d) => ({ ...d, criteria: { ...d.criteria, [key]: n } }));
    },
    [],
  );

  const submit = useCallback(async () => {
    if (!sample || !rubric || overall == null || submitting) return;
    setSubmitting(true);
    await data.submitGoldMark(sample.id, {
      criteria: Object.fromEntries(rubric.criteria.map((c) => [c.key, draft.criteria[c.key] as number])),
      overall_nclc: overall,
      notes: draft.notes.trim(),
      seconds_spent: seconds,
    });
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    router.push(queue[0] ? `/examiner/${queue[0]}` : "/examiner");
  }, [sample, rubric, overall, submitting, draft, seconds, draftKey, router, queue]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!rubric) return;
      const inText = (e.target as HTMLElement).tagName === "TEXTAREA";
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        submit();
        return;
      }
      if (inText) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((a) => Math.min(rubric.criteria.length - 1, a + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
      } else if (/^[0-9]$/.test(e.key)) {
        const n = e.key === "0" ? 10 : Number(e.key);
        setLevel(rubric.criteria[active].key, n);
        setActive((a) => Math.min(rubric.criteria.length - 1, a + 1));
      } else if (e.key === "n") {
        e.preventDefault();
        notesRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rubric, active, setLevel, submit]);

  if (sample === undefined) return <div className="h-[520px] animate-pulse rounded-[24px] bg-white" />;
  if (!sample || !rubric)
    return (
      <div className="rounded-2xl bg-white p-10 text-center text-navy">
        Sample not found. <Link href="/examiner" className="text-teal underline">Back to queue</Link>
      </div>
    );
  const bp = blueprintById(sample.blueprint_id);
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/examiner" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
          <ArrowLeft size={15} /> Queue {queue.length ? `· ${queue.length} left after this` : ""}
        </Link>
        <div className="flex items-center gap-3 text-[12.5px]">
          <span className="flex items-center gap-1.5 text-slate-ink">{saved ? <><Check size={13} className="text-mint" /> Autosaved</> : <><Save size={13} /> Saving…</>}</span>
          <span className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 font-mono font-semibold", seconds > 180 ? "bg-gold/20 text-amber-700" : "bg-white text-navy ring-1 ring-navy/10")}>
            <Timer size={13} /> {mm}:{ss}
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="rounded-[24px] border border-navy/[0.07] bg-white">
          <div className="border-b border-navy/[0.06] px-6 py-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase text-slate-ink">{bp?.name}</span>
              <span className="font-mono text-[11px] text-slate-ink/60">#{sample.id}</span>
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-ink">{sample.prompt_fr}</p>
          </div>
          <p className="whitespace-pre-wrap px-6 py-6 font-display text-[1.22rem] leading-[1.8] text-navy">{sample.text}</p>
          <div className="border-t border-navy/[0.06] px-6 py-3 text-[12px] text-slate-ink">{sample.text.split(/\s+/).filter(Boolean).length} words · blind: AI score and first language hidden</div>
        </section>

        <section className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          {rubric.criteria.map((c, i) => {
            const v = draft.criteria[c.key];
            const on = i === active;
            return (
              <motion.div
                key={c.key}
                layout
                onClick={() => setActive(i)}
                className={cn("cursor-pointer rounded-2xl border bg-white p-4 transition-colors", on ? "border-navy shadow-[0_10px_30px_-18px_rgba(20,33,61,0.6)]" : "border-navy/[0.07]")}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[14.5px] font-semibold text-navy">{c.label_en}</div>
                    <div className="text-[11.5px] text-slate-ink">
                      {c.label_fr} · weight {Math.round(c.weight * 100)}%
                    </div>
                  </div>
                  <span className={cn("grid h-9 w-11 place-items-center rounded-xl font-mono text-[15px] font-semibold", v == null ? "bg-light text-slate-ink" : "bg-navy text-white")}>{v ?? "—"}</span>
                </div>
                <div className="mt-3 grid grid-cols-12 gap-1">
                  {LEVELS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActive(i);
                        setLevel(c.key, n);
                      }}
                      aria-label={`${c.label_en} level ${n}`}
                      aria-pressed={v === n}
                      className={cn(
                        "h-8 rounded-md font-mono text-[11.5px] transition",
                        v === n ? "bg-navy text-white" : n === 4 || n === 7 || n === 10 ? "bg-teal/10 text-teal hover:bg-teal/20" : "bg-light text-navy/70 hover:bg-mist",
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="mt-3 space-y-1.5 text-[12.5px]">
                        {(["4", "7", "10"] as const).map((k) => (
                          <div key={k} className="flex gap-2">
                            <span className="w-6 shrink-0 font-mono font-semibold text-teal">{k}</span>
                            <span className="text-slate-ink">{c.anchors[k] || <em className="text-slate-ink/60">Anchor not written yet — see /admin/rubrics</em>}</span>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}

          <div className="rounded-2xl border border-navy/[0.07] bg-white p-4">
            <label htmlFor="notes" className="text-[13px] font-medium text-navy">
              Notes <span className="font-normal text-slate-ink">(press n)</span>
            </label>
            <textarea ref={notesRef} id="notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={3} className="mt-2 w-full resize-none rounded-xl border border-navy/10 bg-light/60 px-3 py-2 text-[14px] text-navy outline-none focus:border-teal/50 focus:bg-white" placeholder="Anything the second examiner or adjudicator should know" />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink-900 p-4 text-white">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/50">Overall NCLC</div>
              <div className="flex items-center gap-2">
                <span className="font-display text-4xl">{overall ?? "—"}</span>
                {computed != null && (
                  <div className="flex gap-1">
                    {[-0.5, 0.5].map((d) => (
                      <button key={d} onClick={() => setDraft({ ...draft, overrideOverall: Math.min(12, Math.max(1, (overall ?? computed) + d)) })} className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[12px] hover:bg-white/20" aria-label={d > 0 ? "Raise overall" : "Lower overall"}>
                        {d > 0 ? "+" : "−"}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-white/45">{draft.overrideOverall != null ? "adjusted by you" : "weighted from criteria"}</div>
            </div>
            <motion.button whileTap={{ scale: 0.97 }} onClick={submit} disabled={!complete || submitting} className="inline-flex h-12 items-center gap-2 rounded-xl bg-maple px-5 text-[14px] font-semibold transition hover:bg-maple-400 disabled:opacity-40">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Submit {queue.length ? "& next" : ""}
            </motion.button>
          </div>
        </section>
      </div>
    </div>
  );
}
