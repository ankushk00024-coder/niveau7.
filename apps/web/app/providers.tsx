"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import dynamic from "next/dynamic";

// Christmas decorations (1 Dec – 6 Jan): loaded after the page, never in the server HTML
const ChristmasLayer = dynamic(() => import("@/components/season/ChristmasLayer"), { ssr: false });

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <AuthProvider>
          {children}
          <ChristmasLayer />
        </AuthProvider>
      </I18nProvider>
    </MotionConfig>
  );
}
