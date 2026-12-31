"use client";

/**
 * "How is Parlé 7 going for you?" at the top of Home: stars, a box for good and bad thoughts, Send. Shown from the second day someone
 * uses the app, every time they open Home, until they send it (the database decides, `review_state.card`). ✕ hides it for the rest of
 * the day on this device. What they send lands in Admin → Reviews & suggestions.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Send, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { REVIEW_PUBLIC_NOTE, REVIEW_SENT_EVENT, StarPicker } from "./ReviewPrompt";

const HIDE_KEY = "p7.review.hidden"; // local day it was closed on
const MAX = 2000;
const today = () => new Date().toLocaleDateString("en-CA");

export function ReviewCard() {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const [show, setShow] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let hidden = false;
    try {
      hidden = localStorage.getItem(HIDE_KEY) === today();
    } catch {}
    let live = true;
    if (!hidden)
      data
        .getReviewState()
        .then((s) => live && setShow(s.card))
        .catch(() => {});
    const sent = () => setShow(false);
    window.addEventListener(REVIEW_SENT_EVENT, sent);
    return () => {
      live = false;
      window.removeEventListener(REVIEW_SENT_EVENT, sent);
    };
  }, []);

  function hide() {
    try {
      localStorage.setItem(HIDE_KEY, today());
    } catch {}
    setShow(false);
  }

  async function send() {
    if (sending) return;
    if (!rating) return setError(t({ en: "Tap a star first, then send.", fr: "Touchez d’abord une étoile, puis envoyez." }));
    setSending(true);
    setError(null);
    try {
      await data.submitReview({ rating, comment: comment.trim() || null, source: "home" });
      setDone(true);
      setTimeout(() => setShow(false), 4000);
    } catch {
      setError(t({ en: "We couldn’t send it. Check your connection and try again.", fr: "Envoi impossible. Vérifiez votre connexion et réessayez." }));
    } finally {
      setSending(false);
    }
  }

  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.section
          key="review"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          aria-labelledby="review-card-title"
          data-testid="review-card"
          className="relative rounded-[24px] border border-navy/[0.08] bg-white p-3"
        >
          {done ? (
            <div className="flex items-center gap-4 p-3" role="status" data-testid="review-card-thanks">
              <CheckCircle2 size={40} className="shrink-0 text-[#2b7a0b]" />
              <div>
                <h2 id="review-card-title" className="text-[1.2rem] font-bold text-navy">{t({ en: "Thank you!", fr: "Merci !" })}</h2>
                <p className="text-[15px] text-slate-ink">{t({ en: "Our team reads every message.", fr: "Notre équipe lit chaque message." })}</p>
              </div>
            </div>
          ) : (
            <>
              <button type="button" onClick={hide} aria-label={t({ en: "Hide for today", fr: "Masquer pour aujourd’hui" })} data-testid="review-card-hide" className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-full text-slate-ink hover:bg-navy/[0.06]">
                <X size={20} />
              </button>
              <div className="grid gap-3 lg:grid-cols-[1fr_1.25fr]">
                <div className="flex flex-col justify-center rounded-[18px] bg-light px-4 pb-2 pt-4 sm:px-5">
                  <h2 id="review-card-title" className="pr-9 text-[1.2rem] font-bold leading-snug tracking-[-0.01em] text-navy lg:pr-0">
                    {t({ en: "How is Parlé 7 going for you?", fr: "Comment ça se passe avec Parlé 7 ?" })}
                  </h2>
                  <p className="mt-1 text-[14.5px] leading-snug text-slate-ink">{t({ en: "Good or bad, tell us. We read every message.", fr: "Bon ou mauvais, dites-le-nous. Nous lisons chaque message." })}</p>
                  <StarPicker value={rating} onChange={(n) => { setRating(n); setError(null); }} compact className="-ml-2 mt-2" />
                </div>
                <div className="flex flex-col gap-2.5 lg:py-1 lg:pr-11">
                  <label htmlFor="review-card-text" className="sr-only">{t({ en: "Your thoughts about Parlé 7", fr: "Votre avis sur Parlé 7" })}</label>
                  <textarea
                    id="review-card-text"
                    data-testid="review-card-text"
                    value={comment}
                    maxLength={MAX}
                    rows={3}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t({ en: "What do you like? What should we fix?", fr: "Qu’aimez-vous ? Que devrions-nous améliorer ?" })}
                    lang={locale}
                    className="min-h-[88px] w-full flex-1 resize-none rounded-[18px] border-2 border-mist bg-white px-3.5 py-3 text-[16px] text-navy outline-none transition placeholder:text-slate-ink focus:border-navy-600"
                  />
                  <p className="px-1 text-[13px] leading-snug text-slate-ink">{t(REVIEW_PUBLIC_NOTE)}</p>
                  <div className="flex items-center justify-between gap-3">
                    <p className={cn("text-[14px] font-semibold", error ? "text-maple" : "text-slate-ink")} role={error ? "alert" : undefined}>{error}</p>
                    <button
                      type="button"
                      onClick={send}
                      disabled={sending}
                      data-testid="review-card-send"
                      className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-navy-700 px-7 text-[16px] font-bold text-white transition hover:bg-navy disabled:opacity-60"
                    >
                      {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={17} />}
                      {t({ en: "Send", fr: "Envoyer" })}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
