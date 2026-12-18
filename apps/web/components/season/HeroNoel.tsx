"use client";

/**
 * Landing-page Christmas touches (visible only while `html.xmas` is set — the server HTML stays the normal page):
 *  - a festive ribbon above the headline that opens the free advent calendar;
 *  - baubles hanging from the top of the hero in brand colours, swinging gently (tap one: it rings).
 */
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { ting } from "./sound";
import { cheer } from "@/lib/season/cheer";

// hang below the top navigation; the two on the left only where the page has a margin (xl), right ones over empty sky
const BAUBLES = [
  { left: "1.6%", len: 60, c: "#F91D27", r: 15, d: 0, cls: "hidden xl:flex" },
  { left: "4.4%", len: 26, c: "#F5B82E", r: 11, d: 0.6, cls: "hidden xl:flex" },
  { left: "66%", len: 40, c: "#002654", r: 15, d: 0.3, cls: "hidden lg:flex" },
  { left: "76%", len: 78, c: "#F91D27", r: 20, d: 0.9, cls: "hidden sm:flex" },
  { left: "88%", len: 30, c: "#F5B82E", r: 14, d: 0.15, cls: "hidden sm:flex" },
  { left: "95%", len: 58, c: "#1b8a4b", r: 12, d: 0.45, cls: "hidden sm:flex" },
];

export function Baubles() {
  return (
    <div className="xmas-only pointer-events-none absolute inset-x-0 top-[68px] z-[1] h-0 sm:top-[76px]" aria-hidden="true">
      {BAUBLES.map((b, i) => (
        <button
          type="button"
          tabIndex={-1}
          key={i}
          onClick={(e) => {
            ting(i + 2);
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            cheer({ x: r.left + r.width / 2, y: r.bottom - b.r });
          }}
          className={`xmas-bauble pointer-events-auto absolute top-0 cursor-pointer flex-col items-center ${b.cls}`}
          style={{ left: b.left, animationDelay: `${b.d}s` }}
        >
          <span className="block w-px bg-ink/40" style={{ height: b.len }} />
          <span className="block h-2 w-3 rounded-[2px] bg-[#F5B82E]" />
          <span className="relative block rounded-full" style={{ width: b.r * 2, height: b.r * 2, background: b.c }}>
            <span className="absolute left-[22%] top-[18%] h-[28%] w-[22%] rounded-full bg-white/55" />
            <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-white/35" />
          </span>
        </button>
      ))}
    </div>
  );
}

export function NoelRibbon() {
  const { t } = useI18n();
  return (
    <Link
      href="/app/advent"
      className="xmas-only group mb-5 w-fit max-w-full rounded-full bg-ink-900 py-1.5 pl-1.5 pr-4 text-white transition hover:bg-navy"
      data-testid="hero-noel"
    >
      <span className="flex items-center gap-2.5">
        <span className="xmas-ribbon grid h-8 w-8 shrink-0 place-items-center rounded-full text-[16px]" aria-hidden="true">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white">🎄</span>
        </span>
        <span className="min-w-0 truncate text-[14px] font-semibold">
          <span className="text-[#F5B82E]">Joyeux Noël !</span>{" "}
          <span className="sm:hidden">{t({ en: "Free advent calendar", fr: "Calendrier de l’Avent gratuit" })}</span>
          <span className="hidden sm:inline">{t({ en: "24 French Christmas words, one a day — free", fr: "24 mots de Noël en français, un par jour — gratuit" })}</span>
        </span>
      </span>
    </Link>
  );
}
