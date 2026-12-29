"use client";

/** Marketing material from the Parlé 7 team: the teacher's welcome script, how to film it, and the form to send the video back. */
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { AVOID, FILMING, instagramName, seconds, spoken, videoLink, type MarketingItem } from "@/lib/instructors/marketing";
import { teacher } from "@/lib/instructors/portal-client";
import { cn } from "@/lib/cn";
import { fmtWhen } from "../bits";
import { Field, line } from "./fields";

export function MarketingTab({ k, items, live, onItems }: { k: string; items: MarketingItem[] | null; live: boolean; onItems: (x: MarketingItem[]) => void }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const put = useRef(onItems);
  put.current = onItems;
  useEffect(() => {
    teacher.marketing(k, true).then((x) => put.current(x), () => setFailed(true));
  }, [k]);
  const m = items?.[0];
  if (!m)
    return (
      <section className="rounded-[32px] bg-white p-5 sm:p-8" data-testid="marketing-tab">
        <h2 className="text-[26px] font-bold leading-tight">{t({ en: "Marketing", fr: "Marketing" })}</h2>
        <p className="mt-2 max-w-[60ch] text-[15.5px] leading-relaxed text-slate-ink">
          {items
            ? t({ en: "Scripts and ideas to help learners find you will appear here. We’ll e-mail you when the first one is ready.", fr: "Des scripts et des idées pour vous faire connaître apparaîtront ici. Nous vous écrirons quand le premier sera prêt." })
            : failed
              ? t({ en: "We couldn’t load this. Check your connection and refresh the page.", fr: "Impossible de charger cette page. Vérifiez votre connexion et actualisez." })
              : t({ en: "Loading…", fr: "Chargement…" })}
        </p>
      </section>
    );
  return <Welcome k={k} m={m} live={live} onItems={onItems} />;
}

function Welcome({ k, m, live, onItems }: { k: string; m: MarketingItem; live: boolean; onItems: (x: MarketingItem[]) => void }) {
  const { t, locale } = useI18n();
  const say = (x: { en: string; fr: string }) => <li key={x.en}>{t(x)}</li>;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start" data-testid="marketing-tab">
      <section className="rounded-[32px] bg-white p-5 sm:p-8">
        <h2 className="text-[26px] font-bold leading-tight">{t({ en: "Your welcome video", fr: "Votre vidéo de bienvenue" })}</h2>
        <p className="mt-2 max-w-[62ch] text-[15.5px] leading-relaxed text-slate-ink">
          {t({ en: `A script written from your profile, about ${seconds(m.script)} seconds long. Film it with your phone and send it to us. We edit it and post it on Parlé 7’s Instagram as a collaboration with you.`, fr: `Un script écrit à partir de votre profil, d’environ ${seconds(m.script)} secondes. Filmez-vous avec votre téléphone et envoyez-nous la vidéo. Nous la montons et la publions sur l’Instagram de Parlé 7 en collaboration avec vous.` })}
          {!live && ` ${t({ en: "We post it once your profile is live, so you can film it now.", fr: "Nous la publierons une fois votre profil en ligne : vous pouvez déjà la filmer." })}`}
        </p>
        <ol className="mt-6 space-y-6" lang="en" data-testid="script">
          {m.script.scenes.map((x, i) => (
            <li key={i} className="border-l-4 border-maple pl-4 sm:pl-5">
              <p className="whitespace-pre-wrap text-[19px] font-semibold leading-relaxed text-navy sm:text-[21px]">{x.say}</p>
              {x.show && <p className="mt-1.5 text-[14.5px] text-slate-ink">{x.show}</p>}
            </li>
          ))}
        </ol>
        <CopyButton text={spoken(m.script)} label={t({ en: "Copy the script", fr: "Copier le script" })} tid="copy-script" />
        {m.script.caption && (
          <div className="mt-8 border-t border-navy/[0.08] pt-6">
            <h3 className="text-[18px] font-bold">{t({ en: "Text for the post", fr: "Texte de la publication" })}</h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed" lang="en">{m.script.caption}</p>
            <CopyButton text={m.script.caption} label={t({ en: "Copy the text", fr: "Copier le texte" })} tid="copy-caption" />
          </div>
        )}
      </section>
      <div className="space-y-4">
        <SendVideo k={k} m={m} locale={locale} onItems={onItems} />
        <section className="rounded-[32px] bg-white p-5 sm:p-6">
          <h3 className="text-[18px] font-bold">{t({ en: "Before you film", fr: "Avant de filmer" })}</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed marker:text-maple">{FILMING.map(say)}</ul>
          <h3 className="mt-6 text-[18px] font-bold">{t({ en: "Please avoid", fr: "À éviter" })}</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed marker:text-maple">{AVOID.map(say)}</ul>
        </section>
      </div>
    </div>
  );
}

function CopyButton({ text, label, tid }: { text: string; label: string; tid: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2500); }, () => {})}
      className="mt-5 inline-flex h-12 items-center gap-2 rounded-full border border-navy/15 px-6 text-[15px] font-bold text-navy transition hover:border-navy/40"
      data-testid={tid}
    >
      {done ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />} <span aria-live="polite">{done ? t({ en: "Copied", fr: "Copié" }) : label}</span>
    </button>
  );
}

function SendVideo({ k, m, locale, onItems }: { k: string; m: MarketingItem; locale: string; onItems: (x: MarketingItem[]) => void }) {
  const { t } = useI18n();
  const [url, setUrl] = useState("");
  const [insta, setInsta] = useState(m.instagram ?? "");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const received = m.status === "received" || m.status === "accepted";
  if (received)
    return (
      <section className="rounded-[32px] bg-ink-900 p-5 text-white sm:p-6" data-testid="video-received" role="status">
        <h3 className="text-[20px] font-bold">{m.status === "accepted" ? t({ en: "Your video looks great", fr: "Votre vidéo est très bien" }) : t({ en: "We have your video", fr: "Nous avons votre vidéo" })}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-white/85">
          {m.status === "accepted"
            ? t({ en: "We edit it and post it on Instagram once your profile is live. If you gave us your Instagram name, accept the collaboration invite in the app.", fr: "Nous la montons et la publions sur Instagram une fois votre profil en ligne. Si vous nous avez donné votre nom Instagram, acceptez l’invitation à collaborer dans l’application." })
            : t({ en: `Sent ${fmtWhen(m.video_at!, locale)}. We’ll watch it and e-mail you.`, fr: `Envoyée le ${fmtWhen(m.video_at!, locale)}. Nous la regardons et vous écrivons.` })}
        </p>
      </section>
    );
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const link = videoLink(url);
    const at = instagramName(insta);
    if (!link) return setError(t({ en: "Paste the full link to your video. It starts with https://", fr: "Collez le lien complet de votre vidéo. Il commence par https://" }));
    if (at === null) return setError(t({ en: "Check your Instagram name, for example @marie.french", fr: "Vérifiez votre nom Instagram, par exemple @marie.french" }));
    if (!agree) return setError(t({ en: "Tick the box so we’re allowed to post your video.", fr: "Cochez la case pour nous permettre de publier votre vidéo." }));
    setBusy(true);
    setError("");
    try {
      await teacher.sendVideo(k, link, at || null);
      onItems(await teacher.marketing(k, true));
    } catch {
      setError(t({ en: "Not sent. Try again in a moment.", fr: "Non envoyée. Réessayez dans un instant." }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-[32px] bg-white p-5 sm:p-6">
      <h3 className="text-[20px] font-bold">{t({ en: "Send us your video", fr: "Envoyez-nous votre vidéo" })}</h3>
      {m.status === "changes" && m.note && <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-[#dce6f5] p-4 text-[15px] leading-relaxed" data-testid="video-note"><b className="block text-[14px]">{t({ en: "Please change this", fr: "À modifier" })}</b>{m.note}</p>}
      <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{t({ en: "Upload it to Google Drive, Dropbox or iCloud, set the link to “Anyone with the link”, and paste it here.", fr: "Mettez-la sur Google Drive, Dropbox ou iCloud, réglez le lien sur « Tous les utilisateurs disposant du lien », puis collez-le ici." })}</p>
      <form onSubmit={send} noValidate className="mt-4 space-y-4">
        <Field label={t({ en: "Link to your video", fr: "Lien vers votre vidéo" })}>
          <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className={line} data-testid="video-url" />
        </Field>
        <Field label={t({ en: "Your Instagram name (optional)", fr: "Votre nom Instagram (facultatif)" })} hint={t({ en: "So we can invite you to the post as a collaborator.", fr: "Pour vous inviter comme collaborateur sur la publication." })}>
          <input value={insta} onChange={(e) => setInsta(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@" className={line} data-testid="video-insta" />
        </Field>
        <label className="flex items-start gap-3 text-[14.5px] leading-relaxed">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#D3121C]" data-testid="video-agree" />
          {t({ en: "Parlé 7 may edit this video and post it, with my name, on its Instagram and website. I can ask to have it taken down at any time.", fr: "Parlé 7 peut monter cette vidéo et la publier, avec mon nom, sur son Instagram et son site. Je peux demander son retrait à tout moment." })}
        </label>
        <button type="submit" disabled={busy} className={cn("grid h-12 w-full place-items-center rounded-full bg-maple text-[15px] font-bold text-white disabled:opacity-45")} data-testid="video-send">
          {busy ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Send my video", fr: "Envoyer ma vidéo" })}
        </button>
        <p role="alert" className="text-[14.5px] font-semibold text-maple">{error}</p>
      </form>
    </section>
  );
}
