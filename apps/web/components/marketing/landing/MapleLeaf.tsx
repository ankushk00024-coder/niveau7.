/** Stylised maple leaf (11 points, symmetric), drawn on a 100 × 100 box. Decorative unless a title is given. */
export const MAPLE_PATH =
  "M50 3 L56.5 16 L64 12.5 L60.5 35 L72 23 L76 31.5 L88.5 29 L84.5 43.5 L95 48 L73 66 L77 74.5 L54.5 70.5 L54.5 93 L45.5 93 L45.5 70.5 L23 74.5 L27 66 L5 48 L15.5 43.5 L11.5 29 L24 31.5 L28 23 L39.5 35 L36 12.5 L43.5 16 Z";

export function MapleLeaf({ className, title, color = "currentColor" }: { className?: string; title?: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path d={MAPLE_PATH} fill={color} />
    </svg>
  );
}
