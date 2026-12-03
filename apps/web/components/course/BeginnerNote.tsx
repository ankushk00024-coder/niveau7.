"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sprout } from "lucide-react";
import type { PracticeProfile } from "@/lib/core/beginner";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";

/** Loads the learner's practice profile once (beginner mode or normal). */
export function usePracticeProfile() {
  const [p, setP] = useState<PracticeProfile | null>(null);
  useEffect(() => {
    data.getPracticeProfile().then(setP).catch(() => setP(null));
  }, []);
  return p;
}

/** Small note on practice pages while beginner mode is on. */
export function BeginnerNote({ profile, what }: { profile: PracticeProfile | null; what: "questions" | "writing" | "speaking" }) {
  const { t } = useI18n();
  if (!profile?.beginner) return null;
  const body =
    what === "questions"
      ? t({ en: `Beginner mode: ${profile.setSize} easy questions at a time, with very basic French.`, fr: `Mode débutant : ${profile.setSize} questions faciles à la fois, en français très simple.` })
      : what === "writing"
        ? t({ en: "Beginner mode: short tasks of a few simple sentences.", fr: "Mode débutant : de petites tâches de quelques phrases simples." })
        : t({ en: "Beginner mode: very simple questions about you, and a calm examiner.", fr: "Mode débutant : des questions très simples sur vous et un examinateur calme." });
  return (
    <div className="flex items-start gap-3 rounded-[20px] border-2 border-[#1d6b47]/25 bg-[#eef8f2] p-4 text-[14.5px] text-navy" data-testid="beginner-note">
      <Sprout size={20} className="mt-0.5 shrink-0 text-[#1d6b47]" aria-hidden />
      <p>
        <span className="font-bold">{body}</span>{" "}
        {t({ en: "It gets harder once you finish French from zero.", fr: "Ça devient plus difficile une fois le cours depuis zéro terminé." })}{" "}
        <Link href="/app/basics" className="font-bold text-[#1d6b47] underline underline-offset-4">
          {t({ en: "Continue the course", fr: "Continuer le cours" })}
        </Link>
      </p>
    </div>
  );
}
