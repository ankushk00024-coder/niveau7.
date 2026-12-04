"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { LessonPlayer, type SessionFinish } from "@/components/course/LessonPlayer";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { DECKS, type VocabWord } from "@/lib/vocab/content";
import { buildSession, dueWords, gradeSession, nextNew, PRACTICE_SIZE, shuffled, type VocabCards, type VocabMode } from "@/lib/vocab/engine";

export default function VocabSessionPage() {
  return (
    <Suspense fallback={null}>
      <Session />
    </Suspense>
  );
}

function Session() {
  const { t } = useI18n();
  const router = useRouter();
  const q = useSearchParams();
  const deck = DECKS.find((d) => d.id === q.get("deck")) ?? null;
  const mode: VocabMode = q.get("mode") === "learn" ? "learn" : q.get("mode") === "practice" ? "practice" : "review";
  const [cards, setCards] = useState<VocabCards | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  useEffect(() => {
    data.getVocabCards().then(setCards).catch(() => setCards({}));
  }, []);

  const words: VocabWord[] = useMemo(() => {
    if (!cards) return [];
    if (mode === "learn" && deck) return nextNew(deck, cards);
    if (mode === "practice" && deck) {
      const met = deck.words.filter((x) => cards[x.id]);
      return shuffled(met.length ? met : deck.words, seed).slice(0, PRACTICE_SIZE);
    }
    const due = dueWords(cards);
    return deck ? due.filter((x) => x.id.startsWith(`${deck.id}.`)) : due;
  }, [cards, deck, mode, seed]);
  const exercises = useMemo(() => (words.length ? buildSession({ mode, words, seed }) : []), [mode, words, seed]);
  const back = deck ? `/app/vocab/${deck.id}` : "/app/vocab";
  // the first theme after this one that still has words to meet (so "learn" never ends on a dead end)
  const nextDeck = useMemo(() => {
    if (!cards) return null;
    const i = deck ? DECKS.findIndex((d) => d.id === deck.id) : -1;
    return [...DECKS.slice(i + 1), ...DECKS.slice(0, Math.max(0, i))].find((d) => nextNew(d, cards).length > 0) ?? null;
  }, [cards, deck]);

  const onFinish: SessionFinish = useCallback(
    async (r) => {
      const updates = gradeSession(r.outcomes, cards ?? {});
      return data.saveVocabSession({ deckId: deck?.id ?? null, updates, correct: r.correct, total: r.total, seconds: r.seconds });
    },
    [cards, deck],
  );

  const shell = (children: React.ReactNode) => <div className="fixed inset-0 z-[60] overflow-y-auto bg-white px-4 pt-[max(env(safe-area-inset-top),16px)] sm:px-6">{children}</div>;
  if (!cards) return shell(<div className="mx-auto mt-24 h-64 max-w-2xl animate-pulse rounded-[28px] bg-light" />);
  if (!exercises.length)
    return shell(
      <div className="mx-auto mt-24 max-w-sm text-center" data-testid="vocab-empty">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#D7FFB8] text-[#245c06]">
          <Check size={30} />
        </span>
        <h1 className="mt-4 text-[1.4rem] font-bold text-navy">
          {mode === "learn" ? t({ en: "You’ve met every word in this theme", fr: "Vous avez vu tous les mots de ce thème" }) : t({ en: "Nothing to review right now", fr: "Rien à revoir pour l’instant" })}
        </h1>
        <p className="mt-2 text-[15px] text-slate-ink">
          {mode === "learn" ? t({ en: "Practise them, or start the next theme.", fr: "Pratiquez-les ou commencez le thème suivant." }) : t({ en: "Come back later, or practise a theme now.", fr: "Revenez plus tard ou pratiquez un thème maintenant." })}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          {deck && (
            <Link href={`/app/vocab/session?deck=${deck.id}&mode=practice`} replace data-testid="vocab-empty-practice" className="inline-flex h-12 items-center justify-center rounded-full bg-ink-900 px-6 font-bold text-white">
              {t({ en: "Practise these words", fr: "Pratiquer ces mots" })}
            </Link>
          )}
          {nextDeck && (
            <Link href={`/app/vocab/session?deck=${nextDeck.id}&mode=learn`} replace data-testid="vocab-empty-next" className="inline-flex h-12 items-center justify-center rounded-full border border-navy/15 px-6 font-bold text-navy">
              {t({ en: `Next theme: ${t(nextDeck.title)}`, fr: `Thème suivant : ${t(nextDeck.title)}` })}
            </Link>
          )}
          <Link href={back} className="mt-1 text-[14px] font-semibold text-slate-ink hover:text-navy">
            {t({ en: "Back", fr: "Retour" })}
          </Link>
        </div>
      </div>,
    );

  const title = deck ? t(deck.title) : t({ en: "Review", fr: "Révision" });
  return shell(
    <LessonPlayer
      id={`vocab-${deck?.id ?? "review"}`}
      title={title}
      exercises={exercises}
      onExit={() => router.push(back)}
      onFinish={onFinish}
      doneTitle={mode === "learn" ? t({ en: "New words learned!", fr: "Nouveaux mots appris !" }) : t({ en: "Words practised!", fr: "Mots pratiqués !" })}
    />,
  );
}
