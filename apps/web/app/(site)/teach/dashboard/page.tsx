"use client";

import { fromClock, toClock } from "@/lib/instructors/intro";
/**
 * Instructor dashboard, opened by signing in (/teach/sign-in) or from a private link (#k=…). Home: numbers, inbox, one conversation
 * at a time with two tools (schedule a Google Meet session, share notes), upcoming sessions, reviews, house rules. With an account
 * also: their profile (edit, preview, publish), earnings, and the Parlé 7 team.
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  Eye,
  ExternalLink,
  Inbox,
  KeyRound,
  Loader2,
  MessagesSquare,
  NotebookPen,
  ShieldCheck,
  Star,
  Users,
  Video,
  X,
  LogOut,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { DemoAnswer } from "@/components/instructors/DemoAnswer";
import { Chat } from "@/components/instructors/Chat";
import type { LiveThread } from "@/lib/instructors/live";
import { Chips, InstructorPhoto, SafetyNote, Stars, fmtWhen } from "@/components/instructors/bits";
import { SessionCard } from "@/components/instructors/SessionCard";
import { inZone, myZone, otherClock, zoneName } from "@/lib/instructors/zones";
import { Earnings } from "@/components/instructors/Earnings";
import { OrderCard } from "@/components/instructors/OrderCard";
import { ProfileEditor } from "@/components/instructors/studio/ProfileEditor";
import { MarketingTab } from "@/components/instructors/studio/MarketingTab";
import { TeamTab } from "@/components/instructors/studio/TeamTab";
import { keep, kept, leave } from "@/components/instructors/studio/session";
import type { MarketingItem } from "@/lib/instructors/marketing";
import type { TeacherStudio } from "@/lib/instructors/teacher";
import { money, priceFor, split, MAX_PRICE_CENTS, MIN_PRICE_CENTS, type SessionAction } from "@/lib/instructors/money";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { keyFromHash } from "@/lib/referral/shared";
import { canPlan, contactScan, normalizeMeet, REASON_TEXT, type PortalData, type PortalLearner, type PortalThread, type ThreadMessage, type ThreadOrder } from "@/lib/instructors/shared";
import { hostingPaid, portal, PortalError, signOut, teacher } from "@/lib/instructors/portal-client";

type Tab = "home" | "profile" | "earnings" | "marketing" | "team";

export default function TeachDashboard() {
  const { t, locale, setLocale } = useI18n();
  const [state, setState] = useState<"loading" | "nokey" | "invalid" | "error" | "ok">("loading");
  const [key, setKey] = useState<string | null>(null);
  const [d, setD] = useState<PortalData | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [s, setS] = useState<TeacherStudio | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);
  const [material, setMaterial] = useState<MarketingItem[] | null>(null);
  const dirty = useRef(false);

  const load = useCallback(async (k: string, quiet = false) => {
    try {
      const [r, me] = await Promise.all([portal.load(k), teacher?.load(k) ?? null]);
      setD(r);
      setS(me);
      if (me && !quiet) void teacher.marketing(k, false).then(setMaterial, () => {});
      setTab((x) => x ?? (me?.status === "draft" ? "profile" : "home")); // decided once: publishing must not move them away
      setState("ok");
    } catch (e) {
      if (quiet) return;
      setState(e instanceof PortalError && e.message === "not_found" ? "invalid" : "error");
    }
  }, []);

  useEffect(() => {
    let k = keyFromHash(window.location.hash);
    if (k) keep(k, false);
    else k = kept();
    const q = new URLSearchParams(window.location.search).get("tab");
    if (q === "profile" || q === "earnings" || q === "marketing" || q === "team") setTab(q);
    if (k && window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
    if (!k) {
      setState("nokey");
      return;
    }
    setKey(k);
    const talk = new URLSearchParams(window.location.search).get("t"); // from an e-mail: straight to that conversation
    if (talk && /^[0-9a-f-]{36}$/i.test(talk)) {
      setActive(talk);
      history.replaceState(null, "", "/teach/dashboard");
    }
    const paid = new URLSearchParams(window.location.search).get("paid");
    if (paid) history.replaceState(null, "", "/teach/dashboard?tab=earnings");
    void (paid ? hostingPaid(k, paid).catch(() => {}) : Promise.resolve()).then(() => load(k!));
    const id = setInterval(() => document.visibilityState === "visible" && void load(k!, true), 30_000);
    return () => clearInterval(id);
  }, [load]);

  if (state !== "ok" || !d || !key)
    return (
      <Frame t={t} locale={locale} setLocale={setLocale}>
        <div className="mx-auto mt-16 max-w-md rounded-[26px] bg-white p-8 text-center">
          {state === "loading" ? (
            <Loader2 className="mx-auto animate-spin text-navy" />
          ) : (
            <>
              <KeyRound className="mx-auto text-slate-ink" size={30} aria-hidden />
              <p className="mt-3 text-[17px] font-bold text-navy">
                {state === "error"
                  ? t({ en: "We couldn’t load your dashboard.", fr: "Impossible de charger votre tableau de bord." })
                  : teacher ? t({ en: "Sign in to open your dashboard.", fr: "Connectez-vous pour ouvrir votre tableau de bord." }) : t({ en: "This dashboard link isn’t valid any more.", fr: "Ce lien de tableau de bord n’est plus valide." })}
              </p>
              <p className="mt-1 text-[14px] text-slate-ink">
                {state === "error"
                  ? t({ en: "Check your connection and refresh the page.", fr: "Vérifiez votre connexion et actualisez la page." })
                  : teacher ? t({ en: "Use your e-mail and the password you chose.", fr: "Utilisez votre courriel et le mot de passe choisi." }) : t({ en: "Open the latest link we e-mailed you, or write to hello@parle7.com for a new one.", fr: "Ouvrez le dernier lien que nous vous avons envoyé, ou écrivez à hello@parle7.com pour en recevoir un nouveau." })}
              </p>
              {teacher && state !== "error" && (
                <Link href="/teach/sign-in" className="mt-5 inline-grid h-12 place-items-center rounded-full bg-maple px-8 text-[15px] font-bold text-white">
                  {t({ en: "Sign in", fr: "Se connecter" })}
                </Link>
              )}
            </>
          )}
        </div>
      </Frame>
    );
  const pct = d.money?.commission_pct ?? 0;
  const reload = () => load(key, true);
  const at: Tab = tab ?? "home";
  const go = (x: Tab) => {
    if (dirty.current && x !== at && !window.confirm(t({ en: "Leave without saving your changes?", fr: "Partir sans enregistrer vos changements ?" }))) return;
    setActive(null);
    setTab(x);
    window.scrollTo({ top: 0 });
  };

  return (
    <Frame t={t} locale={locale} setLocale={setLocale} me={d.profile} onLeave={s ? async () => {
      await signOut(key);
      leave();
      window.location.assign("/teach/sign-in");
    } : undefined}>
      {s && !active && (
        <nav className="-mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0" aria-label={t({ en: "Dashboard", fr: "Tableau de bord" })}>
          {([
            ["home", t({ en: "Home", fr: "Accueil" }), d.stats.unread],
            ["profile", t({ en: "My profile", fr: "Mon profil" }), 0],
            ...(d.money ? [["earnings", t({ en: "Earnings", fr: "Revenus" }), 0] as const] : []),
            ["marketing", t({ en: "Marketing", fr: "Marketing" }), material?.filter((m) => !m.seen_at || m.status === "changes").length ?? 0],
            ["team", t({ en: "Parlé 7 team", fr: "Équipe Parlé 7" }), 0],
          ] as const).map(([id, label, n]) => (
            <button key={id} type="button" onClick={() => go(id)} aria-current={at === id ? "page" : undefined} className={cn("inline-flex h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[15.5px] font-bold transition", at === id ? "bg-ink-900 text-white" : "bg-white text-navy hover:bg-navy/[0.05]")} data-testid={`tab-${id}`}>
              {label} {n > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-maple px-1.5 text-[12.5px] text-white">{n}</span>}
            </button>
          ))}
        </nav>
      )}
      {active ? (
        <ThreadPane k={key} rate={d.money ? { hourly: d.profile.hourly_cents ?? 4000, pct } : undefined} id={active} onBack={() => setActive(null)} onChange={() => void reload()} />
      ) : s && at === "profile" ? (
        <ProfileEditor k={key} s={s} pct={pct} reload={reload} onDirty={(x) => (dirty.current = x)} />
      ) : s && at === "earnings" && d.money ? (
        <Earnings m={d.money} s={s} k={key} reload={reload} />
      ) : s && at === "marketing" ? (
        <MarketingTab k={key} items={material} live={s.status === "live"} onItems={setMaterial} />
      ) : s && at === "team" ? (
        <TeamTab k={key} s={s} reload={reload} />
      ) : (
        <Overview d={d} onOpen={setActive} onDemo={async (thread, id, a) => { await portal.sessionStatus(key, thread, id, a); await reload(); }} todo={s && s.status === "draft" ? () => go("profile") : undefined} money={!s && d.money ? <Earnings m={d.money} s={null} k={key} reload={reload} /> : undefined} />
      )}
    </Frame>
  );
}

function Frame({ children, t, locale, setLocale, me, onLeave }: { children: React.ReactNode; t: ReturnType<typeof useI18n>["t"]; locale: string; setLocale: (l: "en" | "fr") => void; me?: PortalData["profile"]; onLeave?: () => void }) {
  return (
    <div className="min-h-dvh bg-light" data-testid="teach-dashboard">
      <header className="sticky top-0 z-30 border-b border-navy/[0.06] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Logo />
          <span className="hidden rounded-full bg-light px-3 py-1 text-[12.5px] font-bold text-navy sm:inline">{t({ en: "Instructor", fr: "Professeur" })}</span>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex rounded-full bg-light p-0.5 text-[12px] font-bold">
              {(["en", "fr"] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLocale(l)} className={cn("h-8 rounded-full px-3 uppercase", locale === l ? "bg-ink-900 text-white" : "text-navy")}>
                  {l}
                </button>
              ))}
            </div>
            {me && <InstructorPhoto name={me.name} path={me.photo_path} size={36} rounded="rounded-full" />}
            {onLeave && <button type="button" onClick={onLeave} aria-label={t({ en: "Sign out", fr: "Se déconnecter" })} className="grid h-11 min-w-11 place-items-center text-[14px] font-bold text-navy underline-offset-4 hover:underline" data-testid="sign-out"><LogOut size={19} className="sm:hidden" aria-hidden /><span className="hidden sm:inline">{t({ en: "Sign out", fr: "Se déconnecter" })}</span></button>}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">{children}</main>
    </div>
  );
}

function Overview({ d, onOpen, onDemo, todo, money }: { d: PortalData; onOpen: (id: string) => void; onDemo: (thread: string, id: string, a: "came" | "missed" | "undo") => Promise<void>; todo?: () => void; money?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const [all, setAll] = useState(false);
  const fr = locale === "fr";
  const ask = d.upcoming.filter((x) => x.demo && !x.meet_url);
  const first = d.profile.name.split(" ")[0];
  const statusLabel: Record<string, { en: string; fr: string }> = {
    live: { en: "Live on Parlé 7", fr: "En ligne sur Parlé 7" },
    draft: { en: "Profile in preparation", fr: "Profil en préparation" },
    paused: { en: "Paused: not taking new learners", fr: "En pause : pas de nouveaux apprenants" },
  };
  const tiles = [
    { icon: Users, value: d.stats.learners, label: t({ en: "learners reached out", fr: "apprenants vous ont contacté" }), sub: d.stats.new_7d ? t({ en: `+${d.stats.new_7d} this week`, fr: `+${d.stats.new_7d} cette semaine` }) : null },
    { icon: Inbox, value: d.stats.unread, label: t({ en: "unread messages", fr: "messages non lus" }), sub: null, hot: d.stats.unread > 0 },
    { icon: CalendarClock, value: d.stats.sessions_upcoming, label: t({ en: "upcoming sessions", fr: "séances à venir" }), sub: null },
    { icon: Video, value: d.stats.sessions_done, label: t({ en: "sessions taught", fr: "séances données" }), sub: null },
    { icon: NotebookPen, value: d.stats.notes, label: t({ en: "notes shared", fr: "notes partagées" }), sub: null },
    { icon: Star, value: d.profile.rating != null ? d.profile.rating.toFixed(1) : "—", label: t({ en: d.profile.reviews === 1 ? "1 review" : `${d.profile.reviews} reviews`, fr: `${d.profile.reviews} avis` }), sub: null },
  ];
  const fade = (i: number) => (reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.04 * i } });
  return (
    <div className="space-y-4">
      {(ask.length > 0 || !!d.demos?.length) && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={t({ en: "Demo calls that need you", fr: "Démos qui vous attendent" })} data-testid="demo-todo">
          {d.demos?.map((x) => (
            <div key={x.id} className="rounded-[24px] bg-white p-5 text-navy" data-testid="demo-card">
              <p className="text-[13.5px] text-slate-ink">{t({ en: `Demo with ${x.learner.name}`, fr: `Démo avec ${x.learner.name}` })}, {inZone(x.starts_at, myZone(), fr)}</p>
              <DemoAnswer s={x} name={x.learner.name.split(" ")[0]} onAct={(a) => onDemo(x.thread_id, x.id, a as "came" | "missed" | "undo")} />
            </div>
          ))}
          {ask.map((x) => (
            <button key={x.id} type="button" onClick={() => onOpen(x.thread_id)} className="rounded-[24px] bg-white p-5 text-left text-navy" data-testid="demo-to-confirm">
              <span className="block text-[16px] font-bold">{t({ en: `${x.learner.name} is waiting for your answer`, fr: `${x.learner.name} attend votre réponse` })}</span>
              <span className="mt-0.5 block text-[13.5px] text-slate-ink">{t({ en: "Demo", fr: "Démo" })}, {inZone(x.starts_at, myZone(), fr)}</span>
              <span className="mt-3 grid h-12 place-items-center rounded-xl bg-maple text-[14.5px] font-bold text-white">{t({ en: "Confirm the demo", fr: "Confirmer la démo" })}</span>
            </button>
          ))}
        </section>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <motion.section {...fade(0)} className="relative overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white col-span-2 lg:row-span-2">
          <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-bold", d.profile.status === "live" ? "bg-[#0b7a5a] text-white" : "bg-white/12 text-white")}>
            <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden /> {t(statusLabel[d.profile.status] ?? statusLabel.draft)}
          </span>
          <h1 className="mt-4 font-display text-[2rem] font-bold leading-tight">{t({ en: `Bonjour ${first} 👋`, fr: `Bonjour ${first} 👋` })}</h1>
          <p className="mt-1.5 max-w-md text-[15px] text-white/80">
            {d.stats.unread > 0
              ? t({ en: `${d.stats.unread} ${d.stats.unread === 1 ? "message is" : "messages are"} waiting for you.`, fr: `${d.stats.unread} ${d.stats.unread === 1 ? "message vous attend" : "messages vous attendent"}.` })
              : t({ en: "You’re all caught up. Nice work.", fr: "Vous êtes à jour. Bravo." })}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <InstructorPhoto name={d.profile.name} path={d.profile.photo_path} size={56} rounded="rounded-2xl" />
            <div>
              <p className="text-[16px] font-bold">{d.profile.name}</p>
              {d.profile.headline && <p className="text-[13px] text-white/75">{d.profile.headline}</p>}
            </div>
          </div>
          <div className="mt-4">
            <Chips items={[...d.profile.exams, ...d.profile.specialties]} tone="dark" max={6} />
          </div>
        </motion.section>
        {tiles.map((x, i) => (
          <motion.div key={i} {...fade(i + 1)} className={cn("rounded-[24px] p-4", x.hot ? "bg-maple text-white" : "border border-navy/[0.06] bg-white text-navy")}>
            <x.icon size={18} className={x.hot ? "text-white" : "text-slate-ink"} aria-hidden />
            <p className="mt-2 text-[28px] font-bold leading-none">{x.value}</p>
            <p className={cn("mt-1 text-[12.5px]", x.hot ? "text-white" : "text-slate-ink")}>{x.label}</p>
            {x.sub && <p className="mt-1 text-[12px] font-bold text-[#0b7a5a]">{x.sub}</p>}
          </motion.div>
        ))}
      </div>

      {todo && (
        <button type="button" onClick={todo} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-[28px] bg-white p-5 text-left text-navy sm:p-6">
          <span className="text-[18px] font-bold">{t({ en: "Finish your profile so learners can find you", fr: "Terminez votre profil pour que les apprenants vous trouvent" })}</span>
          <span className="grid h-12 place-items-center rounded-full bg-maple px-7 text-[15px] font-bold text-white">{t({ en: "Continue", fr: "Continuer" })}</span>
        </button>
      )}
      {money}

      <div className="grid gap-4 lg:grid-cols-3">
        <motion.section {...fade(7)} className="rounded-[26px] border border-navy/[0.06] bg-white lg:col-span-2" data-testid="teach-inbox">
          <div className="flex items-center justify-between border-b border-navy/[0.06] px-5 py-4">
            <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy">
              <MessagesSquare size={18} /> {t({ en: "Your learners", fr: "Vos apprenants" })}
            </h2>
            <span className="text-[12.5px] text-slate-ink">{t({ en: `${d.threads.length} conversations`, fr: `${d.threads.length} conversations` })}</span>
          </div>
          {d.threads.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="mx-auto text-slate-ink" size={28} aria-hidden />
              <p className="mt-2 text-[15px] font-bold text-navy">{t({ en: "No learner has reached out yet", fr: "Aucun apprenant ne vous a encore contacté" })}</p>
              <p className="mt-1 text-[13.5px] text-slate-ink">
                {d.profile.status === "live"
                  ? t({ en: "Your profile is live. New conversations appear here, and we e-mail you when someone writes.", fr: "Votre profil est en ligne. Les nouvelles conversations apparaissent ici, et nous vous écrivons quand quelqu’un vous contacte." })
                  : t({ en: "Once your profile is live, learners can contact you here.", fr: "Dès que votre profil sera en ligne, les apprenants pourront vous contacter ici." })}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-navy/[0.05] p-1.5">
              {d.threads.map((th) => (
                <li key={th.id}>
                  <button type="button" onClick={() => onOpen(th.id)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-light" data-testid="teach-thread">
                    <LearnerBadge l={th.learner} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-bold text-navy">{th.learner.name}</span>
                        <span className="shrink-0 text-[11.5px] text-slate-ink">{fmtWhen(th.last_message_at, locale, false)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn("truncate text-[13px]", th.unread ? "font-bold text-navy" : "text-slate-ink")}>{th.last?.body ?? ""}</span>
                        {th.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-maple px-1 text-[11px] font-bold text-white">{th.unread}</span>}
                      </span>
                      <LearnerMeta l={th.learner} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.section>

        <div className="space-y-4">
          <motion.section {...fade(8)} className="rounded-[26px] bg-ink-900 p-5 text-white">
            <h2 className="flex items-center gap-2 text-[15px] font-bold">
              <CalendarClock size={17} /> {t({ en: "Upcoming sessions", fr: "Séances à venir" })}
            </h2>
            {d.upcoming.length === 0 ? (
              <p className="mt-3 text-[13.5px] text-white/75">{t({ en: "Schedule one from a conversation with “Schedule session”.", fr: "Planifiez-en une depuis une conversation avec « Planifier une séance »." })}</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {d.upcoming.slice(0, 5).map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => onOpen(s.thread_id)} className="w-full rounded-2xl bg-white/[0.08] p-3 text-left hover:bg-white/[0.12]">
                      <span className="block text-[14px] font-bold">{s.title}</span>
                      <span className="block text-[12.5px] text-white/75">
                        {inZone(s.starts_at, myZone(), locale === "fr")}, {s.minutes} min
                      </span>
                      <span className="block text-[12.5px] text-white/75">
                        {t({ en: "With", fr: "Avec" })} {s.learner.name}{(() => { const x = otherClock(s.starts_at, myZone(), s.learner.timezone, locale === "fr"); return x ? t({ en: `, ${x} for them`, fr: `, ${x} pour cette personne` }) : ""; })()}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.section>
          <motion.section {...fade(9)} className="rounded-[26px] border border-navy/[0.06] bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy">
              <Star size={17} /> {t({ en: "Reviews", fr: "Avis" })}
            </h2>
            {d.reviews.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-slate-ink">{t({ en: "Learners can review you after a live session on Parlé 7.", fr: "Les apprenants peuvent vous évaluer après une séance sur Parlé 7." })}</p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {(all ? d.reviews : d.reviews.slice(0, 4)).map((r, i) => (
                  <li key={i} className="rounded-2xl bg-light p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-bold text-navy">{r.name}</span>
                      <Stars value={r.rating} size={13} />
                    </div>
                    {r.body && <p className="mt-1 text-[13px] text-navy">{r.body}</p>}
                  </li>
                ))}
                {d.reviews.length > 4 && !all && (
                  <li>
                    <button type="button" onClick={() => setAll(true)} className="h-11 w-full rounded-2xl bg-light text-[13.5px] font-bold text-navy" data-testid="all-reviews">{t({ en: `Show all ${d.reviews.length} reviews`, fr: `Voir les ${d.reviews.length} avis` })}</button>
                  </li>
                )}
              </ul>
            )}
          </motion.section>
          <motion.section {...fade(10)} className="rounded-[26px] border border-navy/[0.06] bg-white p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-navy">
              <ShieldCheck size={17} className="text-mint" /> {t({ en: "How Parlé 7 works", fr: "Comment fonctionne Parlé 7" })}
            </h2>
            <ul className="mt-2 space-y-1.5 text-[13px] text-navy">
              <li>• {t({ en: "Chat with learners only here. Phone numbers, e-mails, links and other apps are hidden automatically.", fr: "Discutez avec les apprenants uniquement ici. Numéros, courriels, liens et autres applis sont masqués automatiquement." })}</li>
              <li>• {t({ en: "Meet with “Schedule session”: it sends a Google Meet card the learner joins from Parlé 7.", fr: "Rencontrez-vous avec « Planifier une séance » : une carte Google Meet que l’apprenant rejoint depuis Parlé 7." })}</li>
              <li>• {t({ en: "Share corrections and lessons with “Share notes”: they stay in the learner’s account.", fr: "Partagez corrections et leçons avec « Partager des notes » : elles restent dans le compte de l’apprenant." })}</li>
              <li>• {t({ en: "Payments go through Parlé 7 only. Taking learners or payments elsewhere ends a listing.", fr: "Les paiements passent uniquement par Parlé 7. Emmener des apprenants ou des paiements ailleurs met fin au profil." })}</li>
            </ul>
            {d.stats.flags > 0 && (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-maple-400/[0.07] px-3 py-2 text-[12.5px] text-navy">
                <Eye size={14} className="text-maple" aria-hidden />
                {t({ en: `Contact details were hidden in ${d.stats.flags} of your messages.`, fr: `Des coordonnées ont été masquées dans ${d.stats.flags} de vos messages.` })}
              </p>
            )}
          </motion.section>
        </div>
      </div>
    </div>
  );
}

function LearnerBadge({ l, size = 46 }: { l: PortalLearner; size?: number }) {
  const ini = l.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-maple font-bold text-white" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>
      {ini}
    </span>
  );
}

function LearnerMeta({ l }: { l: PortalLearner }) {
  const { t, locale } = useI18n();
  const exam = l.exam ? l.exam.toUpperCase().replace("_", " ") : null;
  const month = l.exam_date ? new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", year: "numeric" }).format(new Date(l.exam_date)) : null;
  if (!exam && !month) return null;
  return (
    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-light px-2 py-0.5 text-[11.5px] font-semibold text-navy">
      {exam ?? t({ en: "Exam", fr: "Examen" })} {month ? `· ${month}` : ""}
    </span>
  );
}

function ThreadPane({ k, rate, id, onBack, onChange }: { k: string; rate?: { hourly: number; pct: number }; id: string; onBack: () => void; onChange: () => void }) {
  const { t } = useI18n();
  const [th, setTh] = useState<PortalThread | null>(null);
  const [modal, setModal] = useState<null | "session" | "note">(null);
  const msgs = useRef<ThreadMessage[]>([]);
  const live = useRef<LiveThread | null>(null);
  const seen = useRef("");

  const pull = useCallback(
    async (full = false) => {
      const after = full ? 0 : msgs.current[msgs.current.length - 1]?.id ?? 0;
      try {
        const r = await portal.thread(k, id, after);
        // nothing new since the last look: leave the page alone
        const now = JSON.stringify([r.messages, r.sessions, r.orders, r.notes, r.status, r.learner]);
        if (!full && !r.messages.length && now === seen.current) return;
        seen.current = r.messages.length ? "" : now;
        const merged = full ? r.messages : [...msgs.current, ...r.messages.filter((m) => !msgs.current.some((x) => x.id === m.id))];
        msgs.current = merged;
        setTh((prev) => ({ ...r, messages: merged, notes: r.notes ?? prev?.notes ?? [] }));
      } catch {}
    },
    [k, id],
  );
  useEffect(() => {
    msgs.current = [];
    void pull(true);
    const a = setInterval(() => document.visibilityState === "visible" && void pull(), 4000);
    return () => clearInterval(a);
  }, [pull]);

  const onSession = async (sid: string, a: SessionAction, detail?: string) => {
    if (a === "accept") await portal.accept(k, id, sid, detail ?? "");
    else await portal.sessionStatus(k, id, sid, a === "done" || a === "came" || a === "missed" || a === "undo" ? a : "cancelled");
    await pull(true);
    onChange();
  };
  if (!th) return <div className="mx-auto mt-20 h-8 w-8 animate-spin rounded-full border-2 border-navy/20 border-t-navy" />;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <section className="flex h-[calc(100dvh-7.5rem)] min-h-[480px] flex-col overflow-hidden rounded-[26px] border border-navy/[0.06] bg-light">
        <header className="flex items-center gap-3 border-b border-navy/[0.06] bg-white px-3 py-3 sm:px-4">
          <button type="button" onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full bg-light text-navy" aria-label={t({ en: "Back", fr: "Retour" })}>
            <ArrowLeft size={17} />
          </button>
          <LearnerBadge l={th.learner} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15.5px] font-bold text-navy">{th.learner.name}</p>
            <LearnerMeta l={th.learner} />
          </div>
        </header>
        <Chat
          side="instructor"
          messages={th.messages}
          otherName={th.learner.name.split(" ")[0]}
          otherZone={th.learner.timezone}
          closed={th.status !== "open"}
          onSend={async (body) => {
            const r = await portal.send(k, id, body);
            await pull();
            onChange();
            return r.message ?? {};
          }}
          typingPing={(typing) => portal.typing(k, id, typing).then((r) => r.typing)}
          onOtherStopped={() => void pull()}
          threadId={id}
          liveHandle={live}
          onRemoteMessage={() => { void pull(true); onChange(); }}
          onSession={onSession}
          tools={
            th.status === "open" ? (
              <>
                <button type="button" onClick={() => setModal("session")} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink-900 px-3.5 text-[13px] font-bold text-white" data-testid="tool-session">
                  <CalendarPlus size={15} /> {t({ en: "Schedule session", fr: "Planifier une séance" })}
                </button>
                <button type="button" onClick={() => setModal("note")} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-light px-3.5 text-[13px] font-bold text-navy" data-testid="tool-note">
                  <NotebookPen size={15} /> {t({ en: "Share notes", fr: "Partager des notes" })}
                </button>
              </>
            ) : undefined
          }
        />
      </section>
      <aside className="hidden space-y-4 lg:block">
        <section className="rounded-[26px] border border-navy/[0.06] bg-white p-4">
          <h2 className="text-[14px] font-bold text-navy">{t({ en: "Sessions", fr: "Séances" })}</h2>
          <div className="mt-3 space-y-2.5">
            {th.orders?.map((o) => <OrderCard key={o.id} o={o} side="instructor" otherName={th.learner.name.split(" ")[0]} />)}
            {th.sessions.length === 0 && !th.orders?.length ? (
              <p className="text-[13px] text-slate-ink">{t({ en: "None yet.", fr: "Aucune pour l’instant." })}</p>
            ) : (
              [...th.sessions].reverse().map((s) => <SessionCard key={s.id} s={s} side="instructor" otherName={th.learner.name.split(" ")[0]} otherZone={th.learner.timezone} onAct={s.demo ? async (a, x) => { await onSession(s.id, a, x); live.current?.sent(); } : undefined} />)
            )}
          </div>
        </section>
        <section className="rounded-[26px] border border-navy/[0.06] bg-white p-4">
          <h2 className="text-[14px] font-bold text-navy">{t({ en: "Shared notes", fr: "Notes partagées" })}</h2>
          <ul className="mt-2 space-y-1.5">
            {(th.notes ?? []).length === 0 ? (
              <li className="text-[13px] text-slate-ink">{t({ en: "None yet.", fr: "Aucune pour l’instant." })}</li>
            ) : (
              (th.notes ?? []).map((n) => (
                <li key={n.id} className="rounded-xl bg-light px-3 py-2 text-[13px] font-semibold text-navy">
                  {n.title}
                </li>
              ))
            )}
          </ul>
        </section>
        <SafetyNote compact who="instructor" />
      </aside>
      {modal === "session" && (
        <SessionModal
          learner={th.learner}
          rate={rate}
          orders={(th.orders ?? []).filter((o) => canPlan(o))}
          onClose={() => setModal(null)}
          onSave={async (s) => {
            await portal.session(k, id, s);
            live.current?.sent();
            setModal(null);
            await pull(true);
            onChange();
          }}
        />
      )}
      {modal === "note" && (
        <NoteModal
          onClose={() => setModal(null)}
          onSave={async (n) => {
            await portal.note(k, id, n);
            live.current?.sent();
            setModal(null);
            await pull(true);
            onChange();
          }}
        />
      )}
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/50 sm:place-items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:max-w-lg sm:rounded-[28px] sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[18px] font-bold text-navy">{title}</p>
          <button type="button" onClick={onClose} aria-label={t({ en: "Close", fr: "Fermer" })} className="grid h-9 w-9 place-items-center rounded-full bg-light text-navy">
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const field = "mt-1 w-full rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] text-navy outline-none focus:border-navy-600 sm:text-[15px]";

function SessionModal({ learner, rate, orders, onClose, onSave }: { rate?: { hourly: number; pct: number }; orders: ThreadOrder[]; learner: PortalLearner; onClose: () => void; onSave: (s: { title: string; starts_at: string; minutes: number; meet_url: string; price_cents?: number; order_id?: string }) => Promise<void> }) {
  const { t, locale } = useI18n();
  // the time asked for when booking, else tomorrow at this hour; written on the clock the form uses
  const startFor = (o: ThreadOrder | null) => {
    const asked = o?.asked_for && o.left === o.sessions && new Date(o.asked_for).getTime() > Date.now() ? o.asked_for : null;
    return asked ? toClock(asked, myZone()) : `${toClock(new Date(Date.now() + 24 * 3600_000).toISOString(), myZone()).slice(0, 13)}:00`;
  };
  const [order, setOrder] = useState<ThreadOrder | null>(orders[0] ?? null); // a session of something already paid, or a new one with its own price
  const [title, setTitle] = useState(orders[0]?.title ?? "");
  const [when, setWhen] = useState(() => startFor(orders[0] ?? null));
  const [minutes, setMinutes] = useState(orders[0]?.minutes ?? 60);
  const [meet, setMeet] = useState("");
  const [price, setPrice] = useState<string | null>(null); // null = follows the hourly rate
  const priceText = price ?? (rate ? String(priceFor(rate.hourly, minutes) / 100) : "");
  const cents = Math.round(Number(priceText.replace(",", ".")) * 100);
  const priceOk = !rate || !!order || (cents >= MIN_PRICE_CENTS && cents <= MAX_PRICE_CENTS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const meetOk = normalizeMeet(meet);
  const theirs = when ? otherClock(fromClock(when, myZone()), myZone(), learner.timezone, locale === "fr") : null;
  return (
    <Sheet title={t({ en: "Schedule a live session", fr: "Planifier une séance en direct" })} onClose={onClose}>
      <ol className="mt-3 space-y-1 rounded-2xl bg-light p-3.5 text-[13px] text-navy">
        <li>
          1.{" "}
          <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-navy-600 underline">
            {t({ en: "Create a Google Meet", fr: "Créer un Google Meet" })} <ExternalLink size={12} />
          </a>{" "}
          {t({ en: "(opens a new tab)", fr: "(nouvel onglet)" })}
        </li>
        <li>2. {t({ en: "Copy the meeting link and paste it below.", fr: "Copiez le lien de la réunion et collez-le ci-dessous." })}</li>
        <li>3. {t({ en: "The learner gets a card with a Join button, from 15 minutes before.", fr: "L’apprenant reçoit une carte avec un bouton Rejoindre, 15 minutes avant." })}</li>
      </ol>
      {orders.length > 0 && (
        <div className="mt-4 grid gap-1.5" role="radiogroup" aria-label={t({ en: "What is this session for?", fr: "Pour quoi est cette séance ?" })}>
          {[...orders, null].map((o) => (
            <button key={o?.id ?? "new"} type="button" role="radio" aria-checked={order?.id === o?.id} onClick={() => { setOrder(o); setTitle(o?.title ?? ""); if (o) { setMinutes(o.minutes); if (o.asked_for) setWhen(startFor(o)); } }} className={cn("rounded-2xl px-4 py-3 text-left text-[14.5px] font-semibold", order?.id === o?.id ? "bg-ink-900 text-white" : "bg-light text-navy")} data-testid="session-for">
              {o?.months ? t({ en: `${o.title}: paid by the month, plan as many sessions as it needs`, fr: `${o.title} : payé au mois, planifiez autant de séances qu’il faut` }) : o ? t({ en: `${o.title}: already paid, ${o.left} left to plan`, fr: `${o.title} : déjà payé, ${o.left} à planifier` }) : t({ en: "A new session with its own price", fr: "Une nouvelle séance avec son prix" })}
            </button>
          ))}
        </div>
      )}
      <label className="mt-4 block text-[13px] font-semibold text-navy">
        {t({ en: "Title", fr: "Titre" })}
        <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder={t({ en: "e.g. TEF speaking: Section A practice", fr: "ex. TEF oral : entraînement section A" })} className={field} />
      </label>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_104px] gap-2 [&_input]:min-w-0">
        <label className="block text-[13px] font-semibold text-navy">
          {t({ en: "Date and time", fr: "Date et heure" })} <span className="font-normal text-slate-ink">({zoneName(myZone(), locale === "fr")})</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={field} />
        </label>
        <label className="block text-[13px] font-semibold text-navy">
          {t({ en: "Length", fr: "Durée" })}
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={field}>
            {[...new Set([30, 45, 60, 90, 120, minutes])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
      {theirs && <p className="mt-2 text-[14px] text-navy" data-testid="session-theirs">{t({ en: "For ", fr: "Pour " })}{learner.name.split(" ")[0]}{t({ en: ", that’s ", fr: ", ce sera " })}<b>{theirs}</b></p>}
      <label className="mt-3 block text-[13px] font-semibold text-navy">
        {t({ en: "Google Meet link", fr: "Lien Google Meet" })}
        <input value={meet} onChange={(e) => setMeet(e.target.value)} placeholder="https://meet.google.com/abc-defg-hij" className={field} data-testid="meet-input" />
      </label>
      {meet && !meetOk && <p className="mt-1.5 text-[12.5px] font-semibold text-maple">{t({ en: "Paste a Google Meet link (meet.google.com/abc-defg-hij).", fr: "Collez un lien Google Meet (meet.google.com/abc-defg-hij)." })}</p>}
      {INSTRUCTOR_DEMO && !meet && (
        <button type="button" onClick={() => setMeet("https://meet.google.com/abc-defg-hij")} className="mt-1.5 text-[12.5px] font-bold text-navy-600 underline" data-testid="sample-meet">
          {t({ en: "Test site: use a sample link", fr: "Site de test : utiliser un lien d’exemple" })}
        </button>
      )}
      {rate && !order && (
        <div className="mt-3 rounded-2xl bg-light p-3.5">
          <label className="flex items-center justify-between gap-3 text-[13px] font-semibold text-navy">
            {t({ en: "Price for the learner (CAD)", fr: "Prix pour l’apprenant (CAD)" })}
            <span className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[15px] text-slate-ink">$</span>
              <input inputMode="decimal" value={priceText} onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} className="h-11 w-28 rounded-xl border border-navy/12 bg-white pl-7 pr-3 text-right text-[16px] font-bold text-navy outline-none focus:border-navy-600" data-testid="session-price" />
            </span>
          </label>
          {priceOk ? (
            <p className="mt-2 text-[13px] text-navy" data-testid="session-split">
              {t({ en: "You receive ", fr: "Vous recevez " })}
              <b>{money(split(cents, rate.pct).instructor, locale)}</b>
              {t({ en: ` after Parlé 7’s ${rate.pct}% (${money(split(cents, rate.pct).commission, locale)}). The learner pays before the session.`, fr: ` après les ${rate.pct} % de Parlé 7 (${money(split(cents, rate.pct).commission, locale)}). L’apprenant paie avant la séance.` })}
            </p>
          ) : (
            <p className="mt-2 text-[12.5px] font-semibold text-maple">{t({ en: "Choose a price from $5 to $3,000.", fr: "Choisissez un prix de 5 $ à 3 000 $." })}</p>
          )}
        </div>
      )}
      {err && (
        <p className="mt-2 text-[13px] font-semibold text-maple" role="alert">
          {err}
        </p>
      )}
      <button
        type="button"
        disabled={busy || !meetOk || !priceOk || title.trim().length < 2 || !when}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await onSave({ title: title.trim(), starts_at: fromClock(when, myZone()), minutes, meet_url: meetOk!, ...(order ? { order_id: order.id } : rate ? { price_cents: cents } : {}) });
          } catch (e) {
            const m = (e as Error).message;
            setErr(m === "bad_time" ? t({ en: "Pick a time in the next 4 months.", fr: "Choisissez une date dans les 4 prochains mois." }) : t({ en: "Couldn’t schedule. Try again.", fr: "Planification impossible. Réessayez." }));
            setBusy(false);
          }
        }}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple text-[15.5px] font-bold text-white disabled:opacity-50"
        data-testid="session-save"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <CalendarPlus size={18} />} {t({ en: "Send to the learner", fr: "Envoyer à l’apprenant" })}
      </button>
    </Sheet>
  );
}

function NoteModal({ onClose, onSave }: { onClose: () => void; onSave: (n: { title: string; body: string }) => Promise<void> }) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const scan = useMemo(() => contactScan(`${title}\n${body}`), [title, body]);
  return (
    <Sheet title={t({ en: "Share notes", fr: "Partager des notes" })} onClose={onClose}>
      <p className="mt-1 text-[13px] text-slate-ink">{t({ en: "Corrections, vocabulary, a lesson plan… The learner keeps them in their Parlé 7 account.", fr: "Corrections, vocabulaire, plan de cours… L’apprenant les garde dans son compte Parlé 7." })}</p>
      <label className="mt-4 block text-[13px] font-semibold text-navy">
        {t({ en: "Title", fr: "Titre" })}
        <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} placeholder={t({ en: "e.g. Your 10 key connectors", fr: "ex. Vos 10 connecteurs clés" })} className={field} />
      </label>
      <label className="mt-3 block text-[13px] font-semibold text-navy">
        {t({ en: "Notes", fr: "Notes" })}
        <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 20000))} rows={9} className={cn(field, "resize-y")} />
      </label>
      {scan.reasons.length > 0 && (
        <p className="mt-2 rounded-xl bg-maple-400/[0.07] px-3 py-2 text-[12.5px] text-navy">
          {t({ en: "Contact details (", fr: "Les coordonnées (" })}
          {scan.reasons.map((r) => t(REASON_TEXT[r])).join(", ")}
          {t({ en: ") will be hidden.", fr: ") seront masquées." })}
        </p>
      )}
      {err && <p className="mt-2 text-[13px] font-semibold text-maple">{t({ en: "Couldn’t share. Try again.", fr: "Partage impossible. Réessayez." })}</p>}
      <button
        type="button"
        disabled={busy || title.trim().length < 2 || !body.trim()}
        onClick={async () => {
          setBusy(true);
          setErr(false);
          try {
            await onSave({ title: title.trim(), body });
          } catch {
            setErr(true);
            setBusy(false);
          }
        }}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple text-[15.5px] font-bold text-white disabled:opacity-50"
        data-testid="note-save"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <NotebookPen size={18} />} {t({ en: "Share with the learner", fr: "Partager avec l’apprenant" })}
      </button>
    </Sheet>
  );
}

