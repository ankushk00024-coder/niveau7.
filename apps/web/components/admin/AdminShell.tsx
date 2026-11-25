"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { Activity, ArrowLeft, Award, FileText, FlaskConical, Gauge, Layers, ListChecks, Mic, ShieldAlert, Vote, Library, MessagesSquare, BookHeart, Languages, ToggleRight, FileCheck2, Cpu, GraduationCap, Swords, Rocket, Inbox, Briefcase, Database } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { ADMIN_ROLES } from "@/lib/types";

const NAV = [
  { href: "/admin", label: "Overview", icon: Gauge },
  { href: "/admin/agent-runs", label: "Agent runs", icon: Activity },
  { href: "/admin/queues", label: "Queues", icon: Layers },
  { href: "/admin/draws", label: "Draws", icon: Vote },
  { href: "/admin/content", label: "Content", icon: FileText },
  { href: "/admin/items", label: "Item bank", icon: Library },
  { href: "/admin/gold", label: "Gold set", icon: Award },
  { href: "/admin/rubrics", label: "Rubrics", icon: ListChecks },
  { href: "/admin/evals", label: "Evals", icon: FlaskConical },
  { href: "/admin/speaking", label: "Speaking", icon: Mic },
  { href: "/admin/community", label: "Community", icon: MessagesSquare },
  { href: "/admin/story", label: "Story", icon: BookHeart },
  { href: "/admin/l1", label: "L1 Coach", icon: Languages },
  { href: "/admin/flags", label: "Flags", icon: ToggleRight },
  { href: "/admin/certificates", label: "Certificates", icon: FileCheck2 },
  { href: "/admin/models", label: "Models", icon: Cpu },
  { href: "/admin/reviews", label: "Human reviews", icon: GraduationCap },
  { href: "/admin/arena", label: "Arena", icon: Swords },
  { href: "/admin/feedback", label: "Support inbox", icon: Inbox },
  { href: "/admin/launch", label: "Launch", icon: Rocket },
  { href: "/admin/backend", label: "Backend", icon: Database },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { status, profile } = useAuth();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (status === "signed_out") router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, router, path]);

  if (status !== "signed_in" || !profile) {
    return (
      <div className="grid min-h-dvh place-items-center bg-ink-900">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );
  }

  // PRD M0: /admin requires role ≥ content_editor; everyone else gets 403.
  if (!ADMIN_ROLES.includes(profile.role)) return <Forbidden role={profile.role} />;

  return (
    <div className="min-h-dvh bg-[#f5f6f9]">
      <aside className="no-scrollbar fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto bg-ink-900 p-4 text-white lg:flex">
        <Link href="/admin" className="flex items-center gap-2 px-2 py-2">
          <Logo dark />
        </Link>
        <span className="ml-2 mt-1 w-fit rounded-full bg-maple/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-maple-300">Staff console</span>
        <nav className="mt-6 space-y-0.5">
          {NAV.map((n) => {
            const on = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] transition", on ? "text-white" : "text-white/55 hover:text-white")}>
                {on && <motion.span layoutId="admin-pill" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-white/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <n.icon size={17} className="relative" />
                <span className="relative">{n.label}</span>
              </Link>
            );
          })}
        </nav>
        <Link href="/b2b" className="mt-4 flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-white/55 transition hover:bg-white/5 hover:text-white">
          <Briefcase size={15} /> B2B console
        </Link>
        <Link href="/app" className="mt-auto flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] text-white/55 transition hover:bg-white/5 hover:text-white">
          <ArrowLeft size={15} /> Learner app
        </Link>
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto border-b border-navy/[0.06] bg-ink-900 px-3 py-2.5 lg:hidden no-scrollbar">
        <LogoMark className="h-8 w-8 shrink-0" />
        {NAV.map((n) => {
          const on = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={cn("shrink-0 rounded-lg px-3 py-1.5 text-[13px]", on ? "bg-white/10 text-white" : "text-white/55")}>
              {n.label}
            </Link>
          );
        })}
      </header>

      <main className="lg:pl-60">
        <motion.div key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </motion.div>
      </main>
    </div>
  );
}

function Forbidden({ role }: { role: string }) {
  return (
    <main className="grain relative isolate grid min-h-dvh place-items-center overflow-hidden bg-ink-900 px-6 text-center text-white">
      <div className="absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-maple/30 blur-[120px]" />
      <div className="relative">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-maple/15 text-maple-300">
          <ShieldAlert size={30} />
        </motion.div>
        <div className="mt-6 font-display text-7xl italic text-white/90">403</div>
        <h1 className="mt-2 text-xl font-semibold">Staff only</h1>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-white/55">
          The admin console needs the <span className="font-mono text-white/80">content_editor</span> or <span className="font-mono text-white/80">admin</span> role. You’re signed in as <span className="font-mono text-white/80">{role}</span>.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/app" className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-900">
            Back to app
          </Link>
          <Link href="/app/me" className="rounded-full border border-white/15 px-5 py-2.5 text-sm text-white/80 hover:text-white">
            Switch role (preview)
          </Link>
        </div>
      </div>
    </main>
  );
}
