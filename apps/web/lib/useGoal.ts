"use client";

import { useCallback, useEffect, useState } from "react";
import { data } from "@/lib/data";
import type { Goal } from "@/lib/types";

/** Active goal for the signed-in learner. `undefined` while loading. */
export function useActiveGoal() {
  const [goal, setGoal] = useState<Goal | null | undefined>(undefined);
  const reload = useCallback(() => data.getActiveGoal().then(setGoal), []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { goal, setGoal, reload };
}
