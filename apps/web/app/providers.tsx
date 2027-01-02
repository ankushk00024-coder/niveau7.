"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import dynamic from "next/dynamic";
import { INSTRUCTOR_DEMO } from "@/lib/demo";

// instructor test site only: who am I playing + test tools
const DemoBar = INSTRUCTOR_DEMO ? dynamic(() => import("@/components/instructors/DemoBar"), { ssr: false }) : null;

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <AuthProvider>
          {children}
          {DemoBar && <DemoBar />}
        </AuthProvider>
      </I18nProvider>
    </MotionConfig>
  );
}
