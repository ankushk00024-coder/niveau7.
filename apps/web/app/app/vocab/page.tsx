"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { DECKS, type Deck, type VocabLevel } from "@/lib/vocab/content";
import { deckStats, decksForLevel, totals, wordOfDay, type VocabCards } from "@/lib/vocab/engine";
import { WordCard } from "@/components/vocab/WordCard";
import { DECK_BG } from "@/components/vocab/deck-style";
import { cn } from "@/lib/cn";

const LEVEL_TITLE: Record<VocabLevel, { en: string; fr: string }> = {
  A1: { en: "First words (A1)", fr: "Premiers mots (A1)" },
  A2: { en: "Everyday life (A2)", fr: "La vie de tous les jours (A2)" },
  B1: { en: "Canada and exam topics (B1)", fr: "Canada et thèmes d’examen (B1)" },
};

export default function VocabPage() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [cards, setCards] = useState<VocabCards | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    data.getVocabCards().then(setCards).catch(() => setCards({}));
    data.getLearnerLevel().then(setLevel).catch(() => setLevel(null));
  }, []);
  const today = new Date().toLocaleDateString("en-CA");
  const wotd = useMemo(() => wordOfDay(today, level), [today, level]);
  const ordered = useMemo(() => decksForLevel(level), [level]);
  const groups = (["A1", "A2", "B1"] as VocabLevel[]).sort((a, b) => ordered.findIndex((d) => d.level === a) - ordered.findIndex((d) => d.level === b));

  if (!cards) return <div className="h-[600px] animate-pulse rounded-[28px] bg-white" />;
  const tot = totals(cards);
  const all = DECKS.reduce((n, d) => n + d.words.length, 0);

  return (
    <div className="space-y-8" data-testid="vocab-home">
      <header className="flex flex-col gap-5 rounded-[28px] bg-white p-5 sm:p-7 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-navy">{t({ en: "Vocabulary", fr: "Vocabulaire" })}</h1>
          <p className="mt-1 max-w-xl text-[15.5px] text-slate-ink">
            {t({ en: "Learn French words with pictures, the way children do: see it, hear it, use it. Five minutes a day.", fr: "Apprenez les mots en images, comme les enfants : voir, entendre, utiliser. Cinq minutes par jour." })}
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center" aria-label={t({ en: "Your words", fr: "Vos mots" })}>
          {[
            { v: tot.learned, l: t({ en: "learned", fr: "appris" }), c: "text-navy" },
            { v: tot.strong, l: t({ en: "strong", fr: "solides" }), c: "text-[#2b7a0b]" },
            { v: tot.due, l: t({ en: "to review", fr: "à revoir" }), c: "text-maple" },
          ].map((x) => (
            <div key={x.l} className="min-w-[84px] rounded-2xl bg-light px-3 py-2.5">
              <dd className={cn("text-[1.6rem] font-bold leading-none tabular-nums", x.c)}>{x.v}</dd>
              <dt className="mt-1 text-[12.5px] font-semibold text-slate-ink">{x.l}</dt>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        {tot.due > 0 ? (
          <Link href="/app/vocab/session?mode=review" className="group flex items-center justify-between gap-4 rounded-[28px] bg-maple p-6 text-white transition hover:bg-[#b00f17]" data-testid="vocab-review">
            <div>
              <div className="flex items-center gap-2 text-[14px] font-bold text-white/90">
                <RotateCcw size={16} aria-hidden /> {t({ en: "Review time", fr: "C’est l’heure de réviser" })}
              </div>
              <div className="mt-1 text-[1.6rem] font-bold leading-tight">{t({ en: `${tot.due} word${tot.due > 1 ? "s" : ""} to review`, fr: `${tot.due} mot${tot.due > 1 ? "s" : ""} à revoir` })}</div>
              <p className="mt-1 text-[14.5px] text-white/90">{t({ en: "Words come back just before you’d forget them.", fr: "Les mots reviennent juste avant que vous les oubliiez." })}</p>
            </div>
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-[24px] text-maple transition group-hover:scale-105">▶</span>
          </Link>
        ) : (
          <div className="flex items-center gap-4 rounded-[28px] border-2 border-dashed border-mist p-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#D7FFB8] text-[#245c06]">
              <Check size={24} />
            </span>
            <p className="text-[15.5px] text-navy">
              {tot.learned
                ? t({ en: "Nothing to review right now. Learn new words below, or come back later.", fr: "Rien à revoir pour l’instant. Apprenez de nouveaux mots ci-dessous, ou revenez plus tard." })
                : t({ en: "Pick a theme below to learn your first words.", fr: "Choisissez un thème ci-dessous pour apprendre vos premiers mots." })}
            </p>
          </div>
        )}
        <section aria-labelledby="wotd" className="rounded-[28px] bg-white p-5">
          <h2 id="wotd" className="mb-3 flex items-center gap-2 text-[15px] font-bold text-navy">
            <Sparkles size={16} className="text-gold" aria-hidden /> {t({ en: "Word of the day", fr: "Le mot du jour" })}
          </h2>
          <WordCard w={wotd} size="lg" />
        </section>
      </div>

      {groups.map((lv) => (
        <section key={lv} aria-labelledby={`lv-${lv}`}>
          <h2 id={`lv-${lv}`} className="mb-3 text-[1.2rem] font-bold text-navy">
            {t(LEVEL_TITLE[lv])}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {ordered
              .filter((d) => d.level === lv)
              .map((d, i) => (
                <motion.div key={d.id} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={reduce ? undefined : { y: -4 }}>
                  <DeckTile deck={d} cards={cards} />
                </motion.div>
              ))}
          </div>
        </section>
      ))}

      <p className="pb-4 text-center text-[13.5px] text-slate-ink">
        {t({ en: `${all} words in ${DECKS.length} themes. `, fr: `${all} mots dans ${DECKS.length} thèmes. ` })}
        <span className="font-bold text-[#1f4e9e]">le</span> {t({ en: "= masculine", fr: "= masculin" })} ·{" "}
        <span className="font-bold text-[#b3121b]">la</span> {t({ en: "= feminine", fr: "= féminin" })}
      </p>
    </div>
  );
}

function DeckTile({ deck, cards }: { deck: Deck; cards: VocabCards }) {
  const { t } = useI18n();
  const s = deckStats(deck, cards);
  const status =
    s.learned === 0
      ? t({ en: "Start", fr: "Commencer" })
      : s.due > 0
        ? t({ en: `${s.due} to review`, fr: `${s.due} à revoir` })
        : s.learned < s.total
          ? t({ en: "Continue", fr: "Continuer" })
          : t({ en: "All learned", fr: "Tout appris" });
  return (
    <Link href={`/app/vocab/${deck.id}`} className="block overflow-hidden rounded-[24px] border-2 border-b-[5px] border-mist bg-white transition active:translate-y-[2px] active:border-b-2" data-testid={`deck-${deck.id}`}>
      <div className={cn("flex h-24 items-center justify-center gap-1 text-[34px] leading-none", DECK_BG[deck.color])} aria-hidden>
        {deck.words.slice(0, 3).map((x) => (
          <span key={x.id} className="drop-shadow-sm">
            {x.emoji}
          </span>
        ))}
      </div>
      <div className="p-3.5">
        <div className="text-[15px] font-bold leading-tight text-navy">{t(deck.title)}</div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.learned} aria-label={t({ en: "Words learned", fr: "Mots appris" })}>
          <div className="h-full rounded-full bg-gold" style={{ width: `${(s.learned / s.total) * 100}%` }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[12.5px] font-semibold">
          <span className="text-slate-ink">
            {s.learned}/{s.total}
          </span>
          <span className={s.due > 0 ? "text-maple" : "text-navy"}>{status}</span>
        </div>
      </div>
    </Link>
  );
}
