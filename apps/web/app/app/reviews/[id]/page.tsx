"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, Bot, Check, ChevronDown, Clock, GraduationCap, Loader2, MessageSquareQuote, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { CRIT_LABEL } from "@/components/writing/ResultView";
import { EXAM_NAME, REVIEW_STATUS_STYLE, reviewStatusLabel, SKILL_HUE, SKILL_ICON, SKILL_NAME } from "@/components/trust/bits";
import type { HumanReview, ReviewItem } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function ReviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const [r, setR] = useState<HumanReview | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    data.getHumanReview(id).then(setR);
  }, [id]);

  if (r === undefined) return <div className="h-64 animate-pulse rounded-[24px] bg-white" />;
  if (r === null)
    return (
      <p className="text-slate-ink">
        {t({ en: "Review not found.", fr: "Correction introuvable." })}{" "}
        <Link href="/app/reviews" className="text-teal">
          {t({ en: "Back", fr: "Retour" })}
        </Link>
      </p>
    );

  const steps = [
    { k: "booked", label: t({ en: "Booked", fr: "Réservée" }), at: r.created_at, done: true },
    { k: "assigned", label: t({ en: "Examiner assigned", fr: "Examinateur assigné" }), at: r.assigned_at, done: !!r.assigned_at },
    { k: "done", label: t({ en: "Marked", fr: "Corrigée" }), at: r.done_at, done: r.status === "done" },
  ];
  const canCancel = r.status !== "done" && r.status !== "cancelled" && !r.items.some((x) => x.mark);

  return (
    <div className="space-y-5">
      <Link href="/app/reviews" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Examiner reviews", fr: "Corrections d’examinateur" })}
      </Link>
      <section className="rounded-[26px] border border-navy/[0.06] bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{EXAM_NAME[r.exam]} · Practice exam</div>
            <h1 className="mt-1 text-[1.6rem] font-semibold tracking-tight text-navy">{t({ en: "Human examiner review", fr: "Correction par un examinateur" })}</h1>
          </div>
          <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", REVIEW_STATUS_STYLE[r.status])} data-testid="review-status">
            {reviewStatusLabel(r.status, t)}
          </span>
        </div>
        {r.status !== "cancelled" && (
          <ol className="mt-6 grid grid-cols-3 gap-2">
            {steps.map((s, i) => (
              <li key={s.k} className="relative">
                <div className="flex items-center gap-2">
                  <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: i * 0.12 }} className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold", s.done ? "bg-mint text-white" : "bg-light text-slate-ink")}>
                    {s.done ? <Check size={14} strokeWidth={3} /> : i + 1}
                  </motion.span>
                  {i < 2 && <span className="h-0.5 flex-1 overflow-hidden rounded bg-light"><motion.span className="block h-full bg-mint" initial={{ width: 0 }} animate={{ width: steps[i + 1].done ? "100%" : "0%" }} transition={{ delay: 0.3 + i * 0.2, duration: 0.6 }} /></span>}
                </div>
                <div className="mt-2 text-[12.5px] font-medium text-navy">{s.label}</div>
                <div className="text-[11.5px] text-slate-ink">{s.at ? formatDate(s.at, locale, { month: "short", day: "numeric" }) : s.k === "done" ? t({ en: `due ${formatDate(r.due_at, locale, { month: "short", day: "numeric" })}`, fr: `prévu le ${formatDate(r.due_at, locale, { month: "short", day: "numeric" })}` }) : "—"}</div>
              </li>
            ))}
          </ol>
        )}
        {r.consent_gold && <p className="mt-4 text-[12.5px] text-slate-ink">{t({ en: "With your consent, these answers join our gold set (anonymised) once marked.", fr: "Avec votre accord, ces réponses rejoignent notre jeu de référence (anonymisé) une fois corrigées." })}</p>}
        {canCancel && (
          <button
            onClick={async () => {
              setBusy(true);
              setR(await data.cancelHumanReview(r.id));
              setBusy(false);
            }}
            disabled={busy}
            className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-slate-ink hover:text-maple"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <X size={13} />} {t({ en: "Cancel (full refund)", fr: "Annuler (remboursement complet)" })}
          </button>
        )}
      </section>

      {r.status !== "cancelled" && r.items.map((it, i) => <ItemCompare key={it.attempt_id} it={it} i={i} />)}
    </div>
  );
}

function ItemCompare({ it, i }: { it: ReviewItem; i: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const Icon = SKILL_ICON[it.skill];
  const diff = it.mark ? Math.round((it.mark.overall - it.ai_overall) * 10) / 10 : null;
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.1 }} className="rounded-[26px] border border-navy/[0.06] bg-white p-5 sm:p-7" data-testid="review-item">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-lg font-semibold text-navy">
          <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: SKILL_HUE[it.skill] }}>
            <Icon size={17} />
          </span>
          {t(SKILL_NAME[it.skill])}
        </h2>
        {diff != null && (
          <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", Math.abs(diff) <= 1 ? "bg-mint/15 text-emerald-800" : "bg-gold/20 text-[#7a5300]")} data-testid="agreement">
            {Math.abs(diff) < 0.5 ? t({ en: "Same level", fr: "Même niveau" }) : Math.abs(diff) <= 1 ? t({ en: "Within one level", fr: "À un niveau près" }) : t({ en: `${Math.abs(diff).toFixed(1)} levels apart`, fr: `${Math.abs(diff).toFixed(1)} niveaux d’écart` })}
          </span>
        )}
      </div>
      <button onClick={() => setOpen(!open)} className="mt-3 inline-flex items-center gap-1 text-[13px] text-slate-ink hover:text-navy">
        <ChevronDown size={14} className={cn("transition", open && "rotate-180")} /> {open ? t({ en: "Hide your answer", fr: "Masquer votre réponse" }) : t({ en: "Show your answer", fr: "Voir votre réponse" })}
      </button>
      {open && (
        <div className="mt-2 rounded-2xl bg-light/60 p-4">
          <p className="text-[12.5px] font-medium text-slate-ink">{it.prompt}</p>
          <p className="mt-2 whitespace-pre-wrap font-display text-[1.02rem] leading-relaxed text-navy">{it.text}</p>
        </div>
      )}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Column icon={Bot} title={t({ en: "AI score (preview)", fr: "Score IA (aperçu)" })} overall={it.ai_overall} criteria={Object.fromEntries(it.ai_criteria.map((c) => [c.key, c.nclc]))} tone="navy" />
        {it.mark ? (
          <Column icon={GraduationCap} title={t({ en: "Certified examiner", fr: "Examinateur certifié" })} overall={it.mark.overall} criteria={it.mark.criteria} tone="teal" comments={it.mark.comments} />
        ) : (
          <div className="grid place-items-center rounded-2xl border-2 border-dashed border-navy/10 p-6 text-center text-[13.5px] text-slate-ink">
            <div>
              <Clock className="mx-auto text-teal" />
              <p className="mt-2">{t({ en: "Waiting for the examiner’s marks.", fr: "En attente de la correction." })}</p>
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}

function Column({ icon: Icon, title, overall, criteria, tone, comments }: { icon: typeof Bot; title: string; overall: number; criteria: Record<string, number>; tone: "navy" | "teal"; comments?: string }) {
  const { t } = useI18n();
  const bar = tone === "navy" ? "#14213d" : "#2a6f97";
  return (
    <div className={cn("rounded-2xl p-4", tone === "navy" ? "bg-navy/[0.03]" : "bg-teal/[0.06]")} data-testid={`col-${tone}`}>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-navy">
          <Icon size={14} /> {title}
        </span>
        <span className="font-display text-[1.9rem] leading-none text-navy">{overall.toFixed(1)}</span>
      </div>
      <div className="mt-3 space-y-2">
        {Object.entries(criteria).map(([k, v], i) => (
          <div key={k} className="flex items-center gap-2 text-[12.5px]">
            <span className="w-24 shrink-0 text-slate-ink">{CRIT_LABEL[k] ? t(CRIT_LABEL[k]) : k}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-white">
              <motion.span className="block h-full rounded-full" style={{ background: bar }} initial={{ width: 0 }} animate={{ width: `${(v / 12) * 100}%` }} transition={{ delay: 0.2 + i * 0.06 }} />
            </span>
            <span className="w-7 text-right font-mono text-navy">{v}</span>
          </div>
        ))}
      </div>
      {comments && (
        <p className="mt-3 flex gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] leading-relaxed text-navy" data-testid="examiner-comments">
          <MessageSquareQuote size={15} className="mt-0.5 shrink-0 text-teal" /> {comments}
        </p>
      )}
    </div>
  );
}
