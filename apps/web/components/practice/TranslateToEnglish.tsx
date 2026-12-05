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

/** Remember that the learner wants English shown, so the next question opens it without another tap. */
const STICKY = "n7.tr.sticky";
export function englishSticky() {
  return read<boolean>(STICKY) === true;
}

/**
 * Shared translation state: one tap translates every part (text, question, options) in one call — one free use — and
 * any number of places on the screen can show their slice of it. Stays on for the next question when that costs nothing
 * (Premium, or already translated on this device).
 */
export function useEnglish(parts0: string[]) {
  const router = useRouter();
  const trimmed = parts0.map((p) => p.trim());
  const parts = trimmed.filter(Boolean);
  // position in the caller's list → position in the translated list (empty parts are not sent)
  const at = trimmed.map((p, i) => (p ? trimmed.slice(0, i).filter(Boolean).length : -1));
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

  async function run(manual: boolean) {
    if (!parts.length) return;
    setErr(false);
    const hit = cached(parts);
    if (hit) {
      setEn(hit);
      setOpen(true);
      return;
    }
    const s = status;
    if (!manual && !(s?.premium)) return; // auto-open never spends a free translation
    if (s && remaining(s) <= 0) return void router.push("/app/premium?reason=translate");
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
        setStatus(s ? { ...s, used: s.limit } : { premium: false, used: FREE_TRANSLATIONS, limit: FREE_TRANSLATIONS });
        if (manual) router.push("/app/premium?reason=translate");
        return;
      }
      if (manual) setErr(true);
    } finally {
      setBusy(false);
    }
  }

  // a new question: closed, unless the learner keeps English on and it costs nothing
  useEffect(() => {
    setEn(null);
    setOpen(false);
    setErr(false);
    if (englishSticky()) void run(false);
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle() {
    if (open) {
      setOpen(false);
      write(STICKY, false);
      return;
    }
    write(STICKY, true);
    if (en) return setOpen(true);
    void run(true);
  }
  /** English for part i of the parts passed in (null until translated and open). */
  const part = (i: number) => (open && en && at[i] != null && at[i] >= 0 ? (en[at[i]] ?? null) : null);
  return { parts, en, open, busy, err, st, left: remaining(st), seenHere: !!cached(parts), toggle, part };
}
export type English = ReturnType<typeof useEnglish>;

/** The "Show English" button with the free-translations note. */
export function EnglishToggle({ e, className, dark, compact }: { e: English; className?: string; dark?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  if (!e.parts.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5", className)}>
      <button
        type="button"
        onClick={e.toggle}
        disabled={e.busy}
        aria-expanded={e.open}
        data-testid="translate-btn"
        className={cn(
          "inline-flex items-center gap-2 rounded-full font-semibold transition disabled:opacity-60",
          compact ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-[14px]",
          dark ? "border border-white/25 bg-white/[0.06] text-white hover:border-white/50" : "border border-navy/15 bg-white text-navy hover:border-navy/35",
        )}
      >
        {e.busy ? <Loader2 size={14} className="animate-spin" /> : e.open ? <ChevronUp size={14} /> : <Languages size={14} />}
        {e.busy ? t({ en: "Translating…", fr: "Traduction…" }) : e.open ? t({ en: "Hide English", fr: "Masquer l’anglais" }) : t({ en: "Show English", fr: "Afficher l’anglais" })}
      </button>
      {e.st && !e.st.premium && !e.en && !e.seenHere && (
        <span className={cn("text-[13px]", dark ? "text-white/75" : "text-slate-ink")} data-testid="translate-left">
          {e.left > 0
            ? t({ en: `${e.left} of ${e.st.limit} free translations left`, fr: `${e.left} traductions gratuites sur ${e.st.limit}` })
            : t({ en: "Unlimited translations with Premium", fr: "Traductions illimitées avec Premium" })}
        </span>
      )}
      {e.err && (
        <p role="alert" className={cn("w-full text-[14px]", dark ? "text-white" : "text-maple")}>
          {t({ en: "The translation isn’t available right now. Try again in a minute.", fr: "La traduction n’est pas disponible pour le moment. Réessayez dans une minute." })}
        </p>
      )}
    </div>
  );
}

/** English shown in place, right under the French it translates. */
export function EnglishInline({ text, options, className, label }: { text: string | null; options?: (string | null)[]; className?: string; label?: Msg }) {
  const { t } = useI18n();
  // keep each option on its own letter (A stays A even if another option has no English)
  const opts = (options ?? []).map((o, i) => [String.fromCharCode(65 + i), o] as const).filter((x): x is readonly [string, string] => !!x[1]);
  return (
    <AnimatePresence initial={false}>
      {(text || opts.length > 0) && (
        <motion.div key="en" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
          <div lang="en" className={cn("mt-3 rounded-2xl border-l-4 border-navy/20 bg-light/70 px-4 py-3", className)} data-testid="translation">
            <p className="text-[12.5px] font-semibold text-slate-ink">{label ? t(label) : t({ en: "In English", fr: "En anglais" })}</p>
            {text && <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-navy">{text}</p>}
            {opts.length > 0 && (
              <ol className="mt-1.5 space-y-1">
                {opts.map(([letter, o]) => (
                  <li key={letter} className="flex gap-2 text-[14.5px] leading-relaxed text-navy">
                    <span className="font-semibold text-slate-ink">{letter}.</span>
                    <span>{o}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * "Show English" under a practice item: the English appears right below, in place. Free learners have 5 translations
 * in total; after that it opens the Premium page.
 */
export function TranslateToEnglish({ blocks, options, className, dark, compact }: { blocks: TranslateBlock[]; options?: string[]; className?: string; dark?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  const shown = blocks.filter((b) => b.text.trim());
  const e = useEnglish([...shown.map((b) => b.text), ...(options ?? [])]);
  if (!e.parts.length) return null;
  const en = e.open ? e.en : null;
  const nBlocks = shown.length;
  const blockEn = en?.slice(0, nBlocks) ?? [];
  const optEn = en?.slice(nBlocks) ?? [];
  const shownBlocks = shown;
  const open = !!en;
  return (
    <div className={cn("mt-4", className)} data-testid="translate">
      <EnglishToggle e={e} dark={dark} compact={compact} />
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
