"use client";

/**
 * "How would you rate Parlé 7?" as a sheet: opened from the review e-mail (/app?review=1) or the profile ("Rate Parlé 7").
 * Everyone else is asked by the card at the top of Home (ReviewCard). Also holds the shared stars.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { CheckCircle2, Loader2, Star, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** Reviews can appear on the public pages (`lib/content/reviews.ts`), so the form says it before anyone sends one. */
export const REVIEW_PUBLIC_NOTE = {
  en: "We may show your review and first name on our website. If you’d rather we didn’t, just say so here.",
  fr: "Nous pouvons montrer votre avis et votre prénom sur notre site. Si vous préférez que non, dites-le simplement ici.",
};

export const OPEN_REVIEW_EVENT = "p7:review";
/** A review was sent from the sheet: the Home card can go. */
export const REVIEW_SENT_EVENT = "p7:reviewed";
/** Open the rating sheet from anywhere (e.g. the profile). */
export function openReview() {
  window.dispatchEvent(new CustomEvent(OPEN_REVIEW_EVENT));
}

const MAX = 2000;

type Source = "email" | "profile";

/** Five stars with their meaning in words; arrow keys work too. */
export function StarPicker({ value, onChange, firstRef, className, compact }: { value: number; onChange: (n: number) => void; firstRef?: Ref<HTMLButtonElement>; className?: string; compact?: boolean }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [hover, setHover] = useState(0);
  const labels = [
    t({ en: "Not good", fr: "Pas bien" }),
    t({ en: "Could be better", fr: "Peut mieux faire" }),
    t({ en: "Okay", fr: "Correct" }),
    t({ en: "Good", fr: "Bien" }),
    t({ en: "Love it!", fr: "J’adore !" }),
  ];
  const shown = hover || value;
  return (
    <div className={cn("flex flex-col", className)}>
      <div className={cn("flex", compact ? "gap-0.5" : "gap-1.5 sm:gap-2.5")} role="radiogroup" aria-label={t({ en: "Your rating out of 5", fr: "Votre note sur 5" })} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <motion.button
            key={n}
            ref={n === 1 ? firstRef : undefined}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} / 5 · ${labels[n - 1]}`}
            data-testid={`review-star-${n}`}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowUp") onChange(Math.min(5, value + 1));
              if (e.key === "ArrowLeft" || e.key === "ArrowDown") onChange(Math.max(1, (value || 2) - 1));
            }}
            animate={reduce ? undefined : value === n ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ duration: 0.3 }}
            className={cn("grid place-items-center rounded-2xl transition hover:bg-light", compact ? "h-12 w-12" : "h-12 w-12 sm:h-14 sm:w-14")}
          >
            <Star size={36} strokeWidth={1.8} className={cn("transition-colors", n <= shown ? "fill-gold text-[#a87900]" : "fill-transparent text-[#8b97b3]")} />
          </motion.button>
        ))}
      </div>
      <p className={cn("text-[15px] font-bold text-navy", compact ? "pl-2" : "mt-1 h-6 text-center", compact && shown && "mt-0.5 pb-1.5")} aria-live="polite">
        {shown ? labels[shown - 1] : ""}
      </p>
    </div>
  );
}

export function ReviewPrompt() {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const path = usePathname() ?? "";
  const sp = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState<Source | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstStar = useRef<HTMLButtonElement>(null);

  // from the e-mail link: open straight away (unless they already reviewed)
  useEffect(() => {
    if (sp.get("review") !== "1") return;
    router.replace(path, { scroll: false });
    data
      .getReviewState()
      .then((s) => {
        setRating(s.rating ?? 0);
        setComment(s.comment ?? "");
        setOpen("email");
      })
      .catch(() => setOpen("email"));
  }, [sp, path, router]);

  // from the profile
  useEffect(() => {
    const on = () => {
      data
        .getReviewState()
        .then((s) => {
          setRating(s.rating ?? 0);
          setComment(s.comment ?? "");
        })
        .catch(() => {});
      setDone(false);
      setOpen("profile");
    };
    window.addEventListener(OPEN_REVIEW_EVENT, on);
    return () => window.removeEventListener(OPEN_REVIEW_EVENT, on);
  }, []);

  useEffect(() => {
    if (open && !done) setTimeout(() => firstStar.current?.focus(), 60);
  }, [open, done]);

  const close = useCallback(() => {
    setOpen(null);
    setError(null);
    setTimeout(() => {
      setDone(false);
    }, 300);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  async function send() {
    if (!rating || sending || !open) return;
    setSending(true);
    setError(null);
    try {
      await data.submitReview({ rating, comment: comment.trim() || null, source: open });
      setDone(true);
      window.dispatchEvent(new CustomEvent(REVIEW_SENT_EVENT));
      setTimeout(() => setOpen(null), 2600);
    } catch (e) {
      setError(
        (e as Error).message === "RATE_LIMITED"
          ? t({ en: "You just sent this. Try again in a moment.", fr: "Vous venez de l’envoyer. Réessayez dans un instant." })
          : t({ en: "We couldn’t send it. Check your connection and try again.", fr: "Envoi impossible. Vérifiez votre connexion et réessayez." }),
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/45 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => e.target === e.currentTarget && close()}
          data-testid="review-overlay"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-title"
            data-testid="review-prompt"
            initial={reduce ? { opacity: 0 } : { y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="relative w-full max-w-md rounded-t-[28px] bg-white px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-6 shadow-[0_-8px_40px_rgba(10,26,80,0.18)] sm:rounded-[28px] sm:px-7 sm:pb-7"
          >
            <button type="button" onClick={close} aria-label={t({ en: "Close", fr: "Fermer" })} data-testid="review-close" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-slate-ink hover:bg-light">
              <X size={22} />
            </button>

            {done ? (
              <div className="flex flex-col items-center py-6 text-center" role="status" data-testid="review-thanks">
                <motion.span initial={reduce ? false : { scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 12 }}>
                  <CheckCircle2 size={56} className="text-[#2b7a0b]" />
                </motion.span>
                <h2 id="review-title" className="mt-3 text-[1.4rem] font-bold text-navy">
                  {t({ en: "Thank you!", fr: "Merci !" })}
                </h2>
                <p className="mt-1 max-w-xs text-[15px] text-slate-ink">{t({ en: "Our team reads every message. It helps us make Parlé 7 better for you.", fr: "Notre équipe lit chaque message. Cela nous aide à améliorer Parlé 7 pour vous." })}</p>
              </div>
            ) : (
              <>
                <h2 id="review-title" className="pr-10 text-[1.35rem] font-bold leading-snug tracking-[-0.01em] text-navy">
                  {t({ en: "How would you rate Parlé 7?", fr: "Quelle note donneriez-vous à Parlé 7 ?" })}
                </h2>
                <p className="mt-1 text-[14.5px] text-slate-ink">{t({ en: "Out of 5 stars. It takes 10 seconds.", fr: "Sur 5 étoiles. Cela prend 10 secondes." })}</p>

                <StarPicker value={rating} onChange={setRating} firstRef={firstStar} className="mt-5 items-center" />

                <label htmlFor="review-comment" className="mt-3 block text-[14.5px] font-bold text-navy">
                  {t({ en: "Any suggestions? (optional)", fr: "Des suggestions ? (facultatif)" })}
                </label>
                <textarea
                  id="review-comment"
                  data-testid="review-comment"
                  value={comment}
                  maxLength={MAX}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  placeholder={t({ en: "What should we improve? What’s hard or missing?", fr: "Que devrions-nous améliorer ? Qu’est-ce qui est difficile ou manque ?" })}
                  className="mt-1.5 w-full resize-none rounded-2xl border-2 border-mist bg-white px-3.5 py-3 text-[16px] text-navy outline-none transition placeholder:text-slate-ink/70 focus:border-navy-600"
                  lang={locale}
                />
                {comment.length > MAX - 200 && <div className="text-right text-[12.5px] text-slate-ink">{MAX - comment.length}</div>}
                <p className="mt-1.5 text-[13px] leading-snug text-slate-ink">{t(REVIEW_PUBLIC_NOTE)}</p>
                {error && (
                  <p className="mt-2 text-[14px] font-semibold text-maple" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="button"
                  onClick={send}
                  disabled={!rating || sending}
                  data-testid="review-send"
                  className={cn(
                    "mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-b-4 text-[17px] font-bold transition active:translate-y-[2px] active:border-b-2",
                    rating ? "border-[#245c06] bg-[#3a7d0a] text-white" : "border-mist bg-mist text-slate-ink",
                  )}
                >
                  {sending && <Loader2 size={18} className="animate-spin" />}
                  {t({ en: "Send", fr: "Envoyer" })}
                </button>
                <button type="button" onClick={close} className="mt-2 h-11 w-full rounded-2xl text-[15px] font-bold text-slate-ink hover:bg-light" data-testid="review-later">
                  {t({ en: "Not now", fr: "Pas maintenant" })}
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
