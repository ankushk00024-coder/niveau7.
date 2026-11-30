"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ChevronUp, Languages, Loader2 } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { read, write } from "@/lib/data/store";
import { FREE_TRANSLATIONS, remaining } from "@/lib/ai/translate";
import type { TranslateStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

type Msg = { en: string; fr: string };
export type TranslateBlock = { text: string; label?: Msg };

/** Shared allowance (one fetch per page load; updated after each translation). */
let status: TranslateStatus | null = null;
let statusP: Promise<TranslateStatus | null> | null = null;
const subs = new Set<(s: TranslateStatus | null) => void>();
function setStatus(s: TranslateStatus | null) {
  status = s;
  subs.forEach((f) => f(s));
}
function loadStatus() {
  statusP ??= data
    .getTranslateStatus()
    .then((s) => (setStatus(s), s))
    .catch(() => null);
  return statusP;
}

/** Translations already seen on this device are shown again for free. */
const CACHE = "n7.tr.cache";
function key(parts: string[]) {
  let h = 0x811c9dc5;
  for (const ch of parts.join("\u0000")) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(16)}:${parts.join("").length}`;
}
function cached(parts: string[]): string[] | null {
  const all = read<Record<string, string[]>>(CACHE) ?? {};
  const hit = all[key(parts)];
  return Array.isArray(hit) && hit.length === parts.length ? hit : null;
}
function remember(parts: string[], en: string[]) {
  const all = read<Record<string, string[]>>(CACHE) ?? {};
  const entries = Object.entries(all).slice(-199); // keep the last 200 questions
  write(CACHE, Object.fromEntries([...entries, [key(parts), en]]));
}

/**
 * "Translate to English" under a practice question: shows the full English version of the question (and its answer
 * choices). Free learners have 5 translations in total; after that it opens the Premium page.
 */
export function TranslateToEnglish({ blocks, options, className, dark, compact }: { blocks: TranslateBlock[]; options?: string[]; className?: string; dark?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const parts = [...blocks.map((b) => b.text), ...(options ?? [])].map((p) => p.trim()).filter(Boolean);
  const [en, setEn] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [st, setSt] = useState<TranslateStatus | null>(status);
  const sig = parts.join("\u0000");

  useEffect(() => {
    subs.add(setSt);
    void loadStatus();
    return () => {
      subs.delete(setSt);
    };
  }, []);
  // a new question starts closed
  useEffect(() => {
    setEn(null);
    setOpen(false);
    setErr(false);
  }, [sig]);

  if (!parts.length) return null;
  const left = remaining(st);
  const seenHere = !!cached(parts);

  async function translate() {
    if (en) return setOpen((o) => !o);
    setErr(false);
    const hit = cached(parts);
    if (hit) {
      setEn(hit);
      setOpen(true);
      return;
    }
    if (st && left <= 0) return router.push("/app/premium?reason=translate");
    setBusy(true);
    try {
      const r = await data.translateToEnglish(parts);
      remember(parts, r.en);
      setStatus(r.status);
      setEn(r.en);
      setOpen(true);
      data.track({ name: "translation_shown", props: { parts: parts.length, premium: r.status.premium } });
    } catch (e) {
      if ((e as Error).message === "translate_limit") {
        setStatus(st ? { ...st, used: st.limit } : { premium: false, used: FREE_TRANSLATIONS, limit: FREE_TRANSLATIONS });
        router.push("/app/premium?reason=translate");
        return;
      }
      setErr(true);
    } finally {
      setBusy(false);
    }
  }

  const nBlocks = blocks.filter((b) => b.text.trim()).length;
  const blockEn = en?.slice(0, nBlocks) ?? [];
  const optEn = en?.slice(nBlocks) ?? [];
  const shownBlocks = blocks.filter((b) => b.text.trim());

  return (
    <div className={cn("mt-4", className)} data-testid="translate">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button
          type="button"
          onClick={translate}
          disabled={busy}
          aria-expanded={open}
          data-testid="translate-btn"
          className={cn(
            "inline-flex items-center gap-2 rounded-full font-semibold transition disabled:opacity-60",
            compact ? "h-8 px-3 text-[12.5px]" : "h-10 px-4 text-[14px]",
            dark ? "border border-white/25 bg-white/[0.06] text-white hover:border-white/50" : "border border-navy/15 bg-white text-navy hover:border-navy/35",
          )}
        >
          {busy ? <Loader2 size={compact ? 13 : 15} className="animate-spin" /> : open ? <ChevronUp size={compact ? 13 : 15} /> : <Languages size={compact ? 13 : 15} />}
          {busy ? t({ en: "Translating…", fr: "Traduction…" }) : open ? t({ en: "Hide English", fr: "Masquer l’anglais" }) : t({ en: "Translate to English", fr: "Traduire en anglais" })}
        </button>
        {st && !st.premium && !en && !seenHere && (
          <span className={cn("text-[13px]", dark ? "text-white/75" : "text-slate-ink")} data-testid="translate-left">
            {left > 0
              ? t({ en: `${left} of ${st.limit} free translations left`, fr: `${left} traductions gratuites sur ${st.limit}` })
              : t({ en: "Unlimited translations with Premium", fr: "Traductions illimitées avec Premium" })}
          </span>
        )}
      </div>
      {err && (
        <p role="alert" className={cn("mt-2 text-[14px]", dark ? "text-white" : "text-maple")}>
          {t({ en: "The translation isn’t available right now. Try again in a minute.", fr: "La traduction n’est pas disponible pour le moment. Réessayez dans une minute." })}
        </p>
      )}
      <AnimatePresence initial={false}>
        {open && en && (
          <motion.div
            key="en"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div lang="en" className="mt-3 rounded-2xl border border-navy/[0.08] bg-light/70 p-4 text-left" data-testid="translation">
              <p className="text-[12.5px] font-semibold text-slate-ink">{t({ en: "In English", fr: "En anglais" })}</p>
              <div className="mt-1.5 space-y-2.5">
                {shownBlocks.map((b, i) => (
                  <div key={i}>
                    {b.label && <p className="text-[12.5px] font-semibold text-navy-600">{t(b.label)}</p>}
                    <p className="whitespace-pre-line text-[15px] leading-relaxed text-navy">{blockEn[i]}</p>
                  </div>
                ))}
                {optEn.length > 0 && (
                  <ol className="space-y-1">
                    {optEn.map((o, i) => (
                      <li key={i} className="flex gap-2 text-[15px] leading-relaxed text-navy">
                        <span className="font-semibold text-slate-ink">{String.fromCharCode(65 + i)}.</span>
                        <span>{o}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
              <p className="mt-3 text-[12.5px] text-slate-ink">{t({ en: "Machine translation to help you understand. The exam itself is in French.", fr: "Traduction automatique pour vous aider à comprendre. L’examen est en français." })}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
