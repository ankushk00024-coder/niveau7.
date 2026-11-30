"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";

export const CHART = { blue: "#1f4e9e", red: "#e0303a", teal: "#0f766e", gold: "#c48a00", slate: "#8a94a8", violet: "#6d4fc2" };

type Series = { key: string; label: string; color: string; format?: (v: number) => string };

const shortDay = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${d}`;
};

/** Multi-series line/area chart over days with a hover read-out. Accessible summary via aria-label. */
export function LineChart({ data, series, height = 280, area = true, testId }: { data: { day: string; [k: string]: number | string | null }[]; series: Series[]; height?: number; area?: boolean; testId?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 1040, H = height, P = { l: 44, r: 16, t: 12, b: 28 };
  const max = useMemo(() => Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key] ?? 0)))), [data, series]);
  const nice = niceMax(max);
  const x = (i: number) => P.l + (data.length <= 1 ? (W - P.l - P.r) / 2 : (i / (data.length - 1)) * (W - P.l - P.r));
  const y = (v: number) => P.t + (1 - v / nice) * (H - P.t - P.b);
  const ticks = [0, nice / 2, nice];
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  const totals = series.map((s) => `${s.label}: ${(s.format ?? String)(data.reduce((a, d) => a + Number(d[s.key] ?? 0), 0))}`).join(", ");
  return (
    <div className="relative" data-testid={testId}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Chart over ${data.length} days. Totals — ${totals}`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#0a1a50" strokeOpacity={0.07} />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill="#5b6478">
              {fmtTick(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === data.length - 1 ? (
            <text key={d.day} x={x(i)} y={H - 8} textAnchor={i === data.length - 1 && data.length > 1 ? "end" : i === 0 && data.length > 1 ? "start" : "middle"} fontSize={12} fill="#5b6478">
              {shortDay(d.day)}
            </text>
          ) : null,
        )}
        {series.map((s) => {
          const pts = data.map((d, i) => [x(i), y(Number(d[s.key] ?? 0))] as const);
          const line = pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
          return (
            <g key={s.key}>
              {area && pts.length > 1 && <path d={`${line} L${pts[pts.length - 1][0]},${y(0)} L${pts[0][0]},${y(0)} Z`} fill={s.color} fillOpacity={0.08} />}
              <path d={line} fill="none" stroke={s.color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
              {pts.length === 1 && <circle cx={pts[0][0]} cy={pts[0][1]} r={4} fill={s.color} />}
            </g>
          );
        })}
        {hover != null && data[hover] && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#0a1a50" strokeOpacity={0.2} />
            {series.map((s) => (
              <circle key={s.key} cx={x(hover)} cy={y(Number(data[hover][s.key] ?? 0))} r={4} fill="#fff" stroke={s.color} strokeWidth={2} />
            ))}
          </g>
        )}
        {data.map((_, i) => (
          <rect key={i} x={x(i) - (W - P.l - P.r) / Math.max(1, data.length) / 2} y={0} width={(W - P.l - P.r) / Math.max(1, data.length)} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover != null && data[hover] && (
        <div className="pointer-events-none absolute top-1 rounded-xl bg-ink-900 px-3 py-2 text-[12.5px] text-white shadow-lg" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 70px), calc(100% - 150px))` }}>
          <div className="font-semibold">{shortDay(String(data[hover].day))}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} /> {s.label}: {(s.format ?? String)(Number(data[hover][s.key] ?? 0))}
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-3 px-1 text-[12.5px] text-slate-ink">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-full" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 5) return 5;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
function fmtTick(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(v * 10) / 10);
}

/** Horizontal bars with labels and values — for rankings (modules, activities). */
export function BarList({ rows, format = String, color = CHART.blue, empty = "No data in this period yet.", testId }: { rows: { label: string; value: number; sub?: string }[]; format?: (v: number) => string; color?: string; empty?: string; testId?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="px-1 py-6 text-center text-[13.5px] text-slate-ink">{empty}</p>;
  return (
    <ul className="space-y-2.5" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="truncate font-medium text-navy">{r.label}</span>
            <span className="shrink-0 tabular-nums text-slate-ink">
              {format(r.value)}
              {r.sub && <span className="ml-1.5 text-[12px]">· {r.sub}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-navy/[0.06]">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Two-to-four part donut with a centre figure. */
export function Donut({ parts, center, sub }: { parts: { label: string; value: number; color: string }[]; center: string; sub?: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
        <circle cx={70} cy={70} r={R} fill="none" stroke="#0a1a50" strokeOpacity={0.06} strokeWidth={16} />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * C;
            const el = <circle key={p.label} cx={70} cy={70} r={R} fill="none" stroke={p.color} strokeWidth={16} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" />;
            acc += len;
            return el;
          })}
        <text x={70} y={68} textAnchor="middle" fontSize={22} fontWeight={700} fill="#0a1a50">
          {center}
        </text>
        {sub && (
          <text x={70} y={88} textAnchor="middle" fontSize={11} fill="#5b6478">
            {sub}
          </text>
        )}
      </svg>
      <ul className="space-y-1.5 text-[13.5px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
            <span className="text-navy">{p.label}</span>
            <span className="tabular-nums text-slate-ink">
              {p.value} {total ? `(${Math.round((p.value / total) * 100)}%)` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** GitHub-style activity calendar (last N weeks), minutes per day. */
export function ActivityCalendar({ days, today, weeks = 17, onPick, picked }: { days: { day: string; seconds: number }[]; today: string; weeks?: number; onPick?: (day: string) => void; picked?: string | null }) {
  const map = new Map(days.map((d) => [d.day, d.seconds]));
  const [y, m, d] = today.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1, d));
  const dow = (end.getUTCDay() + 6) % 7;
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - dow - (weeks - 1) * 7);
  const cols: { day: string; secs: number; future: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let i = 0; i < 7; i++) {
      const t = new Date(start);
      t.setUTCDate(start.getUTCDate() + w * 7 + i);
      const iso = t.toISOString().slice(0, 10);
      col.push({ day: iso, secs: map.get(iso) ?? 0, future: t > end });
    }
    cols.push(col);
  }
  const level = (s: number) => (s <= 0 ? 0 : s < 15 * 60 ? 1 : s < 45 * 60 ? 2 : s < 90 * 60 ? 3 : 4);
  const fills = ["#0a1a500d", "#1f4e9e40", "#1f4e9e80", "#1f4e9ebf", "#1f4e9e"];
  return (
    <div className="overflow-x-auto" data-testid="activity-calendar">
      <div className="inline-flex gap-[3px]">
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-[3px]">
            {col.map((c) => (
              <button
                key={c.day}
                type="button"
                disabled={c.future || !onPick}
                onClick={() => onPick?.(c.day)}
                title={`${c.day}: ${Math.round(c.secs / 60)} min`}
                aria-label={`${c.day}: ${Math.round(c.secs / 60)} minutes`}
                className={cn("h-3.5 w-3.5 rounded-[3px] transition", c.future && "opacity-0", picked === c.day && "ring-2 ring-maple ring-offset-1")}
                style={{ background: fills[level(c.secs)] }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        Less {fills.map((f) => <span key={f} className="h-3 w-3 rounded-[3px]" style={{ background: f }} />)} More
      </div>
    </div>
  );
}

/** Small skill progress bar on the NCLC scale (0–12, target marker at 7). */
export function LevelBar({ label, value, start, target = 7 }: { label: string; value: number | null; start?: number | null; target?: number }) {
  const pctOf = (v: number) => `${Math.max(0, Math.min(100, (v / 12) * 100))}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[13.5px]">
        <span className="font-medium text-navy">{label}</span>
        <span className="tabular-nums text-slate-ink">{value == null ? "not measured" : `NCLC ${value.toFixed(1)}`}{start != null && value != null ? ` · started ${start.toFixed(1)}` : ""}</span>
      </div>
      <div className="relative mt-1.5 h-2.5 rounded-full bg-navy/[0.06]">
        {value != null && <div className="absolute inset-y-0 left-0 rounded-full bg-navy-600" style={{ width: pctOf(value) }} />}
        {start != null && <span className="absolute -top-0.5 h-3.5 w-0.5 rounded bg-slate-ink/60" style={{ left: pctOf(start) }} title="Starting level" />}
        <span className="absolute -top-1 h-4.5 w-0.5 rounded bg-maple" style={{ left: pctOf(target) }} title={`Target NCLC ${target}`} />
      </div>
    </div>
  );
}
