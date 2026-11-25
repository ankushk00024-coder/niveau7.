/**
 * Story Director runtime (PRD A9), deterministic preview. In production the frontier-tier agent
 * writes in-character replies inside the graph; the graph itself (scenes, branches, embedded tasks)
 * is authored content, validated here before an episode can go live.
 * Character memory: facts remembered from choices (`{{mem.key}}`, conditional lines) and bonds.
 */
import type { EpisodeProgress, EpisodeStatus, StoryEpisode, StoryLine, StoryMemory, StoryNode } from "@/lib/types";

export const MISSIONS_TO_UNLOCK = 2;
export const EMPTY_MEMORY: StoryMemory = { facts: {}, bonds: {} };

export function renderText(text: string, memory: StoryMemory, name: string) {
  return text.replace(/\{\{\s*name\s*\}\}/g, name || "toi").replace(/\{\{\s*mem\.([\w-]+)\s*\}\}/g, (_, k) => memory.facts[k] ?? "…");
}

export function visibleLines(lines: StoryLine[], memory: StoryMemory) {
  return lines.filter((l) => !l.when || memory.facts[l.when.key] === l.when.eq);
}

export function applyChoice(memory: StoryMemory, opt: { remember?: { key: string; value: string }; bond?: { who: string; delta: number } }): StoryMemory {
  const facts = opt.remember ? { ...memory.facts, [opt.remember.key]: opt.remember.value } : memory.facts;
  const bonds = opt.bond ? { ...memory.bonds, [opt.bond.who]: (memory.bonds[opt.bond.who] ?? 0) + opt.bond.delta } : memory.bonds;
  return { facts, bonds };
}

export function successors(n: StoryNode): string[] {
  if (n.kind === "end") return [];
  if (n.kind === "choice") return n.options.map((o) => o.next);
  return [n.next];
}

export interface ValidationRefs {
  scenarioIds: string[];
  writingItemIds: string[];
  characterIds: string[];
}

/** Everything an editor must fix before an episode can go live. */
export function validateEpisode(ep: StoryEpisode, refs: ValidationRefs): string[] {
  const errors: string[] = [];
  const ids = Object.keys(ep.nodes);
  if (!ep.title_fr.trim() || !ep.title_en.trim()) errors.push("Title needs French and English.");
  if (!ep.nodes[ep.start]) errors.push(`Start node “${ep.start}” does not exist.`);
  for (const id of ids) {
    const n = ep.nodes[id];
    if (n.id !== id) errors.push(`Node key “${id}” and id “${n.id}” differ.`);
    for (const s of successors(n)) if (!ep.nodes[s]) errors.push(`“${id}” points to missing node “${s}”.`);
    if (n.kind === "scene") {
      if (!n.lines.length) errors.push(`Scene “${id}” has no lines.`);
      for (const l of n.lines) {
        if (!l.fr.trim() || !l.en.trim()) errors.push(`A line in “${id}” is missing French or English.`);
        if (l.who !== "narrator" && !refs.characterIds.includes(l.who)) errors.push(`Unknown character “${l.who}” in “${id}”.`);
        for (const m of l.fr.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)) if (m[1] !== "name" && !m[1].startsWith("mem.")) errors.push(`Unknown template {{${m[1]}}} in “${id}”.`);
      }
    }
    if (n.kind === "choice" && n.options.length < 2) errors.push(`Choice “${id}” needs at least two options.`);
    if (n.kind === "task") {
      const t = n.task;
      if (t.type === "speaking" && !refs.scenarioIds.includes(t.scenario_id)) errors.push(`Task “${id}”: speaking scenario “${t.scenario_id}” not found.`);
      if (t.type === "writing" && !refs.writingItemIds.includes(t.item_id)) errors.push(`Task “${id}”: writing prompt “${t.item_id}” not found.`);
      if (t.type === "listening") {
        if (!t.listening.questions.length) errors.push(`Task “${id}”: listening needs questions.`);
        for (const q of t.listening.questions) {
          if (q.answer < 0 || q.answer >= q.options.length) errors.push(`Task “${id}”: an answer key is out of range.`);
          if (!t.listening.stimulus.text.includes(q.evidence)) errors.push(`Task “${id}”: evidence “${q.evidence.slice(0, 30)}…” not in the script.`);
        }
      }
    }
    if (n.kind === "end" && (!n.cliffhanger_fr.trim() || !n.teaser_fr.trim() || !n.teaser_en.trim())) errors.push(`End “${id}” needs a cliffhanger and a next-episode teaser (FR + EN).`);
  }
  if (!ep.nodes[ep.start]) return errors;
  // reachability, dead ends, cycles, and tasks per path
  const seen = new Set<string>();
  const stack = [ep.start];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id) || !ep.nodes[id]) continue;
    seen.add(id);
    stack.push(...successors(ep.nodes[id]));
  }
  for (const id of ids) if (!seen.has(id)) errors.push(`Node “${id}” can’t be reached from the start.`);
  const paths = allPaths(ep);
  if (paths === null) errors.push("The graph has a loop; every path must end.");
  else {
    if (!paths.length) errors.push("No path reaches an ending.");
    for (const p of paths) {
      const tasks = p.filter((id) => ep.nodes[id].kind === "task").length;
      if (tasks < 2 || tasks > 3) errors.push(`A path has ${tasks} exam tasks — each path needs 2–3.`);
    }
  }
  return Array.from(new Set(errors));
}

/** All start → end paths (null if the graph has a cycle). */
export function allPaths(ep: StoryEpisode): string[][] | null {
  const out: string[][] = [];
  let cyclic = false;
  const walk = (id: string, path: string[]) => {
    if (cyclic || out.length > 200) return;
    if (path.includes(id)) {
      cyclic = true;
      return;
    }
    const n = ep.nodes[id];
    if (!n) return;
    const p = [...path, id];
    if (n.kind === "end") return void out.push(p);
    for (const s of new Set(successors(n))) walk(s, p);
  };
  walk(ep.start, []);
  return cyclic ? null : out;
}

export function taskNodes(ep: StoryEpisode) {
  return Object.values(ep.nodes).filter((n): n is Extract<StoryNode, { kind: "task" }> => n.kind === "task");
}

/**
 * Unlocks are tied to completed missions, never payment: episode 1 is open; each next episode opens
 * once the previous one is finished and `MISSIONS_TO_UNLOCK` missions were completed after it.
 */
export function episodeStatuses(eps: StoryEpisode[], progress: Record<string, EpisodeProgress | undefined>, missionsDoneSince: (iso: string) => number): Record<string, { status: EpisodeStatus; missions_needed: number }> {
  const out: Record<string, { status: EpisodeStatus; missions_needed: number }> = {};
  const sorted = [...eps].sort((a, b) => a.number - b.number);
  for (let i = 0; i < sorted.length; i++) {
    const ep = sorted[i];
    const p = progress[ep.id];
    if (!ep.live) {
      out[ep.id] = { status: "coming", missions_needed: 0 };
      continue;
    }
    if (p?.status === "completed" || p?.status === "in_progress") {
      out[ep.id] = { status: p.status, missions_needed: 0 };
      continue;
    }
    if (i === 0) {
      out[ep.id] = { status: "unlocked", missions_needed: 0 };
      continue;
    }
    const prev = progress[sorted[i - 1].id];
    if (prev?.status !== "completed" || !prev.completed_at) {
      out[ep.id] = { status: "locked", missions_needed: MISSIONS_TO_UNLOCK };
      continue;
    }
    const need = Math.max(0, MISSIONS_TO_UNLOCK - missionsDoneSince(prev.completed_at));
    out[ep.id] = { status: need === 0 ? "unlocked" : "locked", missions_needed: need };
  }
  return out;
}
