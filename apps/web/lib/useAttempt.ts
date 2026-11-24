"use client";

import { useEffect, useState } from "react";
import { data } from "@/lib/data";
import type { Attempt } from "@/lib/types";

const TERMINAL = new Set(["scored", "uncertain", "failed"]);

/**
 * Follows an attempt until it is scored. Stand-in for the Supabase Realtime subscription on
 * `attempts:id=eq.{id}` (PRD §3.3 A) — polls every 700 ms, stops at a terminal status.
 */
export function useAttempt(id: string) {
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const a = await data.getAttempt(id);
      if (!alive) return;
      setAttempt(a);
      if (a && !TERMINAL.has(a.status)) timer = setTimeout(tick, 700);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id]);
  return attempt;
}
