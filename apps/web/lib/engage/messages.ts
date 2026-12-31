/**
 * Notification text for the engagement messages (sent by /api/streak/remind). Pure, EN/FR.
 * Warm, personal and hopeful — the learner's own goal (NCLC 7, life in Canada) is the hook. Never guilt, never fake urgency.
 * Lines rotate by day so the same person doesn't read the same sentence twice in a row.
 */
export type EngageKind = "msg_install" | "msg_upgrade" | "msg_winback" | "msg_daily" | "msg_cancel" | "msg_push" | "msg_speaking" | "msg_teachers" | "msg_offer" | "msg_teacher" | "msg_sorry" | "msg_checkout";
type L = "en" | "fr";
type Push = { title: string; body: string; url: string; tag: string };

/** First name only, or "" (never an e-mail handle). */
export function firstOf(name: unknown): string {
  const n = String(name ?? "").trim().split(/\s+/)[0] ?? "";
  return !n || n.includes("@") || /\d{3,}/.test(n) ? "" : n.slice(0, 20);
}
const pick = <T,>(list: T[], seed: number) => list[((seed % list.length) + list.length) % list.length];
/** "5 Jan" / "5 janv." in UTC, or "" for a missing/invalid date. */
export function shortDate(iso: unknown, l: L): string {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat(l === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "short", timeZone: "UTC" }).format(t);
}
const dayOfYear = (d = new Date()) => Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000);

export function engagePush(kind: EngageKind, l: L, d: Record<string, unknown>, today = new Date()): Push {
  const fr = l === "fr";
  const name = firstOf(d.name);
  const hi = (s: string) => s.replace("{n}", name ? `, ${name}` : "");
  const seed = dayOfYear(today);
  switch (kind) {
    case "msg_install":
      return {
        title: hi(fr ? "📲 Parlé 7 à un geste{n}" : "📲 Parlé 7, one tap away{n}"),
        body: fr ? "Ajoutez Parlé 7 à votre écran d’accueil : 10 secondes, et votre français est toujours dans votre poche." : "Add Parlé 7 to your home screen: 10 seconds, and your French is always in your pocket.",
        url: "/app?install=1",
        tag: "install-app",
      };
    case "msg_upgrade": {
      const n = Number(d.free_sessions ?? 15);
      return {
        title: hi(fr ? "🚀 Vous visez vraiment le NCLC 7{n}" : "🚀 You’re serious about NCLC 7{n}"),
        body: fr
          ? `${n} séances déjà ! Débloquez l’examinateur oral IA, la prononciation et les examens blancs : tout ce qu’il faut pour décrocher votre RP 🍁`
          : `${n} sessions already! Unlock the AI speaking examiner, pronunciation and practice exams: everything you need for your PR 🍁`,
        url: "/app/plans?from=push",
        tag: "upgrade",
      };
    }
    case "msg_push":
      // e-mail only (the learner has no push device), kept so every kind has a line
      return {
        title: hi(fr ? "🔔 Activez les notifications{n}" : "🔔 Turn on notifications{n}"),
        body: fr ? "Un rappel doux par jour, à l’heure que vous choisissez." : "One gentle reminder a day, at the time you choose.",
        url: "/app?push=1",
        tag: "push-on",
      };
    case "msg_offer": {
      const [price, full] = [Number(d.price) / 100, Number(d.full) / 100];
      if (d.what)
        return {
          title:
            d.what === "thanks_again" ? hi(fr ? `🎁 Votre prix à ${price} $ est toujours là{n}` : `🎁 Your $${price} price is still here{n}`)
            : d.what === "new_year_last" ? (fr ? "Dernier jour du prix du Nouvel An" : "Last day of the New Year price")
            : fr ? "🍁 La RP canadienne, votre résolution ?" : "🍁 Is Canadian PR your New Year’s resolution?",
          body: fr
            ? `${d.what === "new_year" ? "Un petit cadeau pour votre français : " : ""}Premium à ${price} $ par mois pendant ${d.months} mois, puis ${full} $.`
            : `${d.what === "new_year" ? "A small gift for your French: " : ""}Premium for $${price} a month for ${d.months} months, then $${full}.`,
          url: "/app/plans?from=offer",
          tag: "thank-you-offer",
        };
      return {
        title: hi(fr ? "🎁 Un prix merci pour vous{n}" : "🎁 A thank-you price for you{n}"),
        body: fr ? `Premium à ${price} $ par mois pendant ${d.months} mois au lieu de ${full} $, parce que vous pratiquez si régulièrement.` : `Premium for $${price} a month for ${d.months} months instead of $${full}, because you practise so regularly.`,
        url: "/app/plans?from=offer",
        tag: "thank-you-offer",
      };
    }
    case "msg_teacher": {
      const f = String(d.teacher ?? "").trim().split(/\s+/)[0];
      return {
        title: d.advisor ? (fr ? `Voici ${f}, pour vous conseiller sur l’examen` : `Meet ${f}, your exam advisor`) : fr ? `Voici ${f}, pour vos cours de français` : `Meet ${f}, your French teacher`,
        body: d.advisor ? (fr ? "Réservez une séance individuelle et écrivez vos questions à l’avance." : "Book a one-to-one session and write down your questions in advance.") : d.demo ? (fr ? "Voyez son profil et réservez une démo gratuite de 15 minutes." : "See the profile and book a free 15-minute demo.") : fr ? "Voyez son profil sur Parlé 7." : "See the profile on Parlé 7.",
        url: `/app/instructors/${d.slug}`,
        tag: "teacher-news",
      };
    }
    case "msg_checkout": {
      const plan = d.pro ? "Pro" : "Premium";
      const [price, full] = [Number(d.price) / 100, Number(d.full) / 100];
      return {
        title: hi(fr ? `Toujours envie de ${plan}{n} ?` : `Still want ${plan}{n}?`),
        body: d.price
          ? fr ? `Rien n’a été prélevé. Votre prix : ${price} $ par mois pendant ${d.offerMonths} mois, puis ${full} $.` : `Nothing was charged. Your price: $${price} a month for ${d.offerMonths} months, then $${full}.`
          : fr ? "Rien n’a été prélevé. Votre forfait vous attend quand vous voulez." : "Nothing was charged. Your plan is ready when you are.",
        url: `/app/plans?from=checkout&months=${d.price ? 1 : (d.months ?? 1)}`,
        tag: "checkout-left",
      };
    }
    case "msg_sorry":
      return {
        title: fr ? "Vos 2 prochains mois sont gratuits" : "Your next 2 months are free",
        body: fr ? "Désolés que Parlé 7 vous ait déçu. Dites-nous ce qui n’allait pas." : "We’re sorry Parlé 7 let you down. Tell us what went wrong.",
        url: "/app?review=1",
        tag: "sorry-gift",
      };
    case "msg_teachers":
      return {
        title: fr ? "Vos professeurs de français sont là" : "Your French teachers are here",
        body: fr ? "Découvrez-les et réservez votre première séance." : "Meet them and book your first session.",
        url: "/app/instructors",
        tag: "teachers-launch",
      };
    case "msg_speaking":
      // one-off news to everyone who tried speaking, sent twice (nth = 1, 2)
      return Number(d.nth) === 2
        ? {
            title: hi(fr ? "🎙️ Avez-vous essayé le nouvel oral{n} ?" : "🎙️ Have you tried the new speaking{n}?"),
            body: fr ? "Dites une phrase en français et voyez votre correction en quelques secondes." : "Say one sentence in French and see your correction in seconds.",
            url: "/app/speak",
            tag: "speaking-news",
          }
        : {
            title: hi(fr ? "🎙️ L’oral s’est beaucoup amélioré{n}" : "🎙️ Speaking is much better now{n}"),
            body: fr ? "Voix plus claires, micro plus fiable, corrections plus rapides. Venez l’essayer de nouveau." : "Clearer voices, a better microphone and faster corrections. Come and try it again.",
            url: "/app/speak",
            tag: "speaking-news",
          };
    case "msg_cancel": {
      // auto-pay off (still has access until ends_at) or cancelled (paid subscription ended); nth = 1, 2, 3
      const nth = Math.max(1, Number(d.nth) || 1);
      const when = shortDate(d.ends_at, l);
      if (d.stage === "cancelled") {
        const lines: [string, string][] = fr
          ? [
              ["💔 Vous nous manquez{n}", "Votre Premium est terminé, mais votre rêve de RP, lui, ne l’est pas. Vous visez toujours le NCLC 7 ? Revenez en un geste 🍁"],
              ["🍁 Vous rêvez toujours du Canada{n} ?", "Le NCLC 7 ouvre la porte de la RP. Votre niveau et vos progrès sont gardés : reprenez exactement où vous en étiez."],
              ["🇨🇦 Votre NCLC 7 vous attend{n}", "Jusqu’à 50 points CRS dépendent de votre français. Revenez au Premium quand vous êtes prêt·e."],
            ]
          : [
              ["💔 We miss you{n}", "Your Premium has ended, but your PR dream doesn’t have to. Still aiming for NCLC 7? Come back in one tap 🍁"],
              ["🍁 Still dreaming of Canada{n}?", "NCLC 7 opens the door to PR. Your level and progress are saved: pick up exactly where you left off."],
              ["🇨🇦 Your NCLC 7 is still waiting{n}", "Up to 50 CRS points depend on your French. Come back to Premium whenever you’re ready."],
            ];
        const [t, b] = lines[Math.min(nth, lines.length) - 1];
        return { title: hi(t), body: b, url: "/app/plans", tag: "cancel-ended" };
      }
      const lines: [string, string][] = fr
        ? [
            ["💔 Vous avez désactivé le paiement automatique{n}", `Le NCLC 7 est-il toujours votre rêve ? Votre Premium reste ouvert${when ? ` jusqu’au ${when}` : ""}. Réactivez-le en un geste et gardez votre plan RP 🍁`],
            ["🇨🇦 N’abandonnez pas votre RP{n}", `Vous avez fait tellement de chemin. Votre Premium s’arrête${when ? ` le ${when}` : " bientôt"}. Un geste garde votre plan NCLC 7 en vie.`],
            [`⏳ Votre Premium s’arrête${when ? ` le ${when}` : " bientôt"}{n}`, "Vous visez toujours le NCLC 7 et la RP canadienne ? Réactivez le paiement automatique pour ne rien perdre."],
          ]
        : [
            ["💔 You turned off auto-pay{n}", `Is NCLC 7 still the dream? Your Premium stays open${when ? ` until ${when}` : ""}. Turn auto-pay back on in one tap and keep your PR plan going 🍁`],
            ["🇨🇦 Don’t give up on your PR{n}", `You’ve come so far. Your Premium stops${when ? ` on ${when}` : " soon"}. One tap keeps your NCLC 7 plan alive.`],
            [`⏳ Your Premium stops${when ? ` on ${when}` : " soon"}{n}`, "Still aiming for NCLC 7 and Canadian PR? Turn auto-pay back on so you don’t lose a thing."],
          ];
      const [t, b] = lines[Math.min(nth, lines.length) - 1];
      return { title: hi(t), body: b, url: "/app/billing", tag: "cancel-autopay" };
    }
    case "msg_winback": {
      const lines: [string, string][] = fr
        ? [
            ["🌙 Vous rêvez toujours du Canada{n} ?", "Le NCLC 7 est plus près qu’il n’y paraît. Une courte séance ce soir 🍁"],
            ["💙 Vous nous manquez{n}", "Votre niveau vous attend exactement où vous l’avez laissé. 5 minutes, et c’est reparti 🇨🇦"],
            ["🍁 Votre RP vous attend toujours{n}", "Chaque phrase en français vous en rapproche. On reprend ce soir ?"],
          ]
        : [
            ["🌙 Still dreaming of Canada{n}?", "NCLC 7 is closer than it feels. One short session tonight 🍁"],
            ["💙 We miss you{n}", "Your level is saved right where you left it. 5 minutes and you’re back 🇨🇦"],
            ["🍁 Your PR is still waiting{n}", "Every French sentence brings it closer. Pick it up again tonight?"],
          ];
      const [title, body] = pick(lines, seed);
      return { title: hi(title), body, url: "/app", tag: "winback" };
    }
    case "msg_daily":
    default: {
      const streak = Number(d.streak ?? 0);
      const idle = Number(d.idle_days ?? 0);
      let lines: [string, string][];
      if (streak > 0) {
        const s = streak > 1;
        lines = fr
          ? [
              [`🔥 Jour ${streak + 1}{n} !`, `Votre série de ${streak} jour${s ? "s" : ""} vous attend. 5 minutes de français avec votre café ☕`],
              [`🔥 ${streak} jour${s ? "s" : ""} de suite{n} !`, "Ne cassez pas la chaîne : une petite séance et le NCLC 7 se rapproche 🍁"],
              ["☀️ Bonjour{n} !", `Série de ${streak} 🔥 Une leçon courte ce matin et vous êtes encore plus près de votre RP.`],
            ]
          : [
              [`🔥 Day ${streak + 1}{n}!`, `Your ${streak}-day streak is waiting. 5 minutes of French with your coffee ☕`],
              [`🔥 ${streak} day${s ? "s" : ""} in a row{n}!`, "Don’t break the chain: one short session and NCLC 7 gets closer 🍁"],
              ["☀️ Good morning{n}!", `${streak}-day streak 🔥 One quick lesson this morning and you’re even closer to your PR.`],
            ];
      } else if (idle >= 7) {
        lines = fr
          ? [
              ["💙 Vous nous manquez{n}", "Votre niveau est gardé au chaud. Revenez 5 minutes : votre futur vous au Canada vous dira merci 🇨🇦"],
              ["🍁 Le Canada vous attend toujours{n}", "Pas besoin de journées parfaites pour le NCLC 7, juste de courtes. On recommence aujourd’hui ?"],
              ["🌱 Un nouveau départ{n} ?", "Une séance de 5 minutes suffit pour relancer votre français. On y va ?"],
            ]
          : [
              ["💙 We miss you{n}", "Your level is kept warm. Come back for 5 minutes, your future self in Canada will thank you 🇨🇦"],
              ["🍁 Canada is still waiting{n}", "NCLC 7 doesn’t need perfect days, just short ones. Start again today?"],
              ["🌱 A fresh start{n}?", "One 5-minute session is enough to restart your French. Shall we?"],
            ];
      } else if (idle >= 2) {
        lines = fr
          ? [
              ["🍁 Votre rêve de RP est toujours là{n}", "Le NCLC 7 se construit 5 minutes à la fois. Une petite séance aujourd’hui ?"],
              ["🎯 Vous visez toujours le NCLC 7{n} ?", "Reprenez où vous en étiez : une écoute, quelques mots, et c’est reparti."],
              ["✨ Un petit pas aujourd’hui{n}", "Chaque séance compte pour votre score TEF/TCF. On s’y remet ?"],
            ]
          : [
              ["🍁 Your PR dream is still on{n}", "NCLC 7 is built 5 minutes at a time. A short session today?"],
              ["🎯 Still aiming for NCLC 7{n}?", "Pick up where you left off: one listening set, a few words, and you’re back."],
              ["✨ One small step today{n}", "Every session counts toward your TEF/TCF score. Ready to jump back in?"],
            ];
      } else {
        lines = fr
          ? [
              ["☀️ Bonjour{n} !", "Chaque phrase en français aujourd’hui est un pas vers le NCLC 7 et votre RP 🍁"],
              ["☕ Café + français{n} ?", "5 minutes ce matin, et votre niveau avance. Allez !"],
              ["🇨🇦 Votre journée en français commence{n}", "Une petite séance maintenant, et le reste de la journée est à vous ✨"],
            ]
          : [
              ["☀️ Good morning{n}!", "Every French sentence today is a step toward NCLC 7 and your PR 🍁"],
              ["☕ Coffee + French{n}?", "5 minutes this morning and your level moves. Let’s go!"],
              ["🇨🇦 Your French day starts now{n}", "One short session now, and the rest of the day is yours ✨"],
            ];
      }
      const [title, body] = pick(lines, seed);
      return { title: hi(title), body, url: "/app", tag: kind === "msg_daily" ? "daily" : "winback" };
    }
  }
}
