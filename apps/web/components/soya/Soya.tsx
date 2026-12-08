"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, History, Loader2, PenSquare, RotateCcw, Send, Settings2, Trash2, X } from "lucide-react";
import { data } from "@/lib/data";
import type { SoyaConversation, SoyaMessage, SoyaPrefsRow } from "@/lib/data/source";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { EXAM_OPTIONS, LANG_OPTIONS, LEVEL_OPTIONS, QUICK_ACTIONS, SUGGESTIONS, WELCOME, soyaError } from "@/lib/soya/ui";
import { Markdown } from "./Markdown";
import { SoyaMark } from "./SoyaMark";

const CUR_KEY = "n7.soya.current";
const GREET_KEY = "n7.soya.greeted";
const MAX_INPUT = 4000;

type View = "chat" | "history" | "settings";
type Pending = { kind: "error"; code: string } | null;

function store(k: string, v: string | null) {
  try {
    if (v == null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
}
function load(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

/**
 * Soya AI — the floating French tutor. A red launcher at the bottom right (above the phone tab bar), a short greeting
 * once a day, and a chat panel (full screen on phones) with conversations, quick actions, copy / try again, history and
 * learner preferences. Mounted by AppShell on calm pages only (never inside a test or an exam).
 */
export function Soya() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [greet, setGreet] = useState(false);

  useEffect(() => {
    let live = true;
    data
      .soyaStatus()
      .then((s) => live && setEnabled(s.enabled))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // a small greeting once a day (closed for good for the day when dismissed)
  useEffect(() => {
    if (!enabled) return;
    const today = new Date().toISOString().slice(0, 10);
    if (load(GREET_KEY) === today) return;
    const a = setTimeout(() => setGreet(true), 1800);
    const b = setTimeout(() => setGreet(false), 14000);
    return () => (clearTimeout(a), clearTimeout(b));
  }, [enabled]);
  const dismissGreet = () => {
    setGreet(false);
    store(GREET_KEY, new Date().toISOString().slice(0, 10));
  };

  if (!enabled) return null;
  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.div
            key="launcher"
            initial={reduce ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="fixed right-4 z-[60] flex items-end gap-2 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] lg:bottom-7 lg:right-7"
          >
            <AnimatePresence>
              {greet && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  className="mb-2 flex max-w-[15.5rem] items-center gap-2 rounded-full bg-white py-2.5 pl-4 pr-2 text-[14px] font-semibold text-navy shadow-[0_10px_30px_-10px_rgba(10,26,80,0.35)] ring-1 ring-navy/[0.06]"
                  role="status"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full bg-maple-400" aria-hidden />
                  <button type="button" onClick={() => (dismissGreet(), setOpen(true))} className="text-left leading-snug">
                    {t({ en: "Hey, I’m Soya, your French tutor.", fr: "Salut, je suis Soya, ta prof de français." })}
                  </button>
                  <button type="button" onClick={dismissGreet} className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-slate-ink hover:bg-light" aria-label={t({ en: "Close", fr: "Fermer" })}>
                    <X size={14} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            <button
              type="button"
              onClick={() => (dismissGreet(), setOpen(true))}
              className="group relative rounded-full shadow-[0_14px_32px_-10px_rgba(211,18,28,0.65)] transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-maple/30"
              aria-label={t({ en: "Open Soya, your French tutor", fr: "Ouvrir Soya, ta prof de français" })}
              data-testid="soya-launcher"
            >
              <SoyaMark size={58} online />
              <span className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-lg bg-ink-900 px-2.5 py-1 text-[12.5px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 lg:block" role="tooltip">
                Besoin d’aide en français ?
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{open && <Panel onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const [view, setView] = useState<View>("chat");
  const [cid, setCid] = useState<string | null>(() => load(CUR_KEY));
  const [msgs, setMsgs] = useState<SoyaMessage[]>([]);
  const [loading, setLoading] = useState(!!load(CUR_KEY));
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // open the last conversation
  useEffect(() => {
    if (!cid) return;
    let live = true;
    setLoading(true);
    data
      .soyaMessages(cid)
      .then((m) => {
        if (!live) return;
        if (!m.length) {
          setCid(null);
          store(CUR_KEY, null);
        }
        setMsgs(m);
        // a question left without an answer (closed mid-way, AI busy): offer "Try again"
        if (m.length && m[m.length - 1].role === "user") setPending({ kind: "error", code: "ai_failed" });
      })
      .catch(() => live && setMsgs([]))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [msgs.length, busy, pending, reduce]);

  useEffect(() => {
    if (view === "chat") setTimeout(() => inputRef.current?.focus(), 120);
  }, [view]);

  // Escape closes; the page behind doesn't scroll on phones
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const mq = window.matchMedia("(max-width: 1023px)");
    const prev = document.body.style.overflow;
    if (mq.matches) document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const send = useCallback(
    async (text: string, regenerate = false) => {
      const q = text.trim();
      if (busy || (!regenerate && !q)) return;
      setBusy(true);
      setPending(null);
      if (!regenerate) {
        setMsgs((m) => [...m, { id: `local-${Date.now()}`, role: "user", content: q, created_at: new Date().toISOString() }]);
        setInput("");
      } else setMsgs((m) => (m.length && m[m.length - 1].role === "assistant" ? m.slice(0, -1) : m));
      try {
        const r = await data.soyaSend({ conversationId: cid, text: regenerate ? undefined : q, regenerate });
        setCid(r.conversationId);
        store(CUR_KEY, r.conversationId);
        setMsgs((m) => [...m, { id: r.messageId || `a-${Date.now()}`, role: "assistant", content: r.reply, created_at: new Date().toISOString() }]);
      } catch (e) {
        const err = e as Error & { conversationId?: string };
        if (err.conversationId) {
          setCid(err.conversationId);
          store(CUR_KEY, err.conversationId);
        }
        setPending({ kind: "error", code: err.message || "ai_failed" });
      } finally {
        setBusy(false);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    [busy, cid],
  );

  function newChat() {
    setCid(null);
    store(CUR_KEY, null);
    setMsgs([]);
    setPending(null);
    setView("chat");
  }
  async function clearChat() {
    if (cid && !confirm(t({ en: "Delete this conversation?", fr: "Supprimer cette conversation ?" }))) return;
    if (cid) await data.soyaDelete(cid).catch(() => {});
    newChat();
  }
  async function copy(m: SoyaMessage) {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopied(m.id);
      setTimeout(() => setCopied((c) => (c === m.id ? null : c)), 1600);
    } catch {}
  }
  function quick(a: (typeof QUICK_ACTIONS)[number]) {
    if (a.send) void send(a.send);
    else {
      setInput(a.prefill ?? "");
      setTimeout(() => {
        const el = inputRef.current;
        if (el) (el.focus(), el.setSelectionRange(el.value.length, el.value.length));
      }, 30);
    }
  }

  const lastAssistant = [...msgs].reverse().find((m) => m.role === "assistant")?.id;
  const canRetry = !!cid && pending?.kind === "error" && pending.code !== "daily_limit" && pending.code !== "blocked" && msgs.length > 0 && msgs[msgs.length - 1].role === "user";

  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-label="Soya AI"
      initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.98 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#FAF8F3] lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(700px,calc(100dvh-3rem))] lg:w-[410px] lg:rounded-[26px] lg:shadow-[0_30px_80px_-20px_rgba(10,26,80,0.45)] lg:ring-1 lg:ring-navy/10"
      data-testid="soya-panel"
    >
      {/* header */}
      <header className="flex items-center gap-3 bg-ink-900 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        {view !== "chat" ? (
          <button type="button" onClick={() => setView("chat")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10" aria-label={t({ en: "Back", fr: "Retour" })}>
            <ArrowLeft size={18} />
          </button>
        ) : (
          <SoyaMark size={42} online />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[16px] font-bold leading-tight">
            {view === "history" ? t({ en: "Your conversations", fr: "Tes conversations" }) : view === "settings" ? t({ en: "Soya settings", fr: "Réglages de Soya" }) : "Soya AI"}
          </div>
          {view === "chat" && (
            <div className="flex items-center gap-1.5 truncate text-[12.5px] text-white/75">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2fbf71]" aria-hidden /> {t({ en: "Online · your French tutor", fr: "En ligne · ta prof de français" })}
            </div>
          )}
        </div>
        {view === "chat" && (
          <>
            <IconBtn label={t({ en: "Conversations", fr: "Conversations" })} onClick={() => setView("history")}>
              <History size={17} />
            </IconBtn>
            <IconBtn label={t({ en: "New conversation", fr: "Nouvelle conversation" })} onClick={newChat} testid="soya-new">
              <PenSquare size={17} />
            </IconBtn>
            <IconBtn label={t({ en: "Settings", fr: "Réglages" })} onClick={() => setView("settings")}>
              <Settings2 size={17} />
            </IconBtn>
          </>
        )}
        <IconBtn label={t({ en: "Close", fr: "Fermer" })} onClick={onClose} testid="soya-close">
          <X size={19} />
        </IconBtn>
      </header>

      {view === "history" ? (
        <HistoryView
          current={cid}
          onOpen={(id) => {
            setCid(id);
            store(CUR_KEY, id);
            setPending(null);
            setLoading(true);
            setView("chat");
            data
              .soyaMessages(id)
              .then((m) => {
                setMsgs(m);
                if (m.length && m[m.length - 1].role === "user") setPending({ kind: "error", code: "ai_failed" });
              })
              .catch(() => setMsgs([]))
              .finally(() => setLoading(false));
          }}
          onDeleted={(id) => id === cid && newChat()}
        />
      ) : view === "settings" ? (
        <SettingsView />
      ) : (
        <>
          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
            {loading ? (
              <div className="grid h-full place-items-center text-slate-ink">
                <Loader2 className="animate-spin" />
              </div>
            ) : (
              <>
                {msgs.length === 0 && (
                  <div className="space-y-4" data-testid="soya-welcome">
                    <Bubble role="assistant">
                      <Markdown text={WELCOME} />
                    </Bubble>
                    <div>
                      <div className="mb-2 px-1 text-[12.5px] font-semibold text-slate-ink">{t({ en: "Start with", fr: "Commencer par" })}</div>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_ACTIONS.map((a) => (
                          <button key={a.id} type="button" onClick={() => quick(a)} disabled={busy} className="rounded-full border border-navy/12 bg-white px-3.5 py-2 text-[13px] font-semibold text-navy transition hover:border-maple-400 hover:text-maple disabled:opacity-50" data-testid={`soya-quick-${a.id}`}>
                            {t(a.label)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 px-1 text-[12.5px] font-semibold text-slate-ink">{t({ en: "Or ask, for example", fr: "Ou demande, par exemple" })}</div>
                      <div className="space-y-1.5">
                        {SUGGESTIONS.map((s) => (
                          <button key={s} type="button" onClick={() => send(s)} disabled={busy} className="block w-full rounded-2xl bg-[#EEF3FB] px-3.5 py-2.5 text-left text-[13.5px] text-navy transition hover:bg-[#E3EBF8] disabled:opacity-50">
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {msgs.map((m) =>
                  m.role === "user" ? (
                    <Bubble key={m.id} role="user">
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    </Bubble>
                  ) : (
                    <div key={m.id} className="space-y-1.5">
                      <Bubble role="assistant">
                        <Markdown text={m.content} />
                      </Bubble>
                      <div className="flex gap-1 pl-10">
                        <SmallBtn onClick={() => copy(m)} label={copied === m.id ? t({ en: "Copied", fr: "Copié" }) : t({ en: "Copy", fr: "Copier" })}>
                          {copied === m.id ? <Check size={13} /> : <Copy size={13} />}
                        </SmallBtn>
                        {m.id === lastAssistant && !busy && (
                          <SmallBtn onClick={() => send("", true)} label={t({ en: "Try again", fr: "Réessayer" })} testid="soya-regenerate">
                            <RotateCcw size={13} />
                          </SmallBtn>
                        )}
                      </div>
                    </div>
                  ),
                )}
                {busy && (
                  <div className="flex items-end gap-2" data-testid="soya-typing">
                    <SoyaMark size={30} />
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm ring-1 ring-navy/[0.06]">
                      {[0, 1, 2].map((i) => (
                        <motion.span key={i} className="h-2 w-2 rounded-full bg-maple-400" animate={reduce ? {} : { opacity: [0.3, 1, 0.3], y: [0, -3, 0] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }} />
                      ))}
                      <span className="ml-1.5 text-[12.5px] text-slate-ink">{t({ en: "Soya is writing…", fr: "Soya écrit…" })}</span>
                    </div>
                  </div>
                )}
                {pending?.kind === "error" && !busy && (
                  <div className="rounded-2xl bg-maple/[0.06] px-4 py-3 text-[13.5px] text-navy ring-1 ring-maple/15" role="alert" data-testid="soya-error">
                    {t(soyaError(pending.code))}
                    {canRetry && (
                      <button type="button" onClick={() => send("", true)} className="mt-2 flex items-center gap-1.5 font-bold text-maple">
                        <RotateCcw size={14} /> {t({ en: "Try again", fr: "Réessayer" })}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* composer */}
          <div className="border-t border-navy/[0.07] bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                lang={locale === "fr" ? "fr" : undefined}
                placeholder={t({ en: "Ask in English, Hinglish or French…", fr: "Pose ta question en français, en anglais ou en hinglish…" })}
                aria-label={t({ en: "Your message to Soya", fr: "Ton message à Soya" })}
                className="max-h-36 min-h-[46px] flex-1 resize-none rounded-2xl border border-navy/12 bg-[#FAF8F3] px-4 py-3 text-[16px] leading-snug text-navy outline-none placeholder:text-slate-ink/70 focus:border-navy/35"
                style={{ height: Math.min(144, 46 + Math.max(0, input.split("\n").length - 1) * 22) }}
                data-testid="soya-input"
              />
              <button type="submit" disabled={busy || !input.trim()} className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-2xl bg-maple text-white transition-colors hover:bg-[#a10e15] disabled:opacity-40" aria-label={t({ en: "Send", fr: "Envoyer" })} data-testid="soya-send">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              </button>
            </form>
            <div className="mt-2 flex items-center justify-between gap-3 px-1 text-[11.5px] text-slate-ink">
              <span>{t({ en: "Soya can make mistakes. Its feedback is an estimate, never an official TEF/TCF score.", fr: "Soya peut se tromper. Ses retours sont des estimations, jamais une note officielle TEF/TCF." })}</span>
              {msgs.length > 0 && (
                <button type="button" onClick={clearChat} className="shrink-0 font-semibold text-navy/70 hover:text-maple" data-testid="soya-clear">
                  {t({ en: "Clear", fr: "Effacer" })}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </motion.section>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  if (role === "user")
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-maple px-4 py-2.5 text-[14.5px] leading-relaxed text-white">{children}</div>
      </div>
    );
  return (
    <div className="flex items-start gap-2">
      <SoyaMark size={30} className="mt-0.5" />
      <div className="min-w-0 max-w-[88%] rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[14.5px] leading-relaxed text-[#172B4D] shadow-sm ring-1 ring-navy/[0.06]">{children}</div>
    </div>
  );
}

function IconBtn({ label, onClick, children, testid }: { label: string; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button type="button" onClick={onClick} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 hover:bg-white/10 hover:text-white" aria-label={label} title={label} data-testid={testid}>
      {children}
    </button>
  );
}

function SmallBtn({ label, onClick, children, testid }: { label: string; onClick: () => void; children: React.ReactNode; testid?: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold text-slate-ink hover:bg-white hover:text-navy" data-testid={testid}>
      {children} {label}
    </button>
  );
}

function HistoryView({ current, onOpen, onDeleted }: { current: string | null; onOpen: (id: string) => void; onDeleted: (id: string) => void }) {
  const { t, locale } = useI18n();
  const [list, setList] = useState<SoyaConversation[] | null>(null);
  useEffect(() => {
    data
      .soyaConversations()
      .then(setList)
      .catch(() => setList([]));
  }, []);
  async function del(id: string) {
    if (!confirm(t({ en: "Delete this conversation?", fr: "Supprimer cette conversation ?" }))) return;
    await data.soyaDelete(id).catch(() => {});
    setList((l) => (l ?? []).filter((c) => c.id !== id));
    onDeleted(id);
  }
  if (!list)
    return (
      <div className="grid flex-1 place-items-center text-slate-ink">
        <Loader2 className="animate-spin" />
      </div>
    );
  if (!list.length) return <p className="flex-1 px-6 py-10 text-center text-[14px] text-slate-ink">{t({ en: "No conversations yet. Ask Soya anything about French!", fr: "Pas encore de conversation. Pose n’importe quelle question sur le français !" })}</p>;
  return (
    <ul className="flex-1 divide-y divide-navy/[0.06] overflow-y-auto bg-white">
      {list.map((c) => (
        <li key={c.id} className={cn("flex items-center gap-2 px-4 py-3", c.id === current && "bg-[#EEF3FB]")}>
          <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 text-left">
            <div className="truncate text-[14px] font-semibold text-navy">{c.title}</div>
            <div className="text-[12px] text-slate-ink">{new Date(c.updated_at).toLocaleString(locale === "fr" ? "fr-CA" : "en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
          </button>
          <button type="button" onClick={() => del(c.id)} className="grid h-9 w-9 place-items-center rounded-full text-slate-ink hover:bg-maple/10 hover:text-maple" aria-label={t({ en: "Delete conversation", fr: "Supprimer la conversation" })}>
            <Trash2 size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SettingsView() {
  const { t } = useI18n();
  const [p, setP] = useState<SoyaPrefsRow | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    data
      .soyaGetPrefs()
      .then(setP)
      .catch(() => setP({ french_level: null, preferred_explanation_language: "hinglish", exam_target: null }));
  }, []);
  async function save(patch: Partial<SoyaPrefsRow>) {
    if (!p) return;
    const next = { ...p, ...patch };
    setP(next);
    setSaved(false);
    await data.soyaSetPrefs(patch).catch(() => {});
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }
  if (!p)
    return (
      <div className="grid flex-1 place-items-center text-slate-ink">
        <Loader2 className="animate-spin" />
      </div>
    );
  const chip = (on: boolean) => cn("rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition", on ? "border-ink-900 bg-ink-900 text-white" : "border-navy/12 bg-white text-navy hover:border-navy/35");
  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
      <section>
        <h3 className="text-[14px] font-bold text-navy">{t({ en: "Explanations in", fr: "Explications en" })}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {LANG_OPTIONS.map((o) => (
            <button key={o.id} type="button" onClick={() => save({ preferred_explanation_language: o.id })} className={chip(p.preferred_explanation_language === o.id)} aria-pressed={p.preferred_explanation_language === o.id}>
              {t(o.label)}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3 className="text-[14px] font-bold text-navy">{t({ en: "My French level", fr: "Mon niveau de français" })}</h3>
        <p className="text-[12.5px] text-slate-ink">{t({ en: "Auto uses the level Parlé 7 measured for you.", fr: "Auto utilise le niveau mesuré par Parlé 7." })}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => save({ french_level: null })} className={chip(!p.french_level)} aria-pressed={!p.french_level}>
            Auto
          </button>
          {LEVEL_OPTIONS.map((l) => (
            <button key={l} type="button" onClick={() => save({ french_level: l })} className={chip(p.french_level === l)} aria-pressed={p.french_level === l}>
              {l}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3 className="text-[14px] font-bold text-navy">{t({ en: "Exam I’m preparing", fr: "Examen préparé" })}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => save({ exam_target: null })} className={chip(!p.exam_target)} aria-pressed={!p.exam_target}>
            Auto
          </button>
          {EXAM_OPTIONS.map((e) => (
            <button key={e.id} type="button" onClick={() => save({ exam_target: e.id })} className={chip(p.exam_target === e.id)} aria-pressed={p.exam_target === e.id}>
              {e.id === "NONE" ? t({ en: "No exam", fr: "Aucun" }) : e.label}
            </button>
          ))}
        </div>
      </section>
      <p className="text-[12.5px] text-slate-ink" aria-live="polite">
        {saved ? t({ en: "Saved. Soya will use this from your next message.", fr: "Enregistré. Soya l’utilisera dès ton prochain message." }) : t({ en: "Changes are saved automatically.", fr: "Les changements sont enregistrés automatiquement." })}
      </p>
    </div>
  );
}
