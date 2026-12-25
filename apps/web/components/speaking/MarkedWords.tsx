"use client";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { HeardWord } from "@/lib/speech/heard";

/** The learner's own words, the wrong ones red and crossed out (never colour alone; screen readers hear "wrong"). */
export function MarkedWords({ words, className }: { words: HeardWord[]; className?: string }) {
  const { t } = useI18n();
  // neighbours together, so a wrong phrase is one mark
  const runs: HeardWord[] = [];
  for (const w of words) {
    const last = runs[runs.length - 1];
    if (last && last.ok === w.ok) last.text += ` ${w.text}`;
    else runs.push({ ...w });
  }
  return (
    <p className={cn("break-words", className)} data-testid="marked-words">
      {runs.map((r, i) => (
        <span key={i}>
          {i > 0 && " "}
          {r.ok ? (
            r.text
          ) : (
            <del className="text-maple decoration-maple decoration-2">
              <span className="sr-only">{t({ en: "wrong: ", fr: "incorrect : " })}</span>
              {r.text}
            </del>
          )}
        </span>
      ))}
    </p>
  );
}
