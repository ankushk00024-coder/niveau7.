import { cn } from "@/lib/cn";

/**
 * Soya's face: a round Parlé 7 red badge with two friendly eyes (static, no animation). When the official Soya mascot
 * artwork (the white-hoodie character) is added to /public/soya, set SOYA_MASCOT_SRC and it is shown inside the badge.
 */
export const SOYA_MASCOT_SRC: string | null = null;

export function SoyaMark({ size = 56, className, online = false }: { size?: number; className?: string; online?: boolean }) {
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center rounded-full bg-maple-400 text-white", className)} style={{ width: size, height: size }} aria-hidden>
      {SOYA_MASCOT_SRC ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={SOYA_MASCOT_SRC} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <svg viewBox="0 0 40 40" width={size * 0.62} height={size * 0.62}>
          <rect x="11.5" y="12" width="5" height="11" rx="2.5" fill="currentColor" />
          <rect x="23.5" y="12" width="5" height="11" rx="2.5" fill="currentColor" />
          <path d="M15 29.5c2.6 2 7.4 2 10 0" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      )}
      {online && <span className="absolute right-[4%] top-[4%] h-[22%] w-[22%] rounded-full bg-[#2fbf71] ring-2 ring-white" />}
    </span>
  );
}
