"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, use, useEffect, useState } from "react";
import { ArrowLeft, BedDouble, Check, Loader2, Play, Timer, TrendingUp, Vote } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate, SKILL_LABEL } from "@/lib/goals";
import { Disclaimer } from "@/components/ui/Disclaimer";
import type { DrawDayEvent, LevelEstimate } from "@/lib/types";

export default function DrawPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <Draw id={id} />
    </Suspense>
  );
}

function Draw({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const missionParam = useSearchParams().get("mission");
  const [ev, setEv] = useState<DrawDayEvent | null | undefined>(undefined);
  const [est, setEst] = useState<LevelEstimate[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    Promise.all([data.getDrawEvent(id), data.getLevelEstimates()]).then(([e, l]) => {
      setEv(e);
      setEst(l);
    });
  }, [id]);

  if (ev === undefined) return <div className="h-[480px] animate-pulse rounded-[28px] bg-white" />;
  if (!ev)
    return (
      <div className="rounded-[24px] bg-white p-10 text-center text-navy">
        {t({ en: "This draw-day event has ended.", fr: "Cet événement est terminé." })}{" "}
        <Link href="/app" className="text-teal hover:underline">
          {t({ en: "Home", fr: "Accueil" })}
        </Link>
      </div>
    );

  // the challenge trains whichever of listening / reading is further from 7
  const l = est.find((e) => e.skill === "listening")?.nclc_mean ?? 0;
  const r = est.find((e) => e.skill === "reading")?.nclc_mean ?? 0;
  const skill = l <= r ? "listening" : "reading";

  async function start() {
    setBusy(true);
    const e = ev!.mission_id ? ev! : await data.acceptDrawChallenge(ev!.id);
    const set = await data.startMcqSet({ skill, mode: "exam", accent: "mix", speed: 1, noise: false, context: "practice", size: 8, timeLimitSec: 15 * 60, missionId: missionParam ?? e.mission_id });
    router.push(`/app/sets/${set.id}`);
  }

  const gap = ev.my_crs != null ? ev.draw.crs_cutoff - ev.my_crs : null;
  return (
    <div className="space-y-5">
      <Link href="/app" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Home", fr: "Accueil" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-gradient-to-br from-[#2a1a05] via-ink-900 to-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/30 blur-3xl" aria-hidden />
        <div className="relative">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">
            <Vote size={14} /> {t({ en: "Draw day", fr: "Jour de tirage" })} · {formatDate(ev.draw.draw_date, locale)}
          </div>
          <h1 className="mt-3 text-[2.2rem] font-semibold leading-[1.05] tracking-[-0.03em]">
            {t({ en: "What today’s French draw means for you.", fr: "Ce que le tirage francophone signifie pour vous." })}
          </h1>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { k: t({ en: "Cut-off", fr: "Seuil" }), v: String(ev.draw.crs_cutoff) },
              { k: t({ en: "Your CRS today", fr: "Votre SCG actuel" }), v: ev.my_crs != null ? String(ev.my_crs) : "—" },
              { k: t({ en: "With NCLC 7 × 4", fr: "Avec NCLC 7 × 4" }), v: ev.projected_crs != null ? String(ev.projected_crs) : "—" },
            ].map((x, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.1 }} className="rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
                <div className="text-[12px] text-white/55">{x.k}</div>
                <div className="font-display text-4xl leading-tight">{x.v}</div>
              </motion.div>
            ))}
          </div>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-white/65">
            {gap == null
              ? t({ en: "Add your current CRS in the CRS Impact Panel to compare yourself with the cut-off.", fr: "Ajoutez votre SCG dans le panneau d’impact pour vous comparer au seuil." })
              : gap <= 0
                ? t({ en: "You’re at or above this cut-off with your current score. Cut-offs move from draw to draw, so keep your French results valid.", fr: "Vous êtes au-dessus de ce seuil avec votre score actuel. Les seuils varient d’un tirage à l’autre : gardez vos résultats de français valides." })
                : ev.projected_crs != null && ev.projected_crs >= ev.draw.crs_cutoff
                  ? t({ en: `You’re ${gap} points below — and NCLC 7 in all four skills would take you past this cut-off.`, fr: `Il vous manque ${gap} points — et NCLC 7 dans les quatre compétences vous ferait dépasser ce seuil.` })
                  : t({ en: `You’re ${gap} points below this one. French at NCLC 7 still adds points — every skill counts.`, fr: `Il vous manque ${gap} points pour celui-ci. Le français au NCLC 7 ajoute quand même des points.` })}
          </p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="rounded-[24px] border border-navy/[0.06] bg-white p-6">
          <div className="flex items-center gap-2 font-semibold text-navy">
            <Timer size={17} className="text-maple" /> {t({ en: "Your 15-minute draw-day challenge", fr: "Votre défi de 15 minutes" })}
          </div>
          <p className="mt-2 text-[14px] text-slate-ink">
            {t({ en: `8 timed questions in ${SKILL_LABEL[skill].en.toLowerCase()}, the receptive skill further from 7 for you. It counts as today’s mission.`, fr: `8 questions chronométrées en ${SKILL_LABEL[skill].fr.toLowerCase()}, la compétence de réception la plus éloignée du 7 pour vous. Elle compte comme mission du jour.` })}
          </p>
          <button onClick={start} disabled={busy} className="ring-conic mt-5 inline-flex h-14 items-center gap-2 rounded-2xl bg-ink-900 px-6 text-[16px] font-semibold text-white disabled:opacity-60">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={17} className="fill-current" />} {t({ en: "Start the challenge", fr: "Commencer le défi" })}
          </button>
        </div>
        <div className="space-y-3 rounded-[24px] border border-aqua/30 bg-gradient-to-br from-aqua/10 to-white p-6">
          <div className="flex items-center gap-2 font-semibold text-navy">
            <BedDouble size={17} className="text-teal" /> {t({ en: "Fresh-start boost", fr: "Coup de pouce" })}
          </div>
          <p className="text-[13.5px] text-slate-ink">{t({ en: "Starting the challenge adds one bonus rest day to this week — your streak gets extra room.", fr: "Commencer le défi ajoute un jour de repos bonus cette semaine — votre série a plus de marge." })}</p>
          {ev.boost_week && (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-3 py-1 text-[12px] font-semibold text-emerald-700">
              <Check size={13} /> {t({ en: "Bonus rest day added", fr: "Jour de repos ajouté" })}
            </span>
          )}
          <Link href="/app/tools/crs" className="flex items-center gap-1.5 text-[13px] font-medium text-teal">
            <TrendingUp size={14} /> {t({ en: "Open the CRS Impact Panel", fr: "Ouvrir le panneau SCG" })}
          </Link>
        </div>
      </section>
      <Disclaimer />
    </div>
  );
}
