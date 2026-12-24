"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Sprout } from "lucide-react";
import { ALL_LESSONS, LESSON_COUNT } from "@/lib/course/content";
import { courseComplete, type CourseProgress } from "@/lib/course/engine";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/**
 * "Start from zero", first in the laptop sidebar. The only coloured row in the menu (one thing stands out, everything else stays
 * quiet), with the learner's progress. Becomes an ordinary row once the course is finished.
 */
export function StartZeroLink({ path }: { path: string }) {
  const { t } = useI18n();
  const [p, setP] = useState<CourseProgress | null>(null);
  const on = path.startsWith("/app/basics");
  // read once, then again each time a lesson page is left
  const inLesson = /^\/app\/basics\/[^/]+/.test(path);
  const was = useRef(true);
  useEffect(() => {
    if (was.current && !inLesson) data.getCourseProgress().then(setP).catch(() => {});
    was.current = inLesson;
  }, [inLesson]);
  const done = p ? ALL_LESSONS.filter((l) => p.done[l.id]).length : 0;
  const complete = !!p && courseComplete(p);

  if (complete)
    return (
      <Link href="/app/basics" aria-current={on ? "page" : undefined} data-testid="sidebar-zero" className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition", on ? "bg-navy/[0.07] text-navy" : "text-navy/70 hover:bg-navy/[0.04] hover:text-navy")}>
        <Sprout size={18} /> {t({ en: "French from zero", fr: "Le français depuis zéro" })}
      </Link>
    );

  return (
    <Link
      href="/app/basics"
      aria-current={on ? "page" : undefined}
      data-testid="sidebar-zero"
      className={cn("!mb-2 flex items-center gap-3 rounded-2xl p-2 transition", on ? "bg-[#1d6b47] text-white" : "bg-[#e6f3ec] text-[#14532f] hover:bg-[#d8ecdf]")}
    >
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", on ? "bg-white/20 text-white" : "bg-[#1d6b47] text-white")}>
        <Sprout size={19} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-tight">{t({ en: "Start from zero", fr: "Partir de zéro" })}</span>
        <span className={cn("mt-0.5 block text-[12.5px] font-medium leading-tight", on ? "text-white/90" : "text-[#14532f]/85")}>
          {done === 0 ? t({ en: "Your first French words", fr: "Vos premiers mots" }) : t({ en: `${done} of ${LESSON_COUNT} lessons`, fr: `${done} leçons sur ${LESSON_COUNT}` })}
        </span>
        {done > 0 && (
          <span className={cn("mt-1 block h-1 overflow-hidden rounded-full", on ? "bg-white/25" : "bg-[#1d6b47]/15")} aria-hidden>
            <span className={cn("block h-full rounded-full", on ? "bg-white" : "bg-[#1d6b47]")} style={{ width: `${(done / LESSON_COUNT) * 100}%` }} />
          </span>
        )}
      </span>
    </Link>
  );
}
