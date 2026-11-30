/**
 * Preview (localStorage) implementation of invite-link squads and translate-to-English, plus the shared
 * "what my squad sees about me" snapshot used by both the mock and the Supabase source.
 * The preview has no other real learners: a squad you create here holds only you until the backend is connected.
 */
import type { MySquad, Skill, SquadInvitePreview, SquadMemberStat, TranslateStatus } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";
import { activeMinutesToday, entitlement, planMock } from "./mock-plan";
import { writingMock } from "./mock-writing";
import { isMeasured } from "@/lib/core/progress";
import { FREE_TRANSLATIONS } from "@/lib/ai/translate";

const K = { squad: "n7.mock.mySquad", translations: "n7.mock.translations", session: "n7.mock.session", profile: "n7.mock.profile" };

export function isPremium() {
  return entitlement().tier !== "free";
}

/** The learner's own shared stats: overall NCLC from measured skills only, best measured skill, real minutes, streak. */
export async function squadSnapshot(): Promise<Omit<SquadMemberStat, "user_id" | "name" | "is_me" | "is_owner" | "updated_at">> {
  const [est, week, streak] = await Promise.all([writingMock.getLevelEstimates(), planMock.getWeekProgress(), planMock.getStreak()]);
  const measured = est.filter(isMeasured);
  const level = measured.length ? Math.round((measured.reduce((a, e) => a + e.nclc_mean, 0) / measured.length) * 10) / 10 : null;
  const best = measured.length >= 2 ? [...measured].sort((a, b) => b.nclc_mean - a.nclc_mean)[0] : null;
  const today = activeMinutesToday();
  return {
    level,
    best_skill: (best?.skill as Skill | undefined) ?? null,
    minutes_today: Math.min(1440, today),
    minutes_week: Math.min(10080, week.minutes),
    streak: Math.min(3650, streak.current),
    practised_today: today >= 1,
  };
}

function myName() {
  const p = read<{ display_name?: string | null; email?: string }>(K.profile);
  return (p?.display_name ?? "").trim().split(/\s+/)[0] || "You";
}
function myId() {
  return read<{ userId: string }>(K.session)?.userId ?? "me";
}

async function mockSquadView(raw: { id: string; name: string; token: string }): Promise<MySquad> {
  const snap = await squadSnapshot();
  return {
    ...raw,
    is_owner: true,
    max_members: 8,
    members: [{ user_id: myId(), name: myName(), is_me: true, is_owner: true, updated_at: new Date().toISOString(), ...snap }],
  };
}

type CommunityMock = Pick<
  DataSource,
  "getMySquad" | "createMySquad" | "getSquadInvite" | "joinSquadByToken" | "leaveMySquad" | "resetSquadLink" | "publishSquadStats" | "getTranslateStatus" | "translateToEnglish"
>;

const newToken = () => uuid().replace(/-/g, "").slice(0, 32).padEnd(32, "0");

export const communityMock: CommunityMock = {
  async getMySquad() {
    await wait(120);
    const s = read<{ id: string; name: string; token: string }>(K.squad);
    return s ? mockSquadView(s) : null;
  },
  async createMySquad(name) {
    await wait(300);
    if (!isPremium()) throw new Error("premium_required");
    const cur = read<{ id: string; name: string; token: string }>(K.squad);
    const nm = name.trim().slice(0, 40) || `${myName()}’s squad`;
    const s = cur ? { ...cur, name: name.trim() ? nm : cur.name } : { id: uuid(), name: nm, token: newToken() };
    write(K.squad, s);
    return mockSquadView(s);
  },
  async getSquadInvite(token) {
    await wait(150);
    const s = read<{ id: string; name: string; token: string }>(K.squad);
    if (s && s.token === token) return { name: s.name, owner_name: myName(), members: 1, max_members: 8, full: false, already_member: true } satisfies SquadInvitePreview;
    return null; // the preview can't see other learners' squads
  },
  async joinSquadByToken(token) {
    await wait(200);
    const s = read<{ id: string; name: string; token: string }>(K.squad);
    if (s && s.token === token) return mockSquadView(s);
    throw new Error("invite_not_found");
  },
  async leaveMySquad() {
    await wait(150);
    write(K.squad, null);
  },
  async resetSquadLink() {
    await wait(150);
    const s = read<{ id: string; name: string; token: string }>(K.squad);
    if (!s) throw new Error("not_owner");
    const next = { ...s, token: newToken() };
    write(K.squad, next);
    return mockSquadView(next);
  },
  async publishSquadStats() {
    /* nothing to share in the preview */
  },

  async getTranslateStatus() {
    return { premium: isPremium(), used: read<number>(K.translations) ?? 0, limit: FREE_TRANSLATIONS } satisfies TranslateStatus;
  },
  async translateToEnglish(parts) {
    await wait(350);
    const used = read<number>(K.translations) ?? 0;
    const premium = isPremium();
    if (!premium && used >= FREE_TRANSLATIONS) throw new Error("translate_limit");
    const next = premium ? used : used + 1;
    write(K.translations, next);
    // the preview has no translator: it says so instead of inventing English
    return { en: parts.map(() => "English translation appears here when you’re signed in to Parlé 7."), status: { premium, used: next, limit: FREE_TRANSLATIONS } };
  },
};
