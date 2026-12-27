/** One-off news for everyone who has tried speaking ("it is much better now"), sent twice a day apart (server only). */
import { render } from "@/lib/email/templates";
import { engagePush } from "@/lib/engage/messages";
import { activeLearners, all, broadcast, fixedId, type Profile } from "./broadcast";

export type Round = 1 | 2;
const idText = (userId: string, round: Round) => `speaking-news:${round}:${userId}`;
export const noteId = (userId: string, round: Round) => fixedId(idText(userId, round));

/** Round 1: learners who opened speaking or pronunciation. Round 2: the people of round 1, from 20 hours to 3 days later. */
async function audience(round: Round): Promise<Profile[]> {
  const now = Date.now();
  const iso = (h: number) => encodeURIComponent(new Date(now - h * 3_600_000).toISOString());
  const tried =
    round === 1
      ? (
          await Promise.all([
            all<{ user_id: string }>("learning_sessions?select=user_id&module=in.(speaking,pronunciation)&order=id"),
            all<{ user_id: string }>("practice_results?select=user_id&module=in.(speaking,pronunciation)&order=id"),
          ])
        ).flat()
      : await all<{ user_id: string }>(`notifications?select=user_id&bucket=eq.speaking_news_1&sent_at=lte.${iso(20)}&sent_at=gte.${iso(72)}&order=id`);
  const ids = new Set(tried.map((r) => r.user_id));
  return (await activeLearners()).filter((p) => ids.has(p.id));
}

export async function speakingNews(round: Round, dry = false) {
  const people = await audience(round);
  const rep = { round, people: people.length, new: 0, retried: 0, email_ok: 0, email_failed: 0, email_off: 0, push_ok: 0, push_failed: 0 };
  if (dry || !people.length) return rep;
  return {
    ...rep,
    ...(await broadcast(people, {
      bucket: `speaking_news_${round}`,
      idText: (id) => idText(id, round),
      push: (l, name) => engagePush("msg_speaking", l, { name, nth: round }),
      mail: (v) => render("speaking_news", { ...v, nth: round }),
    })),
  };
}
