"use client";

import type { StoryCharacter } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Illustrated initial portrait for a story character (no stock imagery). */
export function Portrait({ c, size = 44, className }: { c: StoryCharacter | { name: string; hue: number }; size?: number; className?: string }) {
  const hue = c.hue;
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full font-display text-white ring-2 ring-white/80", className)} style={{ width: size, height: size, background: `radial-gradient(circle at 30% 25%, hsl(${hue} 85% 70%), hsl(${hue} 70% 42%) 60%, hsl(${(hue + 30) % 360} 60% 28%))`, fontSize: size * 0.46 }} aria-hidden>
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-black/10" />
      <span className="relative leading-none">{c.name[0]}</span>
    </span>
  );
}
