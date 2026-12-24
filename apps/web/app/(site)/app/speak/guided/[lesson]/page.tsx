"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GuidedPlayer } from "@/components/guided/GuidedPlayer";
import { data } from "@/lib/data";
import { currentLesson, findLesson, isOpen } from "@/lib/guided/lessons";
import { useI18n } from "@/lib/i18n";

export default function GuidedLessonPage() {
  const { t } = useI18n();
  const id = String(useParams<{ lesson: string }>().lesson ?? "");
  const lesson = findLesson(id);
  // read once: finishing the lesson must not change what is on screen
  const [done, setDone] = useState<string[] | null>(null);
  useEffect(() => {
    setDone(null);
    data.getGuidedDone().then(setDone).catch(() => setDone([]));
  }, [id]);
  const go = done && currentLesson(done);
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-light pt-[max(env(safe-area-inset-top),8px)]">
      {lesson && !done ? null : lesson && isOpen(id, done!) ? (
        <GuidedPlayer key={lesson.id} lesson={lesson} />
      ) : (
        <div className="mx-auto mt-24 max-w-sm px-4 text-center" data-testid="guided-unavailable">
          <h1 className="text-[1.5rem] font-bold text-navy">{lesson ? t({ en: "This lesson isn’t open yet", fr: "Cette leçon n’est pas encore ouverte" }) : t({ en: "Lesson not found", fr: "Leçon introuvable" })}</h1>
          {lesson && <p className="mt-2 text-[16px] text-slate-ink">{t({ en: "Lessons open one by one. Finish the one before it first.", fr: "Les leçons s’ouvrent une par une. Terminez d’abord la précédente." })}</p>}
          <Link href={lesson && go ? `/app/speak/guided/${go.id}` : "/app/speak/guided"} className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-navy px-6 py-3 font-bold text-white">
            {lesson && go ? t({ en: `Go to “${go.title.en}”`, fr: `Aller à « ${go.title.fr} »` }) : t({ en: "Back to lessons", fr: "Retour aux leçons" })}
          </Link>
        </div>
      )}
    </div>
  );
}
