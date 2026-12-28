"use client";

import { useEffect, useReducer } from "react";
import { loadData } from "@/lib/data/lazy";
import type { LoyaltyOffer } from "./shared";

/** One shared copy for every screen; read again when the tab is opened again (e.g. back from paying). */
let offer: LoyaltyOffer | null = null;
let last = 0;
const listeners = new Set<() => void>();
function load() {
  if (Date.now() - last < 5000) return;
  last = Date.now();
  loadData()
    .then((d) => d.myLoyaltyOffer())
    .then((o) => {
      offer = o;
      listeners.forEach((l) => l());
    })
    .catch(() => {});
}
export function useLoyaltyOffer(): LoyaltyOffer | null {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(tick);
    load();
    window.addEventListener("focus", load);
    return () => {
      listeners.delete(tick);
      window.removeEventListener("focus", load);
    };
  }, []);
  return offer && Date.parse(offer.ends_at) > Date.now() ? offer : null;
}
