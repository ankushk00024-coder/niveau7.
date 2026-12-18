/**
 * Original flat illustrations for the season, in the Parlé 7 palette (Signal Red, French Blue, Ink Navy, gold, white).
 * Santa's sleigh is French Blue with a gold runner and a red sack of presents; the reindeer wear gold bells.
 * Legs gallop with CSS (`.xmas-gallop`) and stop with reduced motion.
 */
const RED = "#F91D27";
const DEEP = "#D3121C";
const BLUE = "#002654";
const NAVY = "#0A1A50";
const GOLD = "#F5B82E";
const FUR = "#ffffff";
const SKIN = "#F6C9A8";
const DEER = "#8A5A36";
const DEER_D = "#6B4428";

function Reindeer({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* back legs */}
      <g className="xmas-gallop" style={{ animationDelay: `${delay}s`, transformOrigin: "12px 22px" }}>
        <path d="M10 22 L4 34 M15 22 L12 35" stroke={DEER_D} strokeWidth="3.2" strokeLinecap="round" />
      </g>
      {/* body */}
      <ellipse cx="22" cy="18" rx="15" ry="8.5" fill={DEER} />
      <ellipse cx="22" cy="20.5" rx="10" ry="4" fill="#B88761" />
      {/* tail */}
      <path d="M7 14 q-5 -3 -4 2" fill={FUR} />
      {/* front legs */}
      <g className="xmas-gallop" style={{ animationDelay: `${delay + 0.18}s`, transformOrigin: "31px 22px" }}>
        <path d="M30 22 L38 32 M34 21 L40 30" stroke={DEER_D} strokeWidth="3.2" strokeLinecap="round" />
      </g>
      {/* neck + head */}
      <path d="M31 14 Q36 6 40 3 L45 7 Q40 12 36 19 Z" fill={DEER} />
      <ellipse cx="45" cy="5" rx="6.5" ry="4.2" fill={DEER} transform="rotate(18 45 5)" />
      <circle cx="51" cy="7.5" r="2" fill={NAVY} />
      <circle cx="44.5" cy="3.4" r="1.1" fill={NAVY} />
      <path d="M41 1 q-2 -3 -5 -2" stroke={DEER_D} strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* antlers */}
      <path d="M43 0 Q41 -8 36 -11 M40 -6 L35 -6 M42 -3 Q46 -10 51 -11 M46 -7 L50 -5" stroke={GOLD} strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* harness + bell */}
      <path d="M31 13 Q34 20 33 24" stroke={RED} strokeWidth="2.6" fill="none" />
      <circle cx="33" cy="25.5" r="2.4" fill={GOLD} />
    </g>
  );
}

/** Santa, sleigh and three reindeer flying left → right. viewBox 0 0 300 80. */
export function SleighArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-6 -16 306 100" className={className} aria-hidden="true" overflow="visible">
      {/* reins */}
      <path d="M92 40 Q150 34 186 30 Q215 27 244 30" stroke={NAVY} strokeWidth="1.4" fill="none" />
      <Reindeer x={160} y={22} delay={0.1} />
      <Reindeer x={204} y={14} delay={0.25} />
      <Reindeer x={246} y={8} s={0.95} delay={0} />
      {/* runner */}
      <path d="M6 64 Q2 70 10 72 L104 72 Q118 72 122 60" stroke={GOLD} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M30 62 L30 72 M84 62 L84 72" stroke={GOLD} strokeWidth="3" />
      {/* sack of presents */}
      <path d="M14 40 Q4 14 24 6 Q44 0 46 24 L44 44 Z" fill={DEEP} />
      <rect x="30" y="12" width="14" height="12" rx="2" fill={GOLD} transform="rotate(-12 37 18)" />
      <rect x="19" y="4" width="11" height="10" rx="2" fill="#1b8a4b" transform="rotate(14 24 9)" />
      <path d="M24 3 v11 M18.5 9 h11" stroke={FUR} strokeWidth="1.6" transform="rotate(14 24 9)" />
      {/* sleigh body */}
      <path d="M8 38 Q6 62 26 64 L98 64 Q116 62 118 44 Q120 34 128 30 Q118 26 112 36 Q108 46 98 46 L54 46 L50 38 Z" fill={BLUE} />
      <path d="M14 50 Q40 58 100 54" stroke={GOLD} strokeWidth="2" fill="none" />
      <circle cx="128" cy="30" r="3" fill={GOLD} />
      {/* Santa */}
      <path d="M58 46 Q56 22 74 20 Q92 20 92 46 Z" fill={RED} />
      <rect x="57" y="40" width="36" height="6" rx="3" fill={NAVY} />
      <rect x="71" y="39" width="8" height="8" rx="1.5" fill={GOLD} />
      <path d="M88 30 Q100 32 106 36" stroke={RED} strokeWidth="6" strokeLinecap="round" />
      <circle cx="107" cy="37" r="3.6" fill={FUR} />
      <circle cx="75" cy="16" r="8.5" fill={SKIN} />
      {/* beard */}
      <path d="M66 16 Q66 32 75 34 Q85 32 84 16 Q80 22 75 22 Q70 22 66 16 Z" fill={FUR} />
      <path d="M70 21 Q75 24 80 21" stroke="#E5E9F2" strokeWidth="2" fill="none" />
      <circle cx="78.5" cy="13.5" r="1.1" fill={NAVY} />
      <circle cx="81.5" cy="17.5" r="2" fill="#F08C8C" />
      {/* hat */}
      <path d="M66 11 Q70 -4 84 -2 Q92 0 96 10 Q90 6 84 7 L84 11 Z" fill={RED} />
      <rect x="64" y="8" width="22" height="5.5" rx="2.75" fill={FUR} />
      <circle cx="97" cy="11" r="3.6" fill={FUR} />
    </svg>
  );
}

/** A wrapped present (used when Santa drops a gift, and in the advent calendar). */
export function GiftArt({ className, color = RED, ribbon = GOLD }: { className?: string; color?: string; ribbon?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="6" y="18" width="36" height="26" rx="4" fill={color} />
      <rect x="3" y="12" width="42" height="10" rx="3" fill={color} />
      <rect x="21" y="12" width="6" height="32" fill={ribbon} />
      <rect x="3" y="15" width="42" height="4" fill={ribbon} opacity="0.35" />
      <path d="M24 12 C16 2 8 6 12 11 C14 13 20 12 24 12 Z M24 12 C32 2 40 6 36 11 C34 13 28 12 24 12 Z" fill={ribbon} />
    </svg>
  );
}
