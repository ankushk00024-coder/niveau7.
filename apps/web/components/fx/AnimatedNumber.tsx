"use client";

import { animate } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Tweens to a new value whenever it changes. */
export function AnimatedNumber({ value, prefix = "", signed = false, duration = 0.9, decimals = 0, from: start }: { value: number; prefix?: string; signed?: boolean; duration?: number; decimals?: number; from?: number }) {
  const [v, setV] = useState(start ?? value);
  const from = useRef(start ?? value);
  useEffect(() => {
    const c = animate(from.current, value, { duration, ease: [0.16, 1, 0.3, 1], onUpdate: (x) => setV(x) });
    from.current = value;
    return () => c.stop();
  }, [value, duration]);
  const r = decimals ? Number(v.toFixed(decimals)) : Math.round(v);
  return (
    <span className="tabular-nums">
      {prefix}
      {signed && r > 0 ? "+" : ""}
      {decimals ? r.toFixed(decimals) : r}
    </span>
  );
}
