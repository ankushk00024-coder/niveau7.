"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, CalendarDays, Gauge, Target, UserPlus, Users } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cohortSummary, activityStatus, weakestSkill, type ClientSnapshot } from "@/lib/b2b/cohort";
import { ActivityPill, MiniMeter, ReadinessRing } from "@/components/b2b/bits";
import { useOrg } from "@/components/b2b/B2BShell";
import { SKILL_NAME } from "@/components/trust/bits";
import { onBrand } from "@/lib/b2b/cohort";
import { cn } from "@/lib/cn";

type Filter = "all" | "attention" | "ready";

export default function CohortPage() {
  const { t } = useI18n();
  const { org } = useOrg();
  const [list, setList] = useState<ClientSnapshot[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => {
    data.listClients().then(setList);
  }, []);

  const s = list ? cohortSummary(list) : null;
  const needs = (c: ClientSnapshot) => activityStatus(c.last_active) === "inactive" || (c.readiness != null && c.readiness < 0.6 && c.exam_date != null && new Date(c.exam_date).getTime() - Date.now() < 28 * 864e5);
  const shown = (list ?? []).filter((c) => (filter === "all" ? true : filter === "ready" ? (c.readiness ?? 0) >= 0.8 : needs(c)));
  const fg = onBrand(org.brand_color);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Your clients", fr: "Vos clients" })}</h1>
          <p className="text-slate-ink">{t({ en: "Seven Meter, readiness and activity — only what each client shares with you.", fr: "Septomètre, préparation et activité — uniquement ce que chaque client partage avec vous." })}</p>
        </div>
        <Link href="/b2b/settings" className="inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-[14px] font-semibold" style={{ background: org.brand_color, color: fg }}>
          <UserPlus size={16} /> {t({ en: "Invite a client", fr: "Inviter un client" })}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { icon: Users, label: t({ en: "Clients", fr: "Clients" }), value: s ? String(s.n) : "—" },
          { icon: Gauge, label: t({ en: "Average readiness", fr: "Préparation moyenne" }), value: s?.avg_readiness != null ? `${Math.round(s.avg_readiness * 100)}%` : "—" },
          { icon: Target, label: t({ en: "Ready to book", fr: "Prêts à réserver" }), value: s ? `${s.ready}` : "—", hint: s ? t({ en: `${s.close} close · ${s.not_yet} not yet`, fr: `${s.close} proches · ${s.not_yet} pas encore` }) : "" },
          { icon: AlertTriangle, label: t({ en: "Need attention", fr: "À surveiller" }), value: s ? `${s.needs_attention}` : "—", hint: t({ en: "inactive, or exam < 4 weeks & not ready", fr: "inactifs, ou examen < 4 sem. et pas prêts" }) },
        ].map((k, i) => (
          <motion.div key={k.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-2xl border border-navy/[0.06] bg-white p-4">
            <div className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-slate-ink">
              <k.icon size={13} /> {k.label}
            </div>
            <div className="mt-1.5 font-mono text-[1.7rem] font-semibold text-navy">{k.value}</div>
            {k.hint && <div className="text-[11.5px] text-slate-ink">{k.hint}</div>}
          </motion.div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-grid grid-cols-3 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy/[0.06]" role="tablist">
          {(
            [
              ["all", t({ en: "All", fr: "Tous" })],
              ["attention", t({ en: "Need attention", fr: "À surveiller" })],
              ["ready", t({ en: "Ready", fr: "Prêts" })],
            ] as [Filter, string][]
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={cn("rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition", filter === k ? "bg-navy text-white" : "text-slate-ink")}>
              {l}
            </button>
          ))}
        </div>
        {list?.some((c) => c.sample) && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-[11.5px] font-semibold text-[#7a5300]">{t({ en: "Preview: includes sample clients", fr: "Aperçu : inclut des clients exemples" })}</span>}
      </div>

      {!list && <div className="h-64 animate-pulse rounded-[24px] bg-white" />}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="clients">
        <AnimatePresence>
          {shown.map((c, i) => {
            const days = c.exam_date ? Math.ceil((new Date(c.exam_date).getTime() - Date.now()) / 864e5) : null;
            const w = weakestSkill(c.levels);
            return (
              <motion.div key={c.id} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ y: -3 }}>
                <Link href={`/b2b/clients/${encodeURIComponent(c.id)}`} className="block h-full rounded-[22px] border border-navy/[0.06] bg-white p-4 transition hover:border-navy/20 hover:shadow-[0_18px_40px_-26px_rgba(20,33,61,0.4)]" data-testid="client-card">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-navy">{c.name}</span>
                        {c.sample ? <span className="rounded bg-navy/[0.06] px-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "sample", fr: "exemple" })}</span> : <span className="rounded bg-mint/15 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">{t({ en: "joined", fr: "inscrit" })}</span>}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-ink">
                        <CalendarDays size={12} /> {c.exam === "TEF_CANADA" ? "TEF" : "TCF"} · {days != null ? (days >= 0 ? t({ en: `exam in ${days} d`, fr: `examen dans ${days} j` }) : t({ en: "exam passed", fr: "examen passé" })) : t({ en: "no date", fr: "pas de date" })} · NCLC {c.target}
                      </div>
                    </div>
                    <ReadinessRing value={c.readiness} />
                  </div>
                  <div className="mt-3">
                    <MiniMeter c={c} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <ActivityPill c={c} />
                    {w && (
                      <span className="text-[11.5px] text-slate-ink">
                        {t({ en: "weakest:", fr: "maillon faible :" })} <b className="text-navy">{t(SKILL_NAME[w])}</b>
                      </span>
                    )}
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      {list && shown.length === 0 && <p className="rounded-2xl bg-white px-5 py-8 text-center text-[14px] text-slate-ink">{t({ en: "Nobody here right now.", fr: "Personne ici pour le moment." })}</p>}
      <p className="flex items-center gap-1.5 text-[12px] text-slate-ink">
        <ArrowRight size={12} /> {t({ en: "Clients control what you see. A greyed field means they chose not to share it.", fr: "Les clients contrôlent ce que vous voyez. Un champ grisé signifie qu’ils ont choisi de ne pas le partager." })}
      </p>
    </div>
  );
}
