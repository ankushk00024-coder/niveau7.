import type { Deck } from "@/lib/vocab/content";

/** Deck tile colours: white text passes AA on every one. */
export const DECK_BG: Record<Deck["color"], string> = {
  blue: "bg-[#1f4e9e]",
  red: "bg-[#b3121b]",
  green: "bg-[#1d6b47]",
  gold: "bg-[#8a5a00]",
  teal: "bg-[#0d6470]",
  navy: "bg-ink-900",
  plum: "bg-[#6b2a7a]",
};
