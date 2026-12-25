"use client";

/**
 * A string of Christmas lights across the top of every page. The wire droops between hooks; bulbs in Signal Red, gold,
 * French Blue, white and green twinkle in a travelling wave (CSS, so it costs almost nothing). Tap a bulb: it flashes,
 * rings a bell note and throws a few stars. Reduced motion: lit, still. Phones (`small`): shorter, and not tappable, so they
 * never cover or catch a tap meant for the logo or the EN/FR switch.
 */
import { useEffect, useState } from "react";
import { ting } from "./sound";
import { cheer } from "./Snow";

const COLORS = ["#F91D27", "#F5B82E", "#1f4e9e", "#ffffff", "#1b8a4b"];

export function Lights({ small = false }: { small?: boolean }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  if (!w) return null;

  const gap = small ? 34 : 46;
  const n = Math.ceil(w / gap) + 1;
  const sag = small ? 4 : 9;
  // the wire: one scallop per 3 bulbs
  const span = gap * 3;
  let d = "M -10 3";
  for (let x = -10; x < w + span; x += span) d += ` Q ${x + span / 2} ${3 + sag * 2} ${x + span} 3`;
  const yAt = (x: number) => {
    const p = (((x + 10) % span) + span) % span / span; // 0..1 inside a scallop
    return 3 + sag * 2 * 2 * p * (1 - p);
  };

  return (
    <div className="xmas-lights pointer-events-none fixed inset-x-0 z-[46] h-8" style={{ top: "env(safe-area-inset-top)" }} aria-hidden="true" data-testid="xmas-lights">
      <svg width={w} height={32} className="absolute inset-0 overflow-visible">
        <path d={d} fill="none" stroke="#0A1A50" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      {Array.from({ length: n }, (_, i) => {
        const x = i * gap + gap / 2 - 10;
        const y = yAt(x);
        const c = COLORS[i % COLORS.length];
        return (
          <button
            type="button"
            key={i}
            tabIndex={-1}
            onClick={(e) => {
              ting(i);
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              cheer({ x: r.left + r.width / 2, y: r.bottom });
              const el = e.currentTarget;
              el.classList.remove("xmas-pop");
              void el.offsetWidth;
              el.classList.add("xmas-pop");
            }}
            className={`xmas-bulb absolute ${small ? "xmas-bulb-small" : "pointer-events-auto"} -translate-x-1/2`}
            style={{ left: x, top: y, ["--bulb" as string]: c, animationDelay: `${(i % 12) * 0.18}s` }}
          >
            <span className="xmas-cap" />
            <span className="xmas-glass" />
          </button>
        );
      })}
    </div>
  );
}
