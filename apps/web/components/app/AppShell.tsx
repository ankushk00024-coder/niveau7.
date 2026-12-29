"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import { ArrowRight, ChevronLeft, CreditCard, Flame, Gem, GraduationCap, LayoutGrid, LogOut, MoreHorizontal, Shield, UserRound, X } from "lucide-react";
import { ALL_ITEMS, DEFAULT_RECENT, MAIN_TABS, NAV_GROUPS, PHONE_TABS, featureOf, isFocusRoute, itemActive, parentOf, pushRecent, tabFor } from "@/lib/nav";
import { read, write } from "@/lib/data/store";
import type { StreakInfo } from "@/lib/types";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { MotivationRunner, NotificationBell } from "@/components/engage/Notifications";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useAuth } from "@/lib/auth";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { FeedbackButton } from "@/components/support/FeedbackButton";
import { ADMIN_ROLES } from "@/lib/types";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { FeatureIntro } from "@/components/app/FeatureIntro";
import { Soya } from "@/components/soya/Soya";
import { featureForPath } from "@/lib/billing/features";
import { useActiveTime } from "@/lib/engage/useActiveTime";
import { AccountBlocked } from "@/components/app/AccountBlocked";
import { ReviewPrompt } from "@/components/review/ReviewPrompt";
import { hasStoredSession } from "@/lib/auth-hint";
import type { AccountState } from "@/lib/data/source";
import { clearRef, readRef } from "@/lib/referral/client";
import { StartZeroLink } from "@/components/course/StartZeroLink";
import { PushPrompt } from "@/components/engage/PushPrompt";
import { EngageGate } from "@/components/engage/EngageGate";
import { CancelAsk } from "@/components/billing/CancelAsk";
import { deviceId, deviceModel, INSTALLED, KEYS as INSTALL_KEYS, thisDevice } from "@/lib/install/client";

/** Tell the server about this browser once per app session (and again the moment it is installed). */
function pingDevice(force = false) {
  try {
    if (!force && sessionStorage.getItem(INSTALL_KEYS.pinged)) return;
    const d = thisDevice();
    if (!d) return;
    sessionStorage.setItem(INSTALL_KEYS.pinged, "1");
    void deviceModel()
      .then((model) => data.devicePing(d, deviceId(), model))
      .catch(() => sessionStorage.removeItem(INSTALL_KEYS.pinged));
  } catch {}
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { status, profile, signOut, reconnecting, refresh, entitlement } = useAuth();
  const tier = entitlement?.tier === "pro" ? "Pro" : entitlement?.tier && entitlement.tier !== "free" ? "Premium" : null;
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (status === "signed_out") router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, router, path]);

  useActiveTime(status === "signed_in");

  // suspended / deactivated accounts see why and nothing else (re-checked every 5 minutes); app opens feed login frequency
  const [block, setBlock] = useState<AccountState | null>(null);
  useEffect(() => {
    if (status !== "signed_in") return;
    const check = () => data.getAccountState().then((s) => setBlock(s.blocked ? s : null)).catch(() => {});
    void check();
    try {
      // a fresh sign-in always counts (and sends the sign-in e-mail), even in a tab that was already open
      const signedIn = !!sessionStorage.getItem("n7.justSignedIn");
      sessionStorage.removeItem("n7.justSignedIn");
      if (signedIn || !sessionStorage.getItem("n7.opened")) {
        sessionStorage.setItem("n7.opened", "1");
        void data.appOpened(signedIn ? "sign_in" : "open").catch(() => {});
      }
      pingDevice();
    } catch {}
    const installed = () => pingDevice(true);
    window.addEventListener(INSTALLED, installed);
    const id = setInterval(check, 5 * 60_000);
    return () => {
      clearInterval(id);
      window.removeEventListener(INSTALLED, installed);
    };
  }, [status]);

  // came through a creator's link (/r/<slug>)? link this learner to that creator (the last link wins until they pay), then forget it
  useEffect(() => {
    if (status !== "signed_in") return;
    const ref = readRef();
    if (!ref) return;
    data
      .referralAttach(ref.slug, ref.source)
      .then(() => {
        clearRef();
        window.dispatchEvent(new Event("p7:referral"));
      })
      .catch(() => {});
  }, [status]);

  // audio retention (PRD M4 cron): drop recordings older than the learner's retention setting
  useEffect(() => {
    if (status === "signed_in") data.purgeExpiredAudio().catch(() => {});
  }, [status, profile?.audio_retention_days]);

  const tabs = MAIN_TABS.map((x) => ({ ...x, label: t(x.label) }));
  const currentTab = tabFor(path);
  const active = (href: string) => currentTab === href;
  const focus = isFocusRoute(path);

  // streak in the top bar (refreshed on every screen change)
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  useEffect(() => {
    if (status === "signed_in") data.getStreak().then(setStreak).catch(() => {});
  }, [status, path]);

  // desktop sidebar: the features this learner opened last ("Jump back in"), kept on this device
  const [recent, setRecent] = useState<string[]>(DEFAULT_RECENT);
  useEffect(() => {
    const saved = read<string[]>("n7.nav.recent");
    const f = featureOf(path);
    const next = f ? pushRecent(saved ?? [], f.href) : saved;
    if (f) write("n7.nav.recent", next);
    if (next?.length) setRecent([...next, ...DEFAULT_RECENT.filter((h) => !next.includes(h))].filter((h) => h !== "/app/basics").slice(0, 4));
  }, [path]);
  const [acct, setAcct] = useState(false);
  useEffect(() => setAcct(false), [path]);

  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  useEffect(() => setMenu(false), [path]);

  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push(parentOf(path));
  };

  if (status !== "signed_in" || !profile) return <ShellSkeleton reconnecting={reconnecting} onRetry={() => void refresh()} />;
  if (block) return <AccountBlocked state={block} onSignOut={signOut} />;

  return (
    <div className="min-h-dvh bg-light">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-navy/[0.06] bg-white/70 p-4 backdrop-blur-xl lg:flex">
        <Link href="/app" className="px-2 py-2">
          <Logo />
        </Link>
        <nav className="-mx-1 mt-4 flex-1 space-y-1 overflow-y-auto px-1 pb-1 short:space-y-0.5" aria-label={t({ en: "Main", fr: "Principal" })}>
          <StartZeroLink path={path} />
          {tabs.map((tab) => {
            const on = active(tab.href) && !path.startsWith("/app/basics"); // that page has its own row above
            return (
              <Link key={tab.href} href={tab.href} aria-current={on ? "page" : undefined} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium short:py-2 transition", on ? "text-white" : "text-navy/70 hover:bg-navy/[0.04] hover:text-navy")}>
                {on && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-xl bg-navy shadow-[0_8px_24px_-8px_rgba(20,33,61,0.6)]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <tab.icon size={18} className="relative" />
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}
          <Link
            href="/app/instructors"
            aria-current={path.startsWith("/app/instructors") ? "page" : undefined}
            className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium short:py-2 transition", path.startsWith("/app/instructors") ? "bg-navy/[0.07] text-navy" : "text-navy/70 hover:bg-navy/[0.04] hover:text-navy")}
            data-testid="sidebar-instructors"
          >
            <GraduationCap size={18} /> {t({ en: "Instructors", fr: "Professeurs" })}
            <span className="ml-auto rounded-full bg-maple px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-white">{t({ en: "New", fr: "Nouveau" })}</span>
          </Link>
          {ADMIN_ROLES.includes(profile.role) && (
            <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium short:py-2 text-navy/70 transition hover:bg-navy/[0.04] hover:text-navy">
              <Shield size={18} /> Admin
            </Link>
          )}
          <div className="pt-4 short:pt-2">
            <div className="px-3 pb-1 text-[12px] font-semibold text-slate-ink">{t({ en: "Jump back in", fr: "Reprendre" })}</div>
            {recent.map((href, k) => {
              const it = ALL_ITEMS.find((x) => x.href === href);
              if (!it) return null;
              const on = itemActive(it.href, path);
              return (
                <Link key={it.href} href={it.href} aria-current={on ? "page" : undefined} className={cn("flex items-center gap-3 rounded-lg px-3 py-1.5 text-[14px] transition", k === 3 && "short:hidden", on ? "bg-navy/[0.07] font-semibold text-navy" : "text-navy/75 hover:bg-navy/[0.04] hover:text-navy")}>
                  <it.icon size={16} className="shrink-0" />
                  {t(it.label)}
                </Link>
              );
            })}
            <Link href="/app/train" className="mt-1 flex items-center gap-1.5 rounded-lg short:hidden px-3 py-1.5 text-[13.5px] font-semibold text-navy/70 transition hover:bg-navy/[0.04] hover:text-navy" data-testid="sidebar-all-practice">
              {t({ en: "All practice", fr: "Toute la pratique" })} <ArrowRight size={14} />
            </Link>
          </div>
        </nav>
        <div className="space-y-2 border-t border-navy/[0.06] pt-3">
          <div className="flex items-center gap-1">
            {streak && (
              <Link href="/app/streak" className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-[13.5px] font-semibold text-navy hover:bg-navy/[0.04]" data-testid="sidebar-streak">
                <Flame size={16} className={streak.current ? "text-maple-400" : "text-slate-ink"} /> {t({ en: `${streak.current}-day streak`, fr: `Série de ${streak.current} j` })}
              </Link>
            )}
            <NotificationBell className="ml-auto grid h-10 w-10 place-items-center rounded-xl text-navy hover:bg-navy/[0.04]" />
          </div>
          <Link href="/app/plans" className={cn("flex items-center gap-2 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition", path.startsWith("/app/plans") ? "bg-navy/[0.07] text-navy" : "text-navy/75 hover:bg-navy/[0.04] hover:text-navy")} data-testid="sidebar-plans">
            <Gem size={16} /> {t({ en: "Plans and pricing", fr: "Forfaits et prix" })}
          </Link>
          <div className="relative">
            <AnimatePresence>
              {acct && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.15 }} className="absolute inset-x-0 bottom-full z-10 mb-2 space-y-0.5 rounded-2xl border border-navy/[0.08] bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(20,33,61,0.35)]" data-testid="account-menu">
                  <Link href="/app/me" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] text-navy hover:bg-navy/[0.04]"><UserRound size={16} /> {t({ en: "Your profile", fr: "Votre profil" })}</Link>
                  <Link href="/app/billing" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] text-navy hover:bg-navy/[0.04]"><CreditCard size={16} /> {t({ en: "Billing", fr: "Facturation" })}</Link>
                  <FeedbackButton className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[14px] text-navy hover:bg-navy/[0.04]" />
                  <div className="px-3 py-1.5"><LocaleToggle className="w-fit" /></div>
                  <button onClick={signOut} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[14px] text-maple hover:bg-maple/[0.06]"><LogOut size={16} /> {t({ en: "Sign out", fr: "Se déconnecter" })}</button>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex items-center gap-1 rounded-2xl bg-navy/[0.04] p-1.5">
              <Link href="/app/me" className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 transition hover:bg-white", path.startsWith("/app/me") && "bg-white shadow-sm")} aria-label={t({ en: "Your profile", fr: "Votre profil" })} data-testid="sidebar-profile">
                <Avatar name={profile.display_name ?? profile.email} />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline text-sm font-medium text-navy">
                    <span className="truncate">{profile.display_name}</span>
                    <PlanTag tier={tier} />
                  </span>
                  <span className="block truncate text-[12px] text-slate-ink">{profile.email}</span>
                </span>
              </Link>
              <button onClick={() => setAcct((x) => !x)} aria-expanded={acct} aria-haspopup="menu" className="rounded-lg p-2 text-slate-ink transition hover:bg-white hover:text-navy" aria-label={t({ en: "Account menu", fr: "Menu du compte" })} data-testid="account-menu-button">
                <MoreHorizontal size={18} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Phone top bar: brand (or Back on a task screen), streak, notifications, profile */}
      <header className="glass-light sticky top-0 z-40 flex items-center justify-between gap-2 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] lg:hidden" data-testid="mobile-topbar">
        {focus ? (
          <button type="button" onClick={back} className="-ml-1 inline-flex h-11 items-center gap-1 rounded-full pl-1 pr-3 text-[15px] font-semibold text-navy active:bg-navy/[0.06]" data-testid="mobile-back">
            <ChevronLeft size={22} /> {t({ en: "Back", fr: "Retour" })}
          </button>
        ) : (
          <Link href="/app" className="grid h-11 w-11 place-items-center" aria-label={t({ en: "Home", fr: "Accueil" })}>
            <LogoMark className="h-8 w-8" />
          </Link>
        )}
        <div className="flex items-center gap-1">
          {streak && (
            <Link href="/app/streak" data-testid="mobile-streak" aria-label={t({ en: `${streak.current}-day streak`, fr: `Série de ${streak.current} jours` })} className={cn("inline-flex h-9 items-center gap-1 rounded-full px-3 text-[14px] font-bold", streak.current ? "bg-maple-400/10 text-maple" : "bg-navy/[0.05] text-navy/70")}>
              <Flame size={16} className={streak.current ? "fill-maple-400/30 text-maple-400" : ""} /> {streak.current}
            </Link>
          )}
          <NotificationBell className="grid h-11 w-11 place-items-center rounded-full text-navy active:bg-navy/[0.05]" />
          <Link href="/app/me" aria-label={t({ en: "Your profile", fr: "Votre profil" })} data-testid="mobile-profile" className={cn("ml-0.5 rounded-full", path.startsWith("/app/me") && "ring-2 ring-navy ring-offset-2")}>
            <Avatar name={profile.display_name ?? profile.email} />
          </Link>
        </div>
      </header>

      {!INSTRUCTOR_DEMO && <MotivationRunner quiet={focus} />}
      {!INSTRUCTOR_DEMO && <EngageGate />}
      {!focus && <CancelAsk />}
      <Suspense fallback={null}>
        <ReviewPrompt />
      </Suspense>
      <main className={cn("lg:pb-10 lg:pl-64", focus ? "pb-[calc(6rem+env(safe-area-inset-bottom))]" : "pb-[calc(7.5rem+env(safe-area-inset-bottom))]")}>
        <motion.div key={path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="mx-auto max-w-5xl px-4 py-5 sm:px-6 lg:py-10">
          {!focus && !INSTRUCTOR_DEMO && <PushPrompt />}
          <FeatureIntro path={path} />
          <FeatureGate feature={featureForPath(path)}>{children}</FeatureGate>
        </motion.div>
      </main>

      {/* Phone tab bar (hidden on task screens, where the question's own Back / Next bar takes its place) */}
      {!focus && (
        <nav className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 lg:hidden" aria-label={t({ en: "Tabs", fr: "Onglets" })} data-testid="mobile-tabs">
          <div className="glass-light flex items-center justify-around rounded-[22px] px-1 py-1.5 min-[360px]:px-1.5 shadow-[0_16px_40px_-12px_rgba(20,33,61,0.35)]">
            {PHONE_TABS.map((tab) => {
              const on = active(tab.href) && !menu;
              const teachers = tab.href === "/app/instructors"; // red, so it is found at a glance
              return (
                <Link key={tab.href} href={tab.href} aria-current={on ? "page" : undefined} data-testid={teachers ? "tab-teachers" : undefined} className="relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-semibold min-[360px]:text-[11px]">
                  {on && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-2xl bg-navy" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <tab.icon size={20} className={cn("relative transition-colors", on ? "text-white" : teachers ? "text-maple" : "text-navy/70")} />
                  <span className={cn("relative transition-colors", on ? "text-white" : teachers ? "text-maple" : "text-navy/75")}>{t(tab.label)}</span>
                </Link>
              );
            })}
            <button type="button" onClick={() => setMenu(true)} aria-expanded={menu} aria-controls="app-menu" data-testid="menu-btn" className={cn("relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-semibold min-[360px]:text-[11px]", menu ? "bg-navy text-white" : "text-navy/75")}>
              <LayoutGrid size={20} className={menu ? "text-white" : "text-navy/70"} />
              {t({ en: "Menu", fr: "Menu" })}
            </button>
          </div>
        </nav>
      )}

      {/* Soya AI, the French tutor — never inside a test, an exam or a lesson */}
      {!INSTRUCTOR_DEMO && !focus && !/^\/app\/speak\/(TEF|TCF)_/.test(path) && <Soya />}

      <MenuSheet open={menu} onClose={closeMenu} path={path} isAdmin={ADMIN_ROLES.includes(profile.role)} onSignOut={signOut} name={profile.display_name ?? profile.email} email={profile.email} tier={tier} />
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
  return <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full bg-maple text-[13px] font-semibold text-white", className)}>{initials}</span>;
}

function ShellSkeleton({ reconnecting = false, onRetry }: { reconnecting?: boolean; onRetry?: () => void }) {
  const { t } = useI18n();
  // a slow phone network shouldn't look frozen: after 5 s say what is happening
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(id);
  }, []);
  const show = reconnecting || (slow && hasStoredSession());
  return (
    <div className="grid min-h-dvh place-items-center bg-light px-6">
      <div className="text-center">
        <motion.div className="inline-block" animate={{ scale: [1, 1.08, 1], rotate: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-14 w-14" />
        </motion.div>
        {show && (
          <div role="status" aria-live="polite" className="mt-6" data-testid="reconnecting">
            <p className="text-[16px] font-semibold text-navy">{t({ en: "Reconnecting…", fr: "Reconnexion…" })}</p>
            <p className="mx-auto mt-1 max-w-xs text-[14px] text-slate-ink">
              {t({ en: "You’re still signed in. We’ll open Parlé 7 as soon as your connection is back.", fr: "Vous êtes toujours connecté. Parlé 7 s’ouvrira dès que la connexion reviendra." })}
            </p>
            <button type="button" onClick={onRetry} className="mt-4 inline-flex h-11 items-center rounded-full bg-navy px-5 text-[14px] font-semibold text-white">
              {t({ en: "Try again", fr: "Réessayer" })}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Phone menu: every feature, grouped exactly like the laptop sidebar, plus language, help and sign-out. */
/** "· Pro" (or "· Premium") right after the name, like a plan label in an account menu. */
export function PlanTag({ tier }: { tier: "Pro" | "Premium" | null }) {
  if (!tier) return null;
  return (
    <span className="ml-1 shrink-0 font-bold text-maple" data-testid="plan-tag">
      <span aria-hidden>· </span>
      {tier}
    </span>
  );
}

function MenuSheet({ open, onClose, path, isAdmin, onSignOut, name, email, tier }: { open: boolean; onClose: () => void; path: string; isAdmin: boolean; onSignOut: () => void; name: string; email: string; tier: "Pro" | "Premium" | null }) {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  // Android Back (and the iPhone back swipe) closes the menu instead of leaving the page: the open menu owns one history entry
  const pushed = useRef(false);
  useEffect(() => {
    if (!open) {
      if (pushed.current) {
        pushed.current = false;
        if ((window.history.state as { p7Menu?: boolean } | null)?.p7Menu) window.history.back();
      }
      return;
    }
    window.history.pushState({ ...(window.history.state ?? {}), p7Menu: true }, "");
    pushed.current = true;
    const onPop = () => {
      pushed.current = false;
      onClose();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, onClose]);
  // following a link: the app navigates forward, so don't also step back
  const leave = () => {
    pushed.current = false;
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.button type="button" aria-label={t({ en: "Close menu", fr: "Fermer le menu" })} className="absolute inset-0 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={panel}
            id="app-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t({ en: "Menu", fr: "Menu" })}
            tabIndex={-1}
            data-testid="menu-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[28px] bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-3">
              <span className="mx-auto h-1.5 w-10 rounded-full bg-navy/15" aria-hidden />
            </div>
            <div className="flex items-center justify-between px-5 pb-3">
              <h2 className="text-[20px] font-semibold text-navy">{t({ en: "Menu", fr: "Menu" })}</h2>
              <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-navy/[0.05] text-navy" aria-label={t({ en: "Close menu", fr: "Fermer le menu" })}>
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
              <Link href="/app/me" className="flex items-center gap-3 rounded-2xl bg-light p-3" onClick={leave}>
                <Avatar name={name} className="h-11 w-11" />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline text-[15px] font-semibold text-navy">
                    <span className="truncate">{name}</span>
                    <PlanTag tier={tier} />
                  </span>
                  <span className="block truncate text-[12.5px] text-slate-ink">{t({ en: "Profile, exam and settings", fr: "Profil, examen et réglages" })}</span>
                </span>
              </Link>
              {NAV_GROUPS.map((g) => (
                <section key={g.title?.en} className="mt-5" aria-label={g.title ? t(g.title) : undefined}>
                  <h3 className="px-1 pb-2 text-[13px] font-semibold text-slate-ink">{g.title ? t(g.title) : null}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {g.items.map((it) => {
                      const on = itemActive(it.href, path);
                      return (
                        <Link key={it.href} href={it.href} onClick={leave} aria-current={on ? "page" : undefined} className={cn("flex min-h-[52px] items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-[14px] font-semibold transition active:scale-[0.98]", on ? "border-navy bg-navy text-white" : "border-navy/[0.08] bg-white text-navy")}>
                          <it.icon size={18} className={cn("shrink-0", on ? "text-white" : "text-navy-600")} />
                          <span className="min-w-0 leading-tight">{t(it.label)}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
              <section className="mt-5 space-y-2" aria-label={t({ en: "Settings", fr: "Réglages" })}>
                <div className="flex items-center justify-between rounded-2xl border border-navy/[0.08] px-4 py-3">
                  <span className="text-[14px] font-semibold text-navy">{t({ en: "Language", fr: "Langue" })}</span>
                  <LocaleToggle />
                </div>
                <FeedbackButton className="flex min-h-[52px] w-full items-center gap-2.5 rounded-2xl border border-navy/[0.08] px-4 text-[14px] font-semibold text-navy" />
                {isAdmin && (
                  <Link href="/admin" onClick={leave} className="flex min-h-[52px] items-center gap-2.5 rounded-2xl border border-navy/[0.08] px-4 text-[14px] font-semibold text-navy">
                    <Shield size={18} className="text-navy-600" /> Admin
                  </Link>
                )}
                <button type="button" onClick={onSignOut} className="flex min-h-[52px] w-full items-center gap-2.5 rounded-2xl px-4 text-[14px] font-semibold text-maple" data-testid="menu-signout">
                  <LogOut size={18} /> {t({ en: "Sign out", fr: "Se déconnecter" })}
                  <span className="ml-auto truncate text-[12px] font-normal text-slate-ink">{email}</span>
                </button>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
