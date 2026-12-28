"use client";

/**
 * Teachers on Home, phones and laptops. Before the first teacher is live: the picture, one line and "Notify me". After: their photos. "Notify me" saves the person's interest; it sends nothing by itself, so the text only promises what the card does.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Check, Loader2, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { homeCard, type HomeCard } from "@/lib/instructors/home-card";
import { InstructorPhoto } from "./bits";

const HIDE_KEY = "p7.teachers.hidden";

export function TeachersCard() {
  const { t } = useI18n();
  const [card, setCard] = useState<HomeCard>(null);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  useEffect(() => {
    let hidden: string | null = null;
    try {
      hidden = localStorage.getItem(HIDE_KEY);
    } catch {}
    let on = true;
    data.instructorsList().then((d) => on && setCard(homeCard(d, hidden, Date.now()))).catch(() => {});
    return () => void (on = false);
  }, []);

  if (!card) return null;

  function hide() {
    try {
      localStorage.setItem(HIDE_KEY, `${card!.kind}:${Date.now()}`);
    } catch {}
    setCard(null);
  }
  async function notify() {
    setState("busy");
    try {
      await data.instructorInterest();
      setState("done");
    } catch {
      setState("error");
    }
  }

  const onList = state === "done" || (card.kind === "soon" && card.asked);
  const close = (look: string) => (
    <button type="button" onClick={hide} aria-label={t({ en: "Hide this", fr: "Masquer" })} data-testid="teachers-hide" className={`absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full transition ${look}`}>
      <X size={20} />
    </button>
  );

  if (card.kind === "live")
    return (
      <section className="relative rounded-[24px] bg-ink-900 p-5 text-white" aria-labelledby="teachers-card-title" data-testid="teachers-card">
        {close("text-white/80 hover:bg-white/10")}
        <div className="space-y-3 pr-9">
          <span className="flex -space-x-3">
            {card.teachers.slice(0, 3).map((c) => (
              <InstructorPhoto key={c.id} name={c.name} path={c.photo_path} size={52} rounded="rounded-full" className="border-2 border-white" />
            ))}
          </span>
          <div>
            <h2 id="teachers-card-title" className="text-[18px] font-bold leading-snug">{t({ en: "Meet your French teachers", fr: "Découvrez vos professeurs de français" })}</h2>
            <p className="mt-1 text-[14.5px] leading-snug text-white/90">{t({ en: "One-to-one help for TEF and TCF Canada, right here in the app.", fr: "Une aide individuelle pour le TEF et le TCF Canada, directement dans l’application." })}</p>
          </div>
        </div>
        <Link href="/app/instructors" className="mt-4 inline-flex h-12 items-center rounded-full bg-white px-6 text-[15.5px] font-bold text-navy" data-testid="teachers-see">
          {t({ en: "See the teachers", fr: "Voir les professeurs" })}
        </Link>
      </section>
    );

  return (
    <section className="overflow-hidden rounded-[24px] border border-navy/[0.08] bg-white lg:flex" aria-labelledby="teachers-card-title" data-testid="teachers-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/teach/coming-768.webp" srcSet="/teach/coming-768.webp 768w, /teach/coming-1536.webp 1536w" sizes="(min-width: 1024px) 460px, 100vw" width={1536} height={920} alt="" className="block aspect-[2/1] w-full bg-[#d6d6d6] object-cover object-top lg:aspect-auto lg:h-auto lg:w-[46%] lg:shrink-0" />
      <div className="relative flex-1 p-4 lg:flex lg:flex-col lg:justify-center lg:p-8">
        {close("text-slate-ink hover:bg-light")}
        <h2 id="teachers-card-title" className="pr-9 text-[19px] font-bold leading-snug text-navy lg:text-[26px]">
          {t({ en: "French instructors are coming to Parlé 7", fr: "Des professeurs de français arrivent sur Parlé 7" })}
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2 lg:mt-4" aria-live="polite">
          {onList ? (
            <p className="flex h-12 items-center gap-2 pr-2 text-[15.5px] font-bold text-navy" data-testid="teachers-done">
              <Check size={20} className="shrink-0" aria-hidden /> {t({ en: "You’re on the list", fr: "C’est noté" })}
            </p>
          ) : (
            <button type="button" onClick={notify} disabled={state === "busy"} className="inline-flex h-12 items-center gap-2 rounded-full bg-ink-900 px-6 text-[15.5px] font-bold text-white disabled:opacity-60" data-testid="teachers-notify">
              {state === "busy" ? <Loader2 size={18} className="animate-spin" /> : <Bell size={18} />} {t({ en: "Notify me", fr: "Me prévenir" })}
            </button>
          )}
          <Link href="/app/instructors" className="inline-flex h-11 items-center rounded-full px-3 text-[14px] font-semibold text-navy hover:bg-light" data-testid="teachers-more">
            {t({ en: "Learn more", fr: "En savoir plus" })}
          </Link>
          {state === "error" && <p role="alert" className="w-full text-[14px] text-navy">{t({ en: "That didn’t save. Check your connection and try again.", fr: "Rien n’a été enregistré. Vérifiez votre connexion et réessayez." })}</p>}
        </div>
      </div>
    </section>
  );
}
