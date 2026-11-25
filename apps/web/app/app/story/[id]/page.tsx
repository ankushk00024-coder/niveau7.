"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookHeart, Brain, Check, Ear, Heart, Lock, MapPin, Mic, PenLine, RotateCcw, SkipForward, Sparkles } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { CITY_LABEL, STORY_WRITING_ITEMS } from "@/lib/story/season1";
import { renderText, visibleLines } from "@/lib/story/director";
import { Portrait } from "@/components/story/Portrait";
import { StoryListening } from "@/components/story/StoryListening";
import { WritingEditor } from "@/components/writing/Editor";
import { SpeakingFlow } from "@/components/speaking/SpeakingFlow";
import type { EpisodeProgress, EpisodeStatus, StoryCharacter, StoryEpisode, StoryMemory, StoryNode, TaskBlueprint } from "@/lib/types";

type State = { episode: StoryEpisode; status: EpisodeStatus; missions_needed: number; progress: EpisodeProgress | null; memory: StoryMemory; characters: StoryCharacter[] };

export default function EpisodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <Suspense>
      <Player id={id} />
    </Suspense>
  );
}

function Player({ id }: { id: string }) {
  const { t } = useI18n();
  const mission = useSearchParams().get("mission");
  const [s, setS] = useState<State | null | undefined>(undefined);
  const [finished, setFinished] = useState(false);
  const [next, setNext] = useState<{ episode: StoryEpisode; status: EpisodeStatus; missions_needed: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => data.getEpisodeState(id).then((x) => (setS(x), x)), [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (s === undefined) return <div className="h-[600px] animate-pulse rounded-[30px] bg-white" />;
  if (!s) return <div className="rounded-[24px] bg-white p-10 text-center text-navy">{t({ en: "Episode not found.", fr: "Épisode introuvable." })}</div>;
  const e = s.episode;
  const node = s.progress?.status === "in_progress" && s.progress.node ? e.nodes[s.progress.node] : null;

  async function start(restart = false) {
    setBusy(true);
    try {
      if (restart) await data.restartEpisode(id);
      else await data.startEpisode(id);
      data.track({ name: "episode_started", props: { id } });
      setFinished(false);
      await load();
    } finally {
      setBusy(false);
    }
  }
  async function advance(choice?: number) {
    setBusy(true);
    const p = await data.advanceEpisode(id, { choice, missionId: mission });
    if (p.status === "completed") {
      data.track({ name: "episode_completed", props: { id } });
      const list = await data.listEpisodes();
      const n = list.find((r) => r.episode.number === e.number + 1);
      setNext(n ? { episode: n.episode, status: n.status, missions_needed: n.missions_needed } : null);
      setFinished(true);
    }
    await load();
    setBusy(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function taskDone(nodeId: string, r: { status: "done" | "skipped"; ref: string | null; score: number | null }) {
    await data.completeStoryTask(id, nodeId, r);
    await advance();
  }

  const step = s.progress ? s.progress.history.length : 0;
  const total = Object.keys(e.nodes).length;
  return (
    <div className="space-y-5">
      <Link href={`/app/story${mission ? `?mission=${mission}` : ""}`} className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Canada Life
      </Link>

      <header className="flex flex-wrap items-center gap-3 rounded-[22px] bg-ink-900 px-5 py-3.5 text-white">
        <BookHeart size={18} className="text-gold" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
            {t({ en: `Season 1 · Episode ${e.number}`, fr: `Saison 1 · Épisode ${e.number}` })} · {t(CITY_LABEL[e.city])}
          </div>
          <div className="truncate font-semibold">{t({ en: e.title_en, fr: e.title_fr })}</div>
        </div>
        {node && (
          <div className="flex w-32 items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-maple-400 to-gold" animate={{ width: `${Math.min(100, (step / total) * 100)}%` }} />
            </div>
          </div>
        )}
      </header>

      {finished ? (
        <Finished e={e} next={next} />
      ) : !node ? (
        <Intro s={s} onStart={() => start(s.progress?.status === "completed")} busy={busy} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
          <AnimatePresence mode="wait">
            <motion.div key={node.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
              <NodeView node={node} s={s} busy={busy} onNext={advance} onTask={taskDone} />
            </motion.div>
          </AnimatePresence>
          <MemoryPanel s={s} />
        </div>
      )}
    </div>
  );
}

function Intro({ s, onStart, busy }: { s: State; onStart: () => void; busy: boolean }) {
  const { t } = useI18n();
  const e = s.episode;
  const cast = s.characters.filter((c) => e.characters.includes(c.id));
  const locked = s.status === "locked" || s.status === "coming";
  return (
    <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-7 text-white sm:p-10">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full blur-3xl" style={{ background: `hsl(${CITY_LABEL[e.city].hue} 80% 50% / 0.35)` }} aria-hidden />
      <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-gold/20 blur-3xl" aria-hidden />
      <div className="relative max-w-2xl">
        <div className="flex items-center gap-2 text-[12px] text-white/60">
          <MapPin size={13} /> {t(CITY_LABEL[e.city])} · ~{e.minutes} min
        </div>
        <h1 className="mt-3 font-display text-[3rem] leading-[0.95]">{t({ en: e.title_en, fr: e.title_fr })}</h1>
        <p className="mt-4 text-[16px] leading-relaxed text-white/70">{t({ en: e.synopsis_en, fr: e.synopsis_fr })}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {cast.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] py-1 pl-1 pr-3 text-[13px] ring-1 ring-white/10">
              <Portrait c={c} size={30} /> {c.name} <span className="text-white/45">· {t({ en: c.role_en, fr: c.role_fr })}</span>
            </span>
          ))}
        </div>
        {locked ? (
          <p className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 text-[14px]">
            <Lock size={16} /> {s.status === "coming" ? t({ en: "Coming in a season update.", fr: "Arrive dans une mise à jour." }) : t({ en: `Locked — ${s.missions_needed || 2} missions to go after the previous episode.`, fr: `Verrouillé — encore ${s.missions_needed || 2} missions après l’épisode précédent.` })}
          </p>
        ) : (
          <button onClick={onStart} disabled={busy} className="ring-conic mt-8 inline-flex h-14 items-center gap-2 rounded-2xl bg-white px-7 text-[16px] font-semibold text-ink-900 disabled:opacity-60">
            {s.progress?.status === "completed" ? <RotateCcw size={17} /> : <Sparkles size={17} />}
            {s.progress?.status === "completed" ? t({ en: "Play again (new choices)", fr: "Rejouer (autres choix)" }) : t({ en: "Begin the episode", fr: "Commencer l’épisode" })}
          </button>
        )}
      </div>
    </section>
  );
}

function Line({ who, text, chars, i }: { who: string; text: string; chars: StoryCharacter[]; i: number }) {
  const c = chars.find((x) => x.id === who);
  if (!c)
    return (
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 + i * 0.35 }} className="font-display text-[1.25rem] italic leading-relaxed text-white/80">
        {text}
      </motion.p>
    );
  return (
    <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.35 }} className="flex items-start gap-3">
      <Portrait c={c} size={42} />
      <div className="min-w-0">
        <div className="text-[11.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: `hsl(${c.hue} 80% 72%)` }}>
          {c.name}
        </div>
        <div className="mt-1 rounded-2xl rounded-tl-md bg-white/[0.08] px-4 py-2.5 text-[16px] leading-relaxed text-white ring-1 ring-white/10">{text}</div>
      </div>
    </motion.div>
  );
}

function NodeView({ node, s, busy, onNext, onTask }: { node: StoryNode; s: State; busy: boolean; onNext: (choice?: number) => void; onTask: (nodeId: string, r: { status: "done" | "skipped"; ref: string | null; score: number | null }) => void }) {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const name = (profile?.display_name ?? "").split(" ")[0];
  const [showEn, setShowEn] = useState(false);
  const say = (fr: string, en: string) => renderText(locale === "fr" || !showEn ? fr : en, s.memory, name);

  if (node.kind === "scene" || node.kind === "choice")
    return (
      <section className="grain relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-ink-900 via-ink-900 to-navy p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full blur-3xl" style={{ background: `hsl(${CITY_LABEL[s.episode.city].hue} 80% 50% / 0.25)` }} aria-hidden />
        <div className="relative space-y-4">
          <div className="flex items-center justify-between gap-2">
            {node.kind === "scene" && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] text-white/70">
                <MapPin size={12} /> {say(node.place_fr, node.place_en)}
              </div>
            )}
            {locale !== "fr" && (
              <button onClick={() => setShowEn(!showEn)} aria-pressed={showEn} className="ml-auto rounded-full bg-white/10 px-3 py-1 text-[11.5px] text-white/70 hover:text-white">
                {showEn ? "FR" : "EN"} · {t({ en: "show translation", fr: "traduction" })}
              </button>
            )}
          </div>
          {node.kind === "scene" ? (
            <>
              {visibleLines(node.lines, s.memory).map((l, i) => (
                <Line key={i} i={i} who={l.who} text={say(l.fr, l.en)} chars={s.characters} />
              ))}
              <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 + visibleLines(node.lines, s.memory).length * 0.35 }} onClick={() => onNext()} disabled={busy} className="mt-2 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-5 text-[15px] font-semibold text-ink-900 disabled:opacity-60">
                {t({ en: "Continue", fr: "Continuer" })} <ArrowRight size={16} />
              </motion.button>
            </>
          ) : (
            <>
              <Line i={0} who={node.who} text={say(node.prompt_fr, node.prompt_en)} chars={s.characters} />
              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                {node.options.map((o, i) => (
                  <motion.button key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.12 }} whileHover={{ y: -2 }} onClick={() => onNext(i)} disabled={busy} className="rounded-2xl bg-white/[0.08] px-4 py-3.5 text-left text-[15px] font-medium text-white ring-1 ring-white/15 transition hover:bg-white/[0.14] disabled:opacity-60">
                    {say(o.label_fr, o.label_en)}
                    {o.bond && (
                      <span className="mt-1 flex items-center gap-1 text-[11.5px] text-maple-300">
                        <Heart size={11} className="fill-current" /> {s.characters.find((c) => c.id === o.bond!.who)?.name}
                      </span>
                    )}
                  </motion.button>
                ))}
              </div>
              <p className="text-[12px] text-white/45">{t({ en: "Your choice is remembered later in the season.", fr: "Votre choix sera retenu pour la suite de la saison." })}</p>
            </>
          )}
        </div>
      </section>
    );

  if (node.kind === "task") return <TaskView node={node} s={s} onTask={onTask} busy={busy} onNext={onNext} />;

  // end
  return (
    <section className="grain relative isolate overflow-hidden rounded-[30px] bg-black p-8 text-white sm:p-12">
      <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 2 }} style={{ background: "radial-gradient(circle at 70% 20%, rgba(200,16,46,0.45), transparent 55%), radial-gradient(circle at 20% 90%, rgba(246,196,83,0.25), transparent 50%)" }} aria-hidden />
      <div className="relative max-w-2xl">
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 1 }} className="font-display text-[1.9rem] leading-snug" data-testid="cliffhanger">
          {say(node.cliffhanger_fr, node.cliffhanger_en)}
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} className="mt-8 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">{t({ en: "Next time", fr: "La prochaine fois" })}</div>
          <p className="mt-1 text-[14.5px] text-white/80">{t({ en: node.teaser_en, fr: node.teaser_fr })}</p>
        </motion.div>
        <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} onClick={() => onNext()} disabled={busy} className="mt-6 inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-6 text-[15px] font-semibold text-ink-900 disabled:opacity-60">
          <Check size={16} /> {t({ en: "Finish the episode", fr: "Terminer l’épisode" })}
        </motion.button>
      </div>
    </section>
  );
}

function TaskView({ node, s, onTask, busy, onNext }: { node: Extract<StoryNode, { kind: "task" }>; s: State; onTask: (nodeId: string, r: { status: "done" | "skipped"; ref: string | null; score: number | null }) => void; busy: boolean; onNext: () => void }) {
  const { t } = useI18n();
  const [bp, setBp] = useState<TaskBlueprint | null>(null);
  const reported = useRef(false);
  const done = s.progress?.tasks[node.id];
  const task = node.task;
  useEffect(() => {
    if (task.type === "writing") data.listBlueprints("writing").then((l) => setBp(l.find((b) => b.id === task.blueprint_id) ?? null));
  }, [task]);
  const Icon = task.type === "speaking" ? Mic : task.type === "writing" ? PenLine : Ear;
  const report = (r: { status: "done" | "skipped"; ref: string | null; score: number | null }) => {
    if (reported.current) return;
    reported.current = true;
    onTask(node.id, r);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-[22px] border border-gold/30 bg-gradient-to-r from-gold/15 to-white p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-maple text-white">
          <Icon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9a6b00]">{t({ en: "Story task · counts as real practice", fr: "Tâche de l’histoire · compte comme pratique" })}</div>
          <div className="mt-0.5 font-semibold text-navy">{t({ en: node.intro_en, fr: node.intro_fr })}</div>
        </div>
        {!done && (
          <button onClick={() => report({ status: "skipped", ref: null, score: null })} className="inline-flex shrink-0 items-center gap-1 text-[12.5px] text-slate-ink hover:text-navy">
            <SkipForward size={13} /> {t({ en: "Skip task", fr: "Passer" })}
          </button>
        )}
      </div>
      {done ? (
        <div className="rounded-[22px] bg-white p-6 text-center">
          <Check className="mx-auto text-mint" />
          <p className="mt-2 text-navy">{t({ en: "Task complete.", fr: "Tâche terminée." })}</p>
          <button onClick={() => onNext()} disabled={busy} className="mt-3 inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
            {t({ en: "Continue the story", fr: "Continuer l’histoire" })} <ArrowRight size={15} />
          </button>
        </div>
      ) : task.type === "listening" ? (
        <StoryListening task={task.listening} onDone={(score) => report({ status: "done", ref: null, score })} />
      ) : task.type === "writing" ? (
        bp ? (
          <WritingEditor blueprint={bp} item={STORY_WRITING_ITEMS.find((i) => i.id === task.item_id)!} context="story" onSubmitted={(a) => report({ status: "done", ref: a.id, score: null })} headerExtra={<span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase text-gold">Canada Life</span>} />
        ) : (
          <div className="h-80 animate-pulse rounded-[24px] bg-white" />
        )
      ) : (
        <SpeakingFlow blueprintId={task.blueprint_id} context="story" fixedScenarioId={task.scenario_id} defaultMode="story" onDone={({ attemptId }) => report({ status: "done", ref: attemptId, score: null })} />
      )}
    </div>
  );
}

function MemoryPanel({ s }: { s: State }) {
  const { t } = useI18n();
  const facts = Object.entries(s.memory.facts);
  const bonds = Object.entries(s.memory.bonds).filter(([, v]) => v > 0);
  return (
    <aside className="h-fit space-y-3 rounded-[22px] border border-navy/[0.06] bg-white p-4 lg:sticky lg:top-24" aria-label={t({ en: "What the characters remember", fr: "Ce que les personnages retiennent" })}>
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
        <Brain size={14} className="text-[#9b8cff]" /> {t({ en: "They remember", fr: "Ils se souviennent" })}
      </div>
      {!facts.length && !bonds.length && <p className="text-[12.5px] text-slate-ink">{t({ en: "Your choices will show up here — and come back later in the season.", fr: "Vos choix apparaîtront ici — et reviendront plus tard." })}</p>}
      {facts.map(([k, v]) => (
        <div key={k} className="rounded-xl bg-light/70 px-3 py-2 text-[12.5px] text-navy">
          <span className="text-slate-ink">{k}: </span>
          <span className="font-medium">{v}</span>
        </div>
      ))}
      {bonds.map(([who, v]) => {
        const c = s.characters.find((x) => x.id === who);
        return c ? (
          <div key={who} className="flex items-center gap-2 text-[12.5px] text-navy">
            <Portrait c={c} size={26} /> {c.name}
            <span className="ml-auto flex gap-0.5 text-maple">
              {Array.from({ length: Math.min(3, v) }).map((_, i) => (
                <Heart key={i} size={12} className="fill-current" />
              ))}
            </span>
          </div>
        ) : null;
      })}
      <p className="text-[11px] text-slate-ink">{t({ en: "Preview of the Story Director’s character memory.", fr: "Aperçu de la mémoire des personnages (Story Director)." })}</p>
    </aside>
  );
}

function Finished({ e, next }: { e: StoryEpisode; next: { episode: StoryEpisode; status: EpisodeStatus; missions_needed: number } | null }) {
  const { t } = useI18n();
  return (
    <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-8 text-center text-white sm:p-12">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {Array.from({ length: 16 }).map((_, i) => (
          <motion.span key={i} className="absolute left-1/2 top-1/3 h-2 w-2 rounded-[2px]" style={{ background: ["#f6c453", "#ff4458", "#5fd4f4", "#34d399"][i % 4] }} initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos((i / 16) * Math.PI * 2) * 180, y: Math.sin((i / 16) * Math.PI * 2) * 110 + 40, opacity: 0, rotate: 200 }} transition={{ duration: 1.8, ease: "easeOut" }} />
        ))}
      </div>
      <div className="relative">
        <Check size={36} className="mx-auto text-mint" />
        <h2 className="mt-3 text-[2rem] font-semibold">{t({ en: `Episode ${e.number} complete`, fr: `Épisode ${e.number} terminé` })}</h2>
        {next && (
          <div className="mx-auto mt-6 max-w-md rounded-2xl bg-white/[0.07] p-5 text-left ring-1 ring-white/10" data-testid="next-teaser">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">{t({ en: `Next: episode ${next.episode.number}`, fr: `Suite : épisode ${next.episode.number}` })}</div>
            <div className="mt-1 text-[17px] font-semibold">{t({ en: next.episode.title_en, fr: next.episode.title_fr })}</div>
            <p className="mt-1 text-[13.5px] text-white/65">{t({ en: next.episode.synopsis_en, fr: next.episode.synopsis_fr })}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-aqua">
              <Lock size={13} />
              {next.status === "unlocked"
                ? t({ en: "Unlocked — play it now", fr: "Débloqué — jouez maintenant" })
                : next.status === "coming"
                  ? t({ en: "Coming in a season update", fr: "Arrive bientôt" })
                  : t({ en: `Unlocks after ${next.missions_needed} more missions`, fr: `Se débloque après ${next.missions_needed} missions` })}
            </p>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/app/story" className="inline-flex h-12 items-center rounded-2xl bg-white px-5 text-[14.5px] font-semibold text-ink-900">
            {t({ en: "Back to the season", fr: "Retour à la saison" })}
          </Link>
          <Link href="/app" className="inline-flex h-12 items-center rounded-2xl border border-white/20 px-5 text-[14.5px] font-semibold text-white">
            {t({ en: "Today’s missions", fr: "Missions du jour" })}
          </Link>
        </div>
      </div>
    </section>
  );
}
