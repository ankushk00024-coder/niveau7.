"use client";

/**
 * Instructors (learner): "Launching soon" until the first instructor is published from the admin, then a bento grid of
 * instructor cards (photo, name, years teaching, specialties, rating). A card opens the full profile; "Connect" starts a
 * conversation that stays on Parlé 7.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, BadgeCheck, Bell, Check, GraduationCap, Loader2, MessagesSquare, NotebookPen, ShieldCheck, Sparkles, Star, Users, Video } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { money } from "@/lib/instructors/money";
import { yearsLabel, type InstructorCard, type InstructorsList } from "@/lib/instructors/shared";
import { Chips, InstructorPhoto, SafetyNote } from "@/components/instructors/bits";

const FILTERS: { key: string; label: { en: string; fr: string }; match: (c: InstructorCard) => boolean }[] = [
  { key: "all", label: { en: "All", fr: "Tous" }, match: () => true },
  { key: "tef", label: { en: "TEF Canada", fr: "TEF Canada" }, match: (c) => [...c.exams, ...c.specialties].some((x) => /tef/i.test(x)) },
  { key: "tcf", label: { en: "TCF Canada", fr: "TCF Canada" }, match: (c) => [...c.exams, ...c.specialties].some((x) => /tcf/i.test(x)) },
  { key: "speak", label: { en: "Speaking", fr: "Oral" }, match: (c) => c.specialties.some((x) => /speak|oral|conversation|pronunc/i.test(x)) },
  { key: "write", label: { en: "Writing", fr: "Écrit" }, match: (c) => c.specialties.some((x) => /writ|écrit/i.test(x)) },
  { key: "begin", label: { en: "Beginners", fr: "Débutants" }, match: (c) => c.levels.includes("A1") || c.specialties.some((x) => /begin|début/i.test(x)) },
];

export default function InstructorsPage() {
  const { t } = useI18n();
  const [d, setD] = useState<InstructorsList | null>(null);
  useEffect(() => {
    data.instructorsList().then(setD).catch(() => setD({ live: [], interested: false, unread: 0 }));
  }, []);

  if (!d)
    return (
      <div className="mx-auto max-w-6xl space-y-4" aria-busy="true">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-white" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-72 animate-pulse rounded-[26px] bg-white md:col-span-2" />
          <div className="h-72 animate-pulse rounded-[26px] bg-white" />
        </div>
      </div>
    );
  return d.live.length ? <Directory d={d} /> : <LaunchingSoon interested={d.interested} unread={d.unread} t={t} />;
}

// ── before the first instructor goes live ──────────────────────────────────────────────────────────────────────────────
function LaunchingSoon({ interested, unread, t }: { interested: boolean; unread: number; t: ReturnType<typeof useI18n>["t"] }) {
  const reduce = useReducedMotion();
  const [on, setOn] = useState(interested);
  const [busy, setBusy] = useState(false);
  const tiles = [
    { icon: BadgeCheck, title: { en: "Hand-picked teachers", fr: "Professeurs sélectionnés" }, body: { en: "Every instructor is reviewed by our team: real teaching experience, checked evidence.", fr: "Chaque professeur est vérifié par notre équipe : vraie expérience, preuves contrôlées." } },
    { icon: MessagesSquare, title: { en: "Chat in the app", fr: "Discussion dans l’app" }, body: { en: "Ask questions and plan your lessons right here, safely.", fr: "Posez vos questions et planifiez vos cours ici, en toute sécurité." } },
    { icon: Video, title: { en: "Live on Google Meet", fr: "En direct sur Google Meet" }, body: { en: "One-to-one sessions, booked and joined from Parlé 7.", fr: "Séances individuelles, réservées et rejointes depuis Parlé 7." } },
    { icon: NotebookPen, title: { en: "Notes that stay", fr: "Des notes qui restent" }, body: { en: "Your teacher’s notes and corrections, saved in your account.", fr: "Les notes et corrections de votre professeur, gardées dans votre compte." } },
  ];
  return (
    <div className="mx-auto max-w-6xl space-y-5" data-testid="instructors-soon">
      <div className="grid gap-4 md:grid-cols-3">
        <motion.section
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8 md:col-span-2 md:row-span-2"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-maple-400 px-3 py-1 text-[12.5px] font-bold">
            <Sparkles size={13} aria-hidden /> {t({ en: "Launching soon", fr: "Bientôt disponible" })}
          </span>
          <h1 className="mt-5 font-display text-[2rem] font-bold leading-[1.1] sm:text-[2.6rem]">
            {t({ en: "Your own French teacher, right inside Parlé 7.", fr: "Votre propre professeur de français, directement dans Parlé 7." })}
          </h1>
          <p className="mt-3 max-w-xl text-[15.5px] text-white/80">
            {t({
              en: "One-to-one guidance from instructors who know TEF and TCF Canada inside out. Find the right teacher, chat, meet live and keep every note, all in one place.",
              fr: "Un accompagnement individuel par des professeurs qui connaissent parfaitement le TEF et le TCF Canada. Trouvez le bon professeur, discutez, rencontrez-vous en direct et gardez chaque note, au même endroit.",
            })}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {on ? (
              <span className="inline-flex h-12 items-center gap-2 rounded-full bg-white/12 px-5 text-[15px] font-bold" data-testid="notify-on">
                <Check size={18} /> {t({ en: "You’ll be the first to know", fr: "Vous serez prévenu en premier" })}
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await data.instructorInterest().catch(() => {});
                  setOn(true);
                  setBusy(false);
                }}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-maple-400 px-6 text-[15px] font-bold text-white transition hover:bg-maple disabled:opacity-60"
                data-testid="notify-me"
              >
                {busy ? <Loader2 size={17} className="animate-spin" /> : <Bell size={17} />} {t({ en: "Notify me when it opens", fr: "Me prévenir à l’ouverture" })}
              </button>
            )}
            {unread > 0 && (
              <Link href="/app/instructors/messages" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-bold text-navy">
                <MessagesSquare size={17} /> {t({ en: "My messages", fr: "Mes messages" })}
              </Link>
            )}
          </div>
          {/* the brand's mark, drawn large and quiet in the corner */}
          <GraduationCap size={220} className="pointer-events-none absolute -bottom-10 -right-8 text-white/[0.06]" aria-hidden />
        </motion.section>
        {tiles.slice(0, 2).map((x, i) => (
          <Tile key={i} i={i} icon={x.icon} title={t(x.title)} body={t(x.body)} />
        ))}
        {tiles.slice(2).map((x, i) => (
          <Tile key={i + 2} i={i + 2} icon={x.icon} title={t(x.title)} body={t(x.body)} />
        ))}
        <motion.section
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col justify-between rounded-[26px] bg-maple-400 p-5 text-white"
        >
          <div>
            <GraduationCap size={26} aria-hidden />
            <p className="mt-3 text-[18px] font-bold leading-snug">{t({ en: "Do you teach French?", fr: "Vous enseignez le français ?" })}</p>
            <p className="mt-1 text-[13.5px] text-white/85">{t({ en: "Apply to teach Parlé 7 learners. Applying is free.", fr: "Postulez pour enseigner aux apprenants Parlé 7. C’est gratuit." })}</p>
          </div>
          <Link href="/teach" className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-bold underline underline-offset-4">
            {t({ en: "Apply to teach", fr: "Postuler" })} <ArrowUpRight size={15} />
          </Link>
        </motion.section>
      </div>
      <SafetyNote />
    </div>
  );
}

function Tile({ icon: Icon, title, body, i }: { icon: typeof Video; title: string; body: string; i: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.06 * (i + 1) }}
      className="rounded-[26px] border border-navy/[0.06] bg-white p-5"
    >
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-light text-ink-900">
        <Icon size={21} aria-hidden />
      </span>
      <p className="mt-3 text-[17px] font-bold text-navy">{title}</p>
      <p className="mt-1 text-[14px] text-slate-ink">{body}</p>
    </motion.section>
  );
}

// ── the directory ────────────────────────────────────────────────────────────────────────────────────────────────────
function Directory({ d }: { d: InstructorsList }) {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const [f, setF] = useState("all");
  const list = useMemo(() => d.live.filter(FILTERS.find((x) => x.key === f)!.match), [d.live, f]);
  return (
    <div className="mx-auto max-w-6xl space-y-5" data-testid="instructors-directory">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[1.9rem] font-bold leading-tight text-ink">{t({ en: "Instructors", fr: "Professeurs" })}</h1>
          <p className="text-[15px] text-slate-ink">
            {t({ en: "One-to-one help from hand-picked French teachers. Chat, meet live and keep your notes on Parlé 7.", fr: "Un accompagnement individuel par des professeurs sélectionnés. Discutez, rencontrez-vous en direct et gardez vos notes sur Parlé 7." })}
          </p>
        </div>
        <Link href="/app/instructors/messages" className="relative inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14.5px] font-bold text-navy shadow-sm">
          <MessagesSquare size={17} /> {t({ en: "My messages", fr: "Mes messages" })}
          {d.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-maple-400 px-1 text-[11px] font-bold text-white">{d.unread}</span>}
        </Link>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label={t({ en: "Filter", fr: "Filtrer" })}>
        {FILTERS.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={f === x.key}
            onClick={() => setF(x.key)}
            className={cn("h-9 shrink-0 rounded-full px-4 text-[13.5px] font-bold transition", f === x.key ? "bg-ink-900 text-white" : "bg-white text-navy hover:bg-navy/[0.05]")}
          >
            {t(x.label)}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-[22px] bg-white p-8 text-center text-[15px] text-slate-ink">{t({ en: "No instructor for this filter yet.", fr: "Aucun professeur pour ce filtre pour l’instant." })}</p>
      ) : (
        <div className="grid auto-rows-auto gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="instructor-grid">
          {list.map((c, i) => (
            <Card key={c.id} c={c} big={c.featured && i < 2 && list.length > 2} fr={fr} i={i} />
          ))}
          <TrustTile />
        </div>
      )}
    </div>
  );
}

function Card({ c, big, fr, i }: { c: InstructorCard; big: boolean; fr: boolean; i: number }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.05 }} className={cn(big && "sm:col-span-2")}>
      <Link
        href={`/app/instructors/${c.slug}`}
        className={cn("group flex h-full overflow-hidden rounded-[26px] border border-navy/[0.06] bg-white transition hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-24px_rgba(0,38,84,0.45)]", big ? "flex-col sm:flex-row" : "flex-col")}
        data-testid="instructor-card"
      >
        <div className={cn("relative overflow-hidden bg-[#dce6f5]", big ? "aspect-[4/3] sm:aspect-auto sm:w-[46%]" : "aspect-[4/3]")}>
          <InstructorPhoto name={c.name} path={c.photo_path} rounded="rounded-none" className="h-full w-full text-[42px] transition duration-500 group-hover:scale-[1.03]" />
          {c.years_teaching != null && (
            <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[12px] font-bold text-navy shadow-sm">{yearsLabel(c.years_teaching, fr)}</span>
          )}
          {c.preview && <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[12px] font-bold text-navy shadow-sm">{t({ en: "Preview · staff only", fr: "Aperçu · équipe seulement" })}</span>}
          {c.featured && <span className="absolute right-3 top-3 rounded-full bg-maple-400 px-2.5 py-1 text-[12px] font-bold text-white">{t({ en: "Top pick", fr: "Coup de cœur" })}</span>}
        </div>
        <div className="flex flex-1 flex-col p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[18px] font-bold leading-tight text-navy">{c.name}</p>
            {c.rating != null && (
              <span className="inline-flex shrink-0 items-center gap-1 text-[13.5px] font-bold text-navy">
                <Star size={14} className="text-[#F2B705]" fill="#F2B705" aria-hidden /> {c.rating.toFixed(1)}
                <span className="font-semibold text-slate-ink">({c.reviews})</span>
              </span>
            )}
          </div>
          {c.headline && <p className={cn("mt-1 text-[14px] text-slate-ink", big ? "line-clamp-3" : "line-clamp-2")}>{c.headline}</p>}
          <div className="mt-3">
            <Chips items={[...c.exams, ...c.specialties.filter((x) => !c.exams.includes(x))]} max={big ? 5 : 3} />
          </div>
          {big && c.highlights.length > 0 && (
            <ul className="mt-4 hidden space-y-2 text-[14px] text-navy sm:block">
              {c.highlights.slice(0, 3).map((h) => (
                <li key={h} className="flex gap-2.5">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-maple" aria-hidden />
                  {h}
                </li>
              ))}
            </ul>
          )}
          {(c.from_cents ?? c.hourly_cents) != null && (
            <p className="mt-3 text-[13px] text-slate-ink" data-testid="card-price">
              {c.from_cents != null && t({ en: "From ", fr: "À partir de " })}
              <span className="text-[19px] font-bold text-navy">{money((c.from_cents ?? c.hourly_cents)!, fr ? "fr" : "en")}</span>
              {c.from_cents == null && t({ en: " an hour", fr: " l’heure" })}
            </p>
          )}
          <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-[12.5px] text-slate-ink">
            <span className="inline-flex items-center gap-1.5">
              <Users size={14} aria-hidden />
              {c.learners_taught ? t({ en: `${c.learners_taught}+ learners taught`, fr: `${c.learners_taught}+ apprenants` }) : c.languages.slice(0, 3).join(" · ")}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-navy group-hover:text-maple">
              {t({ en: "View profile", fr: "Voir le profil" })} <ArrowUpRight size={14} />
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function TrustTile() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col justify-between rounded-[26px] bg-ink-900 p-5 text-white">
      <ShieldCheck size={26} className="text-white/90" aria-hidden />
      <div className="mt-4">
        <p className="text-[17px] font-bold">{t({ en: "Safe, on Parlé 7", fr: "En sécurité, sur Parlé 7" })}</p>
        <p className="mt-1 text-[13.5px] text-white/80">
          {t({
            en: "Chats, live sessions and notes stay in your account. Never pay or meet outside Parlé 7: if something goes wrong, we can only help with what happened here.",
            fr: "Discussions, séances et notes restent dans votre compte. Ne payez et ne vous rencontrez jamais hors de Parlé 7 : nous ne pouvons aider que pour ce qui se passe ici.",
          })}
        </p>
      </div>
    </div>
  );
}
