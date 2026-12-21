"use client";

/**
 * One conversation view for both sides (learner in the app, instructor in their dashboard). Messages, live session cards and
 * shared-note cards in one timeline; a composer that warns BEFORE sending when it sees contact details (the database hides
 * them anyway and tells the team). Enter sends, Shift+Enter makes a new line.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EyeOff, Loader2, SendHorizontal, ShieldAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { contactScan, REASON_TEXT, type ThreadMessage } from "@/lib/instructors/shared";
import { NoteCard, NoteSheet, SessionCard } from "./bits";

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function Chat({
  side,
  messages,
  otherName,
  closed,
  onSend,
  tools,
  onSessionStatus,
  empty,
  typingPing,
  onOtherStopped,
}: {
  side: "learner" | "instructor";
  messages: ThreadMessage[];
  otherName: string;
  closed?: boolean;
  onSend: (body: string) => Promise<{ reasons?: string[] } | void>;
  tools?: ReactNode;
  onSessionStatus?: (sessionId: string, status: "done" | "cancelled") => void;
  empty?: ReactNode;
  /** Tells the server whether I'm typing and returns whether the other person is (polled every 2 s while visible). */
  typingPing?: (typing: boolean) => Promise<boolean>;
  /** Called when the other person stops typing, so the parent can fetch the message they probably just sent. */
  onOtherStopped?: () => void;
}) {
  const { t, locale } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [note, setNote] = useState<{ title: string; body: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const lastId = messages[messages.length - 1]?.id ?? 0;
  const [otherTyping, setOtherTyping] = useState(false);
  const typedAt = useRef(0);
  const pingRef = useRef(typingPing);
  const stoppedRef = useRef(onOtherStopped);
  pingRef.current = typingPing;
  stoppedRef.current = onOtherStopped;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [lastId, otherTyping]);

  // Typing dots: one tiny request every 2 s while this chat is on screen. It carries "I typed in the last 4 s" and returns
  // whether the other side is typing. No message rows are written, only a timestamp per side.
  useEffect(() => {
    if (!typingPing || closed) return;
    let alive = true;
    let was = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const typing = await (pingRef.current?.(Date.now() - typedAt.current < 4000) ?? Promise.resolve(false)).catch(() => false);
      if (!alive) return;
      setOtherTyping(typing);
      if (was && !typing) stoppedRef.current?.();
      was = typing;
    };
    void tick();
    const id = setInterval(() => void tick(), 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [!!typingPing, closed]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new message from them ends their typing straight away.
  useEffect(() => {
    if (messages[messages.length - 1]?.sender && messages[messages.length - 1].sender !== side) setOtherTyping(false);
  }, [lastId]); // eslint-disable-line react-hooks/exhaustive-deps

  const scan = useMemo(() => contactScan(text), [text]);
  const fmtTime = (iso: string) => new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  const fmtDay = (iso: string) => new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await onSend(body);
      setText("");
      typedAt.current = 0;
      setHidden(!!r && Array.isArray(r.reasons) && r.reasons.length > 0);
      boxRef.current?.focus();
    } catch (e) {
      const m = (e as Error).message;
      setErr(
        m === "rate_limited"
          ? t({ en: "You’re sending a lot. Wait a moment and try again.", fr: "Beaucoup de messages d’un coup. Attendez un instant." })
          : m === "closed"
            ? t({ en: "This conversation is closed.", fr: "Cette conversation est fermée." })
            : t({ en: "Not sent. Check your connection and try again.", fr: "Non envoyé. Vérifiez votre connexion et réessayez." }),
      );
    } finally {
      setBusy(false);
    }
  };

  let prevDay = "";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-4 sm:px-5" data-testid="chat-log">
        {messages.length === 0 && empty}
        {messages.map((m) => {
          const day = dayKey(m.created_at);
          const showDay = day !== prevDay;
          prevDay = day;
          const mine = m.sender === side;
          const dayLine = showDay && (
            <div key={`d-${m.id}`} className="py-1 text-center text-[11.5px] font-semibold text-slate-ink">
              {fmtDay(m.created_at)}
            </div>
          );
          if (m.kind === "system")
            return (
              <div key={m.id}>
                {dayLine}
                <p className="mx-auto max-w-md rounded-2xl bg-white px-4 py-2.5 text-center text-[12.5px] text-slate-ink">
                  {side === "learner"
                    ? t({ en: `You connected with ${otherName}. Keep chats, sessions and payments on Parlé 7.`, fr: `Vous êtes en contact avec ${otherName}. Gardez discussions, séances et paiements sur Parlé 7.` })
                    : t({ en: `${otherName} reached out to you. Keep chats, sessions and payments on Parlé 7.`, fr: `${otherName} vous a contacté. Gardez discussions, séances et paiements sur Parlé 7.` })}
                </p>
              </div>
            );
          return (
            <div key={m.id}>
              {dayLine}
              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[85%] sm:max-w-[70%]", mine ? "items-end" : "items-start", "flex flex-col gap-1")}>
                  {m.kind === "session" && m.data.starts_at ? (
                    <SessionCard
                      s={{ title: m.data.title ?? m.body, starts_at: m.data.starts_at, minutes: m.data.minutes ?? 60, meet_url: m.data.meet_url ?? "", status: m.data.status ?? "scheduled" }}
                      mine={mine}
                      onStatus={onSessionStatus && m.data.session_id ? (st) => onSessionStatus(m.data.session_id!, st) : undefined}
                    />
                  ) : m.kind === "note" ? (
                    <NoteCard title={m.data.title ?? m.body} body={m.data.body} mine={mine} onOpen={() => setNote({ title: m.data.title ?? m.body, body: m.data.body ?? "" })} />
                  ) : (
                    <div className={cn("whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2.5 text-[14.5px] leading-relaxed", mine ? "rounded-br-md bg-ink-900 text-white" : "rounded-bl-md bg-white text-navy")}>
                      {m.body}
                    </div>
                  )}
                  <span className="flex items-center gap-1.5 px-1 text-[11px] text-slate-ink">
                    {fmtTime(m.created_at)}
                    {m.flagged && (
                      <span className="inline-flex items-center gap-1 font-semibold text-maple" title={t({ en: "Contact details were hidden", fr: "Des coordonnées ont été masquées" })}>
                        <EyeOff size={11} aria-hidden /> {t({ en: "details hidden", fr: "coordonnées masquées" })}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {otherTyping && (
          <div className="flex justify-start" data-testid="typing-dots">
            <div className="flex items-center gap-1 rounded-[20px] rounded-bl-md bg-white px-4 py-3.5" role="status" aria-label={t({ en: `${otherName} is typing`, fr: `${otherName} écrit` })}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="typing-dot h-2 w-2 rounded-full bg-navy/40" style={{ animationDelay: `${i * 160}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-navy/[0.06] bg-white px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-2.5 sm:px-5">
        {tools && <div className="mb-2 flex flex-wrap gap-2">{tools}</div>}
        {scan.reasons.length > 0 && (
          <p className="mb-2 flex items-start gap-2 rounded-xl bg-maple-400/[0.07] px-3 py-2 text-[12.5px] text-navy" role="status" data-testid="guard-warning">
            <ShieldAlert size={15} className="mt-0.5 shrink-0 text-maple" aria-hidden />
            <span>
              {t({ en: "This looks like ", fr: "Cela ressemble à " })}
              {scan.reasons.map((r) => t(REASON_TEXT[r as keyof typeof REASON_TEXT])).join(t({ en: " and ", fr: " et " }))}.{" "}
              {t({
                en: "It will be hidden, and the Parlé 7 team will see it was shared. Keep everything here, it protects you.",
                fr: "Ce sera masqué, et l’équipe Parlé 7 verra que cela a été partagé. Gardez tout ici, c’est votre protection.",
              })}
            </span>
          </p>
        )}
        {hidden && !scan.reasons.length && (
          <p className="mb-2 text-[12px] text-slate-ink">{t({ en: "Contact details in your last message were hidden.", fr: "Les coordonnées de votre dernier message ont été masquées." })}</p>
        )}
        {err && (
          <p className="mb-2 text-[12.5px] font-semibold text-maple" role="alert">
            {err}
          </p>
        )}
        {closed ? (
          <p className="py-2 text-center text-[13px] text-slate-ink">{t({ en: "This conversation is closed.", fr: "Cette conversation est fermée." })}</p>
        ) : (
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="chat-box">
              {t({ en: "Message", fr: "Message" })}
            </label>
            <textarea
              id="chat-box"
              ref={boxRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, 4000));
                typedAt.current = e.target.value.trim() ? Date.now() : 0;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder={t({ en: `Message ${otherName}…`, fr: `Écrire à ${otherName}…` })}
              className="max-h-40 min-h-[46px] flex-1 resize-none rounded-2xl border border-navy/12 bg-light px-4 py-3 text-[16px] text-navy outline-none focus:border-navy-600 sm:text-[15px]"
              data-testid="chat-input"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || !text.trim()}
              aria-label={t({ en: "Send", fr: "Envoyer" })}
              className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-2xl bg-maple-400 text-white transition hover:bg-maple disabled:opacity-40"
              data-testid="chat-send"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <SendHorizontal size={19} />}
            </button>
          </div>
        )}
      </div>
      <NoteSheet note={note} onClose={() => setNote(null)} />
    </div>
  );
}
