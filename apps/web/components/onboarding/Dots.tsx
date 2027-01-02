"use client";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { fx } from "@/lib/onboarding/fx";

/** Every dot is one hour of French this year. They arrive one after another, drift, then gather into the target level. */
export function Dots({ count, target, gather, onCount }: { count: number; target: number; gather: boolean; onCount: (n: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ gather, since: 0 });
  const reduce = useReducedMotion();
  const report = useRef(onCount);
  report.current = onCount;

  useEffect(() => {
    if (gather && !state.current.gather) state.current = { gather: true, since: performance.now() };
  }, [gather]);

  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const S = c.clientWidth;
    const k = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = S * k;
    // where the number's shape is
    const off = document.createElement("canvas");
    off.width = off.height = 240;
    const o = off.getContext("2d", { willReadFrequently: true })!;
    o.font = `700 ${target > 9 ? 190 : 270}px ${getComputedStyle(c).fontFamily}`;
    o.textAlign = "center";
    o.textBaseline = "alphabetic";
    const m = o.measureText(String(target));
    o.fillText(String(target), 120, 120 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const px = o.getImageData(0, 0, 240, 240).data;
    const inside = (x: number, y: number) => px[(Math.round(y) * 240 + Math.round(x)) * 4 + 3] > 140;
    let area = 0;
    for (let i = 3; i < px.length; i += 16) if (px[i] > 140) area += 4;
    // a honeycomb inside the shape: shrink the step until every dot has a place
    let step = Math.sqrt(area / count) * 1.2;
    let spots: [number, number][] = [];
    for (; spots.length < count && step > 1; step *= 0.97) {
      spots = [];
      for (let y = step / 2, r = 0; y < 240; y += step * 0.866, r++) for (let x = (r % 2) * (step / 2); x < 240; x += step) if (inside(x, y)) spots.push([x, y]);
    }
    spots.sort(() => Math.random() - 0.5);
    const r0 = Math.max(1.3, (step * S) / 240 / 2.5);
    const dots = Array.from({ length: count }, (_, i) => {
      const a = Math.random() * 6.283;
      const d = Math.sqrt(Math.random()) * S * 0.48;
      return { x: S / 2 + Math.cos(a) * d, y: S / 2 + Math.sin(a) * d, p: Math.random() * 6.283, tx: (spots[i % spots.length][0] * S) / 240, ty: (spots[i % spots.length][1] * S) / 240, late: Math.random() * 0.5, gold: i % 9 === 0 };
    });
    const t0 = performance.now();
    const arrive = reduce ? 1 : 2100;
    let raf = 0;
    let shown = -1;
    let lastTick = 0;
    const draw = (t: number) => {
      const grown = Math.min(1, (t - t0) / arrive);
      const n = Math.round(count * (1 - (1 - grown) ** 2));
      if (n !== shown) {
        shown = n;
        report.current(n);
        if (t - lastTick > 75 && n < count) {
          lastTick = t;
          fx.tick(Math.round(grown * 30));
        }
      }
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, S, S);
      const s = state.current;
      const settled = s.gather ? (reduce ? 9 : (t - s.since) / 1000) : 0;
      for (let i = 0; i < n; i++) {
        const q = dots[i];
        const e = Math.max(0, Math.min(1, (settled - q.late) / 0.95));
        const z = e < 0.5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2;
        const sway = (1 - z) * 9 + z * 0.5;
        const swirl = Math.sin(z * Math.PI) * 42;
        const x = q.x + (q.tx - q.x) * z + Math.cos(t / 900 + q.p) * sway + Math.cos(q.p) * swirl;
        const y = q.y + (q.ty - q.y) * z + Math.sin(t / 1100 + q.p) * sway + Math.sin(q.p) * swirl;
        g.fillStyle = z > 0.5 ? (q.gold ? "#FFD866" : "#F91D27") : q.gold ? "#FFD866" : "#DCE9FB";
        g.beginPath();
        g.arc(x, y, r0 * (0.8 + 0.2 * z), 0, 6.3);
        g.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [count, target, reduce]);

  return <canvas ref={ref} className="aspect-square w-[min(74vw,46dvh,380px)]" aria-hidden />;
}
