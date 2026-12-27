"use client";

/** "Reviews and results": one row of cards to swipe, or move with the arrows on each side. */
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { InstructorProfile } from "@/lib/instructors/shared";
import { Stars } from "./bits";

export function ReviewsRail({ p, onRate }: { p: InstructorProfile; onRate?: () => void }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const rail = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const look = useCallback(() => {
    const e = rail.current;
    if (e) setEdge({ start: e.scrollLeft < 4, end: e.scrollLeft + e.clientWidth > e.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    look();
    const e = rail.current;
    if (!e) return;
    const o = new ResizeObserver(look);
    o.observe(e);
    return () => o.disconnect();
  }, [look, p]);
  const move = (dir: 1 | -1) => {
    const e = rail.current;
    const card = e?.firstElementChild as HTMLElement | null;
    if (e && card) e.scrollBy({ left: dir * (card.offsetWidth + 12), behavior: reduce ? "auto" : "smooth" });
  };
  // results and reviews take turns, so the first thing seen is always one of each
  const cards: React.ReactNode[] = [];
  for (let i = 0; i < Math.max(p.results.length, p.review_list.length); i++) {
    const r = p.review_list[i];
    const x = p.results[i];
    if (r)
      cards.push(
        <li key={`r${i}`} className="flex w-[78%] shrink-0 snap-start flex-col rounded-[22px] bg-light p-5 sm:w-[calc((100%-12px)/2)] xl:p-4 xl:w-[calc((100%-24px)/3)]">
          <Stars value={r.rating} size={15} />
          {r.body && <p className="mt-3 text-[15px] leading-snug">{r.body}</p>}
          <p className="mt-auto pt-4 text-[14px] font-bold">{r.me ? t({ en: "You", fr: "Vous" }) : r.name}</p>
        </li>,
      );
    if (x)
      cards.push(
        <li key={`x${i}`} className="flex w-[78%] shrink-0 snap-start flex-col rounded-[22px] bg-[#dce6f5] p-5 sm:w-[calc((100%-12px)/2)] xl:p-4 xl:w-[calc((100%-24px)/3)]">
          <p className="text-[23px] font-bold leading-[1.12] text-ink-900">{x.label}</p>
          {x.detail && <p className="mt-auto pt-4 text-[14px] leading-snug">{x.detail}</p>}
        </li>,
      );
  }
  p.shared_reviews?.forEach((r, i) =>
    cards.push(
      <li key={`s${i}`} className="flex w-[78%] shrink-0 snap-start flex-col rounded-[22px] bg-light p-5 sm:w-[calc((100%-12px)/2)] xl:p-4 xl:w-[calc((100%-24px)/3)]" data-testid="shared-review">
        <p className="text-[15px] leading-snug">{r.body}</p>
        <p className="mt-auto pt-4 text-[14px] font-bold">{r.name}</p>
        <p className="text-[13px] text-slate-ink">{t({ en: "Shared by the instructor", fr: "Partagé par le professeur" })}</p>
      </li>,
    ),
  );
  const arrow = "absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-navy transition hover:bg-light disabled:pointer-events-none disabled:opacity-25 sm:grid";
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-[32px] bg-white p-6 sm:p-8" data-testid="reviews-rail">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[26px] font-bold leading-tight sm:text-[30px]">{t({ en: "Reviews and results", fr: "Avis et résultats" })}</h2>
        {onRate && (
          <button type="button" onClick={onRate} className="text-[15px] font-bold text-navy-600 underline-offset-4 hover:underline">
            {t({ en: "Rate your sessions", fr: "Noter vos séances" })}
          </button>
        )}
      </div>
      {cards.length === 0 ? (
        <p className="mt-4 max-w-md text-[16px] leading-relaxed text-slate-ink">{t({ en: "No reviews yet. Only learners who had a live session can write one.", fr: "Pas encore d’avis. Seuls les apprenants ayant eu une séance peuvent en écrire un." })}</p>
      ) : (
        <div className="relative mt-5 flex-1">
          <ul ref={rail} onScroll={look} tabIndex={0} aria-label={t({ en: "Reviews and results", fr: "Avis et résultats" })} className="-mx-6 flex h-full min-h-[190px] snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 [scrollbar-width:none] sm:mx-5 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            {cards}
          </ul>
          <button type="button" onClick={() => move(-1)} disabled={edge.start} aria-label={t({ en: "Previous", fr: "Précédent" })} className={cn(arrow, "-left-[26px]")}>
            <ChevronLeft size={26} />
          </button>
          <button type="button" onClick={() => move(1)} disabled={edge.end} aria-label={t({ en: "Next", fr: "Suivant" })} className={cn(arrow, "-right-[26px]")} data-testid="rail-next">
            <ChevronRight size={26} />
          </button>
        </div>
      )}
    </section>
  );
}
