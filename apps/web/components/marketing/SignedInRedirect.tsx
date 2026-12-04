"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { useAuth } from "@/lib/auth";
import { loadData } from "@/lib/data/lazy";
import { hasAuthReturn, hasStoredSession } from "@/lib/auth-hint";
import { useI18n } from "@/lib/i18n";

/**
 * On the landing page: people who are already signed in go straight to their dashboard (or onboarding if they have
 * no goal yet), and a Google / magic-link return that lands here finishes signing in without showing the landing page.
 */
export function SignedInRedirect() {
  const { status } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  // decided on the first client render so the landing never flashes for signed-in people
  const [cover, setCover] = useState<boolean | null>(null);

  useEffect(() => {
    setCover(hasAuthReturn() || hasStoredSession());
  }, []);

  useEffect(() => {
    if (status === "signed_in") {
      loadData()
        .then((data) => data.getActiveGoal())
        .then((g) => router.replace(g ? "/app" : "/onboarding"))
        .catch(() => router.replace("/app"));
    } else if (status === "signed_out") {
      if (hasAuthReturn()) router.replace(`/auth/callback${window.location.search}${window.location.hash}`);
      else setCover(false);
    }
  }, [status, router]);

  if (!cover) return null;
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-paper" role="status" aria-live="polite">
      <div className="text-center">
        <LogoMark className="mx-auto h-14 w-auto animate-pulse motion-reduce:animate-none" />
        <p className="mt-5 text-[15px] text-slate-ink">{t({ en: "Opening Parlé 7…", fr: "Ouverture de Parlé 7…" })}</p>
      </div>
    </div>
  );
}
