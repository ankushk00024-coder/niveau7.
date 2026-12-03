/** Browser copy of vocabulary cards (also the offline copy on Supabase). */
import { xpFor } from "@/lib/course/engine";
import type { VocabCards } from "@/lib/vocab/engine";
import type { DataSource } from "./source";
import { read, wait, write } from "./store";
import { deviceStreak, logEffort } from "./mock-plan";

const KEY = "n7.mock.vocab";

export function deviceVocab(): VocabCards {
  return read<VocabCards>(KEY) ?? {};
}
/** Merge cards, keeping the most recently reviewed copy of each word. */
export function mergeVocab(a: VocabCards, b: VocabCards): VocabCards {
  const out: VocabCards = { ...a };
  for (const [id, c] of Object.entries(b)) {
    const prev = out[id];
    const t = (x?: { last_review?: string }) => (x?.last_review ? new Date(x.last_review).getTime() : 0);
    if (!prev || t(c) >= t(prev)) out[id] = c;
  }
  return out;
}
export function saveDeviceVocab(cards: VocabCards) {
  write(KEY, cards);
}

export const vocabMock: Pick<DataSource, "getVocabCards" | "saveVocabSession"> = {
  async getVocabCards() {
    return deviceVocab();
  },
  async saveVocabSession(r) {
    await wait(100);
    const before = deviceStreak();
    saveDeviceVocab(mergeVocab(deviceVocab(), r.updates));
    logEffort(null, Math.max(1, Math.round(r.seconds / 60)));
    return { xp: xpFor(r.total ? r.correct / r.total : 0), before, streak: deviceStreak() };
  },
};
