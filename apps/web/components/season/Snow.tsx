"use client";

/**
 * Snow + twinkling stars on one canvas over the page (pointer-events: none, so nothing underneath stops working).
 *  - flakes: small dots and six-armed crystals in ice blue (visible on white) with a white core (visible on French Blue);
 *  - stars: four-point sparkles that bloom and fade in gold, Signal Red and white;
 *  - the cursor (or a finger) is a little wind: flakes near it are pushed aside;
 *  - `p7:cheer` (a right answer, a finished lesson…) throws a burst of stars and flakes from where it happened.
 * Density scales with the screen (fewer on phones), capped DPR 2, paused while the tab is hidden. Reduced motion: a still
 * sprinkle of stars, drawn once. While someone scrolls the snow stands still, so the page underneath moves smoothly.
 */
import { useEffect, useRef } from "react";

import { CHEER, type CheerDetail } from "@/lib/season/cheer";
export { cheer } from "@/lib/season/cheer";

type Flake = { x: number; y: number; r: number; vy: number; vx: number; ph: number; spin: number; rot: number; crystal: boolean };
type Spark = { x: number; y: number; r: number; life: number; max: number; c: string; vx: number; vy: number; g: number; star: boolean };

const GOLD = "#F5B82E";
const RED = "#F91D27";
const ICE = "rgba(140,175,225,0.75)";

function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const i = r * 0.28;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + i, y - i, x + r, y);
  ctx.quadraticCurveTo(x + i, y + i, x, y + r);
  ctx.quadraticCurveTo(x - i, y + i, x - r, y);
  ctx.quadraticCurveTo(x - i, y - i, x, y - r);
  ctx.closePath();
}

export function Snow({ density = 1, still = false }: { density?: number; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let flakes: Flake[] = [];
    let sparks: Spark[] = [];
    let raf = 0;
    let last = performance.now();
    let scrolled = -1000;
    let mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

    // A phone that puts the app in the background can hand the canvas back with its scale lost: then only the top-left
    // quarter was wiped and flakes left smears along its edges. So every frame wipes the whole surface and sets the scale again.
    const wipe = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const newFlake = (top = false): Flake => {
      const crystal = Math.random() < 0.22;
      const r = crystal ? 3 + Math.random() * 3.5 : 0.9 + Math.random() * 2.1;
      return {
        x: Math.random() * w,
        y: top ? -10 - Math.random() * 40 : Math.random() * h,
        r,
        vy: 14 + r * 7 + Math.random() * 10,
        vx: 0,
        ph: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.8,
        rot: Math.random() * Math.PI,
        crystal,
      };
    };
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(110, Math.max(26, (w * h) / 17000)) * density);
      while (flakes.length < target) flakes.push(newFlake());
      flakes.length = target;
    };

    const twinkle = () => {
      if (sparks.length > 160) return;
      const roll = Math.random();
      sparks.push({ x: Math.random() * w, y: Math.random() * h * 0.85, r: 3 + Math.random() * 5, life: 0, max: 1.4 + Math.random() * 1.6, c: roll < 0.6 ? GOLD : roll < 0.8 ? RED : "#ffffff", vx: 0, vy: 0, g: 0, star: true });
    };

    const burst = (x: number, y: number, big: boolean) => {
      const n = big ? 70 : 34;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (big ? 260 : 190) * (0.35 + Math.random());
        const roll = Math.random();
        sparks.push({ x, y, r: 2.5 + Math.random() * (big ? 6 : 4.5), life: 0, max: 0.9 + Math.random() * 0.9, c: roll < 0.45 ? GOLD : roll < 0.75 ? RED : roll < 0.9 ? "#002654" : "#ffffff", vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, g: 380, star: Math.random() < 0.7 });
      }
    };

    const drawFlake = (f: Flake) => {
      if (!f.crystal) {
        ctx.fillStyle = ICE;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.lineCap = "round";
      for (const [col, lw] of [[ICE, 1.9], ["rgba(255,255,255,0.95)", 0.9]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        for (let k = 0; k < 6; k++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -f.r);
          ctx.moveTo(0, -f.r * 0.55);
          ctx.lineTo(f.r * 0.3, -f.r * 0.8);
          ctx.moveTo(0, -f.r * 0.55);
          ctx.lineTo(-f.r * 0.3, -f.r * 0.8);
          ctx.stroke();
        }
      }
      ctx.restore();
    };

    const drawSpark = (s: Spark) => {
      const t = s.life / s.max;
      const a = s.star && s.vx === 0 ? Math.sin(Math.PI * t) : 1 - t;
      const r = s.star && s.vx === 0 ? s.r * (0.4 + 0.6 * Math.sin(Math.PI * t)) : s.r * (1 - t * 0.5);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = s.c;
      if (s.c === "#ffffff") {
        ctx.strokeStyle = "rgba(0,38,84,0.35)";
        ctx.lineWidth = 0.8;
      }
      if (s.star) {
        starPath(ctx, s.x, s.y, r);
        ctx.fill();
        if (s.c === "#ffffff") ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now - scrolled < 180) {
        raf = requestAnimationFrame(frame);
        return;
      }
      wipe();
      const t = now / 1000;
      const windBase = Math.sin(t * 0.13) * 12;
      const mouseLive = now - mouse.t < 400;
      for (const f of flakes) {
        f.ph += dt * 1.3;
        f.rot += f.spin * dt;
        let push = 0;
        if (mouseLive) {
          const dx = f.x - mouse.x;
          const dy = f.y - mouse.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 130 * 130) {
            const k = 1 - Math.sqrt(d2) / 130;
            f.vx += (dx > 0 ? 1 : -1) * k * 260 * dt + mouse.vx * k * 0.04;
            push = 1;
          }
        }
        f.vx *= push ? 0.98 : 0.95;
        f.x += (windBase + Math.sin(f.ph) * 14 + f.vx) * dt;
        f.y += f.vy * dt;
        if (f.y > h + 12) Object.assign(f, newFlake(true));
        if (f.x > w + 12) f.x = -10;
        if (f.x < -12) f.x = w + 10;
        drawFlake(f);
      }
      if (Math.random() < dt * 2.2 * density) twinkle();
      sparks = sparks.filter((s) => {
        s.life += dt;
        if (s.life >= s.max) return false;
        if (s.vx || s.vy) {
          s.vy += s.g * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vx *= 0.985;
        }
        drawSpark(s);
        return true;
      });
      raf = requestAnimationFrame(frame);
    };

    const drawStill = () => {
      wipe();
      for (let i = 0; i < 26; i++) {
        const s: Spark = { x: Math.random() * w, y: Math.random() * h * 0.8, r: 3 + Math.random() * 4, life: 0.5, max: 1, c: i % 3 ? GOLD : RED, vx: 0, vy: 0, g: 0, star: true };
        drawSpark(s);
      }
    };

    resize();
    const onResize = () => {
      resize();
      if (still) drawStill();
    };
    window.addEventListener("resize", onResize);
    if (still) {
      drawStill();
      cv.addEventListener("contextrestored", drawStill);
      return () => {
        window.removeEventListener("resize", onResize);
        cv.removeEventListener("contextrestored", drawStill);
      };
    }

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const el = Math.max(16, now - mouse.t);
      mouse = { x: e.clientX, y: e.clientY, vx: ((e.clientX - mouse.x) / el) * 16, vy: ((e.clientY - mouse.y) / el) * 16, t: now };
    };
    const onCheer = (e: Event) => {
      const d = (e as CustomEvent<CheerDetail>).detail ?? {};
      burst(d.x ?? w / 2, d.y ?? h * 0.55, !!d.big);
    };
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === "visible") {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const onScroll = () => (scrolled = performance.now());
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener(CHEER, onCheer);
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener(CHEER, onCheer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [density, still]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[45]" data-testid="xmas-snow" />;
}
