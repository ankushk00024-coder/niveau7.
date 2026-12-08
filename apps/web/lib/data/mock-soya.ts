/**
 * Soya AI in the browser preview (no backend): conversations stay on this device and Soya answers with a short note
 * that the tutor needs the online service. The real tutor runs through /api/soya/chat (lib/data/supabase.ts).
 */
import type { DataSource, SoyaConversation, SoyaMessage, SoyaPrefsRow } from "./source";
import { read, uuid, wait, write } from "./store";

const K = { conv: "n7.mock.soya.conv", msg: "n7.mock.soya.msg", prefs: "n7.mock.soya.prefs" };
const convs = () => read<SoyaConversation[]>(K.conv) ?? [];
const msgs = () => read<(SoyaMessage & { conversation_id: string })[]>(K.msg) ?? [];

const PREVIEW =
  "Bonjour ! Je suis **Soya**. 👋\n\nThis is the offline preview of Parlé 7, so I can't think up a real answer here. Sign in on parle7.com and I'll explain grammar, correct your French, translate and quiz you.\n\n**À bientôt !**";

export const soyaMock: Pick<DataSource, "soyaStatus" | "soyaConversations" | "soyaMessages" | "soyaSend" | "soyaDelete" | "soyaGetPrefs" | "soyaSetPrefs"> = {
  async soyaStatus() {
    return { enabled: true };
  },
  async soyaConversations() {
    await wait(60);
    return convs().sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },
  async soyaMessages(id) {
    await wait(60);
    return msgs()
      .filter((m) => m.conversation_id === id)
      .map(({ conversation_id: _c, ...m }) => m);
  },
  async soyaSend({ conversationId, text, regenerate }) {
    await wait(700);
    const now = new Date().toISOString();
    let cid = conversationId;
    let all = msgs();
    if (!cid) {
      cid = uuid();
      write(K.conv, [{ id: cid, title: (text ?? "").slice(0, 60) || "Conversation", updated_at: now }, ...convs()]);
    }
    if (regenerate) {
      const last = [...all].reverse().find((m) => m.conversation_id === cid);
      if (last?.role === "assistant") all = all.filter((m) => m !== last);
    } else if (text) all.push({ id: uuid(), conversation_id: cid, role: "user", content: text, created_at: now });
    const reply = { id: uuid(), conversation_id: cid, role: "assistant" as const, content: PREVIEW, created_at: now };
    write(K.msg, [...all, reply]);
    write(K.conv, convs().map((c) => (c.id === cid ? { ...c, updated_at: now } : c)));
    return { conversationId: cid, reply: PREVIEW, messageId: reply.id };
  },
  async soyaDelete(id) {
    write(K.conv, convs().filter((c) => c.id !== id));
    write(K.msg, msgs().filter((m) => m.conversation_id !== id));
  },
  async soyaGetPrefs() {
    return read<SoyaPrefsRow>(K.prefs) ?? { french_level: null, preferred_explanation_language: "hinglish", exam_target: null };
  },
  async soyaSetPrefs(p) {
    write(K.prefs, { ...(await soyaMock.soyaGetPrefs()), ...p });
  },
};
