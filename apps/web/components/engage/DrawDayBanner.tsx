"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BedDouble, Vote, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import type { DrawDayEvent } from "@/lib/types";

/** Home banner shown after staff add a French-category draw (eligible Express Entry learners only). */
export function DrawDayBanner() {
  const { t, locale } = useI18n();
  const [ev, setEv] = useState<DrawDayEvent | null>(null);
  const tracked = useRef(false);
  useEffect(() => {
    data.getDrawDayEvent().then((e) => {
      setEv(e);
      if (e && !tracked.current) {
        tracked.current = true;
        data.track({ name: "draw_day_viewed", props: { cutoff: e.draw.crs_cutoff } });
      }
    });
  }, []);

  return (
    <AnimatePresence>
      {ev && (
        <motion.section initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, height: 0 }} className="grain relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-[#2a1a05] via-ink-900 to-ink-900 p-5 text-white ring-1 ring-gold/30 sm:p-6" data-testid="draw-day-banner">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold/30 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-start gap-4">
            <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-gold to-maple">
              <Vote size={22} />
              <motion.span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-gold ring-2 ring-ink-900" animate={{ scale: [1, 1.6, 1], opacity: [1, 0.4, 1] }} transition={{ duration: 1.6, repeat: Infinity }} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">{t({ en: "Draw day", fr: "Jour de tirage" })}</div>
              <h3 className="mt-1 text-[1.25rem] font-semibold leading-snug">
                {t({ en: `French-language draw: ${ev.draw.invitations.toLocaleString("en-CA")} invitations, cut-off ${ev.draw.crs_cutoff}.`, fr: `Tirage francophone : ${ev.draw.invitations.toLocaleString("fr-CA")} invitations, seuil ${ev.draw.crs_cutoff}.` })}
              </h3>
              <p className="mt-1 text-[13.5px] text-white/65">
                {ev.my_crs != null
                  ? ev.projected_crs != null && ev.projected_crs > ev.my_crs
                    ? t({ en: `Your CRS today: ${ev.my_crs}. With NCLC 7 in all four skills, about ${ev.projected_crs}.`, fr: `Votre SCG aujourd’hui : ${ev.my_crs}. Avec NCLC 7 dans les quatre compétences, environ ${ev.projected_crs}.` })
                    : t({ en: `Your CRS today: ${ev.my_crs}.`, fr: `Votre SCG aujourd’hui : ${ev.my_crs}.` })
                  : t({ en: "Add your current CRS on the CRS panel to see where you stand.", fr: "Ajoutez votre SCG actuel dans le panneau SCG pour vous situer." })}{" "}
                {formatDate(ev.draw.draw_date, locale, { month: "long", day: "numeric" })} · {t({ en: "informational, not advice", fr: "à titre indicatif" })}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Link href={`/app/draw/${ev.id}`} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-4 text-[14px] font-semibold text-ink-900">
                  {t({ en: "Draw-day challenge · 15 min", fr: "Défi du tirage · 15 min" })} <ArrowRight size={15} />
                </Link>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12px] text-white/75">
                  <BedDouble size={13} className="text-aqua" /> {t({ en: "+1 bonus rest day this week", fr: "+1 jour de repos bonus cette semaine" })}
                </span>
              </div>
            </div>
            <button
              onClick={async () => {
                await data.dismissDrawDay(ev.id);
                setEv(null);
              }}
              className="text-white/45 hover:text-white"
              aria-label={t({ en: "Dismiss", fr: "Fermer" })}
            >
              <X size={18} />
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
