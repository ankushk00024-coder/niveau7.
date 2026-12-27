"use client";

/**
 * Teachers on the phone Home (laptops have them in the sidebar). Before the first teacher is live: what is coming + "Notify me". After:
 * their photos. "Notify me" saves the person's interest; it sends nothing by itself, so the text only promises what the card does.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Check, GraduationCap, Loader2, X } from "lucide-react";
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

  const live = card.kind === "live" ? card.teachers : null;
  return (
    <section className="relative rounded-[24px] bg-ink-900 p-5 text-white lg:hidden" aria-labelledby="teachers-card-title" data-testid="teachers-card">
      <button type="button" onClick={hide} aria-label={t({ en: "Hide this", fr: "Masquer" })} data-testid="teachers-hide" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-white/80 transition hover:bg-white/10">
        <X size={20} />
      </button>
      <div className={live ? "space-y-3 pr-9" : "flex items-start gap-4 pr-9"}>
        {live ? (
          <span className="flex -space-x-3">
            {live.slice(0, 3).map((c) => (
              <InstructorPhoto key={c.id} name={c.name} path={c.photo_path} size={52} rounded="rounded-full" className="border-2 border-white" />
            ))}
          </span>
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <GraduationCap size={24} aria-hidden />
          </span>
        )}
        <div>
          <h2 id="teachers-card-title" className="text-[18px] font-bold leading-snug">
            {live ? t({ en: "Meet your French teachers", fr: "Découvrez vos professeurs de français" }) : t({ en: "French teachers are coming to Parlé 7", fr: "Des professeurs de français arrivent sur Parlé 7" })}
          </h2>
          <p className="mt-1 text-[14.5px] leading-snug text-white/90">{t({ en: "One-to-one help for TEF and TCF Canada, right here in the app.", fr: "Une aide individuelle pour le TEF et le TCF Canada, directement dans l’application." })}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2" aria-live="polite">
        {live ? (
          <Link href="/app/instructors" className="inline-flex h-12 items-center rounded-full bg-white px-6 text-[15.5px] font-bold text-navy" data-testid="teachers-see">
            {t({ en: "See the teachers", fr: "Voir les professeurs" })}
          </Link>
        ) : state === "done" || (card.kind === "soon" && card.asked) ? (
          <p className="flex min-h-12 items-center gap-2 text-[15px] font-semibold" data-testid="teachers-done">
            <Check size={20} className="shrink-0" aria-hidden /> {t({ en: "You’re on the list. You’ll see them here as soon as they open.", fr: "C’est noté. Vous les verrez ici dès l’ouverture." })}
          </p>
        ) : (
          <>
            <button type="button" onClick={notify} disabled={state === "busy"} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15.5px] font-bold text-navy disabled:opacity-60" data-testid="teachers-notify">
              {state === "busy" ? <Loader2 size={18} className="animate-spin" /> : <Bell size={18} />} {t({ en: "Notify me", fr: "Me prévenir" })}
            </button>
            <Link href="/app/instructors" className="inline-flex h-12 items-center rounded-full px-4 text-[15.5px] font-bold text-white hover:bg-white/10" data-testid="teachers-more">
              {t({ en: "Learn more", fr: "En savoir plus" })}
            </Link>
            {state === "error" && <p role="alert" className="w-full text-[14px]">{t({ en: "That didn’t save. Check your connection and try again.", fr: "Rien n’a été enregistré. Vérifiez votre connexion et réessayez." })}</p>}
          </>
        )}
      </div>
    </section>
  );
}
