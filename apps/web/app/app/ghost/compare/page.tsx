"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, Ghost, Loader2, Trophy, TrendingDown, TrendingUp } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n, type Bi } from "@/lib/i18n";
import type { Attempt, McqSet } from "@/lib/types";
import { cn } from "@/lib/cn";

type Metric = { label: Bi; a: number; b: number; unit?: string; better: "higher" | "lower"; digits?: number };

export default function GhostComparePage() {
  return (
    <Suspense>
      <Compare />
    </Suspense>
  );
}

function wpmOf(a: Attempt) {
  return a.duration_ms > 0 ? Math.round(a.word_count / (a.duration_ms / 60000)) : 0;
}

function metricsFor(kind: string, A: Attempt | McqSet, B: Attempt | McqSet): Metric[] {
  if (kind === "mcq") {
    const a = (A as McqSet).result!;
    const b = (B as McqSet).result!;
    const m: Metric[] = [
      { label: { en: "Level (NCLC)", fr: "Niveau (NCLC)" }, a: a.nclc, b: b.nclc, better: "higher", digits: 1 },
      { label: { en: "Correct answers", fr: "Bonnes réponses" }, a: a.correct, b: b.correct, unit: `/${b.total}`, better: "higher" },
      { label: { en: "Seconds per question", fr: "Secondes par question" }, a: Math.round(a.avg_ms / 1000), b: Math.round(b.avg_ms / 1000), unit: "s", better: "lower" },
    ];
    if (a.wpm != null && b.wpm != null) m.push({ label: { en: "Reading speed", fr: "Vitesse de lecture" }, a: a.wpm, b: b.wpm, unit: " wpm", better: "higher" });
    return m;
  }
  const a = A as Attempt;
  const b = B as Attempt;
  const ra = (a.result ?? a.speaking_result)!;
  const rb = (b.result ?? b.speaking_result)!;
  const base: Metric[] = [
    { label: { en: "Score (NCLC)", fr: "Score (NCLC)" }, a: ra.overall, b: rb.overall, better: "higher", digits: 1 },
    { label: { en: "Errors found", fr: "Erreurs relevées" }, a: ra.errors.length, b: rb.errors.length, better: "lower" },
  ];
  if (kind === "writing" && a.result && b.result)
    return [
      ...base,
      { label: { en: "Words per minute", fr: "Mots par minute" }, a: wpmOf(a), b: wpmOf(b), better: "higher" },
      { label: { en: "Words written", fr: "Mots écrits" }, a: a.word_count, b: b.word_count, better: "higher" },
      { label: { en: "Connectors used", fr: "Connecteurs utilisés" }, a: a.result.signals.connectors.length, b: b.result.signals.connectors.length, better: "higher" },
    ];
  if (a.speaking_result && b.speaking_result) {
    const sa = a.speaking_result.signals;
    const sb = b.speaking_result.signals;
    return [
      ...base,
      { label: { en: "Speech rate", fr: "Débit" }, a: Math.round(sa.speech_rate_wpm), b: Math.round(sb.speech_rate_wpm), unit: " wpm", better: "higher" },
      { label: { en: "Filled pauses (euh…)", fr: "Pauses remplies (euh…)" }, a: sa.filled_pauses, b: sb.filled_pauses, better: "lower" },
      { label: { en: "Words spoken", fr: "Mots prononcés" }, a: a.word_count, b: b.word_count, better: "higher" },
    ];
  }
  return base;
}

function Compare() {
  const { t } = useI18n();
  const sp = useSearchParams();
  const kind = sp.get("kind") ?? "writing";
  const aId = sp.get("a") ?? "";
  const bId = sp.get("b") ?? "";
  const [A, setA] = useState<Attempt | McqSet | null>(null);
  const [B, setB] = useState<Attempt | McqSet | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let stop = false;
    async function tick() {
      const get = (id: string) => (kind === "mcq" ? data.getMcqSet(id) : data.getAttempt(id));
      const [a, b] = await Promise.all([get(aId), get(bId)]);
      if (stop) return;
      if (!a || !b) return setMissing(true);
      setA(a);
      setB(b);
      const ready = kind === "mcq" ? !!(b as McqSet).result : (b as Attempt).status === "scored";
      if (!ready) setTimeout(tick, 1200);
    }
    void tick();
    return () => {
      stop = true;
    };
  }, [kind, aId, bId]);

  if (missing)
    return (
      <div className="rounded-[24px] bg-white p-10 text-center text-navy">
        {t({ en: "We couldn’t find one of these runs.", fr: "Une de ces courses est introuvable." })}{" "}
        <Link href="/app/ghost" className="text-teal hover:underline">
          Beat your score
        </Link>
      </div>
    );
  const ready = A && B && (kind === "mcq" ? !!(B as McqSet).result && !!(A as McqSet).result : (B as Attempt).status === "scored" && (A as Attempt).status === "scored");
  if (!ready)
    return (
      <div className="grid h-[420px] place-items-center rounded-[28px] bg-ink-900 text-white">
        <div className="text-center">
          <motion.div animate={{ x: [-40, 40, -40] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}>
            <Ghost size={40} className="mx-auto text-[#c4b5fd]" />
          </motion.div>
          <p className="mt-4 flex items-center gap-2 text-[15px] text-white/70">
            <Loader2 size={16} className="animate-spin" /> {t({ en: "Scoring your run…", fr: "Notation de votre course…" })}
          </p>
        </div>
      </div>
    );

  const metrics = metricsFor(kind, A!, B!);
  const wins = metrics.filter((m) => (m.better === "higher" ? m.b > m.a : m.b < m.a)).length;
  const textA = kind !== "mcq" ? (A as Attempt).response_text : null;
  const textB = kind !== "mcq" ? (B as Attempt).response_text : null;
  const rewriteB = kind === "writing" ? (B as Attempt).result?.feedback.rewrite_text : null;

  return (
    <div className="space-y-5">
      <Link href="/app/ghost" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Beat your score
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#9b8cff]/35 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-mint/20 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-6">
          <motion.div initial={{ scale: 0.4, rotate: -30, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 11 }} className={cn("grid h-20 w-20 place-items-center rounded-3xl", wins > metrics.length / 2 ? "bg-gold text-ink-900" : "bg-white/10 text-[#c4b5fd]")}>
            {wins > metrics.length / 2 ? <Trophy size={36} /> : <Ghost size={36} />}
          </motion.div>
          <div>
            <h1 className="text-[2.1rem] font-semibold leading-tight tracking-[-0.03em]">
              {wins > metrics.length / 2 ? t({ en: "You beat your last score.", fr: "Vous avez battu votre score." }) : wins > 0 ? t({ en: "Neck and neck.", fr: "Au coude à coude." }) : t({ en: "Your last score wins this time.", fr: "Votre ancien score gagne cette fois." })}
            </h1>
            <p className="mt-1 text-[15px] text-white/65">{t({ en: `Better on ${wins} of ${metrics.length} metrics.`, fr: `Meilleur sur ${wins} indicateurs sur ${metrics.length}.` })}</p>
          </div>
        </div>
      </section>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-4 text-[12px] text-slate-ink">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9b8cff]/60" /> {t({ en: "Ghost (then)", fr: "Fantôme (avant)" })}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal" /> {t({ en: "You (now)", fr: "Vous (maintenant)" })}
          </span>
        </div>
        <div className="space-y-5">
          {metrics.map((m, i) => {
            const max = Math.max(m.a, m.b, 1) * 1.1;
            const d = m.b - m.a;
            const good = m.better === "higher" ? d > 0 : d < 0;
            const same = Math.abs(d) < 1e-9;
            const f = (x: number) => (m.digits ? x.toFixed(m.digits) : String(x));
            return (
              <div key={i}>
                <div className="mb-1.5 flex items-center justify-between text-[13.5px]">
                  <span className="font-medium text-navy">{t(m.label)}</span>
                  <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold", same ? "bg-navy/[0.05] text-slate-ink" : good ? "bg-mint/15 text-emerald-700" : "bg-maple/10 text-maple")}>
                    {same ? "=" : d > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {same ? "" : `${d > 0 ? "+" : ""}${f(d)}${m.unit ?? ""}`}
                  </span>
                </div>
                {[
                  { v: m.a, cls: "bg-[#9b8cff]/45", delay: 0 },
                  { v: m.b, cls: "bg-gradient-to-r from-teal to-aqua", delay: 0.15 },
                ].map((bar, j) => (
                  <div key={j} className="mt-1 flex items-center gap-2">
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-navy/[0.05]">
                      <motion.div className={cn("h-full rounded-full", bar.cls)} initial={{ width: 0 }} animate={{ width: `${(bar.v / max) * 100}%` }} transition={{ delay: 0.2 + i * 0.12 + bar.delay, duration: 1.1, ease: [0.16, 1, 0.3, 1] }} />
                    </div>
                    <span className="w-16 text-right font-mono text-[12px] text-navy">
                      {f(bar.v)}
                      {m.unit && !m.unit.startsWith("/") ? m.unit : m.unit ?? ""}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {textA && textB && (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[24px] border border-[#9b8cff]/25 bg-[#9b8cff]/[0.05] p-5">
            <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#6d5dfc]">{t({ en: "Then", fr: "Avant" })}</div>
            <p className="whitespace-pre-line text-[14px] leading-relaxed text-navy/85">{textA}</p>
          </div>
          <div className="rounded-[24px] border border-teal/25 bg-teal/[0.04] p-5">
            <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-teal">{t({ en: "Now", fr: "Maintenant" })}</div>
            <p className="whitespace-pre-line text-[14px] leading-relaxed text-navy/85">{textB}</p>
          </div>
          {rewriteB && (
            <div className="rounded-[24px] border border-gold/30 bg-gold/[0.07] p-5 lg:col-span-2">
              <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#9a6b00]">{t({ en: "Minimal rewrite of your new text", fr: "Réécriture minimale de votre nouveau texte" })}</div>
              <p className="whitespace-pre-line text-[14px] leading-relaxed text-navy/85">{rewriteB}</p>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <Link href={kind === "mcq" ? `/app/sets/${bId}` : `/app/attempts/${bId}`} className="inline-flex h-12 items-center rounded-2xl bg-navy px-5 text-[14.5px] font-semibold text-white">
          {t({ en: "Full feedback on this run", fr: "Correction complète de cette course" })}
        </Link>
        <Link href="/app/ghost" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-navy/10 bg-white px-5 text-[14.5px] font-semibold text-navy">
          <Ghost size={16} /> {t({ en: "Race something else", fr: "Rejouer autre chose" })}
        </Link>
      </div>
    </div>
  );
}
