"use client";

import { useRef, useState } from "react";
import { Loader2, Mic, Pause, Play } from "lucide-react";
import { data } from "@/lib/data";
import { PageHead } from "@/components/admin/bits";
import { Badge, Card, CardHead, btnPrimary } from "@/components/admin/control/ui";
import { CharacterVoices } from "@/components/admin/CharacterVoices";
import { shippedClips } from "@/lib/ai/tts-clips";
import { ACCENT_LABEL } from "@/lib/mcq/bank";
import type { Stimulus } from "@/lib/types";

type State = "unknown" | "working" | "ready" | "failed";

/**
 * Listening voices: every listening clip that ships with the app, recorded once with a natural voice (Gemini speech) and
 * stored for everyone. A server job records missing clips every 15 minutes; this page shows where things stand, records the
 * rest now and lets staff listen to each one.
 */
export default function VoicesPage() {
  const clips = shippedClips();
  const [state, setState] = useState<Record<string, State>>({});
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const blobs = useRef(new Map<string, Blob>());
  const audio = useRef<HTMLAudioElement | null>(null);

  const asStim = (c: (typeof clips)[number]) => ({ id: c.id, text: c.lines.map((l) => l.text).join(" "), lines: c.lines, accent: c.accent }) as unknown as Stimulus;

  async function fetchOne(c: (typeof clips)[number]) {
    setState((s) => ({ ...s, [c.id]: "working" }));
    const b = await data.naturalClip(asStim(c)).catch(() => null);
    if (b) blobs.current.set(c.id, b);
    setState((s) => ({ ...s, [c.id]: b ? "ready" : "failed" }));
    return b;
  }

  async function recordAll() {
    setBusy(true);
    for (const c of clips) if (state[c.id] !== "ready") await fetchOne(c);
    setBusy(false);
  }

  async function play(c: (typeof clips)[number]) {
    audio.current?.pause();
    if (playing === c.id) return setPlaying(null);
    const b = blobs.current.get(c.id) ?? (await fetchOne(c));
    if (!b) return;
    const a = new Audio(URL.createObjectURL(b));
    audio.current = a;
    a.onended = () => setPlaying(null);
    setPlaying(c.id);
    await a.play().catch(() => setPlaying(null));
  }

  const ready = clips.filter((c) => state[c.id] === "ready").length;
  const failed = clips.filter((c) => state[c.id] === "failed").length;
  return (
    <div className="space-y-5">
      <PageHead
        title="Voices"
        sub="The speaking characters and the listening clips. Every listening clip is recorded once with a natural voice and shared by all learners. Missing clips are recorded automatically every 15 minutes; you can record and check them here."
        right={
          <button onClick={recordAll} disabled={busy} className={`${btnPrimary} shrink-0 whitespace-nowrap`} data-testid="warm-all">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Mic size={16} />} {busy ? `Recording… ${ready}/${clips.length}` : "Record or check all clips"}
          </button>
        }
      />
      <CharacterVoices />
      <Card>
        <CardHead title={`${clips.length} clips`} sub={`${ready} ready · ${failed} failed this session · a failed clip usually means the voice model was busy; try again in a few minutes.`} />
        <ul className="divide-y divide-navy/[0.06] px-4 sm:px-5">
          {clips.map((c) => {
            const s = state[c.id] ?? "unknown";
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <button
                  type="button"
                  onClick={() => play(c)}
                  disabled={s === "working"}
                  aria-label={playing === c.id ? `Pause ${c.title}` : `Play ${c.title}`}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-900 text-white disabled:opacity-50"
                >
                  {s === "working" ? <Loader2 size={16} className="animate-spin" /> : playing === c.id ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
                </button>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold text-navy">{c.title}</span>
                  <span className="block text-[12.5px] text-slate-ink">
                    {ACCENT_LABEL[c.accent].en} · {c.lines.length > 1 ? `${new Set(c.lines.map((l) => l.speaker)).size} voices` : "1 voice"} · {c.lines.reduce((a, l) => a + l.text.length, 0)} characters
                  </span>
                </span>
                {s === "ready" ? <Badge tone="mint">Ready</Badge> : s === "failed" ? <Badge tone="maple">Not made yet</Badge> : s === "working" ? <Badge tone="gold">Working</Badge> : <Badge tone="navy">Not checked</Badge>}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
