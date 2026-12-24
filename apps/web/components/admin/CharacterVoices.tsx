"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Play } from "lucide-react";
import { data } from "@/lib/data";
import { Badge, Card, CardHead } from "@/components/admin/control/ui";
import { castClips } from "@/lib/ai/tts-clips";
import { CAST } from "@/lib/speaking/cast";
import { personaById } from "@/lib/speaking/content";

type Row = { cast: string; ready: string[]; total: number };

/** Each speaking character, whose voice they have, how many of their sentences are recorded, and a few to listen to. */
export function CharacterVoices() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const all = castClips();
      const out = await Promise.all(
        Object.keys(CAST).map(async (cast): Promise<Row | null> => {
          const texts = all.filter((c) => c.cast === cast).map((c) => c.text);
          const parts = await Promise.all(Array.from({ length: Math.ceil(texts.length / 100) }, (_, i) => data.examinerClipUrls(texts.slice(i * 100, i * 100 + 100), CAST[cast].gender, cast, "cast")));
          if (parts.some((p) => !p)) return null;
          return { cast, total: texts.length, ready: parts.flatMap((p) => p!.urls).filter((u): u is string => Boolean(u)) };
        }),
      ).catch(() => null);
      if (!live) return;
      if (!out || out.some((r) => !r)) setFailed(true);
      else setRows(out as Row[]);
    })();
    return () => {
      live = false;
      audio.current?.pause();
    };
  }, []);

  /** five different sentences in a row: the way to hear whether it's the same person every time */
  async function listen(r: Row) {
    audio.current?.pause();
    const a = new Audio();
    audio.current = a;
    setNow(r.cast);
    const step = Math.max(1, Math.floor(r.ready.length / 5));
    for (const url of r.ready.filter((_, i) => i % step === 0).slice(0, 5)) {
      if (audio.current !== a) return;
      a.src = url;
      await new Promise<void>((done) => {
        a.onended = a.onerror = a.onpause = () => done();
        a.play().catch(() => done());
      });
    }
    if (audio.current === a) setNow(null);
  }

  const off = rows && rows.every((r) => !r.ready.length);
  return (
    <Card>
      <CardHead
        title="Speaking characters"
        sub={off ? "The characters’ own voices aren’t recorded yet. They need a key from an ElevenLabs account on a paid plan (ELEVENLABS_API_KEY in Vercel); recording then starts by itself within 15 minutes. Until then learners hear the earlier shared voices." : "Each character has one fixed voice. A session uses it once at least 9 in 10 of its sentences are recorded. Play five different sentences to check that it is the same person every time."}
      />
      {failed ? (
        <p className="px-5 py-3 text-[14px] text-slate-ink">The voices could not be checked. Reload the page to try again.</p>
      ) : !rows ? (
        <p className="flex items-center gap-2 px-5 py-3 text-[14px] text-slate-ink">
          <Loader2 size={16} className="animate-spin" /> Checking the recordings
        </p>
      ) : (
        <ul className="divide-y divide-navy/[0.06] px-4 sm:px-5" data-testid="character-voices">
          {rows.map((r) => (
            <li key={r.cast} className="flex items-center gap-3 py-3">
              <button type="button" onClick={() => listen(r)} disabled={!r.ready.length} aria-label={`Play ${personaById(r.cast).name}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink-900 text-white disabled:opacity-40">
                {now === r.cast ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} className="ml-0.5" />}
              </button>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold text-navy">{personaById(r.cast).name}</span>
                <span className="block text-[12.5px] text-slate-ink">
                  {personaById(r.cast).role_en}. ElevenLabs voice: {CAST[r.cast].voice}
                </span>
              </span>
              <Badge tone={!r.ready.length ? "navy" : r.ready.length === r.total ? "mint" : "gold"}>{`${r.ready.length} of ${r.total}`}</Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
