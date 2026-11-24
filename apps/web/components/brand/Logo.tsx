"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/** Wordmark: a stylised "7" inside a maple-cut badge. */
export function LogoMark({ className }: { className?: string }) {
  // unique ids: several marks can be on the page, some inside display:none containers
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 40 40" className={cn("h-9 w-9", className)} aria-hidden>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4458" />
          <stop offset="1" stopColor="#c8102e" />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#g${id})`} />
      <rect x="1" y="1" width="38" height="19" rx="11" fill={`url(#s${id})`} />
      <path d="M12 12.5h16l-8.6 16.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.5 21h9" stroke="#f6c453" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, dark = false }: { className?: string; dark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("text-[19px] font-semibold tracking-tight", dark ? "text-white" : "text-navy")}>
        Niveau<span className="font-display text-[24px] italic text-maple-400"> 7</span>
      </span>
    </span>
  );
}
