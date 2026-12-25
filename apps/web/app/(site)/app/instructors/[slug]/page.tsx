"use client";

/**
 * Instructor profile (learner), laid out like the team's sketch: portrait with About, who they are with Book demo, services with
 * prices and availability, reviews and results, ask or write, footer. One red action on the page: Book demo.
 */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, GraduationCap } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { cleanHours, DEMO_MINUTES, hoursLines, servicesOf, zoneCity } from "@/lib/instructors/intro";
import { FREE_CANCEL_HOURS, money } from "@/lib/instructors/money";
import type { InstructorProfile } from "@/lib/instructors/shared";
import { AskCard } from "@/components/instructors/AskCard";
import { InstructorPhoto, fmtWhen } from "@/components/instructors/bits";
import { AboutSheet, DemoSheet, ReviewSheet } from "@/components/instructors/ProfileSheets";
import { ReviewsRail } from "@/components/instructors/ReviewsRail";

export default function InstructorProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const router = useRouter();
  const [p, setP] = useState<InstructorProfile | null | undefined>(undefined);
  const [sheet, setSheet] = useState<null | "about" | "demo" | "review">(null);
  const [msg, setMsg] = useState("");
  const msgRef = useRef<HTMLTextAreaElement>(null);

  // phones: the fixed button comes in once the first one has scrolled away, and steps aside for the second
  const hero = useRef<HTMLDivElement>(null);
  const lower = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!p) return;
    const look = () => {
      const a = hero.current?.getBoundingClientRect();
      const b = lower.current?.getBoundingClientRect();
      if (a && b) setAway(a.bottom < 60 && (b.top > innerHeight - 90 || b.bottom < 60));
    };
    look();
    addEventListener("scroll", look, { passive: true });
    addEventListener("resize", look);
    return () => {
      removeEventListener("scroll", look);
      removeEventListener("resize", look);
    };
  }, [p]);

  const load = () => data.instructorGet(slug).then(setP).catch(() => setP(null));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (p === undefined)
    return (
      <div className="grid gap-4 md:grid-cols-12" aria-busy="true">
        <div className="h-[440px] animate-pulse rounded-[32px] bg-white md:col-span-5" />
        <div className="h-[440px] animate-pulse rounded-[32px] bg-white md:col-span-7" />
      </div>
    );
  if (p === null)
    return (
      <div className="mx-auto max-w-xl rounded-[32px] bg-white p-8 text-center">
        <GraduationCap className="mx-auto text-slate-ink" size={32} aria-hidden />
        <p className="mt-3 text-[17px] font-bold">{t({ en: "This profile isn’t available.", fr: "Ce profil n’est pas disponible." })}</p>
        <Link href="/app/instructors" className="mt-4 inline-flex h-11 items-center rounded-full bg-ink-900 px-5 text-[14.5px] font-bold text-white">
          {t({ en: "See all instructors", fr: "Voir tous les professeurs" })}
        </Link>
      </div>
    );

  const first = p.name.split(" ")[0];
  const toThread = (id: string) => router.push(`/app/instructors/messages?t=${id}`);
  const services = servicesOf(p, fr);
  const hours = cleanHours(p.hours);
  const taught = new Set(hours.map((h) => h.day));
  const next = p.demo_slots?.[0];
  const stats = [
    p.years_teaching != null && { value: String(p.years_teaching), label: t({ en: p.years_teaching === 1 ? "year teaching" : "years teaching", fr: p.years_teaching <= 1 ? "an d’expérience" : "ans d’expérience" }) },
    !!p.learners_taught && { value: `${p.learners_taught}+`, label: t({ en: "learners taught", fr: "apprenants formés" }) },
    p.rating != null && { value: p.rating.toFixed(1).replace(".", fr ? "," : "."), label: t({ en: `from ${p.reviews} ${p.reviews === 1 ? "review" : "reviews"}`, fr: `sur ${p.reviews} avis` }) },
    p.languages.length > 0 && { value: String(p.languages.length), label: t({ en: p.languages.length === 1 ? "language" : "languages", fr: p.languages.length === 1 ? "langue" : "langues" }) },
  ].filter(Boolean) as { value: string; label: string }[];

  // The one red action. Without demo booking (or once a demo is asked for) it leads to the conversation instead.
  const demo = p.my_demo;
  const cta = demo
    ? { text: demo.over ? t({ en: "Open conversation", fr: "Ouvrir la conversation" }) : demo.confirmed ? t({ en: "See your demo", fr: "Voir votre démo" }) : t({ en: "Demo requested", fr: "Démo demandée" }), go: () => p.my_thread && toThread(p.my_thread) }
    : p.demo_slots
      ? { text: t({ en: "Book demo", fr: "Réserver une démo" }), go: () => setSheet("demo") }
      : p.my_thread
        ? { text: t({ en: "Open conversation", fr: "Ouvrir la conversation" }), go: () => toThread(p.my_thread!) }
        : { text: t({ en: `Message ${first}`, fr: `Écrire à ${first}` }), go: () => msgRef.current?.focus() };
  const off = p.status !== "live" && !p.preview && !p.my_thread;
  const button = (tid: string, className?: string) => (
    <button type="button" onClick={cta.go} disabled={off} className={cn("inline-flex h-13 items-center justify-center rounded-full bg-maple px-8 text-[17px] font-bold text-white transition hover:bg-[#b00f17] active:scale-[0.98] disabled:opacity-45", className)} data-testid={tid}>
      {cta.text}
    </button>
  );
  const ctaNote = demo && !demo.over ? fmtWhen(demo.starts_at, locale) : !demo && p.demo_slots ? t({ en: `Free, ${DEMO_MINUTES} minutes`, fr: `Gratuit, ${DEMO_MINUTES} minutes` }) : null;
  const badge = p.preview ? t({ en: "Draft, only staff can see it", fr: "Brouillon, visible par l’équipe" }) : p.status === "paused" ? t({ en: "Not taking new learners", fr: "Complet pour le moment" }) : null;

  return (
    <div className="pb-20 text-navy md:pb-0" data-testid="instructor-profile">
      <Link href="/app/instructors" className="inline-flex items-center gap-1.5 py-1 text-[15px] font-semibold text-slate-ink hover:text-navy">
        <ArrowLeft size={17} aria-hidden /> {t({ en: "All instructors", fr: "Tous les professeurs" })}
      </Link>

      <div className="mt-3 grid gap-4 md:grid-cols-12">
        {/* portrait */}
        <section className="relative aspect-square overflow-hidden rounded-[32px] bg-[#dce6f5] md:col-span-5 md:aspect-auto md:min-h-[480px]">
          <InstructorPhoto name={p.name} path={p.photo_path} rounded="rounded-none" className="absolute inset-0 h-full w-full text-[72px]" />
          {badge && <span className="absolute left-5 top-5 rounded-full bg-white px-4 py-1.5 text-[13.5px] font-bold">{badge}</span>}
          <button type="button" onClick={() => setSheet("about")} className="absolute bottom-6 left-1/2 h-12 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-8 text-[16px] font-bold shadow-[0_6px_24px_rgba(10,26,80,0.18)] transition hover:bg-light active:scale-[0.98]" data-testid="about">
            {t({ en: "About", fr: "À propos" })}
          </button>
        </section>

        {/* who they are */}
        <section className="flex flex-col rounded-[32px] bg-white p-6 sm:p-9 md:col-span-7">
          <h1 className="font-display text-[42px] font-bold leading-[1.02] tracking-[-0.02em] sm:text-[54px]">{p.name}</h1>
          {p.headline && <p className="mt-4 max-w-[26ch] text-[21px] font-semibold leading-snug sm:text-[24px]">{p.headline}</p>}
          {(p.city || p.country) && <p className="mt-2 text-[16px] text-slate-ink">{[p.city, p.country].filter(Boolean).join(", ")}</p>}
          <ul className={cn("mt-8 grid gap-3", stats.length === 3 ? "grid-cols-3" : "grid-cols-2 lg:grid-cols-4")}>
            {stats.map((s) => (
              <li key={s.label} className="min-w-0 rounded-[22px] bg-light px-3.5 py-4 sm:px-4">
                <span className="block text-[30px] font-bold leading-none tracking-[-0.02em]">{s.value}</span>
                <span className="mt-2 block text-[13.5px] leading-tight text-slate-ink">{s.label}</span>
              </li>
            ))}
          </ul>
          <div ref={hero} className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-8">
            {button("book-demo", "w-full sm:w-auto")}
            {ctaNote && <span className="w-full text-center text-[15px] text-slate-ink sm:w-auto">{ctaNote}</span>}
          </div>
        </section>

        {/* services and availability */}
        <section className="grid gap-9 rounded-[32px] bg-ink-900 p-6 text-white sm:p-9 md:col-span-12 md:grid-cols-[1fr_280px] md:gap-12" data-testid="services">
          <div>
            <h2 className="text-[30px] font-bold leading-tight sm:text-[36px]">{t({ en: "Services", fr: "Services" })}</h2>
            {services.length ? (
              <ol className="mt-4">
                {services.map((s, i) => (
                  <li key={i} className="border-t border-white/15 first:border-t-0">
                    <button
                      type="button"
                      disabled={off}
                      onClick={() => {
                        setMsg(fr ? `Bonjour ${first} ! « ${s.title} » m’intéresse.` : `Hi ${first}! I’m interested in “${s.title}”.`);
                        msgRef.current?.focus();
                      }}
                      className="group flex w-full items-baseline gap-4 py-4 text-left sm:gap-5"
                      data-testid="service"
                    >
                      <span className="w-5 shrink-0 text-[19px] font-bold text-white/60">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[19px] font-bold leading-snug underline-offset-4 group-hover:underline">{s.title}</span>
                        {s.detail && <span className="mt-0.5 block text-[15px] leading-snug text-white/75">{s.detail}</span>}
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[26px] font-bold leading-none">{money(s.price_cents, locale)}</span>
                        <span className="mt-1 block text-[14px] text-white/75">{s.minutes} min</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-[18px] leading-relaxed text-white/85">{[...p.formats, ...p.specialties].join(", ") || t({ en: `Ask ${first} what they offer.`, fr: `Demandez à ${first} ce qui est proposé.` })}</p>
            )}
          </div>
          <div className="flex flex-col">
            <h3 className="text-[22px] font-bold">{t({ en: "Availability", fr: "Disponibilités" })}</h3>
            {hours.length > 0 ? (
              <>
                <div className="mt-4 grid grid-cols-7 gap-1.5" aria-hidden>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <span key={d} className={cn("grid aspect-square place-items-center rounded-full text-[14px] font-bold", taught.has(d) ? "bg-white text-ink-900" : "bg-white/10 text-white/60")}>
                      {(fr ? "DLMMJVS" : "SMTWTFS")[d]}
                    </span>
                  ))}
                </div>
                <ul className="mt-4 space-y-1.5 text-[16px]">
                  {hoursLines(hours, fr).map((h) => (
                    <li key={h.days + h.time} className="flex justify-between gap-3">
                      <span className="font-bold">{h.days}</span>
                      <span className="text-white/85">{h.time}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[14px] text-white/75">{t({ en: `${zoneCity(p.timezone)} time.`, fr: `Heure de ${zoneCity(p.timezone)}.` })}</p>
                {next && <p className="mt-4 text-[15px] font-semibold">{t({ en: `Next demo for you: ${fmtWhen(next, locale)}`, fr: `Prochaine démo pour vous : ${fmtWhen(next, locale)}` })}</p>}
              </>
            ) : (
              <p className="mt-3 text-[16px] leading-relaxed text-white/85">{p.availability || t({ en: `Ask ${first} for a time that suits you.`, fr: `Demandez à ${first} une heure qui vous convient.` })}</p>
            )}
            <div ref={lower} className="mt-auto pt-6">
              {button("book-demo-2", "w-full")}
            </div>
          </div>
        </section>

        <div className="grid min-w-0 grid-cols-1 md:col-span-7 lg:col-span-8">
          <ReviewsRail p={p} onRate={p.can_review ? () => setSheet("review") : undefined} />
        </div>
        <div className="grid min-w-0 grid-cols-1 md:col-span-5 lg:col-span-4">
          <AskCard p={p} msg={msg} setMsg={setMsg} msgRef={msgRef} onSent={toThread} />
        </div>
      </div>

      <footer className="mt-10 border-t border-navy/10 pt-7 text-[14.5px] leading-relaxed text-slate-ink">
        <div className="grid gap-6 sm:grid-cols-3">
          {services.length > 0 && (
            <p>
              <b className="block text-navy">{t({ en: "Your money is protected", fr: "Votre argent est protégé" })}</b>
              {t({ en: `You pay Parlé 7, and we hold it until the session is done. Full refund until ${FREE_CANCEL_HOURS} hours before.`, fr: `Vous payez Parlé 7, et nous gardons l’argent jusqu’à la fin de la séance. Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant.` })}
            </p>
          )}
          <p>
            <b className="block text-navy">{t({ en: "Everything stays on Parlé 7", fr: "Tout reste sur Parlé 7" })}</b>
            {t({ en: "Chat, sessions and notes are here, so we can help if something goes wrong. Contact details are hidden.", fr: "Discussions, séances et notes sont ici, pour que nous puissions aider en cas de souci. Les coordonnées sont masquées." })}
          </p>
          <p>
            <b className="block text-navy">{t({ en: "Live on Google Meet", fr: "En direct sur Google Meet" })}</b>
            {t({ en: "One link, one tap. It opens in your messages 15 minutes before you start.", fr: "Un lien, une touche. Il s’ouvre dans vos messages 15 minutes avant le début." })}
          </p>
        </div>
        <nav className="mt-6 flex flex-wrap gap-x-6 gap-y-1 border-t border-navy/10 pt-4 font-semibold text-navy" aria-label={t({ en: "More", fr: "Plus" })}>
          {[
            ["/app/instructors", t({ en: "All instructors", fr: "Tous les professeurs" })],
            ["/app/instructors/messages", t({ en: "My messages", fr: "Mes messages" })],
            [fr ? "/fr/enseigner" : "/teach", t({ en: "Teach on Parlé 7", fr: "Enseigner sur Parlé 7" })],
            [fr ? "/fr/conditions" : "/terms", t({ en: "Terms", fr: "Conditions" })],
            [fr ? "/fr/confidentialite" : "/privacy", t({ en: "Privacy", fr: "Confidentialité" })],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="py-1.5 underline-offset-4 hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </footer>

      {/* phone: the one action stays in reach */}
      {away && !sheet && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 px-4 md:hidden">
          {button("book-demo-phone", "w-full shadow-[0_8px_24px_rgba(10,26,80,0.28)]")}
        </div>
      )}

      {sheet === "about" && <AboutSheet p={p} onClose={() => setSheet(null)} />}
      {sheet === "demo" && <DemoSheet p={p} onClose={() => setSheet(null)} onDone={toThread} onGone={() => void load()} />}
      {sheet === "review" && <ReviewSheet p={p} onClose={() => setSheet(null)} onDone={() => (setSheet(null), void load())} />}
    </div>
  );
}
