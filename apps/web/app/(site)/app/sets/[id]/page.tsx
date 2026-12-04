"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ArrowLeft, Ghost, Home, Radar, RotateCcw } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { SetRunner } from "@/components/mcq/SetRunner";
import { SetResult } from "@/components/mcq/SetResult";
import type { McqSet } from "@/lib/types";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { featureForSetSkill } from "@/lib/billing/features";

export default function SetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { t } = useI18n();
  const router = useRouter();
  const [set, setSet] = useState<McqSet | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    data.getMcqSet(id).then((s) => {
      // an unfinished mock section runs inside the mock page
      if (s?.mock_id && !s.finished_at)
        return router.replace(`/app/mock/${s.mock_id}`);
      setSet(s);
    });
  }, [id, router]);

  function finished(s: McqSet) {
    if (s.result)
      data.track({
        name: "mcq_set_completed",
        props: { skill: s.skill, nclc: s.result.nclc, context: s.context },
      });
    if (s.ghost_of)
      return router.push(
        `/app/ghost/compare?kind=mcq&a=${s.ghost_of}&b=${s.id}`,
      );
    setSet(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function again() {
    if (!set) return;
    setBusy(true);
    const n = await data.startMcqSet({
      skill: set.skill,
      mode: set.mode,
      accent: set.accent,
      speed: set.speed,
      noise: set.noise,
      context: "practice",
    });
    router.push(`/app/sets/${n.id}`);
  }
  async function ghost() {
    if (!set) return;
    setBusy(true);
    const n = await data.startMcqSet({
      skill: set.skill,
      mode: set.mode,
      accent: set.accent,
      speed: set.speed,
      noise: set.noise,
      context: "practice",
      fixedItems: set.responses.map((r) => r.item_id),
      timeLimitSec: set.time_limit_sec,
      ghostOf: set.id,
    });
    router.push(`/app/sets/${n.id}`);
  }

  if (set === undefined)
    return <div className="h-[520px] animate-pulse rounded-[28px] bg-white" />;
  if (set === null)
    return (
      <div className="rounded-[24px] bg-white p-10 text-center text-navy">
        {t({ en: "This set doesn’t exist.", fr: "Cette série n’existe pas." })}{" "}
        <Link href="/app/train" className="text-teal hover:underline">
          {t({ en: "Back to Train", fr: "Retour à Pratique" })}
        </Link>
      </div>
    );

  const back = set.mock_id
    ? `/app/mock/${set.mock_id}`
    : set.context === "diagnostic"
      ? "/app/diagnostic"
      : set.skill === "listening"
        ? "/app/listen"
        : "/app/read";
  const btn =
    "inline-flex h-12 items-center gap-2 rounded-2xl px-5 text-[14.5px] font-semibold transition disabled:opacity-50";
  const feature = set.ghost_of
    ? "ghost"
    : set.mock_id
      ? "mock"
      : featureForSetSkill(set.skill as "listening" | "reading", set.context);
  return (
    <FeatureGate feature={feature}>
      <div className="space-y-4">
        <Link
          href={back}
          className="hidden items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy lg:inline-flex"
        >
          <ArrowLeft size={15} />{" "}
          {set.mock_id
            ? "Practice exam"
            : set.context === "diagnostic"
              ? "Level test"
              : set.skill === "listening"
                ? "Listening practice"
                : "Reading practice"}
        </Link>
        {set.ghost_of && !set.finished_at && (
          <div className="flex items-center gap-2 rounded-2xl bg-teal-400/12 px-4 py-2.5 text-[13.5px] text-[#4c3fd1]">
            <Ghost size={16} />{" "}
            {t({
              en: "Beat your score — same questions, same order. Beat your past self.",
              fr: "Battre votre score — mêmes questions, même ordre. Battez votre ancien vous.",
            })}
          </div>
        )}
        {!set.finished_at ? (
          <SetRunner
            initial={set}
            onFinished={finished}
            showEstimate={set.context !== "diagnostic"}
          />
        ) : (
          <SetResult
            set={set}
            title={
              set.context === "diagnostic"
                ? `Level test · ${set.skill === "listening" ? t({ en: "listening", fr: "écoute" }) : t({ en: "reading", fr: "lecture" })}`
                : undefined
            }
            actions={
              set.mock_id ? undefined : set.context === "diagnostic" ? (
                <Link
                  href="/app/diagnostic"
                  className={`${btn} bg-navy text-white hover:bg-navy-600`}
                >
                  <Radar size={16} />{" "}
                  {t({
                    en: "Back to the level test",
                    fr: "Retour au test de niveau",
                  })}
                </Link>
              ) : (
                <>
                  <button
                    onClick={again}
                    disabled={busy}
                    className={`${btn} bg-navy text-white hover:bg-navy-600`}
                  >
                    <RotateCcw size={16} />{" "}
                    {t({ en: "Another set", fr: "Une autre série" })}
                  </button>
                  <button
                    onClick={ghost}
                    disabled={busy}
                    className={`${btn} border border-teal-400/40 bg-white text-[#4c3fd1] hover:bg-teal-400/10`}
                  >
                    <Ghost size={16} />{" "}
                    {t({
                      en: "Beat your score this set",
                      fr: "Battre votre score sur cette série",
                    })}
                  </button>
                  <Link
                    href="/app"
                    className={`${btn} border border-navy/10 bg-white text-navy hover:border-navy/30`}
                  >
                    <Home size={16} /> {t({ en: "Home", fr: "Accueil" })}
                  </Link>
                </>
              )
            }
          />
        )}
      </div>
    </FeatureGate>
  );
}
