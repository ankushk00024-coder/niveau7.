"use client";

/**
 * My messages (learner): conversations with instructors. Laptop: list + conversation side by side. Phone: the list, then the
 * conversation full screen (task route, no tab bar). New messages arrive by themselves (every 4 s while the page is visible).
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarClock, GraduationCap, MessagesSquare, NotebookPen } from "lucide-react";
import { data } from "@/lib/data";
import { clearQuestions } from "@/components/instructors/ProfileSheets";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import type { LearnerThread, LearnerThreadSummary, ThreadMessage } from "@/lib/instructors/shared";
import { Chat } from "@/components/instructors/Chat";
import { InstructorPhoto, NoteSheet, SafetyNote, fmtWhen } from "@/components/instructors/bits";
import { OrderCard } from "@/components/instructors/OrderCard";
import { SessionCard } from "@/components/instructors/SessionCard";
import { inZone, myZone } from "@/lib/instructors/zones";
import type { SessionAction } from "@/lib/instructors/money";

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="h-[70dvh] animate-pulse rounded-[26px] bg-white" />}>
      <Messages />
    </Suspense>
  );
}

function Messages() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const sp = useSearchParams();
  const active = sp.get("t");
  const [threads, setThreads] = useState<LearnerThreadSummary[] | null>(null);

  // back from the card page: open the conversation as soon as the payment is confirmed
  const paid = sp.get("paid");
  const [unsure, setUnsure] = useState(false);
  useEffect(() => {
    if (!paid || !data.instructorBuyDone) return;
    let on = true;
    void (async () => {
      for (let i = 0; i < 4 && on; i++) {
        const r = await data.instructorBuyDone!(paid).catch(() => null);
        if (r?.thread) {
          clearQuestions();
          return on && router.replace(`/app/instructors/messages?t=${r.thread}`);
        }
        await new Promise((x) => setTimeout(x, 1500));
      }
      if (on) setUnsure(true);
    })();
    return () => {
      on = false;
    };
  }, [paid, router]);

  const loadThreads = useCallback(() => data.learnerThreads().then(setThreads).catch(() => setThreads((x) => x ?? [])), []);
  useEffect(() => {
    void loadThreads();
    const id = setInterval(() => document.visibilityState === "visible" && void loadThreads(), 15_000);
    return () => clearInterval(id);
  }, [loadThreads]);

  return (
    <div className="mx-auto max-w-6xl" data-testid="learner-messages">
      {paid && (
        <p className="mb-4 rounded-[26px] bg-white p-5 text-[15.5px] font-semibold text-navy" role="status" data-testid="paying">
          {unsure
            ? t({ en: "Stripe hasn’t confirmed this payment yet. If you paid, your conversation appears here within a few minutes. Don’t pay again; write to hello@parle7.com if it doesn’t.", fr: "Stripe n’a pas encore confirmé ce paiement. Si vous avez payé, la conversation apparaîtra ici d’ici quelques minutes. Ne payez pas à nouveau ; sinon, écrivez à hello@parle7.com." })
            : t({ en: "Confirming your payment…", fr: "Confirmation de votre paiement…" })}
        </p>
      )}
      <div className={cn("grid gap-4 lg:grid-cols-[340px_1fr]", active ? "" : "")}>
        {/* list */}
        <section className={cn("rounded-[26px] border border-navy/[0.06] bg-white", active && "hidden lg:block")}>
          <div className="flex items-center justify-between gap-2 border-b border-navy/[0.06] px-4 py-3.5">
            <h1 className="text-[18px] font-bold text-navy">{t({ en: "My messages", fr: "Mes messages" })}</h1>
            <Link href="/app/instructors" className="text-[13px] font-bold text-navy-600 hover:underline">
              {t({ en: "Find an instructor", fr: "Trouver un professeur" })}
            </Link>
          </div>
          {!threads ? (
            <div className="space-y-2 p-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-light" />
              ))}
            </div>
          ) : threads.length === 0 ? (
            <div className="p-6 text-center">
              <MessagesSquare className="mx-auto text-slate-ink" size={28} aria-hidden />
              <p className="mt-2 text-[15px] font-bold text-navy">{t({ en: "No conversations yet", fr: "Pas encore de conversation" })}</p>
              <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "Open an instructor’s profile and book a time or send a message.", fr: "Ouvrez le profil d’un professeur et réservez une heure ou écrivez un message." })}</p>
            </div>
          ) : (
            <ul className="divide-y divide-navy/[0.05] p-1.5">
              {threads.map((th) => (
                <li key={th.id}>
                  <button
                    type="button"
                    onClick={() => router.push(`/app/instructors/messages?t=${th.id}`)}
                    className={cn("flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition", active === th.id ? "bg-light" : "hover:bg-light/70")}
                    data-testid="thread-row"
                  >
                    <InstructorPhoto name={th.instructor.name} path={th.instructor.photo_path} size={46} rounded="rounded-full" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-bold text-navy">{th.instructor.name}</span>
                        <span className="shrink-0 text-[11.5px] text-slate-ink">{fmtWhen(th.last_message_at, locale, false)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn("truncate text-[13px]", th.unread ? "font-bold text-navy" : "text-slate-ink")}>
                          {th.last ? (th.last.kind === "session" ? `📅 ${th.last.body}` : th.last.kind === "note" ? `📝 ${th.last.body}` : th.last.body) : "…"}
                        </span>
                        {th.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-maple-400 px-1 text-[11px] font-bold text-white">{th.unread}</span>}
                      </span>
                      {th.next_session && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold text-maple">
                          <CalendarClock size={12} aria-hidden /> {inZone(th.next_session.starts_at, myZone(), locale === "fr")}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="p-3">
            <SafetyNote compact />
          </div>
        </section>

        {/* conversation */}
        <section className={cn("h-[calc(100dvh-7.5rem)] min-h-[460px] flex-col overflow-hidden rounded-[26px] border border-navy/[0.06] bg-light lg:h-[calc(100dvh-5rem)]", active ? "flex" : "hidden lg:flex")}>
          {active ? (
            <Conversation key={active} id={active} onChange={loadThreads} />
          ) : (
            <div className="m-auto max-w-sm p-8 text-center">
              <GraduationCap className="mx-auto text-slate-ink" size={34} aria-hidden />
              <p className="mt-3 text-[16px] font-bold text-navy">{t({ en: "Pick a conversation", fr: "Choisissez une conversation" })}</p>
              <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "Your chats, live sessions and notes with your instructors appear here.", fr: "Vos discussions, séances et notes avec vos professeurs apparaissent ici." })}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Conversation({ id, onChange }: { id: string; onChange: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const [th, setTh] = useState<LearnerThread | null>(null);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<"chat" | "notes" | "sessions">("chat");
  const [note, setNote] = useState<{ title: string; body: string } | null>(null);
  const msgs = useRef<ThreadMessage[]>([]);

  const pull = useCallback(async (full = false) => {
    const after = full ? 0 : msgs.current[msgs.current.length - 1]?.id ?? 0;
    try {
      const r = await data.learnerThread(id, after);
      const merged = full ? r.messages : [...msgs.current, ...r.messages.filter((m) => !msgs.current.some((x) => x.id === m.id))];
      msgs.current = merged;
      setTh((prev) => ({ ...r, messages: merged, notes: r.notes ?? prev?.notes ?? [] }));
      if (r.messages.length) onChange();
    } catch {
      if (full) setMissing(true);
    }
  }, [id, onChange]);

  useEffect(() => {
    msgs.current = [];
    void pull(true);
    const tick = setInterval(() => document.visibilityState === "visible" && void pull(), 4000);
    const full = setInterval(() => document.visibilityState === "visible" && void pull(true), 60_000); // session/notes status
    return () => {
      clearInterval(tick);
      clearInterval(full);
    };
  }, [pull]);

  const onSession = async (sid: string, action: SessionAction, detail?: string) => {
    await data.instructorSessionAct(sid, action, detail);
    await pull(true);
    onChange();
  };

  const onStop = async (order: string) => {
    await data.instructorOrderStop!(order);
    await pull(true);
    onChange();
  };

  if (missing)
    return (
      <div className="m-auto p-8 text-center">
        <p className="text-[15px] font-bold text-navy">{t({ en: "This conversation isn’t available.", fr: "Cette conversation n’est pas disponible." })}</p>
        <button type="button" onClick={() => router.push("/app/instructors/messages")} className="mt-3 text-[14px] font-bold text-navy-600 underline">
          {t({ en: "Back to my messages", fr: "Retour à mes messages" })}
        </button>
      </div>
    );
  if (!th) return <div className="m-auto h-8 w-8 animate-spin rounded-full border-2 border-navy/20 border-t-navy" aria-label="Loading" />;

  const upcoming = th.sessions.filter((s) => s.status === "scheduled" && new Date(s.starts_at).getTime() + s.minutes * 60_000 > Date.now());
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-navy/[0.06] bg-white px-3 py-3 sm:flex-nowrap sm:px-4">
        <button type="button" onClick={() => router.push("/app/instructors/messages")} className="grid h-9 w-9 place-items-center rounded-full bg-light text-navy lg:hidden" aria-label={t({ en: "Back", fr: "Retour" })}>
          <ArrowLeft size={17} />
        </button>
        <Link href={`/app/instructors/${th.instructor.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
          <InstructorPhoto name={th.instructor.name} path={th.instructor.photo_path} size={42} rounded="rounded-full" />
          <span className="min-w-0">
            <span className="block truncate text-[15.5px] font-bold text-navy">{th.instructor.name}</span>
            {th.instructor.headline && <span className="block truncate text-[12.5px] text-slate-ink">{th.instructor.headline}</span>}
          </span>
        </Link>
        <div className="flex w-full rounded-full bg-light p-0.5 text-[12.5px] font-bold sm:w-auto" role="tablist">
          {(["chat", "notes", "sessions"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("h-8 flex-1 rounded-full px-3 sm:flex-none", tab === k ? "bg-ink-900 text-white" : "text-navy")}>
              {k === "chat" ? t({ en: "Chat", fr: "Discussion" }) : k === "notes" ? t({ en: "Notes", fr: "Notes" }) : t({ en: "Sessions", fr: "Séances" })}
              {k === "notes" && (th.notes?.length ?? 0) > 0 && <span className="ml-1 opacity-70">{th.notes!.length}</span>}
              {k === "sessions" && th.sessions.length > 0 && <span className="ml-1 opacity-70">{th.sessions.length}</span>}
            </button>
          ))}
        </div>
      </header>
      {upcoming[0] && tab === "chat" && (
        <div className="flex items-center gap-2 border-b border-navy/[0.06] bg-maple-400/[0.06] px-4 py-2 text-[13px] text-navy">
          <CalendarClock size={15} className="shrink-0 text-maple" aria-hidden />
          <span className="truncate">
            {t({ en: "Next session: ", fr: "Prochaine séance : " })}
            <b>{upcoming[0].title}</b>
          </span>
          <button type="button" onClick={() => setTab("sessions")} className="ml-auto shrink-0 font-bold text-maple underline">
            {t({ en: "Details", fr: "Détails" })}
          </button>
        </div>
      )}
      {tab === "chat" ? (
        <Chat
          side="learner"
          messages={th.messages}
          otherName={th.instructor.name.split(" ")[0]}
          otherZone={th.instructor.timezone}
          closed={th.status !== "open"}
          onSend={async (body) => {
            const r = await data.learnerThreadSend(th.id, body);
            await pull();
            return r;
          }}
          typingPing={(typing) => data.learnerThreadTyping(th.id, typing)}
          onOtherStopped={() => void pull()}
          threadId={th.id}
          onRemoteMessage={() => void pull(true)}
          onSession={onSession}
          onStopOrder={data.instructorOrderStop && onStop}
        />
      ) : tab === "notes" ? (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {(th.notes ?? []).length === 0 ? (
            <p className="py-10 text-center text-[14px] text-slate-ink">{t({ en: "Notes your instructor shares with you will be kept here.", fr: "Les notes partagées par votre professeur seront gardées ici." })}</p>
          ) : (
            (th.notes ?? []).map((n) => (
              <button key={n.id} type="button" onClick={() => setNote(n)} className="flex w-full items-start gap-3 rounded-2xl bg-white p-4 text-left">
                <NotebookPen size={18} className="mt-0.5 shrink-0 text-ink-900" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-navy">{n.title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-[13px] text-slate-ink">{n.body}</span>
                </span>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {th.orders?.map((o) => <OrderCard key={o.id} o={o} side="learner" otherName={th.instructor.name.split(" ")[0]} onStop={data.instructorOrderStop && onStop} onReport={(id, x) => onSession(id, "report", x)} />)}
          {th.sessions.length === 0 && !th.orders?.length ? (
            <p className="py-10 text-center text-[14px] text-slate-ink">{t({ en: "When your instructor schedules a live session, it appears here with its Google Meet link.", fr: "Quand votre professeur planifie une séance, elle apparaît ici avec son lien Google Meet." })}</p>
          ) : (
            [...th.sessions].reverse().map((s) => <SessionCard key={s.id} s={s} side="learner" otherName={th.instructor.name.split(" ")[0]} otherZone={th.instructor.timezone} onAct={s.pay || s.demo || s.order_id ? (a, x) => onSession(s.id, a, x) : undefined} />)
          )}
        </div>
      )}
      <NoteSheet note={note} onClose={() => setNote(null)} />
    </>
  );
}
