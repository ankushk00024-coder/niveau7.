"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useEffect } from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";

/** Examiner portal gate: role examiner or admin (PRD §7.9 — gold_samples are examiner-only). */
export default function ExaminerLayout({ children }: { children: React.ReactNode }) {
  const { status, profile } = useAuth();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (status === "signed_out") router.replace(`/sign-in?next=${encodeURIComponent(path)}`);
  }, [status, router, path]);

  if (status !== "signed_in" || !profile)
    return (
      <div className="grid min-h-dvh place-items-center bg-paper">
        <motion.div animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1.4, repeat: Infinity }}>
          <LogoMark className="h-12 w-12" />
        </motion.div>
      </div>
    );

  if (profile.role !== "examiner" && profile.role !== "admin")
    return (
      <main className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <ShieldAlert className="mx-auto text-maple" size={34} />
          <h1 className="mt-4 text-xl font-semibold text-navy">Examiners only</h1>
          <p className="mt-2 max-w-sm text-[14px] text-slate-ink">This portal is for certified examiners building the gold set. You’re signed in as {profile.role}.</p>
          <Link href="/app/me" className="mt-6 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white">
            Switch role (preview)
          </Link>
        </div>
      </main>
    );

  return (
    <div className="min-h-dvh bg-paper">
      <header className="sticky top-0 z-30 border-b border-navy/[0.06] bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/examiner" className="flex items-center gap-3">
            <Logo />
            <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-teal">Examiner portal</span>
          </Link>
          <Link href={profile.role === "admin" ? "/admin/gold" : "/app"} className="inline-flex items-center gap-1.5 text-[13px] text-slate-ink hover:text-navy">
            <ArrowLeft size={14} /> {profile.role === "admin" ? "Gold set admin" : "Learner app"}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
    </div>
  );
}
