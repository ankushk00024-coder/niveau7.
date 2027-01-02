/** The e-mails of a teacher's account (EN/FR) and the ones the Parlé 7 team gets. Pure: words only; lib/email/templates renders them. */
import type { Block, Locale } from "@/lib/email/templates";
import type { Change } from "./teacher";
import { FIELD } from "./teacher";
import { seconds, type Script } from "./marketing";

export type TeacherMail =
  | { kind: "account"; url: string }
  | { kind: "finish"; url: string }
  | { kind: "reset"; url: string }
  | { kind: "signed"; version: string; signed: string; date: string; url: string }
  | { kind: "published"; url: string }
  | { kind: "fix"; note: string; url: string }
  | { kind: "sold"; service: string; learner: string; price: string; share: string; url: string; questions?: string; asked?: string }
  | { kind: "hosting"; amount: string; date: string; url: string }
  | { kind: "paid"; amount: string; sessions: number; reference: string | null; url: string }
  | { kind: "answer"; question: string; answer: string; url: string }
  | { kind: "marketing"; script: Script; url: string }
  | { kind: "video_ok"; url: string }
  | { kind: "video_fix"; note: string; url: string }
  /** A free demo call: asked for, still not confirmed, about to start, over (did they come?). `when` is on the teacher’s clock. */
  | { kind: "demo_asked" | "demo_confirm" | "demo_soon" | "demo_tell"; learner: string; when: string; url: string }
  | { kind: "team"; who: string; title: string; note: string | null; changes: Change[]; url: string };

const cut = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

export function teacherMail(m: TeacherMail, l: Locale): Block {
  const tr = (en: string, fr: string) => (l === "fr" ? fr : en);
  const footer = "Parlé 7 · hello@parle7.com";
  const mk = (subject: string, preheader: string, paras: string[], x: Partial<Block> = {}): Block => ({ subject, preheader, heading: subject, paras, footer, ...x });
  const open = (url: string) => ({ label: tr("Open my dashboard", "Ouvrir mon tableau de bord"), url });
  switch (m.kind) {
    case "account":
      return mk(
        tr("Welcome! Create your Parlé 7 instructor account", "Bienvenue ! Créez votre compte de professeur Parlé 7"),
        tr("Your application is approved. Choose your password and set up your profile.", "Votre candidature est acceptée. Choisissez votre mot de passe et préparez votre profil."),
        [
          tr("Your application to teach on Parlé 7 is approved.", "Votre candidature pour enseigner sur Parlé 7 est acceptée."),
          tr("Create your account with the button below and choose your own password. Then add your photo, your experience, your services and your prices.", "Créez votre compte avec le bouton ci-dessous et choisissez votre mot de passe. Ajoutez ensuite votre photo, votre expérience, vos services et vos prix."),
          tr("You can preview your profile exactly as learners will see it. Nobody sees it until you sign the instructor agreement, send it to us, and we approve it.", "Vous pourrez voir votre profil exactement comme les apprenants le verront. Personne ne le voit avant que vous ayez signé l’entente, que vous nous l’ayez envoyé et que nous l’ayons approuvé."),
        ],
        { cta: { label: tr("Create my account", "Créer mon compte"), url: m.url }, note: tr("This link is only for you and works for 14 days. Questions? Reply to this e-mail.", "Ce lien est personnel et fonctionne pendant 14 jours. Des questions ? Répondez à ce courriel.") },
      );
    case "finish":
      return mk(
        tr("Your Parlé 7 profile is almost ready", "Votre profil Parlé 7 est presque prêt"),
        tr("A few details, then you can send it to us.", "Quelques détails, puis vous pourrez nous l’envoyer."),
        [tr("Your instructor profile isn’t published yet, so learners can’t find you. Your dashboard shows what is still missing.", "Votre profil n’est pas encore publié, les apprenants ne peuvent donc pas vous trouver. Votre tableau de bord indique ce qu’il manque.")],
        { cta: { label: tr("Finish my profile", "Terminer mon profil"), url: m.url }, note: tr("Stuck on something? Reply to this e-mail and we’ll help. This is the only reminder we send.", "Un blocage ? Répondez à ce courriel, nous vous aiderons. C’est le seul rappel que nous envoyons.") },
      );
    case "reset":
      return mk(
        tr("Choose a new password", "Choisissez un nouveau mot de passe"),
        tr("For your Parlé 7 instructor account.", "Pour votre compte de professeur Parlé 7."),
        [tr("Use the button below to choose a new password for your instructor account.", "Utilisez le bouton ci-dessous pour choisir un nouveau mot de passe pour votre compte de professeur.")],
        { cta: { label: tr("Choose a new password", "Choisir un nouveau mot de passe"), url: m.url }, note: tr("The link works for one hour. If you didn’t ask for this, ignore this e-mail: your password stays the same.", "Le lien fonctionne pendant une heure. Si vous n’avez rien demandé, ignorez ce courriel : votre mot de passe ne change pas.") },
      );
    case "signed":
      return mk(
        tr("Your signed instructor agreement", "Votre entente de professeur signée"),
        tr("Keep this e-mail for your records.", "Gardez ce courriel dans vos dossiers."),
        [tr("Thank you. Here is the record of your signature. The full text stays in your dashboard, under Parlé 7 team.", "Merci. Voici la trace de votre signature. Le texte complet reste dans votre tableau de bord, sous Équipe Parlé 7.")],
        { rows: [[tr("Signed by", "Signée par"), m.signed], [tr("Date", "Date"), m.date], [tr("Version", "Version"), m.version]], cta: { label: tr("Read the agreement", "Lire l’entente"), url: m.url } },
      );
    case "published":
      return mk(
        tr("Your profile is live on Parlé 7", "Votre profil est en ligne sur Parlé 7"),
        tr("Learners can find you, message you and buy your services.", "Les apprenants peuvent vous trouver, vous écrire et acheter vos services."),
        [
          tr("We checked your profile and approved it. Learners can now see it, with your services and your prices.", "Nous avons vérifié et approuvé votre profil. Les apprenants le voient maintenant, avec vos services et vos prix."),
          tr("You can change anything at any time from your dashboard. Changes show right away.", "Vous pouvez tout modifier à tout moment dans votre tableau de bord. Les changements sont visibles tout de suite."),
        ],
        { cta: open(m.url) },
      );
    case "fix":
      return mk(
        tr("One more step before your profile goes live", "Encore une étape avant la mise en ligne de votre profil"),
        tr("We read your profile and have something to change.", "Nous avons lu votre profil et avons une modification à vous demander."),
        [
          tr("Thank you for your profile. Before learners see it, we’d like you to change this:", "Merci pour votre profil. Avant de le montrer aux apprenants, nous aimerions que vous changiez ceci :"),
          m.note,
          tr("Make the change in your dashboard, then send your profile to us again.", "Faites la modification dans votre tableau de bord, puis renvoyez-nous votre profil."),
        ],
        { cta: { label: tr("Change my profile", "Modifier mon profil"), url: m.url }, note: tr("Something unclear? Reply to this e-mail.", "Quelque chose n’est pas clair ? Répondez à ce courriel.") },
      );
    case "sold":
      return mk(
        tr(`${m.learner} paid for “${m.service}”`, `${m.learner} a payé « ${m.service} »`),
        m.asked ? tr(`They asked for ${m.asked}.`, `Heure demandée : ${m.asked}.`) : tr("Open the conversation to schedule the first session.", "Ouvrez la conversation pour planifier la première séance."),
        [m.asked ? tr(`They would like ${m.asked}. If that suits you, open the conversation and send your Google Meet link with “Schedule session”. If not, suggest another time there.`, `Heure souhaitée : ${m.asked}. Si elle vous convient, ouvrez la conversation et envoyez votre lien Google Meet avec « Planifier une séance ». Sinon, proposez-y une autre heure.`) : tr("Write to them on Parlé 7 to agree on a time, then schedule the session with a Google Meet link.", "Écrivez-lui sur Parlé 7 pour convenir d’une heure, puis planifiez la séance avec un lien Google Meet.")],
        { ...(m.questions ? { more: [tr("# What they want to solve", "# Ce que la personne veut régler"), ...m.questions.split(/\n+/).map((x) => x.trim()).filter(Boolean)] } : {}), rows: [[tr("Price", "Prix"), m.price], [tr("You receive", "Vous recevez"), m.share]], cta: { label: tr("Schedule the session", "Planifier la séance"), url: m.url }, note: tr("We pay you for each session once it has taken place.", "Nous vous payons chaque séance une fois qu’elle a eu lieu.") },
      );
    case "hosting":
      return mk(
        tr("Your free month on Parlé 7 ends soon", "Votre mois gratuit sur Parlé 7 se termine bientôt"),
        tr(`Hosting is ${m.amount} a month from ${m.date}.`, `L’hébergement coûte ${m.amount} par mois à partir du ${m.date}.`),
        [
          tr(`From ${m.date}, hosting your profile costs ${m.amount} a month. You can pay it from your dashboard, under Earnings.`, `À partir du ${m.date}, l’hébergement de votre profil coûte ${m.amount} par mois. Vous pouvez le payer dans votre tableau de bord, sous Revenus.`),
          tr("If you’d rather stop, hide your profile. Nothing is charged and nothing is deleted.", "Si vous préférez arrêter, masquez votre profil. Rien n’est facturé et rien n’est supprimé."),
        ],
        { cta: open(m.url) },
      );
    case "paid":
      return mk(
        tr(`We paid you ${m.amount}`, `Nous vous avons versé ${m.amount}`),
        tr("Your Parlé 7 payout is on its way.", "Votre versement Parlé 7 est en route."),
        [tr("We sent your payout with the payment details in your dashboard. Depending on your bank it can take a few days to arrive.", "Nous avons envoyé votre versement avec les coordonnées indiquées dans votre tableau de bord. Selon votre banque, il peut prendre quelques jours.")],
        { rows: [[tr("Amount", "Montant"), m.amount], [tr("Sessions or course months", "Séances ou mois de cours"), String(m.sessions)], ...(m.reference ? [[tr("Reference", "Référence"), m.reference] as [string, string]] : [])], cta: open(m.url) },
      );
    case "answer":
      return mk(tr("We answered your request", "Nous avons répondu à votre demande"), cut(m.answer, 100), [tr(`You asked: “${cut(m.question)}”`, `Vous avez demandé : « ${cut(m.question)} »`), m.answer], { cta: open(m.url) });
    case "marketing": {
      const s = seconds(m.script);
      return mk(
        tr("Your welcome video script is ready", "Le script de votre vidéo de bienvenue est prêt"),
        tr(`About ${s} seconds, written from your profile. We post it with you on Instagram.`, `Environ ${s} secondes, écrit à partir de votre profil. Nous la publions avec vous sur Instagram.`),
        [
          tr("Your Parlé 7 dashboard has a new Marketing section. The first thing in it is a short script for you, written from your own profile.", "Votre tableau de bord Parlé 7 a une nouvelle section Marketing. Vous y trouverez d’abord un court script, écrit à partir de votre propre profil."),
          tr("Film yourself saying it with your phone, then send us the video from the same page. We edit it and post it on Parlé 7’s Instagram as a collaboration with you, once your profile is live.", "Filmez-vous avec votre téléphone, puis envoyez-nous la vidéo depuis la même page. Nous la montons et la publions sur l’Instagram de Parlé 7 en collaboration avec vous, une fois votre profil en ligne."),
        ],
        {
          more: [tr("# Your script", "# Votre script"), ...m.script.scenes.map((x) => x.say)],
          cta: { label: tr("Open my script", "Ouvrir mon script"), url: m.url },
          note: tr("The page also has filming tips. Something in the script isn’t right? Say it your own way, or reply to this e-mail.", "La page contient aussi des conseils pour filmer. Quelque chose ne va pas dans le script ? Dites-le à votre façon ou répondez à ce courriel."),
        },
      );
    }
    case "video_ok":
      return mk(
        tr("Your video looks great", "Votre vidéo est très bien"),
        tr("Thank you. Here is what happens next.", "Merci. Voici la suite."),
        [tr("Thank you for your welcome video. We’ll edit it and post it on Parlé 7’s Instagram once your profile is live.", "Merci pour votre vidéo de bienvenue. Nous allons la monter et la publier sur l’Instagram de Parlé 7 une fois votre profil en ligne."), tr("If you gave us your Instagram name, you’ll get a collaboration invite in the Instagram app. Accept it and the post shows on your profile too.", "Si vous nous avez donné votre nom Instagram, vous recevrez une invitation à collaborer dans l’application Instagram. Acceptez-la et la publication apparaîtra aussi sur votre profil.")],
        { cta: open(m.url) },
      );
    case "video_fix":
      return mk(
        tr("One change to your welcome video", "Une modification à votre vidéo de bienvenue"),
        tr("We watched it and have something to ask.", "Nous l’avons regardée et avons une demande."),
        [tr("Thank you for your video. Before we post it, could you change this?", "Merci pour votre vidéo. Avant de la publier, pourriez-vous changer ceci ?"), m.note, tr("Send us the new version from the same page.", "Envoyez-nous la nouvelle version depuis la même page.")],
        { cta: { label: tr("Send a new video", "Envoyer une nouvelle vidéo"), url: m.url }, note: tr("Something unclear? Reply to this e-mail.", "Quelque chose n’est pas clair ? Répondez à ce courriel.") },
      );
    case "demo_asked":
      return mk(
        tr(`${m.learner} booked a demo with you`, `${m.learner} a réservé une démo avec vous`),
        m.when,
        [tr("It’s a free 15-minute call at one of your open times. Confirm it with a Google Meet link, so they know you’ll be there. We remind them before it starts.", "C’est un appel gratuit de 15 minutes, à l’une de vos heures libres. Confirmez-le avec un lien Google Meet pour que la personne sache que vous serez là. Nous la prévenons avant le début.")],
        { rows: [[tr("Your time", "Votre heure"), m.when]], cta: { label: tr("Confirm the demo", "Confirmer la démo"), url: m.url }, note: tr("Can’t make it? Open it and tap “I can’t make it”, so they can choose another time.", "Vous ne pouvez pas ? Ouvrez-la et touchez « Je ne peux pas » pour que la personne choisisse une autre heure.") },
      );
    case "demo_confirm":
      return mk(
        tr(`Please confirm your demo with ${m.learner}`, `Merci de confirmer votre démo avec ${m.learner}`),
        m.when,
        [tr("They are still waiting for your answer. A demo that isn’t confirmed one hour before it starts is cancelled.", "La personne attend toujours votre réponse. Une démo qui n’est pas confirmée une heure avant le début est annulée.")],
        { rows: [[tr("Your time", "Votre heure"), m.when]], cta: { label: tr("Confirm the demo", "Confirmer la démo"), url: m.url } },
      );
    case "demo_soon":
      return mk(
        tr(`Your demo with ${m.learner} starts within the hour`, `Votre démo avec ${m.learner} commence dans moins d’une heure`),
        m.when,
        [tr("The Google Meet link is in your conversation. We reminded the learner too.", "Le lien Google Meet est dans votre conversation. Nous avons aussi prévenu la personne."), tr("If they don’t come, wait ten minutes, then tap “Didn’t show up” on your dashboard. We do the rest.", "Si la personne ne vient pas, attendez dix minutes, puis touchez « Absent » dans votre tableau de bord. Nous faisons le reste.")],
        { rows: [[tr("Your time", "Votre heure"), m.when]], cta: { label: tr("Open the demo", "Ouvrir la démo"), url: m.url } },
      );
    case "demo_tell":
      return mk(
        tr(`Did ${m.learner} come to your demo?`, `Votre démo avec ${m.learner} a-t-elle eu lieu ?`),
        tr("One tap on your dashboard.", "Un seul geste dans votre tableau de bord."),
        [tr("Tell us with one tap: “They came” or “Didn’t show up”. If they didn’t come, we e-mail them for you and our team sees it.", "Dites-le-nous d’un geste : « Venu » ou « Absent ». Si la personne n’est pas venue, nous lui écrivons pour vous et notre équipe le voit.")],
        { rows: [[tr("Demo", "Démo"), m.when]], cta: { label: tr("Answer", "Répondre"), url: m.url } },
      );
    case "team":
      return {
        subject: `${m.who}: ${m.title}`, preheader: m.note ? cut(m.note, 100) : m.changes.map((c) => FIELD[c.field].en).join(", ") || m.title, heading: `${m.who}: ${m.title}`,
        paras: [...(m.note ? [m.note] : []), ...m.changes.flatMap((c) => [`${FIELD[c.field].en}. Before: ${cut(c.from)}`, `${FIELD[c.field].en}. Now: ${cut(c.to)}`])],
        cta: { label: "Open in the admin panel", url: m.url }, footer: "Sent to the Parlé 7 team.",
      };
  }
}
