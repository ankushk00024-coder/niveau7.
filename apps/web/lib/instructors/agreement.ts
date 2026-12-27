/**
 * The instructor agreement, in plain words (EN/FR). A teacher signs it (tick + full name) before their profile can be published;
 * we keep the version and the moment. Changing anything that matters = a new AGREEMENT_VERSION, and everyone signs again.
 * The numbers come from money.ts, so the text and what the site does can't drift apart (tested).
 */
import { AUTO_RELEASE_HOURS, DEFAULT_COMMISSION_PCT, FOUNDING_TEACHERS, FREE_CANCEL_HOURS, HOSTING_CENTS, HOSTING_GRACE_DAYS, HOSTING_REMIND_DAYS, PAYOUT_DAYS, PAYOUT_WAIT_DAYS } from "./money";

export const AGREEMENT_VERSION = "2026-12-27";
export const STAY_MONTHS = 12;
export const NOTICE_DAYS = 14;

export interface AgreementSection {
  title: string;
  body: string[];
}
const fee = HOSTING_CENTS / 100;
const [d1, d2] = PAYOUT_DAYS;
const pct = DEFAULT_COMMISSION_PCT;

const EN: AgreementSection[] = [
  {
    title: "What this agreement is",
    body: [
      "This is an agreement between you, the instructor, and Parlé 7. It covers your profile, the services you sell through Parlé 7 and how you are paid.",
      "You teach as an independent professional. You are not an employee, agent or partner of Parlé 7. You choose your prices, your hours and how you teach, and you look after your own taxes, registrations and insurance.",
      "You are free to teach anywhere else.",
    ],
  },
  {
    title: "Commission",
    body: [
      `Parlé 7 keeps ${pct}% of the price of each service sold through Parlé 7. You receive the other ${100 - pct}%. On a $500 service, Parlé 7 keeps $${5 * pct} and you receive $${500 - 5 * pct}.`,
      "Parlé 7 pays the card processing fees out of its own part. A refunded sale has no commission.",
    ],
  },
  {
    title: "Hosting fee",
    body: [
      `Your first month is free, starting the day your profile is published. After that, hosting costs CAD $${fee} a month. We e-mail you at least ${HOSTING_REMIND_DAYS} days before your first charge.`,
      `If a month isn’t paid within ${HOSTING_GRACE_DAYS} days after it is due, your profile is hidden until it is paid. Nothing is deleted, and you still finish the sessions learners have already paid for.`,
      `The first ${FOUNDING_TEACHERS} instructors to publish a profile never pay the hosting fee for as long as they stay on Parlé 7. The commission still applies to them.`,
    ],
  },
  {
    title: "Your prices",
    body: [
      "The price you show on Parlé 7 can’t be higher than the price you ask for the same service elsewhere. It can be lower.",
      "If we find a higher price here, we write to you first. If it isn’t corrected, we can hide that service until it is.",
    ],
  },
  {
    title: "How you are paid",
    body: [
      "Learners pay Parlé 7 for your service. We hold the money until the session has taken place, then we pay you ourselves with the payment details you give us.",
      `A session counts as done when the learner confirms it, or ${AUTO_RELEASE_HOURS} hours after it ended if they report nothing.`,
      `We pay on the ${d1}st and the ${d2}th of each month, for sessions that ended at least ${PAYOUT_WAIT_DAYS} days before. If you sell several sessions at one price, you are paid for each session once you have given it.`,
      "Your dashboard always shows every sale, our commission and what we owe you.",
    ],
  },
  {
    title: "Cancellations and refunds",
    body: [
      `A learner who cancels ${FREE_CANCEL_HOURS} hours or more before a session gets all their money back. Later than that, the session is paid to you.`,
      "If you cancel or don’t come, the learner gets all their money back and you are not paid for that session. Sessions that were paid for and never given are always refunded.",
      "If a learner reports a problem, we hold the money, listen to both of you, then decide. If a payment is refunded after we paid you, or the learner’s bank takes it back, we can deduct that amount from your next payout.",
    ],
  },
  {
    title: "Learners you meet here stay here",
    body: [
      `With learners you meet on Parlé 7, all messages, sessions and payments stay on Parlé 7. This applies while you are here and for ${STAY_MONTHS} months after your last session with that learner.`,
      "Don’t share or ask for phone numbers, e-mail addresses, social media, or links to pay or talk elsewhere, on your profile or in messages. Our system hides them and tells our team.",
      "This doesn’t apply to learners you already taught before they found you on Parlé 7.",
    ],
  },
  {
    title: "Being honest with learners",
    body: [
      "Your name, photo, experience, qualifications and results must be real and yours. We can ask for proof at any time.",
      "Reviews and results from your students need the agreement of those students. They are shown as “Shared by the instructor”. Star ratings come only from learners who had a paid session with you on Parlé 7.",
      "Never promise an exam score, a level by a certain date, a visa or permanent residence. You are not an official TEF or TCF examiner on Parlé 7, and nothing you teach is official immigration advice.",
    ],
  },
  {
    title: "How we treat learners",
    body: [
      "Come on time, be respectful and give the sessions you sold. No harassment, discrimination or pressure of any kind.",
      "Use what you learn about a learner only to teach them. Don’t record a session unless the learner agrees, and don’t share or keep their information for anything else.",
      "Learners on Parlé 7 are adults.",
    ],
  },
  {
    title: "Your content",
    body: [
      "Your lessons, photos and texts stay yours. You allow Parlé 7 to show your profile on the site and in our own promotion while your profile is published.",
      "Only add photos, texts and materials you have the right to use. Never share real exam questions.",
    ],
  },
  {
    title: "Pausing and leaving",
    body: [
      `You can hide your profile whenever you like. Either of us can end this agreement with ${NOTICE_DAYS} days’ notice by e-mail. Before you leave, you finish the sessions learners have paid for, or we refund them.`,
      "We can pause a profile at once for a serious problem, such as false qualifications, payments outside Parlé 7, or behaviour that puts a learner at risk. We tell you why, and you can answer.",
      "We pay what we owe you for completed sessions on the next payout day, even after you leave.",
    ],
  },
  {
    title: "Changes to this agreement",
    body: [
      "If we change something that matters, such as the commission or the hosting fee, we e-mail you at least 30 days before. You read and sign the new version. If you don’t agree, you can leave, and the old terms apply until then.",
      "Questions: hello@parle7.com",
    ],
  },
];

const FR: AgreementSection[] = [
  {
    title: "Ce qu’est cette entente",
    body: [
      "Ceci est une entente entre vous, le professeur, et Parlé 7. Elle porte sur votre profil, les services que vous vendez sur Parlé 7 et la façon dont vous êtes payé.",
      "Vous enseignez comme professionnel indépendant. Vous n’êtes ni employé, ni agent, ni associé de Parlé 7. Vous choisissez vos prix, vos horaires et votre façon d’enseigner, et vous vous occupez de vos impôts, inscriptions et assurances.",
      "Vous êtes libre d’enseigner ailleurs.",
    ],
  },
  {
    title: "Commission",
    body: [
      `Parlé 7 garde ${pct} % du prix de chaque service vendu sur Parlé 7. Vous recevez les ${100 - pct} % restants. Pour un service à 500 $, Parlé 7 garde ${5 * pct} $ et vous recevez ${500 - 5 * pct} $.`,
      "Parlé 7 paie les frais de carte sur sa propre part. Une vente remboursée ne donne lieu à aucune commission.",
    ],
  },
  {
    title: "Frais d’hébergement",
    body: [
      `Votre premier mois est gratuit, à partir du jour où votre profil est publié. Ensuite, l’hébergement coûte ${fee} $ CA par mois. Nous vous écrivons au moins ${HOSTING_REMIND_DAYS} jours avant le premier paiement.`,
      `Si un mois n’est pas payé dans les ${HOSTING_GRACE_DAYS} jours suivant l’échéance, votre profil est masqué jusqu’au paiement. Rien n’est supprimé, et vous terminez les séances que des apprenants ont déjà payées.`,
      `Les ${FOUNDING_TEACHERS} premiers professeurs à publier un profil ne paient jamais les frais d’hébergement tant qu’ils restent sur Parlé 7. La commission s’applique quand même à eux.`,
    ],
  },
  {
    title: "Vos prix",
    body: [
      "Le prix affiché sur Parlé 7 ne peut pas être plus élevé que celui que vous demandez ailleurs pour le même service. Il peut être plus bas.",
      "Si nous trouvons ici un prix plus élevé, nous vous écrivons d’abord. S’il n’est pas corrigé, nous pouvons masquer ce service en attendant.",
    ],
  },
  {
    title: "Comment vous êtes payé",
    body: [
      "Les apprenants paient votre service à Parlé 7. Nous gardons l’argent jusqu’à ce que la séance ait eu lieu, puis nous vous payons nous-mêmes avec les coordonnées de paiement que vous nous donnez.",
      `Une séance est considérée comme faite quand l’apprenant la confirme, ou ${AUTO_RELEASE_HOURS} heures après la fin s’il ne signale rien.`,
      `Nous payons le ${d1}er et le ${d2} de chaque mois, pour les séances terminées depuis au moins ${PAYOUT_WAIT_DAYS} jours. Si vous vendez plusieurs séances à un seul prix, chaque séance vous est payée une fois donnée.`,
      "Votre tableau de bord montre toujours chaque vente, notre commission et ce que nous vous devons.",
    ],
  },
  {
    title: "Annulations et remboursements",
    body: [
      `Un apprenant qui annule ${FREE_CANCEL_HOURS} heures ou plus avant une séance est remboursé en totalité. Plus tard, la séance vous est payée.`,
      "Si vous annulez ou ne venez pas, l’apprenant est remboursé en totalité et cette séance ne vous est pas payée. Les séances payées et jamais données sont toujours remboursées.",
      "Si un apprenant signale un problème, nous gardons l’argent, nous vous écoutons tous les deux, puis nous décidons. Si un paiement est remboursé après votre versement, ou repris par la banque de l’apprenant, nous pouvons déduire ce montant de votre prochain versement.",
    ],
  },
  {
    title: "Les apprenants rencontrés ici restent ici",
    body: [
      `Avec les apprenants rencontrés sur Parlé 7, tous les messages, séances et paiements restent sur Parlé 7. Cela vaut pendant que vous êtes ici et pendant ${STAY_MONTHS} mois après votre dernière séance avec cet apprenant.`,
      "Ne donnez pas et ne demandez pas de numéros de téléphone, d’adresses courriel, de réseaux sociaux ni de liens pour payer ou discuter ailleurs, ni sur votre profil ni dans les messages. Notre système les masque et prévient notre équipe.",
      "Cela ne concerne pas les apprenants que vous aviez déjà avant qu’ils vous trouvent sur Parlé 7.",
    ],
  },
  {
    title: "Être honnête avec les apprenants",
    body: [
      "Votre nom, votre photo, votre expérience, vos diplômes et vos résultats doivent être réels et les vôtres. Nous pouvons demander des preuves à tout moment.",
      "Les avis et résultats de vos élèves demandent l’accord de ces élèves. Ils sont affichés avec la mention « Partagé par le professeur ». Les étoiles viennent uniquement d’apprenants ayant eu une séance payée avec vous sur Parlé 7.",
      "Ne promettez jamais une note d’examen, un niveau à une date précise, un visa ou la résidence permanente. Vous n’êtes pas examinateur officiel du TEF ou du TCF sur Parlé 7, et rien de ce que vous enseignez n’est un conseil officiel en immigration.",
    ],
  },
  {
    title: "Le respect des apprenants",
    body: [
      "Soyez à l’heure, soyez respectueux et donnez les séances vendues. Aucun harcèlement, aucune discrimination, aucune pression.",
      "Utilisez ce que vous apprenez sur un apprenant uniquement pour lui enseigner. N’enregistrez pas une séance sans son accord, et ne partagez ni ne gardez ses informations pour autre chose.",
      "Les apprenants de Parlé 7 sont des adultes.",
    ],
  },
  {
    title: "Votre contenu",
    body: [
      "Vos cours, photos et textes restent à vous. Vous autorisez Parlé 7 à montrer votre profil sur le site et dans notre propre promotion tant qu’il est publié.",
      "Ajoutez seulement des photos, textes et documents que vous avez le droit d’utiliser. Ne partagez jamais de vraies questions d’examen.",
    ],
  },
  {
    title: "Faire une pause ou partir",
    body: [
      `Vous pouvez masquer votre profil quand vous voulez. Chacun de nous peut mettre fin à cette entente avec un préavis de ${NOTICE_DAYS} jours par courriel. Avant de partir, vous terminez les séances payées, ou nous les remboursons.`,
      "Nous pouvons mettre un profil en pause immédiatement en cas de problème grave : faux diplômes, paiements hors de Parlé 7 ou comportement qui met un apprenant en danger. Nous vous disons pourquoi, et vous pouvez répondre.",
      "Nous vous payons ce que nous vous devons pour les séances données au prochain jour de versement, même après votre départ.",
    ],
  },
  {
    title: "Changements à cette entente",
    body: [
      "Si nous changeons un point important, comme la commission ou les frais d’hébergement, nous vous écrivons au moins 30 jours avant. Vous lisez et signez la nouvelle version. Si vous n’êtes pas d’accord, vous pouvez partir, et les anciennes conditions s’appliquent jusque-là.",
      "Questions : hello@parle7.com",
    ],
  },
];
export const agreement = (fr: boolean) => (fr ? FR : EN);

/** A signature is a first and a last name, not a single letter or an e-mail address. */
export const validSignature = (name: string) => name.trim().length >= 5 && name.trim().length <= 120 && /^\p{L}[\p{L}'’.-]*(\s+\p{L}[\p{L}'’.-]*)+$/u.test(name.trim());
