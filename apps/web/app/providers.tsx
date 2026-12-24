"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import dynamic from "next/dynamic";
import { INSTRUCTOR_DEMO } from "@/lib/demo";

// Christmas decorations (1 Dec – 6 Jan): loaded after the page, never in the server HTML
const ChristmasLayer = dynamic(() => import("@/components/season/ChristmasLayer"), { ssr: false });
// instructor test site only: who am I playing + test tools
const DemoBar = INSTRUCTOR_DEMO ? dynamic(() => import("@/components/instructors/DemoBar"), { ssr: false }) : null;

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <AuthProvider>
          {children}
          {DemoBar ? <DemoBar /> : <ChristmasLayer />}
        </AuthProvider>
      </I18nProvider>
    </MotionConfig>
  );
}
