import { BRAND, BRAND_TRANSFORM, ICON_VIEWBOX, PATHS, WORDMARK_VIEWBOX } from "@/lib/brand/artwork";
import { cn } from "@/lib/cn";

/**
 * Parlé 7 icon — the two speech bubbles with the 7 in the overlap, traced from the official artwork.
 * `reversed` = white bubbles for French Blue / dark backgrounds (brand sheet §1). Never recolour or rotate.
 */
export function LogoMark({ className, reversed = false, title }: { className?: string; reversed?: boolean; title?: string }) {
  const w = reversed ? BRAND.white : undefined;
  return (
    <svg viewBox={ICON_VIEWBOX} overflow="visible" className={cn("h-9 w-auto", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {!reversed && <path transform={BRAND_TRANSFORM} fill={BRAND.white} d={PATHS.lens} />}
      <path transform={BRAND_TRANSFORM} fill={w ?? BRAND.frenchBlue} d={PATHS.blue} />
      <path transform={BRAND_TRANSFORM} fill={w ?? BRAND.signalRed} d={PATHS.red} />
      <path transform={BRAND_TRANSFORM} fill={w ?? BRAND.inkNavy} d={PATHS.seven} />
      <SantaHat />
    </svg>
  );
}

/** Christmas only (shown by `html.xmas`): a Santa hat tipped on the blue bubble. A decoration on top — the mark itself is untouched. */
export function SantaHat() {
  return (
    <g className="xmas-hat" transform="rotate(-16 560 400)">
      <path d="M330 420 C 360 250 470 150 610 150 C 700 150 760 210 800 300 C 740 255 690 250 660 280 L 790 420 Z" fill="#F91D27" />
      <path d="M620 160 C 690 150 760 200 800 300 C 760 270 720 262 690 270 Z" fill="#D3121C" />
      <rect x="300" y="385" width="520" height="105" rx="52" fill="#ffffff" stroke="#E5E9F2" strokeWidth="10" />
      <circle cx="815" cy="315" r="62" fill="#ffffff" stroke="#E5E9F2" strokeWidth="10" />
    </g>
  );
}

/** The custom-lettered wordmark (never retyped). Inherits `currentColor` so it can be Ink Navy or white. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <svg viewBox={WORDMARK_VIEWBOX} className={cn("h-6 w-auto", className)} aria-hidden>
      <path transform={BRAND_TRANSFORM} fill="currentColor" d={PATHS.word} />
    </svg>
  );
}

/** Horizontal lockup: icon + wordmark. `dark` switches to the reversed (white) version. */
export function Logo({ className, dark = false, size = "md" }: { className?: string; dark?: boolean; size?: "sm" | "md" | "lg" }) {
  const h = size === "lg" ? { icon: "h-12", word: "h-8" } : size === "sm" ? { icon: "h-7", word: "h-[18px]" } : { icon: "h-9", word: "h-6" };
  return (
    <span className={cn("inline-flex items-center gap-2.5", dark ? "text-white" : "text-ink", className)} role="img" aria-label="Parlé 7">
      <LogoMark reversed={dark} className={h.icon} />
      <Wordmark className={h.word} />
    </span>
  );
}
