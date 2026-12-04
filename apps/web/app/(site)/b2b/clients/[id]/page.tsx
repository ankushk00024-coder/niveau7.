"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Check, Clock, FileDown, Info, PenLine, ShieldCheck, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate, formatMonth } from "@/lib/goals";
import { weakestSkill, type ClientSnapshot, type ShareScope } from "@/lib/b2b/cohort";
import { ActivityPill, Hidden, MiniMeter, ReadinessRing, SCOPE_LABEL } from "@/components/b2b/bits";
import { SKILL_NAME } from "@/components/trust/bits";
import { useOrg } from "@/components/b2b/B2BShell";
import { onBrand } from "@/lib/b2b/cohort";
import { cn } from "@/lib/cn";

const SCOPE_KEYS: (keyof ShareScope)[] = ["levels", "readiness", "activity", "samples"];
export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { org } = useOrg();
  const [c, setC] = useState<ClientSnapshot | null | undefined>(undefined);
  const load = () => data.getClient(decodeURIComponent(id)).then(setC);
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (c === undefined) return <div className="h-64 animate-pulse rounded-[24px] bg-white" />;
  if (c === null)
    return (
      <p className="text-slate-ink">
        {t({ en: "Client not found.", fr: "Client introuvable." })}{" "}
        <Link href="/b2b" className="text-teal">
          {t({ en: "Back", fr: "Retour" })}
        </Link>
      </p>
    );
  const w = weakestSkill(c.levels);
  const days = c.exam_date ? Math.ceil((new Date(c.exam_date).getTime() - Date.now()) / 864e5) : null;
  return (
    <div className="space-y-5">
      <Link href="/b2b" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "All clients", fr: "Tous les clients" })}
      </Link>
      <section className="rounded-[26px] border border-navy/[0.06] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[1.8rem] font-semibold tracking-tight text-navy">{c.name}</h1>
              {c.sample && <span className="rounded bg-navy/[0.06] px-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "sample client", fr: "client exemple" })}</span>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-[13.5px] text-slate-ink">
              <CalendarDays size={14} /> {c.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"} · {c.exam_date ? `${formatMonth(c.exam_date, locale)} (${days! >= 0 ? t({ en: `in ${days} days`, fr: `dans ${days} jours` }) : t({ en: "passed", fr: "passé" })})` : t({ en: "no date yet", fr: "pas encore de date" })} · {t({ en: "target", fr: "cible" })} NCLC {c.target}
            </p>
          </div>
          <Link href={`/b2b/clients/${encodeURIComponent(c.id)}/report`} className="inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-[14px] font-semibold" style={{ background: org.brand_color, color: onBrand(org.brand_color) }} data-testid="open-report">
            <FileDown size={16} /> {t({ en: "Progress report (PDF)", fr: "Rapport de progrès (PDF)" })}
          </Link>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">Seven Meter</h2>
            <MiniMeter c={c} tall />
            {w && (
              <p className="mt-3 text-[13px] text-navy">
                {t({ en: "Weakest link:", fr: "Maillon faible :" })} <b>{t(SKILL_NAME[w])}</b> — {t({ en: "that’s where the next hours pay off most.", fr: "c’est là que les prochaines heures rapportent le plus." })}
              </p>
            )}
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-2xl bg-light/60 p-4">
              <ReadinessRing value={c.readiness} size={72} />
              <div className="text-[13px] text-slate-ink">
                {c.readiness == null ? t({ en: "Readiness isn’t shared, or not all four skills are measured yet.", fr: "Préparation non partagée, ou les quatre compétences ne sont pas encore mesurées." }) : c.readiness >= 0.8 ? t({ en: "Ready to book: ≥ 80% chance of NCLC target in every skill.", fr: "Prêt à réserver : ≥ 80 % de chances d’atteindre la cible partout." }) : c.readiness >= 0.6 ? t({ en: "Close — one more focused block on the weakest skill.", fr: "Proche — encore un bloc ciblé sur le maillon faible." }) : t({ en: "Not yet — keep building before booking.", fr: "Pas encore — continuer avant de réserver." })}
              </div>
            </div>
            <div className="rounded-2xl bg-light/60 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-slate-ink">
                <Clock size={13} /> {t({ en: "Activity", fr: "Activité" })}
              </div>
              <ActivityPill c={c} />
              {c.last_active && <p className="mt-2 text-[12.5px] text-slate-ink">{t({ en: "Last practice", fr: "Dernière pratique" })}: {formatDate(c.last_active, locale)}</p>}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <PenLine size={16} /> {t({ en: "Writing samples", fr: "Extraits d’écrits" })}
          </h2>
          {!c.samples ? (
            <div className="mt-3">
              <Hidden label={t({ en: "samples not shared", fr: "extraits non partagés" })} />
            </div>
          ) : c.samples.length === 0 ? (
            <p className="mt-3 text-[13.5px] text-slate-ink">{t({ en: "No scored writing yet.", fr: "Pas encore d’écrit noté." })}</p>
          ) : (
            <div className="mt-3 space-y-2">
              {c.samples.map((s) => (
                <div key={s.id} className="rounded-2xl bg-light/60 p-3.5">
                  <div className="flex items-center justify-between text-[12px] text-slate-ink">
                    <span>{formatDate(s.at, locale)}</span>
                    <span className="font-mono font-semibold text-navy">NCLC {s.nclc.toFixed(1)}</span>
                  </div>
                  <p className="mt-1 font-display text-[1rem] leading-snug text-navy">{s.excerpt}</p>
                </div>
              ))}
            </div>
          )}
        </section>
        <ConsentPanel c={c} onChange={load} />
      </div>
    </div>
  );
}

function ConsentPanel({ c, onChange }: { c: ClientSnapshot; onChange: () => void }) {
  const { t } = useI18n();
  return (
    <section className="h-fit rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="client-scope">
      <h2 className="flex items-center gap-2 font-semibold text-navy">
        <ShieldCheck size={16} className="text-teal" /> {t({ en: `What ${c.name.split(" ")[0]} shares with you`, fr: `Ce que ${c.name.split(" ")[0]} partage avec vous` })}
      </h2>
      <ul className="mt-3 space-y-2">
        {SCOPE_KEYS.map((k) => (
          <li key={k} className="flex items-center justify-between gap-3 text-[13.5px]">
            <span className="text-navy">{t(SCOPE_LABEL[k])}</span>
            {c.sample ? (
              <button
                onClick={async () => {
                  await data.setSampleClientScope(c.id, { ...c.scope, [k]: !c.scope[k] });
                  onChange();
                }}
                className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", c.scope[k] ? "bg-mint/15 text-emerald-800" : "bg-navy/[0.06] text-slate-ink")}
                aria-label={`toggle ${k}`}
              >
                {c.scope[k] ? <Check size={11} /> : <X size={11} />} {c.scope[k] ? t({ en: "shared", fr: "partagé" }) : t({ en: "private", fr: "privé" })}
              </button>
            ) : (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", c.scope[k] ? "bg-mint/15 text-emerald-800" : "bg-navy/[0.06] text-slate-ink")}>
                {c.scope[k] ? <Check size={11} /> : <X size={11} />} {c.scope[k] ? t({ en: "shared", fr: "partagé" }) : t({ en: "private", fr: "privé" })}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-start gap-1.5 text-[12px] text-slate-ink">
        <Info size={13} className="mt-0.5 shrink-0" />
        {c.sample ? t({ en: "Preview: toggle a sample client’s consent to see how your view changes. Real clients set this themselves.", fr: "Aperçu : changez le consentement d’un client exemple pour voir l’effet. Les vrais clients le règlent eux-mêmes." }) : t({ en: "Only the client can change this, from their Me page.", fr: "Seul le client peut le modifier, depuis sa page Moi." })}
      </p>
    </section>
  );
}
