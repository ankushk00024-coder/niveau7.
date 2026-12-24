"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { GuidedPlayer } from "@/components/guided/GuidedPlayer";
import { GUIDED_LESSONS, playableLesson } from "@/lib/guided/lessons";
import { useI18n } from "@/lib/i18n";

export default function GuidedLessonPage() {
  const { t } = useI18n();
  const id = String(useParams<{ lesson: string }>().lesson ?? "");
  const lesson = playableLesson(id);
  const planned = GUIDED_LESSONS.some((l) => l.id === id);
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-white px-4 pt-[max(env(safe-area-inset-top),8px)] sm:px-6">
      {lesson ? (
        <GuidedPlayer key={lesson.id} lesson={lesson} />
      ) : (
        <div className="mx-auto mt-24 max-w-sm text-center" data-testid="guided-unavailable">
          <h1 className="text-[1.4rem] font-bold text-navy">{planned ? t({ en: "This lesson isn’t ready yet", fr: "Cette leçon n’est pas encore prête" }) : t({ en: "Lesson not found", fr: "Leçon introuvable" })}</h1>
          <Link href="/app/speak/guided" className="mt-5 inline-flex h-12 items-center rounded-2xl bg-navy px-6 font-bold text-white">
            {t({ en: "Back to lessons", fr: "Retour aux leçons" })}
          </Link>
        </div>
      )}
    </div>
  );
}
