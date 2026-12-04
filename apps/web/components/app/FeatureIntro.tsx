"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ChevronDown, Info, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { introFor } from "@/lib/features/intro";
import { read, write } from "@/lib/data/store";

const KEY = "n7.intro.seen";

/**
 * "How it works" at the top of a feature: open the first time, then a small button that opens it again.
 * Never shown inside lessons or question sets (the shell only renders it on the feature's main page).
 */
export function FeatureIntro({ path }: { path: string }) {
  const { t } = useI18n();
  const intro = introFor(path);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const seen = read<string[]>(KEY) ?? [];
    setOpen(!seen.includes(path));
    setReady(true);
  }, [path]);
  if (!intro || !ready) return null;

  const close = () => {
    const seen = read<string[]>(KEY) ?? [];
    if (!seen.includes(path)) write(KEY, [...seen, path]);
    setOpen(false);
  };

  return (
    <div className="mb-5" data-testid="feature-intro">
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.section
            key="open"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="relative rounded-[22px] border border-navy/[0.08] bg-white p-4 pr-12 sm:p-5 sm:pr-14"
            aria-label={t({ en: "How it works", fr: "Comment ça marche" })}
          >
            <button type="button" onClick={close} className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full text-slate-ink hover:bg-light hover:text-navy" aria-label={t({ en: "Hide how it works", fr: "Masquer le mode d’emploi" })} data-testid="feature-intro-close">
              <X size={18} />
            </button>
            <p className="text-[15.5px] font-bold leading-snug text-navy">{t(intro.what)}</p>
            <ol className="mt-3 grid gap-2 sm:grid-cols-3">
              {intro.steps.map((s, i) => (
                <li key={i} className="flex gap-2.5 rounded-2xl bg-light/70 px-3 py-2.5 text-[14px] leading-snug text-navy">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-900 text-[12.5px] font-bold text-white">{i + 1}</span>
                  <span>{t(s)}</span>
                </li>
              ))}
            </ol>
          </motion.section>
        ) : (
          <motion.button
            key="closed"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(true)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-navy/10 bg-white px-3.5 text-[13.5px] font-semibold text-navy hover:border-navy/30"
            data-testid="feature-intro-open"
          >
            <Info size={15} aria-hidden /> {t({ en: "How it works", fr: "Comment ça marche" })} <ChevronDown size={14} aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
