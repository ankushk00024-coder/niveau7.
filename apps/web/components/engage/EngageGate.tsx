"use client";

/**
 * Engagement intelligence on the FREE features (writing, listening, vocabulary, French from zero).
 * The server decides (public.engage_check); this only asks and shows:
 *  - light users: nothing, ever;
 *  - learners who use free practice a lot: a friendly pop-up (at most 3 a day, 45 minutes apart) that free practice
 *    is about to pause and what Premium adds — never on a question screen, never blocking;
 *  - very heavy users (23+ free sessions and 2 h of free practice within 3 hours): a 30-minute pause, then free again.
 * Paying learners, complimentary access and staff are never nudged or paused. If the engine is unreachable: keep going.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { moduleForPath } from "@/lib/admin/modules";
import { isFocusRoute } from "@/lib/nav";
import type { EngageCheck } from "@/lib/data/source";

const FREE_MODULES = new Set(["writing", "listening", "vocab", "basics"]);
const EVERY_MS = 90_000;

function currentModule(path: string) {
  const setSkill = typeof document !== "undefined" ? (document.querySelector<HTMLElement>("[data-module-skill]")?.dataset.moduleSkill as "listening" | "reading" | undefined) : undefined;
  return moduleForPath(path, setSkill ?? null);
}

export function EngageGate() {
  const { t } = useI18n();
  const path = usePathname() ?? "";
  const router = useRouter();
  const [nudge, setNudge] = useState<Extract<EngageCheck, { state: "nudge" }> | null>(null);
  const module = useRef("other");

  useEffect(() => {
    let live = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      const m = currentModule(path);
      module.current = m;
      if (!FREE_MODULES.has(m)) return;
      const r = await data.engageCheck(m).catch(() => ({ state: "ok" }) as EngageCheck);
      if (!live) return;
      if (r.state === "cap") {
        router.replace(`/app/plans?break_until=${encodeURIComponent(r.until)}&feature=${m}`);
      } else if (r.state === "nudge" && !isFocusRoute(path)) {
        setNudge(r);
        void data.engageSeen("nudge", m).catch(() => {});
      }
    };
    const first = setTimeout(check, 2500);
    const id = setInterval(check, EVERY_MS);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(id);
    };
  }, [path, router]);

  const close = (kind: "nudge_upgrade" | "nudge_dismiss") => {
    void data.engageSeen(kind, module.current).catch(() => {});
    setNudge(null);
  };
  const strong = nudge?.level === "strong";

  return (
    <AnimatePresence>
      {nudge && (
        <motion.div
          key="engage-nudge"
          className="fixed inset-0 z-[82] flex items-end justify-center bg-ink/45 p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && close("nudge_dismiss")}
          data-testid="engage-nudge"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="engage-title"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="relative w-full max-w-[420px] rounded-[26px] bg-white p-6 shadow-xl"
            style={{ marginBottom: "env(safe-area-inset-bottom)" }}
          >
            <button type="button" onClick={() => close("nudge_dismiss")} className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full text-slate-ink hover:bg-light" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={18} />
            </button>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-maple-400 text-white">
              <Sparkles size={22} />
            </span>
            <h2 id="engage-title" className="mt-4 pr-8 text-[20px] font-bold leading-tight text-navy">
              {strong
                ? t({ en: "Your free practice is about to take a break", fr: "Votre pratique gratuite va bientôt faire une pause" })
                : t({ en: "You’re practising a lot. Bravo!", fr: "Vous pratiquez beaucoup. Bravo !" })}
            </h2>
            <p className="mt-2 text-[14.5px] leading-relaxed text-slate-ink">
              {strong
                ? t({
                    en: `You’ve done ${nudge.free_sessions} free sessions. After long stretches, free practice pauses for 30 minutes so it stays free for everyone. With Premium you never wait, and you get every feature.`,
                    fr: `Vous avez fait ${nudge.free_sessions} séances gratuites. Après de longues séries, la pratique gratuite fait une pause de 30 minutes pour rester gratuite pour tous. Avec Premium, aucune attente et toutes les fonctions.`,
                  })
                : t({
                    en: `${nudge.free_sessions} free sessions so far. Free practice stays open, but very long free sessions will soon get short breaks. Premium is unlimited and adds the AI speaking examiner, pronunciation, reading and practice exams.`,
                    fr: `${nudge.free_sessions} séances gratuites jusqu’ici. La pratique gratuite reste ouverte, mais les très longues séances auront bientôt de courtes pauses. Premium est illimité et ajoute l’examinateur oral IA, la prononciation, la lecture et les examens blancs.`,
                  })}
            </p>
            <div className="mt-5 grid gap-2">
              <Link
                href="/app/plans?from=nudge"
                onClick={() => close("nudge_upgrade")}
                className="inline-flex h-12 items-center justify-center rounded-2xl bg-maple-400 text-[16px] font-bold text-white transition hover:bg-maple"
                data-testid="engage-upgrade"
              >
                {t({ en: "See Premium", fr: "Voir Premium" })}
              </Link>
              <button type="button" onClick={() => close("nudge_dismiss")} className="h-12 rounded-2xl text-[15px] font-bold text-slate-ink transition hover:bg-light">
                {t({ en: "Keep practising for free", fr: "Continuer gratuitement" })}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
