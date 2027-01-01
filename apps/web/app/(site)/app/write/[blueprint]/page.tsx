"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Shuffle } from "lucide-react";
import { WritingEditor } from "@/components/writing/Editor";
import { data } from "@/lib/data";
import { pickFreshTopic } from "@/lib/core/topic-pick";
import { capForBeginner } from "@/lib/core/beginner";
import { THEME_LABEL } from "@/lib/writing/content";
import { useI18n } from "@/lib/i18n";
import type { ContentItem, TaskBlueprint } from "@/lib/types";

export default function WriteTaskPage({ params }: { params: Promise<{ blueprint: string }> }) {
  const { blueprint: blueprintId } = use(params);
  return (
    <Suspense>
      <WriteTask blueprintId={blueprintId} />
    </Suspense>
  );
}

function WriteTask({ blueprintId }: { blueprintId: string }) {
  const sp = useSearchParams();
  const missionId = sp.get("mission");
  const mockId = sp.get("mock");
  const ghostOf = sp.get("ghost");
  const fixedItem = sp.get("item");
  // a practice exam serves its tasks at the level the learner chose for that paper (A1 … C2)
  const mockLevel = mockId && sp.get("level") ? Number(sp.get("level")) : null;
  const { t } = useI18n();
  const [bp, setBp] = useState<TaskBlueprint | null | undefined>(undefined);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [level, setLevel] = useState<number | null>(null);
  // topics already written (newest first), then those shown and skipped on this visit: neither comes back while there are new ones
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    Promise.all([data.listBlueprints("writing"), data.listItems({ blueprintId, status: "live" }), data.getLearnerLevel(), data.getPracticeProfile().catch(() => null), data.listAttempts({ skill: "writing" }).catch(() => [])]).then(async ([bps, its, level, prof, attempts]) => {
      // beginner mode: only the short A1 prompts until "French from zero" is done
      if (prof?.beginner && !mockId) its = capForBeginner(its, (i) => i.level_target, prof.maxLevel);
      // short beginner prompts (their own word limits) are only for beginners and A1/A2 practice exams; everyone else
      // gets the exam-length task the practice list promises
      else if (!(mockLevel != null && mockLevel <= 4)) {
        const full = its.filter((i) => i.content.min_words == null);
        if (full.length) its = full;
      }
      setBp(bps.find((b) => b.id === blueprintId) ?? null);
      // Beat your score on an item that is no longer in the live list (e.g. the diagnostic prompt)
      if (fixedItem && !its.some((i) => i.id === fixedItem)) {
        const it = fixedItem === (await data.getDiagnosticItem()).id ? await data.getDiagnosticItem() : await data.getItem(fixedItem);
        if (it) its = [it, ...its];
      }
      setItems(its);
      const fixed = fixedItem ? its.findIndex((i) => i.id === fixedItem) : -1;
      // serve a prompt at the learner's level (no level hike) that they haven't written yet
      const written = [...attempts].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((a) => a.item_id);
      const target = mockLevel != null && Number.isFinite(mockLevel) ? mockLevel : level;
      setIdx(fixed >= 0 ? fixed : pickFreshTopic(its, target, written, { nearest: mockLevel != null }));
      setLevel(target);
      setDone(written);
    });
  }, [blueprintId, fixedItem, mockLevel]);

  if (bp === undefined) return <div className="h-[520px] animate-pulse rounded-[24px] bg-white" />;
  if (!bp || !items.length)
    return (
      <div className="rounded-[24px] border border-navy/[0.07] bg-white p-10 text-center">
        <p className="text-navy">{t({ en: "This task isn’t available right now.", fr: "Cette tâche n’est pas disponible pour le moment." })}</p>
        <Link href="/app/write" className="mt-4 inline-block text-[14px] font-medium text-teal hover:underline">
          {t({ en: "Back to tasks", fr: "Retour aux tâches" })}
        </Link>
      </div>
    );

  const item = items[idx % items.length];
  const another = () => {
    const seen = [item.id, ...done.filter((x) => x !== item.id)];
    setDone(seen);
    setIdx(pickFreshTopic(items, level, seen, { widen: true }));
  };
  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <Link href={mockId ? `/app/mock/${mockId}` : ghostOf ? "/app/ghost" : "/app/write"} className="hidden items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy lg:inline-flex">
          <ArrowLeft size={15} /> {mockId ? "Practice exam" : ghostOf ? "Beat your score" : "Writing feedback"}
        </Link>
        {mockId && <span className="rounded-full bg-ink-900 px-3 py-1 text-[11.5px] font-semibold text-gold">{t({ en: "Mock · writing section", fr: "Examen blanc · écrit" })}</span>}
        {ghostOf && <span className="rounded-full bg-teal-400/15 px-3 py-1 text-[11.5px] font-semibold text-[#6d5dfc]">{t({ en: "Beat your last score", fr: "Battez votre score" })}</span>}
        {items.length > 1 && !mockId && !ghostOf && (
          <button onClick={another} className="inline-flex items-center gap-1.5 rounded-full border border-navy/10 bg-white px-3 py-1.5 text-[12.5px] font-medium text-navy transition hover:border-navy/30">
            <Shuffle size={13} /> {t({ en: "Another prompt", fr: "Autre sujet" })}
          </button>
        )}
      </div>
      <WritingEditor
        key={item.id}
        blueprint={bp}
        item={item}
        context="practice"
        missionId={missionId}
        mockId={mockId}
        ghostOf={ghostOf}
        headerExtra={<span className="text-[11px] text-white/60">{t(THEME_LABEL[item.theme] ?? { en: item.theme, fr: item.theme })}</span>}
      />
    </div>
  );
}
