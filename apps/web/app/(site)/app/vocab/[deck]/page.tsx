"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Dumbbell, RotateCcw, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { DECKS } from "@/lib/vocab/content";
import { deckStats, nextNew, wordStatus, type VocabCards } from "@/lib/vocab/engine";
import { WordCard } from "@/components/vocab/WordCard";
import { DECK_BG } from "@/components/vocab/deck-style";
import { cn } from "@/lib/cn";

export default function DeckPage() {
  const { t } = useI18n();
  const id = String(useParams<{ deck: string }>().deck ?? "");
  const deck = DECKS.find((d) => d.id === id);
  const [cards, setCards] = useState<VocabCards | null>(null);
  useEffect(() => {
    data.getVocabCards().then(setCards).catch(() => setCards({}));
  }, []);

  if (!deck)
    return (
      <div className="mx-auto mt-16 max-w-sm text-center">
        <h1 className="text-[1.4rem] font-bold text-navy">{t({ en: "Theme not found", fr: "Thème introuvable" })}</h1>
        <Link href="/app/vocab" className="mt-4 inline-block font-bold text-navy underline">
          {t({ en: "Back to vocabulary", fr: "Retour au vocabulaire" })}
        </Link>
      </div>
    );
  if (!cards) return <div className="h-[600px] animate-pulse rounded-[28px] bg-white" />;
  const s = deckStats(deck, cards);
  const fresh = nextNew(deck, cards).length;

  return (
    <div className="space-y-6" data-testid="vocab-deck">
      <Link href="/app/vocab" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[14px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Vocabulary", fr: "Vocabulaire" })}
      </Link>

      <header className={cn("rounded-[28px] p-6 text-white sm:p-8", DECK_BG[deck.color])}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[13.5px] font-bold text-white/90">
              {deck.level} · {t({ en: `${s.learned} of ${s.total} learned`, fr: `${s.learned} sur ${s.total} appris` })}
            </div>
            <h1 className="mt-1 text-[clamp(1.6rem,5vw,2.3rem)] font-bold leading-tight">{t(deck.title)}</h1>
          </div>
          <span className="text-[56px] leading-none" aria-hidden>
            {deck.emoji}
          </span>
        </div>
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/25" aria-hidden>
          <div className="h-full rounded-full bg-white" style={{ width: `${(s.learned / s.total) * 100}%` }} />
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {fresh > 0 && (
            <Link href={`/app/vocab/session?deck=${deck.id}&mode=learn`} className="inline-flex h-13 min-h-[52px] items-center justify-center gap-2 rounded-2xl border-b-4 border-black/20 bg-white px-6 text-[16px] font-bold text-navy" data-testid="deck-learn">
              <Sparkles size={18} aria-hidden /> {t({ en: `Learn ${fresh} new word${fresh > 1 ? "s" : ""}`, fr: `Apprendre ${fresh} nouveau${fresh > 1 ? "x" : ""} mot${fresh > 1 ? "s" : ""}` })}
            </Link>
          )}
          {s.learned > 0 && (
            <Link href={`/app/vocab/session?deck=${deck.id}&mode=practice`} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-white/50 px-6 text-[16px] font-bold text-white hover:border-white" data-testid="deck-practice">
              <Dumbbell size={18} aria-hidden /> {t({ en: "Practise these words", fr: "Pratiquer ces mots" })}
            </Link>
          )}
          {s.due > 0 && (
            <Link href={`/app/vocab/session?deck=${deck.id}&mode=review`} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-white/50 px-6 text-[16px] font-bold text-white hover:border-white">
              <RotateCcw size={18} aria-hidden /> {t({ en: `Review ${s.due}`, fr: `Revoir ${s.due}` })}
            </Link>
          )}
        </div>
      </header>

      <section aria-labelledby="words-title">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="words-title" className="text-[1.2rem] font-bold text-navy">
            {t({ en: "Picture cards", fr: "Cartes illustrées" })}
          </h2>
          <p className="text-[13.5px] text-slate-ink">{t({ en: "Tap a card to hear it and see what it means.", fr: "Touchez une carte pour l’entendre et voir le sens." })}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {deck.words.map((w) => (
            <WordCard key={w.id} w={w} status={wordStatus(cards[w.id])} />
          ))}
        </div>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-ink">
          <span>
            <span className="font-bold text-[#1f4e9e]">le</span> = {t({ en: "masculine", fr: "masculin" })}
          </span>
          <span>
            <span className="font-bold text-[#b3121b]">la</span> = {t({ en: "feminine", fr: "féminin" })}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gold" aria-hidden /> {t({ en: "learning", fr: "en cours" })}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-maple-400" aria-hidden /> {t({ en: "to review", fr: "à revoir" })}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2b7a0b]" aria-hidden /> {t({ en: "strong", fr: "solide" })}
          </span>
        </p>
      </section>
    </div>
  );
}
