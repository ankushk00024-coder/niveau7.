"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, Info, Loader2, Wrench } from "lucide-react";
import { Kpi, PageHead } from "@/components/admin/bits";
import { data } from "@/lib/data";
import { COACH_L1, glossaryKeys, L1_NAME, RTL, TERM_EN, type CoachL1, type TermKey } from "@/lib/coach/glossaries";
import { PHONEME_LABEL } from "@/lib/shadow/phonemes";
import type { GlossaryReview, PhonemeKey } from "@/lib/types";
import { cn } from "@/lib/cn";

const STATUS: Record<GlossaryReview["status"], string> = { draft: "bg-gold/25 text-[#7a5300]", approved: "bg-mint/20 text-emerald-800", needs_fix: "bg-maple/10 text-maple" };

export default function L1AdminPage() {
  const [l1, setL1] = useState<CoachL1>("pa");
  const [reviews, setReviews] = useState<GlossaryReview[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const entries = useMemo(() => glossaryKeys(), []);

  useEffect(() => {
    data.listGlossaryReviews().then(setReviews);
  }, []);

  const byKey = useMemo(() => new Map((reviews ?? []).map((r) => [`${r.l1}:${r.key}`, r])), [reviews]);
  const rows = entries.filter((e) => e.l1 === l1);
  const stats = (code: CoachL1) => {
    const rs = (reviews ?? []).filter((r) => r.l1 === code);
    return { approved: rs.filter((r) => r.status === "approved").length, fix: rs.filter((r) => r.status === "needs_fix").length, total: rs.length };
  };
  const all = (reviews ?? []).length;
  const approvedAll = (reviews ?? []).filter((r) => r.status === "approved").length;

  async function review(key: string, status: GlossaryReview["status"]) {
    setBusy(key + status);
    const r = await data.reviewGlossary(l1, key, status, notes[key]);
    setReviews((xs) => (xs ?? []).map((x) => (x.l1 === r.l1 && x.key === r.key ? r : x)));
    setBusy(null);
  }

  return (
    <div>
      <PageHead title="L1 Coach" sub="Per-language glossaries the Coach uses for grammar terms and pronunciation tips. Every entry ships as a draft until a native reviewer approves it." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Languages" value={COACH_L1.length} i={0} />
        <Kpi label="Entries" value={all || "—"} hint="14 terms + 5 sound tips each" tone="teal" i={1} />
        <Kpi label="Approved" value={reviews ? `${approvedAll}/${all}` : "—"} tone="mint" i={2} />
        <Kpi label="LLM quality eval" value="not run" hint="needs the Model Gateway (M9)" tone="gold" i={3} />
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist">
        {COACH_L1.map((c) => {
          const s = stats(c);
          return (
            <button key={c} role="tab" aria-selected={l1 === c} onClick={() => setL1(c)} className={cn("relative overflow-hidden rounded-xl border px-3.5 py-2 text-left transition", l1 === c ? "border-navy bg-navy text-white" : "border-navy/[0.08] bg-white text-navy hover:border-navy/25")}>
              <span className="block text-[14px] font-medium">{L1_NAME[c]}</span>
              <span className={cn("block font-mono text-[10.5px]", l1 === c ? "text-white/60" : "text-slate-ink")}>
                {c} · {s.approved}/{s.total || 19}
              </span>
              {s.total > 0 && <span className="absolute bottom-0 left-0 h-0.5 bg-mint" style={{ width: `${(s.approved / s.total) * 100}%` }} />}
            </button>
          );
        })}
      </div>

      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-light px-4 py-3 text-[12.5px] text-slate-ink">
        <Info size={14} className="mt-0.5 shrink-0" /> Hand-written drafts. Learners see a “draft · native review pending” badge until an entry is approved here. The automated fluency/accuracy eval per L1 runs once the Model Gateway exists — nothing is scored yet.
      </p>

      <div className="overflow-hidden rounded-[22px] border border-navy/[0.06] bg-white" data-testid="l1-table">
        {!reviews ? (
          <div className="h-64 animate-pulse bg-light" />
        ) : (
          rows.map((e, i) => {
            const key = `${e.kind}:${e.key}`;
            const r = byKey.get(`${l1}:${key}`);
            const label = e.kind === "term" ? TERM_EN[e.key as TermKey].en : `Sound tip · ${PHONEME_LABEL[e.key as PhonemeKey].en}`;
            return (
              <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }} className="grid gap-3 border-b border-navy/[0.05] px-5 py-3.5 last:border-0 md:grid-cols-[180px_1fr_auto] md:items-center">
                <div>
                  <div className="text-[13px] font-semibold text-navy">{label}</div>
                  <div className="font-mono text-[10.5px] text-slate-ink">{key}</div>
                </div>
                <div>
                  <p dir={RTL.includes(l1) ? "rtl" : "ltr"} lang={l1} className="text-[14.5px] leading-relaxed text-navy">
                    {e.text}
                  </p>
                  <input value={notes[key] ?? r?.note ?? ""} onChange={(ev) => setNotes({ ...notes, [key]: ev.target.value })} placeholder="Reviewer note (optional)" aria-label={`note ${key}`} className="mt-1.5 h-8 w-full rounded-lg border border-navy/[0.08] px-2.5 text-[12px] outline-none focus:border-teal" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold", STATUS[r?.status ?? "draft"])}>{(r?.status ?? "draft").replace("_", " ")}</span>
                  <button onClick={() => review(key, "approved")} disabled={busy != null} aria-label={`approve ${key}`} className="grid h-8 w-8 place-items-center rounded-lg bg-mint/15 text-emerald-800 transition hover:bg-mint/30">
                    {busy === key + "approved" ? <Loader2 size={13} className="animate-spin" /> : <Check size={14} />}
                  </button>
                  <button onClick={() => review(key, "needs_fix")} disabled={busy != null} aria-label={`needs fix ${key}`} className="grid h-8 w-8 place-items-center rounded-lg bg-maple/10 text-maple transition hover:bg-maple/20">
                    {busy === key + "needs_fix" ? <Loader2 size={13} className="animate-spin" /> : <Wrench size={13} />}
                  </button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
      {reviews && rows.some((e) => byKey.get(`${l1}:${e.kind}:${e.key}`)?.reviewer) && <p className="mt-2 text-[11.5px] text-slate-ink">Reviews are stored with reviewer name and time.</p>}
    </div>
  );
}
