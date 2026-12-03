"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Volume2 } from "lucide-react";
import type { VocabWord } from "@/lib/vocab/content";
import type { WordStatus } from "@/lib/vocab/engine";
import { useI18n } from "@/lib/i18n";
import { primeSpeech, sayFr } from "@/components/course/sound";
import { cn } from "@/lib/cn";

/** le = blue, la = red: the article in colour, the way French picture dictionaries teach gender. */
export function Article({ w }: { w: VocabWord }) {
  const m = w.fr.match(/^(le |la |les |l’|l')/i);
  if (!m) return <span>{w.fr}</span>;
  const art = m[1];
  const tone = w.gender === "f" ? "text-[#b3121b]" : w.gender === "m" ? "text-[#1f4e9e]" : "text-slate-ink";
  return (
    <span>
      <span className={tone}>{art}</span>
      {w.fr.slice(art.length)}
    </span>
  );
}

const DOT: Record<WordStatus, string> = { new: "bg-mist", learning: "bg-gold", due: "bg-maple-400", strong: "bg-[#2b7a0b]" };

/**
 * A picture card: tap to hear it and turn it over (English + an example). Big picture, the word with its article in
 * colour, like a child's picture dictionary.
 */
export function WordCard({ w, status, size = "md" }: { w: VocabWord; status?: WordStatus; size?: "md" | "lg" }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const label = t({ en: `${w.fr}: ${w.en}. Tap to hear it.`, fr: `${w.fr} : ${w.en}. Touchez pour l’entendre.` });
  return (
    <button
      type="button"
      onClick={() => {
        primeSpeech();
        sayFr(w.fr).catch(() => {});
        setFlipped((f) => !f);
      }}
      aria-label={label}
      aria-pressed={flipped}
      data-testid="word-card"
      className={cn(
        "group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[26px] border-2 border-b-[5px] border-mist bg-white text-center transition active:translate-y-[2px] active:border-b-2",
        size === "lg" ? "min-h-[230px] p-6" : "min-h-[168px] p-4",
      )}
    >
      {status && <span className={cn("absolute right-3 top-3 h-2.5 w-2.5 rounded-full", DOT[status])} aria-hidden />}
      <AnimatePresence mode="wait" initial={false}>
        {!flipped ? (
          <motion.span key="front" className="flex flex-col items-center" initial={reduce ? false : { rotateY: -90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} exit={reduce ? undefined : { rotateY: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
            <motion.span className={cn("leading-none", size === "lg" ? "text-[88px]" : "text-[58px]")} whileHover={reduce ? undefined : { scale: 1.12, rotate: [0, -6, 6, 0] }} transition={{ duration: 0.4 }} aria-hidden>
              {w.emoji}
            </motion.span>
            <span className={cn("mt-3 font-bold text-navy", size === "lg" ? "text-[1.9rem]" : "text-[1.15rem]")} lang="fr">
              <Article w={w} />
            </span>
          </motion.span>
        ) : (
          <motion.span key="back" className="flex flex-col items-center px-1" initial={reduce ? false : { rotateY: -90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} exit={reduce ? undefined : { rotateY: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
            <span className={cn("font-bold text-navy", size === "lg" ? "text-[1.6rem]" : "text-[1.05rem]")}>{w.en}</span>
            <span className={cn("mt-2 text-slate-ink", size === "lg" ? "text-[16px]" : "text-[13px] leading-snug")} lang="fr">
              {w.ex.fr}
            </span>
            {size === "lg" && <span className="mt-1 text-[14px] italic text-slate-ink">{w.ex.en}</span>}
          </motion.span>
        )}
      </AnimatePresence>
      <Volume2 size={16} className="absolute bottom-3 right-3 text-slate-ink/60 transition group-hover:text-navy" aria-hidden />
    </button>
  );
}
