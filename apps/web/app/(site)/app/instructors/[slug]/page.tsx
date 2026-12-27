"use client";

/** Instructor profile (learner). The page only loads it; ProfileView draws it. */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { InstructorProfile } from "@/lib/instructors/shared";
import { ProfileView } from "@/components/instructors/ProfileView";

export default function InstructorProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t } = useI18n();
  const [p, setP] = useState<InstructorProfile | null | undefined>(undefined);
  const load = () => data.instructorGet(slug).then(setP).catch(() => setP(null));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (p === undefined)
    return (
      <div className="grid gap-4 md:grid-cols-12" aria-busy="true">
        <div className="h-[440px] animate-pulse rounded-[32px] bg-white md:col-span-5" />
        <div className="h-[440px] animate-pulse rounded-[32px] bg-white md:col-span-7" />
      </div>
    );
  if (p === null)
    return (
      <div className="mx-auto max-w-xl rounded-[32px] bg-white p-8 text-center">
        <GraduationCap className="mx-auto text-slate-ink" size={32} aria-hidden />
        <p className="mt-3 text-[17px] font-bold">{t({ en: "This profile isn’t available.", fr: "Ce profil n’est pas disponible." })}</p>
        <Link href="/app/instructors" className="mt-4 inline-flex h-11 items-center rounded-full bg-ink-900 px-5 text-[14.5px] font-bold text-white">
          {t({ en: "See all instructors", fr: "Voir tous les professeurs" })}
        </Link>
      </div>
    );

  return <ProfileView p={p} reload={() => void load()} />;
}
