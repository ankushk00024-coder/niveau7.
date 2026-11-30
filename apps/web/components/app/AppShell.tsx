"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { CalendarRange, Dumbbell, Home, LogOut, Shield, Users } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { MotivationRunner, NotificationBell } from "@/components/engage/Notifications";
import { LocaleToggle } from "@/components/ui/LocaleToggle";
import { useAuth } from "@/lib/auth";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { FeedbackButton } from "@/components/support/FeedbackButton";
import { ADMIN_ROLES } from "@/lib/types";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { featureForPath } from "@/lib/billing/features";
import { useActiveTime } from "@/lib/engage/useActiveTime";
import { AccountBlocked } from "@/components/app/AccountBlocked";
import type { AccountState } from "@/lib/data/source";

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { status, profile, signOut } = useAuth();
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
    } catch {}
    const id = setInterval(check, 5 * 60_000);
    return () => clearInterval(id);
  }, [status]);

  // audio retention (PRD M4 cron): drop recordings older than the learner's retention setting
  useEffect(() => {
    if (status === "signed_in") data.purgeExpiredAudio().catch(() => {});
  }, [status, profile?.audio_retention_days]);

  const tabs = [
    { href: "/app", label: t({ en: "Home", fr: "Accueil" }), icon: Home },
    { href: "/app/train", label: t({ en: "Practice", fr: "Pratique" }), icon: Dumbbell },
    { href: "/app/plan", label: t({ en: "Plan", fr: "Plan" }), icon: CalendarRange },
    { href: "/app/squad", label: t({ en: "Squad", fr: "Escouade" }), icon: Users },
  ];
  // the profile opens from the account card (sidebar) or the avatar (mobile) — no separate "Me" tab
  const active = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href) || (href === "/app/plan" && path.startsWith("/app/tools")) || (href === "/app/train" && /^\/app\/(write|speak|attempts|diagnostic|genome|armour|listen|read|sets|mock|ghost|story|shadow|duels)/.test(path)));

  if (status !== "signed_in" || !profile) return <ShellSkeleton />;
  if (block) return <AccountBlocked state={block} onSignOut={signOut} />;

  return (
    <div className="min-h-dvh bg-light">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-navy/[0.06] bg-white/70 p-4 backdrop-blur-xl lg:flex">
        <Link href="/app" className="px-2 py-2">
          <Logo />
        </Link>
        <nav className="mt-8 space-y-1">
          {tabs.map((tab) => {
            const on = active(tab.href);
            return (
              <Link key={tab.href} href={tab.href} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition", on ? "text-white" : "text-navy/70 hover:bg-navy/[0.04] hover:text-navy")}>
                {on && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-xl bg-navy shadow-[0_8px_24px_-8px_rgba(20,33,61,0.6)]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <tab.icon size={18} className="relative" />
                <span className="relative">{tab.label}</span>
              </Link>
            );
          })}
          <NotificationBell className={cn("w-full rounded-xl px-3 py-2.5 text-[14.5px] font-medium transition", path.startsWith("/app/notifications") ? "bg-navy text-white" : "text-navy/70 hover:bg-navy/[0.04] hover:text-navy")} withLabel />
          {ADMIN_ROLES.includes(profile.role) && (
            <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-medium text-navy/70 transition hover:bg-navy/[0.04] hover:text-navy">
              <Shield size={18} /> Admin
            </Link>
          )}
        </nav>
        <div className="mt-auto space-y-3">
          <FeedbackButton className="w-full rounded-xl px-3 py-2 text-[13.5px] font-medium text-navy/80 transition hover:bg-navy/[0.04] hover:text-navy" />
          <LocaleToggle className="w-fit" />
          <div className="flex items-center gap-1 rounded-2xl bg-navy/[0.04] p-1.5">
            <Link href="/app/me" className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 transition hover:bg-white", path.startsWith("/app/me") && "bg-white shadow-sm")} aria-label={t({ en: "Your profile", fr: "Votre profil" })} data-testid="sidebar-profile">
              <Avatar name={profile.display_name ?? profile.email} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-navy">{profile.display_name}</span>
                <span className="block truncate text-[12px] text-slate-ink">{profile.email}</span>
              </span>
            </Link>
            <button onClick={signOut} className="rounded-lg p-2 text-slate-ink transition hover:bg-white hover:text-maple" aria-label={t({ en: "Sign out", fr: "Se déconnecter" })}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="glass-light sticky top-0 z-40 flex items-center justify-between px-4 py-3 lg:hidden">
        <Link href="/app">
          <LogoMark className="h-8 w-8" />
        </Link>
        <div className="flex items-center gap-2">
          <NotificationBell className="grid h-9 w-9 place-items-center rounded-full text-navy hover:bg-navy/[0.05]" />
          <FeedbackButton compact className="grid h-9 w-9 place-items-center rounded-full text-navy hover:bg-navy/[0.05]" />
          <LocaleToggle />
          <Link href="/app/me" aria-label={t({ en: "Your profile", fr: "Votre profil" })} data-testid="mobile-profile" className={cn("rounded-full", path.startsWith("/app/me") && "ring-2 ring-navy ring-offset-2")}>
            <Avatar name={profile.display_name ?? profile.email} />
          </Link>
        </div>
      </header>

      <MotivationRunner />
      <main className="pb-28 lg:pb-10 lg:pl-64">
        <motion.div key={path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
          <FeatureGate feature={featureForPath(path)}>{children}</FeatureGate>
        </motion.div>
      </main>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden" aria-label="Tabs">
        <div className="glass-light flex items-center justify-around rounded-[22px] px-1.5 py-1.5 shadow-[0_16px_40px_-12px_rgba(20,33,61,0.35)]">
          {tabs.map((tab) => {
            const on = active(tab.href);
            return (
              <Link key={tab.href} href={tab.href} className="relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[10.5px] font-medium">
                {on && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-2xl bg-navy" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <tab.icon size={19} className={cn("relative transition-colors", on ? "text-white" : "text-navy/70")} />
                <span className={cn("relative transition-colors", on ? "text-white" : "text-navy/75")}>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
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

function ShellSkeleton() {
  return (
    <div className="grid min-h-dvh place-items-center bg-light">
      <motion.div animate={{ scale: [1, 1.08, 1], rotate: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
        <LogoMark className="h-14 w-14" />
      </motion.div>
    </div>
  );
}
