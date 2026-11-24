"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Card with a pointer-following radial highlight. */
export function SpotlightCard({ children, className, color = "rgba(255,68,88,0.18)" }: { children: ReactNode; className?: string; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`);
        ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={cn("group relative overflow-hidden", className)}
      style={{ ["--spot" as string]: color }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: "radial-gradient(420px circle at var(--mx) var(--my), var(--spot), transparent 60%)" }}
      />
      {children}
    </div>
  );
}
