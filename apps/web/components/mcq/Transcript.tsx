"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { GlossEntry, Stimulus } from "@/lib/types";
import { cn } from "@/lib/cn";

type Piece = { text: string; gloss?: GlossEntry; evidence?: boolean };

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Splits text into plain / glossary-term / evidence pieces (evidence wins over glossary). */
function splitText(text: string, glossary: GlossEntry[], evidence: string[]): Piece[] {
  const marks: { start: number; end: number; gloss?: GlossEntry; evidence?: boolean }[] = [];
  for (const ev of evidence) {
    const i = ev ? text.indexOf(ev) : -1;
    if (i >= 0) marks.push({ start: i, end: i + ev.length, evidence: true });
  }
  for (const g of glossary) {
    // match the term (or its main word) case-insensitively, first occurrence
    const variants = [g.term, g.term.replace(/^(un|une|le|la|les|l’|des)\s*/i, "")].filter((v) => v.length > 2);
    for (const v of variants) {
      const m = new RegExp(escapeRe(v), "i").exec(text);
      if (m) {
        const start = m.index;
        const end = start + m[0].length;
        if (!marks.some((x) => start < x.end && end > x.start)) marks.push({ start, end, gloss: g });
        break;
      }
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const out: Piece[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start < pos) continue;
    if (m.start > pos) out.push({ text: text.slice(pos, m.start) });
    out.push({ text: text.slice(m.start, m.end), gloss: m.gloss, evidence: m.evidence });
    pos = m.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

export function Transcript({ stimulus, evidence = [], dark = false, className, showSpeakers = true }: { stimulus: Stimulus; evidence?: string[]; dark?: boolean; className?: string; showSpeakers?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<GlossEntry | null>(null);
  const blocks = useMemo(() => {
    if (stimulus.lines && showSpeakers) return stimulus.lines.map((l) => ({ speaker: l.speaker, pieces: splitText(l.text, stimulus.glossary, evidence) }));
    return stimulus.text.split(/\n\n+/).map((p) => ({ speaker: null as string | null, pieces: splitText(p, stimulus.glossary, evidence) }));
  }, [stimulus, evidence, showSpeakers]);

  return (
    <div className={cn("relative", className)}>
      <div className="space-y-3">
        {blocks.map((b, i) => (
          <p key={i} className={cn("whitespace-pre-line text-[15px] leading-[1.75]", dark ? "text-white/85" : "text-navy/90")}>
            {b.speaker && <span className={cn("mr-2 text-[11.5px] font-semibold uppercase tracking-wider", dark ? "text-aqua" : "text-teal")}>{b.speaker}</span>}
            {b.pieces.map((p, j) =>
              p.gloss ? (
                <button
                  key={j}
                  type="button"
                  onClick={() => setOpen(open?.term === p.gloss!.term ? null : p.gloss!)}
                  className={cn("rounded-[4px] border-b-2 border-dotted px-0.5 transition", dark ? "border-aqua/70 hover:bg-aqua/15" : "border-teal/60 hover:bg-teal/10", open?.term === p.gloss.term && (dark ? "bg-aqua/20" : "bg-teal/15"))}
                  aria-label={`${p.text}: ${p.gloss.en}`}
                >
                  {p.text}
                </button>
              ) : p.evidence ? (
                <mark key={j} className={cn("rounded-[4px] px-0.5", dark ? "bg-gold/25 text-white" : "bg-gold/35 text-navy")}>
                  {p.text}
                </mark>
              ) : (
                <span key={j}>{p.text}</span>
              ),
            )}
          </p>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            className={cn("sticky bottom-2 mt-4 flex items-start gap-3 rounded-2xl p-4 shadow-xl ring-1", dark ? "bg-ink-800 ring-white/15" : "bg-white ring-navy/10")}
            role="dialog"
            aria-label={open.term}
          >
            <div className="min-w-0 flex-1">
              <div className={cn("font-semibold", dark ? "text-white" : "text-navy")}>{open.term}</div>
              <div className={cn("mt-0.5 text-[13.5px]", dark ? "text-white/70" : "text-slate-ink")}>
                <span className="font-medium">EN</span> {open.en}
              </div>
              <div className={cn("mt-0.5 text-[13.5px] italic", dark ? "text-white/60" : "text-slate-ink")}>{open.fr}</div>
            </div>
            <button onClick={() => setOpen(null)} aria-label={t({ en: "Close", fr: "Fermer" })} className={dark ? "text-white/60 hover:text-white" : "text-slate-ink hover:text-navy"}>
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
