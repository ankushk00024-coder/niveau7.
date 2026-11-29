"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, CheckCircle2, EyeOff, Loader2, Mic, PenLine } from "lucide-react";
import { data } from "@/lib/data";
import { blueprintById } from "@/lib/blueprints";
import type { HumanReview, Rubric } from "@/lib/types";
import { cn } from "@/lib/cn";

const LEVELS = [3, 4, 5, 6, 7, 8, 9, 10, 11];

export default function ExaminerReviewPage() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<HumanReview | null | undefined>(undefined);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [idx, setIdx] = useState(0);
  const [crit, setCrit] = useState<Record<string, number>>({});
  const [overall, setOverall] = useState<number | null>(null);
  const [comments, setComments] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([data.listExaminerReviews(), data.listRubrics()]).then(([list, rb]) => {
      const found = list.find((x) => x.id === id) ?? null;
      setR(found);
      setRubrics(rb);
      if (found) setIdx(Math.max(0, found.items.findIndex((x) => !x.mark)));
    });
  }, [id]);

  const item = r?.items[idx];
  const rubric = item ? (rubrics.find((x) => x.id === blueprintById(item.blueprint_id)?.rubric_id) ?? null) : null;
  const keys = rubric?.criteria.map((c) => c.key) ?? item?.ai_criteria.map((c) => c.key) ?? [];
  useEffect(() => {
    if (!item) return;
    setCrit(item.mark?.criteria ?? {});
    setOverall(item.mark?.overall ?? null);
    setComments(item.mark?.comments ?? "");
    setErr(null);
  }, [item]);

  const filled = keys.length > 0 && keys.every((k) => crit[k] != null);
  const weighted = filled ? Math.round((rubric ? rubric.criteria.reduce((s, c) => s + c.weight * crit[c.key], 0) / rubric.criteria.reduce((s, c) => s + c.weight, 0) : keys.reduce((s, k) => s + crit[k], 0) / keys.length) * 10) / 10 : null;
  const final = overall ?? weighted;

  async function submit() {
    if (!r || !item || final == null) return;
    if (!comments.trim()) return setErr("Leave a short comment for the learner — what to keep, what to fix.");
    setBusy(true);
    try {
      const next = await data.submitReviewMark(r.id, item.attempt_id, { criteria: crit, overall: final, comments });
      // keep blind: re-read through the examiner view
      const blind = (await data.listExaminerReviews()).find((x) => x.id === next.id) ?? null;
      setR(blind);
      const n = blind?.items.findIndex((x) => !x.mark) ?? -1;
      if (n >= 0) setIdx(n);
    } catch {
      setErr("Couldn’t save this mark.");
    }
    setBusy(false);
  }

  if (r === undefined) return <div className="h-64 animate-pulse rounded-[24px] bg-white" />;
  if (r === null)
    return (
      <p className="text-slate-ink">
        This review isn’t assigned to you.{" "}
        <Link href="/examiner" className="text-teal">
          Back to the queue
        </Link>
      </p>
    );

  const allDone = r.items.every((x) => x.mark);
  return (
    <div className="space-y-5">
      <Link href="/examiner" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Queue
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.6rem] font-semibold tracking-tight text-navy">Paid review · Boss Mock</h1>
          <p className="inline-flex items-center gap-1.5 text-[13px] text-slate-ink">
            <EyeOff size={13} /> Blind: the AI score and the learner’s identity are hidden. Due {r.due_at.slice(0, 10)}.
          </p>
        </div>
        <div className="flex gap-1.5">
          {r.items.map((x, i) => (
            <button key={x.attempt_id} onClick={() => setIdx(i)} className={cn("inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-medium transition", i === idx ? "bg-navy text-white" : "bg-white text-navy ring-1 ring-navy/[0.08]")}>
              {x.skill === "writing" ? <PenLine size={14} /> : <Mic size={14} />} {x.skill}
              {x.mark && <Check size={13} className={i === idx ? "text-mint" : "text-emerald-600"} />}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {allDone && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 rounded-2xl border border-mint/30 bg-mint/[0.08] px-5 py-4 text-[14px] text-navy" data-testid="review-complete">
            <CheckCircle2 className="text-emerald-600" /> Review complete — the learner now sees your marks beside the AI result{r.consent_gold ? ", and the samples joined the gold set" : ""}.
          </motion.div>
        )}
      </AnimatePresence>

      {item && (
        <motion.div key={item.attempt_id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{blueprintById(item.blueprint_id)?.name ?? item.blueprint_id}</div>
            <p className="mt-2 rounded-xl bg-light/70 px-3.5 py-2.5 text-[13.5px] text-navy">{item.prompt}</p>
            <p className="mt-4 whitespace-pre-wrap font-display text-[1.08rem] leading-relaxed text-navy" data-testid="review-text">
              {item.text}
            </p>
            {item.skill === "speaking" && <p className="mt-3 text-[12px] text-slate-ink">Transcript of the learner’s turns (recordings stay on the learner’s device in the preview).</p>}
          </section>
          <section className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-6">
            {keys.map((k) => {
              const c = rubric?.criteria.find((x) => x.key === k);
              return (
                <div key={k}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[14px] font-semibold text-navy">{c?.label_en ?? k}</span>
                    {c && <span className="text-[11px] text-slate-ink">weight {Math.round(c.weight * 100)}%</span>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {LEVELS.map((n) => (
                      <button key={n} disabled={!!item.mark} onClick={() => (setCrit({ ...crit, [k]: n }), setOverall(null))} aria-label={`${c?.label_en ?? k} level ${n}`} aria-pressed={crit[k] === n} className={cn("h-9 w-9 rounded-lg font-mono text-[13px] transition", crit[k] === n ? "bg-navy text-white" : "bg-light text-navy hover:bg-mist", item.mark && "cursor-default")}>
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="flex items-center justify-between rounded-2xl bg-ink-900 px-4 py-3 text-white">
              <span className="text-[13px] text-white/65">Overall NCLC</span>
              <span className="flex items-center gap-2">
                {!item.mark &&
                  [-0.5, 0.5].map((d) => (
                    <button key={d} disabled={final == null} onClick={() => setOverall(Math.min(12, Math.max(1, (final ?? 7) + d)))} className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[12px] hover:bg-white/20" aria-label={d > 0 ? "Raise overall" : "Lower overall"}>
                      {d > 0 ? "+" : "−"}0.5
                    </button>
                  ))}
                <span className="font-display text-2xl" data-testid="review-overall">
                  {final != null ? final.toFixed(1) : "—"}
                </span>
              </span>
            </div>
            <label className="block text-[13px] font-medium text-navy">
              Comments for the learner
              <textarea value={comments} onChange={(e) => setComments(e.target.value)} disabled={!!item.mark} rows={5} placeholder="Start with what works, then the one or two changes that would move them up a level." aria-label="comments" className="mt-1.5 w-full rounded-2xl border border-navy/10 p-3 text-[14px] font-normal leading-relaxed outline-none focus:border-teal" />
            </label>
            {err && <p className="text-[13px] text-maple">{err}</p>}
            {!item.mark ? (
              <button onClick={submit} disabled={final == null || busy} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-35" data-testid="submit-review-mark">
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Submit {item.skill} marks
              </button>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-[13px] text-emerald-800">
                <CheckCircle2 size={14} /> Marked
              </p>
            )}
          </section>
        </motion.div>
      )}
    </div>
  );
}
