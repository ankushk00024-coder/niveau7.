"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { UNITS } from "@/lib/course/content";
import { SpeakButtons } from "@/components/course/Exercises";
import { UNIT_BG } from "@/components/course/CoursePath";
import { useEffect, useState } from "react";
import { LimitScreen } from "@/components/billing/FeatureGate";
import { useBilling } from "@/lib/billing/useBilling";
import { guideNeedsPlan } from "@/lib/course/access";
import type { CourseProgress } from "@/lib/course/engine";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export default function GuidePage() {
  const { t } = useI18n();
  const n = Number(useParams<{ unit: string }>().unit);
  const u = UNITS.find((x) => x.n === n);
  const { billing, error } = useBilling();
  const [p, setP] = useState<CourseProgress | null>(null);
  useEffect(() => {
    data.getCourseProgress().then(setP).catch(() => setP({ done: {}, checkpoint: null }));
  }, []);
  if (!u)
    return (
      <p className="text-center text-slate-ink">
        <Link href="/app/basics" className="font-bold text-navy underline">
          {t({ en: "Back to the course", fr: "Retour au cours" })}
        </Link>
      </p>
    );
  if (guideNeedsPlan(p ?? { done: {}, checkpoint: null }, u, !!billing?.has_access)) {
    if (!p || (!billing && !error)) return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-[28px] bg-white" aria-busy="true" />;
    return <LimitScreen kind={billing ? "course" : "error"} />;
  }
  const phrases = u.lessons.flatMap((l) => (l.kind ? [] : l.items)).slice(0, 12);
  return (
    <div className="mx-auto max-w-2xl space-y-5" data-testid="guidebook">
      <Link href="/app/basics" className="hidden items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy lg:inline-flex">
        <ArrowLeft size={15} /> {t({ en: "French from zero", fr: "Le français depuis zéro" })}
      </Link>
      <header className={cn("rounded-[24px] p-5 text-white sm:p-6", UNIT_BG[u.color])}>
        <div className="text-[13px] font-bold text-white">{t({ en: `Unit ${u.n} guidebook`, fr: `Guide de l’unité ${u.n}` })}</div>
        <h1 className="text-[1.6rem] font-bold leading-tight">{u.title}</h1>
        <p className="mt-1 text-[15px] text-white/90">{u.goal}</p>
      </header>
      {u.guide.map((g) => (
        <section key={g.h} className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h2 className="text-[17px] font-bold text-navy">{g.h}</h2>
          <p className="mt-2 text-[15.5px] leading-relaxed text-slate-ink">{g.p}</p>
          {g.table && (
            <dl className="mt-4 divide-y divide-mist rounded-2xl border border-mist">
              {g.table.map(([a, b]) => (
                <div key={a} className="grid grid-cols-[minmax(90px,auto)_1fr] gap-3 px-4 py-2.5">
                  <dt className="font-bold text-navy" lang="fr">
                    {a}
                  </dt>
                  <dd className="text-[15px] text-slate-ink">{b}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
      {phrases.length > 0 && (
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h2 className="text-[17px] font-bold text-navy">{t({ en: "Key words — tap to hear", fr: "Mots clés — touchez pour écouter" })}</h2>
          <ul className="mt-3 divide-y divide-mist">
            {phrases.map((it) => (
              <li key={it.fr} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="block text-[17px] font-bold text-navy" lang="fr">
                    {it.emoji ? `${it.emoji} ` : ""}
                    {it.fr}
                  </span>
                  <span className="text-[14px] text-slate-ink">{it.en}</span>
                </span>
                <SpeakButtons text={it.audio ?? it.fr} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link href="/app/basics" className="flex h-12 items-center justify-center rounded-full bg-navy font-bold text-white">
        {t({ en: "Back to the lessons", fr: "Retour aux leçons" })}
      </Link>
    </div>
  );
}
