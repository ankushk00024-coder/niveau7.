"use client";

import { Lock } from "lucide-react";
import { cn } from "@/lib/cn";

/** Small badge telling the user which PRD module unlocks a feature. */
export function ModuleBadge({ m, className, dark }: { m: string; className?: string; dark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider", dark ? "bg-white/10 text-white/70" : "bg-navy/[0.06] text-navy/80", className)}>
      <Lock size={10} /> {m}
    </span>
  );
}
