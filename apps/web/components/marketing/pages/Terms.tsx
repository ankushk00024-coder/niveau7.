"use client";

import { Mail, ScrollText } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";
import { useI18n, type Bi } from "@/lib/i18n";

/** Terms of use. Billing rules must match the Stripe setup in docs/billing.md (Premium $29 / Pro $59 CAD a month, 7-day grace, refunds). */
const UPDATED = "2026-12-29";

const SUMMARY: Bi[] = [
  { en: "Parlé 7 helps you practise for TEF Canada and TCF Canada. Our scores are practice estimates, not official results.", fr: "Parlé 7 vous aide à vous entraîner au TEF Canada et au TCF Canada. Nos scores sont des estimations d’entraînement, pas des résultats officiels." },
  { en: "Writing, listening, vocabulary and the score tools are free, and every other feature can be tried for 5 minutes a day. Premium is $29 CAD a month and Pro $59 CAD a month; both renew automatically and can be cancelled at any time.", fr: "L’écrit, l’écoute, le vocabulaire et les outils de score sont gratuits, et les autres fonctions s’essaient 5 minutes par jour. Premium coûte 29 $ CA par mois et Pro 59 $ CA par mois ; les deux se renouvellent automatiquement et s’annulent à tout moment." },
  { en: "You own what you write and say. Be respectful and never share real exam questions.", fr: "Vous restez propriétaire de ce que vous écrivez et dites. Soyez respectueux et ne partagez jamais de vraies questions d’examen." },
  { en: "We are not immigration advisers. For your immigration case, talk to a licensed consultant or a lawyer.", fr: "Nous ne sommes pas conseillers en immigration. Pour votre dossier, parlez à un consultant réglementé ou à un avocat." },
];

const S: LegalSection[] = [
  {
    h: { en: "Agreeing to these terms", fr: "Acceptation des conditions" },
    p: [
      {
        en: "These terms are an agreement between you and Parlé 7 (“Parlé 7”, “we”, “us”) for the use of www.parle7.com and the Parlé 7 app (the “Service”). By creating an account or using the Service, you agree to these terms and to our Privacy policy. If you do not agree, please do not use the Service.",
        fr: "Ces conditions sont une entente entre vous et Parlé 7 (« Parlé 7 », « nous ») pour l’utilisation de www.parle7.com et de l’application Parlé 7 (le « Service »). En créant un compte ou en utilisant le Service, vous acceptez ces conditions et notre Politique de confidentialité. Si vous n’êtes pas d’accord, n’utilisez pas le Service.",
      },
    ],
  },
  {
    h: { en: "Who can use Parlé 7", fr: "Qui peut utiliser Parlé 7" },
    p: [{ en: "You must be 18 or over and able to enter into a contract. You may have one personal account. Accounts given to you by a consultant or school are personal and can’t be shared.", fr: "Vous devez avoir 18 ans ou plus et pouvoir conclure un contrat. Vous pouvez avoir un seul compte personnel. Les comptes fournis par un consultant ou une école sont personnels et ne peuvent pas être partagés." }],
  },
  {
    h: { en: "What Parlé 7 is — and isn’t", fr: "Ce qu’est Parlé 7 — et ce qu’il n’est pas" },
    p: [
      {
        en: "Parlé 7 is a practice and coaching service for the TEF Canada and TCF Canada exams: a level check, practice in the four skills, an AI examiner for speaking, feedback on writing, practice exams, a study plan and progress tracking.",
        fr: "Parlé 7 est un service d’entraînement et d’accompagnement pour le TEF Canada et le TCF Canada : test de niveau, pratique des quatre compétences, examinateur IA pour l’oral, corrections de l’écrit, examens blancs, plan d’étude et suivi des progrès.",
      },
      {
        en: "We are independent. We are not affiliated with, endorsed by or connected to the Chambre de commerce et d’industrie de Paris Île-de-France (which runs the TEF), France Éducation international (which runs the TCF) or Immigration, Refugees and Citizenship Canada (IRCC). TEF and TCF are trademarks of their owners. Our practice questions are written by us; they are not real exam questions.",
        fr: "Nous sommes indépendants. Nous ne sommes ni affiliés, ni approuvés, ni liés à la Chambre de commerce et d’industrie de Paris Île-de-France (qui organise le TEF), à France Éducation international (qui organise le TCF) ou à Immigration, Réfugiés et Citoyenneté Canada (IRCC). TEF et TCF sont des marques de leurs propriétaires. Nos questions sont rédigées par nous ; ce ne sont pas de vraies questions d’examen.",
      },
    ],
  },
  {
    h: { en: "AI feedback and scores", fr: "Corrections et scores par IA" },
    p: [
      {
        en: "Much of the feedback in Parlé 7 is produced by artificial intelligence. It can make mistakes. Scores, levels (NCLC/CEFR) and “readiness” are estimates to guide your practice, not official results and not a promise of the score you will get in the real exam. Use them together with your own judgement, and contact us if a result looks wrong.",
        fr: "Une grande partie des corrections de Parlé 7 est produite par intelligence artificielle. Elle peut se tromper. Les scores, niveaux (NCLC/CECR) et la « préparation » sont des estimations pour guider votre pratique, pas des résultats officiels ni une promesse du score obtenu à l’examen. Utilisez-les avec votre propre jugement et écrivez-nous si un résultat semble faux.",
      },
    ],
  },
  {
    h: { en: "Not immigration advice", fr: "Pas un conseil en immigration" },
    p: [{ en: "The CRS calculator, draw information and other tools are general information only. Immigration rules and draws change often. For advice on your own situation, speak with a regulated Canadian immigration consultant (RCIC) or a lawyer.", fr: "Le calculateur SCG, les informations sur les tirages et les autres outils sont de l’information générale. Les règles et les tirages changent souvent. Pour un conseil sur votre situation, consultez un consultant réglementé en immigration canadienne (CRIC) ou un avocat." }],
  },
  {
    h: { en: "Your account", fr: "Votre compte" },
    p: [{ en: "You can sign in with Google or with a code sent to your email. Keep access to your email and Google account secure, and tell us at hello@parle7.com if you think someone else has used your account. You are responsible for what happens in your account, unless it was caused by our mistake.", fr: "Vous pouvez vous connecter avec Google ou avec un code envoyé par courriel. Protégez l’accès à votre courriel et à votre compte Google, et prévenez-nous à hello@parle7.com si vous pensez que quelqu’un a utilisé votre compte. Vous êtes responsable de ce qui se passe dans votre compte, sauf si cela résulte de notre erreur." }],
  },
  {
    h: { en: "Your devices, the home-screen app and reminders", fr: "Vos appareils, l’app sur l’écran d’accueil et les rappels" },
    p: [
      {
        en: "Parlé 7 is a web app: you can use it in your browser or add it to your phone’s home screen or your computer’s Dock. Adding it is optional, free and can be undone at any time by removing the icon. To guide you, Parlé 7 detects which kind of device and browser you are using and shows the steps for it; these steps depend on Apple, Google, Samsung and other browser makers, who can change their menus at any time, so the guide may sometimes differ slightly from your screen. We record basic information about the devices you use (described in our Privacy policy), and may send you one reminder about adding the app. You can turn off e-mail reminders in your profile and notifications in your device’s settings at any time. Free features stay free; to keep them free for everyone, very long stretches of free practice may pause for up to 30 minutes, after which you can continue.",
        fr: "Parlé 7 est une application web : vous pouvez l’utiliser dans votre navigateur ou l’ajouter à l’écran d’accueil de votre téléphone ou au Dock de votre ordinateur. Cet ajout est facultatif, gratuit et réversible à tout moment en retirant l’icône. Pour vous guider, Parlé 7 détecte le type d’appareil et de navigateur que vous utilisez et affiche les étapes correspondantes ; ces étapes dépendent d’Apple, de Google, de Samsung et d’autres éditeurs de navigateurs, qui peuvent modifier leurs menus à tout moment, de sorte que le guide peut parfois différer légèrement de votre écran. Nous enregistrons des renseignements de base sur les appareils que vous utilisez (décrits dans notre Politique de confidentialité) et pouvons vous envoyer un seul rappel au sujet de l’ajout de l’app. Vous pouvez désactiver les rappels par courriel dans votre profil et les notifications dans les réglages de votre appareil à tout moment. Les fonctions gratuites restent gratuites ; pour qu’elles le restent pour tous, de très longues séries de pratique gratuite peuvent faire une pause d’au plus 30 minutes, après quoi vous pouvez continuer.",
      },
    ],
  },
  {
    h: { en: "Free features, Premium, Pro and daily free use", fr: "Fonctions gratuites, Premium, Pro et utilisation gratuite quotidienne" },
    p: [
      {
        en: "Writing practice, listening practice, vocabulary, the first 4 lessons of French from zero and the score tools are free; the other French from zero lessons and its final test are part of Premium and Pro. Every other feature — including speaking with the AI examiner, pronunciation, reading practice, the level test and squads — can be tried for free for 5 minutes a day (the 5 minutes start when you open the feature; they reset at midnight in your time zone). Premium opens all of these without limits, with unlimited English translations. Pro includes everything in Premium plus full mock tests generated for your level, PDF question packs and early access to new features; these Pro features are not part of the free plan or Premium. Free users get 5 English translations in total.",
        fr: "L’écrit, l’écoute, le vocabulaire, les 4 premières leçons du français depuis zéro et les outils de score sont gratuits ; les autres leçons de ce cours et son test final font partie de Premium et de Pro. Toutes les autres fonctions — dont l’oral avec l’examinateur IA, la prononciation, la lecture, le test de niveau et les escouades — s’essaient gratuitement 5 minutes par jour (les 5 minutes commencent à l’ouverture ; remise à zéro à minuit dans votre fuseau horaire). Premium les ouvre sans limite, avec des traductions illimitées en anglais. Pro comprend tout Premium, plus les examens blancs complets générés pour votre niveau, les recueils de questions PDF et l’accès en avant-première aux nouveautés ; ces fonctions Pro ne font partie ni du forfait gratuit ni de Premium. Les utilisateurs gratuits disposent de 5 traductions en anglais au total.",
      },
    ],
  },
  {
    h: { en: "Price, renewal and cancellation", fr: "Prix, renouvellement et annulation" },
    p: [
      {
        en: "Premium costs $29 CAD a month, $69 CAD for 3 months or $99 CAD for a year. Pro costs $59 CAD a month, $177 CAD for 3 months or $708 CAD for a year. No sales tax is added today; if that changes, we will tell you at least 30 days before. Each plan is a subscription that renews automatically at the end of the period you paid for (a month, 3 months or a year), at the plan’s regular price, and is charged to the card or wallet you chose at checkout, until you cancel. You can move between Premium and Pro at any time: moving up to Pro charges the difference for the rest of the current period straight away; moving down to Premium credits the unused part of Pro to your next invoice.",
        fr: "Premium coûte 29 $ CA par mois, 69 $ CA pour 3 mois ou 99 $ CA pour un an. Pro coûte 59 $ CA par mois, 177 $ CA pour 3 mois ou 708 $ CA pour un an. Aucune taxe de vente n’est ajoutée aujourd’hui ; si cela change, nous vous préviendrons au moins 30 jours avant. Chaque forfait est un abonnement renouvelé automatiquement à la fin de la période payée (un mois, 3 mois ou un an), au prix habituel du forfait, et prélevé sur la carte ou le portefeuille choisi au paiement, jusqu’à l’annulation. Vous pouvez passer de Premium à Pro et inversement à tout moment : passer à Pro facture tout de suite la différence pour le reste de la période en cours ; revenir à Premium crédite la partie inutilisée de Pro sur votre prochaine facture.",
      },
      {
        en: "You can cancel at any time from Plan and billing in your profile. You keep Premium until the end of the period you already paid for and you won’t be charged again. We email you a confirmation.",
        fr: "Vous pouvez annuler à tout moment depuis Forfait et paiement dans votre profil. Vous gardez Premium jusqu’à la fin de la période déjà payée et ne serez plus prélevé. Nous vous envoyons une confirmation par courriel.",
      },
      {
        en: "If a renewal payment fails, our payment processor retries it automatically for up to about two weeks and you keep access for 7 days while you update your card. After that, Premium pauses until a payment succeeds.",
        fr: "Si un paiement de renouvellement échoue, notre processeur le retente automatiquement pendant environ deux semaines et vous gardez l’accès 7 jours, le temps de mettre votre carte à jour. Ensuite, Premium est suspendu jusqu’à ce qu’un paiement réussisse.",
      },
      {
        en: "Prices may change. We will tell you at least 30 days before a new price applies to your subscription, and you can cancel before it does. Payments are processed by Stripe; we never see or store your full card number.",
        fr: "Les prix peuvent changer. Nous vous préviendrons au moins 30 jours avant qu’un nouveau prix s’applique à votre abonnement, et vous pourrez annuler avant. Les paiements sont traités par Stripe ; nous ne voyons ni ne conservons jamais votre numéro de carte complet.",
      },
    ],
  },
  {
    h: { en: "Refunds", fr: "Remboursements" },
    p: [
      {
        en: "If you were charged by mistake or something went wrong with a payment, contact us at hello@parle7.com and we will put it right, including a refund where appropriate. A full refund ends the Premium period it paid for; a partial refund does not. Nothing in these terms limits refund or cancellation rights you have under consumer protection law where you live, including Quebec’s Consumer Protection Act.",
        fr: "Si vous avez été débité par erreur ou si un paiement a posé problème, écrivez-nous à hello@parle7.com et nous corrigerons la situation, y compris par un remboursement s’il y a lieu. Un remboursement complet met fin à la période Premium payée ; un remboursement partiel non. Rien dans ces conditions ne limite vos droits de remboursement ou d’annulation prévus par la loi sur la protection du consommateur de votre lieu de résidence, y compris la Loi sur la protection du consommateur du Québec.",
      },
    ],
  },
  {
    h: { en: "Using Parlé 7 fairly", fr: "Utiliser Parlé 7 de façon loyale" },
    p: [{ en: "When you use Parlé 7, you agree not to:", fr: "En utilisant Parlé 7, vous vous engagez à ne pas :" }],
    items: [
      { en: "share, ask for or post real exam questions or answers from the TEF or TCF (in squads, duels, Exam topics or anywhere else);", fr: "partager, demander ou publier de vraies questions ou réponses du TEF ou du TCF (escouades, duels, sujets d’examen ou ailleurs) ;" },
      { en: "harass, threaten or insult others, or post hateful, sexual or illegal content;", fr: "harceler, menacer ou insulter quelqu’un, ni publier de contenu haineux, sexuel ou illégal ;" },
      { en: "share your account, resell access or create accounts to get extra free tries;", fr: "partager votre compte, revendre l’accès ou créer des comptes pour obtenir des essais gratuits supplémentaires ;" },
      { en: "copy our questions, texts, recordings or feedback in bulk, or use automated tools (bots, scrapers) on the Service;", fr: "copier en masse nos questions, textes, enregistrements ou corrections, ni utiliser d’outils automatisés (robots, aspirateurs) sur le Service ;" },
      { en: "try to break, overload or get around the security or limits of the Service, or reverse-engineer it;", fr: "tenter de contourner, de surcharger ou de percer la sécurité ou les limites du Service, ni en faire l’ingénierie inverse ;" },
      { en: "use the Service to break any law or anyone else’s rights.", fr: "utiliser le Service pour enfreindre une loi ou les droits d’autrui." },
    ],
    after: [{ en: "We may remove content that breaks these rules. Squads and duels are moderated.", fr: "Nous pouvons retirer un contenu qui enfreint ces règles. Les escouades et les duels sont modérés." }],
  },
  {
    h: { en: "Instructors on Parlé 7", fr: "Les professeurs sur Parlé 7" },
    p: [
      {
        en: "Parlé 7 lets you find independent French instructors who have been reviewed by our team, chat with them, meet them in live sessions on Google Meet and receive their notes. Instructors are not Parlé 7 employees; each one is responsible for their own teaching, and we cannot promise any exam score or immigration result.",
        fr: "Parlé 7 vous permet de trouver des professeurs de français indépendants, examinés par notre équipe, de discuter avec eux, de les rencontrer en séance sur Google Meet et de recevoir leurs notes. Les professeurs ne sont pas des employés de Parlé 7 ; chacun est responsable de son enseignement, et nous ne pouvons promettre aucun score d’examen ni résultat d’immigration.",
      },
      {
        en: "Everything stays on Parlé 7: learners and instructors agree to keep conversations, scheduling, shared materials and any payments on Parlé 7, and not to move them to phone, e-mail, other apps or outside payments. Contact details shared in a chat are hidden automatically, and our team reviews attempts to take learners or payments elsewhere. This protects both sides: we can only help with what happened on Parlé 7. An instructor who takes learners or payments off Parlé 7 may lose their listing; a learner who does so may lose access to instructors.",
        fr: "Tout reste sur Parlé 7 : apprenants et professeurs s’engagent à garder sur Parlé 7 les discussions, la planification, les documents partagés et tout paiement, et à ne pas les déplacer vers le téléphone, le courriel, d’autres applis ou des paiements externes. Les coordonnées partagées dans une discussion sont masquées automatiquement, et notre équipe examine les tentatives d’emmener des apprenants ou des paiements ailleurs. Cela protège les deux parties : nous ne pouvons aider que pour ce qui s’est passé sur Parlé 7. Un professeur qui emmène des apprenants ou des paiements hors de Parlé 7 peut perdre son profil ; un apprenant qui le fait peut perdre l’accès aux professeurs.",
      },
      {
        en: "Paying an instructor: when paid services are open, you pay Parlé 7 the price shown, in Canadian dollars, and we hold it until each session is done. Cancel a session at least 24 hours before it starts and it goes back to your service, or is refunded; if you cancel later, the instructor kept that time free and is paid. If the instructor cancels or doesn’t come, you pay nothing for that session. You can stop a service at any time and get back the sessions you haven’t used. A full course sold by the month works the same way with months: the course starts with its first session, you can have all your money back until 24 hours before it, and if you stop later you get back every month that hasn’t started. Tell us within 48 hours if a session or a month went wrong: the money stays on hold while we look into it. These rules never take away rights the law gives you.",
        fr: "Payer un professeur : quand les services payants sont ouverts, vous payez à Parlé 7 le prix affiché, en dollars canadiens, et nous gardons l’argent jusqu’à ce que chaque séance ait eu lieu. Annulez une séance au moins 24 heures avant son début et elle revient dans votre service, ou est remboursée ; plus tard, le professeur a gardé ce temps pour vous et il est payé. Si le professeur annule ou ne vient pas, cette séance ne vous coûte rien. Vous pouvez arrêter un service à tout moment et récupérer les séances non utilisées. Un cours complet vendu au mois suit la même règle avec les mois : il commence avec sa première séance, vous récupérez tout jusqu’à 24 heures avant celle-ci, et si vous arrêtez plus tard, vous récupérez chaque mois non commencé. Dites-nous dans les 48 heures si une séance ou un mois s’est mal passé : l’argent reste bloqué pendant que nous vérifions. Ces règles ne retirent aucun droit que la loi vous accorde.",
      },
      {
        en: "Some reviews on a profile are marked “Shared by the instructor”: the instructor added them and confirmed their students agreed. They don’t count in the stars, which come only from learners who had a session on Parlé 7.",
        fr: "Certains avis d’un profil portent la mention « Partagé par le professeur » : il les a ajoutés et a confirmé l’accord de ses élèves. Ils ne comptent pas dans les étoiles, qui viennent seulement d’apprenants ayant eu une séance sur Parlé 7.",
      },
      {
        en: "Reviews can only be left by learners who had a live session, must be honest, and may be hidden if they break these terms. Applying to teach is free and does not create a listing; instructors see and accept the listing terms, including any fees, before their profile goes live.",
        fr: "Seuls les apprenants ayant eu une séance peuvent laisser un avis ; il doit être honnête et peut être masqué s’il enfreint ces conditions. Postuler pour enseigner est gratuit et ne crée pas de profil ; les professeurs voient et acceptent les conditions, y compris les éventuels frais, avant toute mise en ligne.",
      },
    ],
  },
  {
    h: { en: "Your content", fr: "Votre contenu" },
    p: [
      {
        en: "You own what you write, say and upload in Parlé 7. You give us permission to store, process and display it only as needed to provide the Service to you — for example to score it, show it back to you, and share the parts you choose with your squad or consultant. If you turn on “Help improve scoring”, you also let us use anonymised samples to improve our scoring; you can turn this off at any time. Please make sure you have the right to anything you upload.",
        fr: "Vous restez propriétaire de ce que vous écrivez, dites et téléversez dans Parlé 7. Vous nous permettez de le conserver, de le traiter et de l’afficher seulement pour vous fournir le Service — par exemple pour le noter, vous le montrer et partager les parties choisies avec votre escouade ou votre consultant. Si vous activez « Aider à améliorer la notation », vous nous permettez aussi d’utiliser des échantillons anonymisés pour améliorer la notation ; vous pouvez le désactiver à tout moment. Assurez-vous d’avoir le droit de téléverser ce que vous téléversez.",
      },
    ],
  },
  {
    h: { en: "Our content", fr: "Notre contenu" },
    p: [{ en: "The Parlé 7 name, logo, app, practice questions, texts, recordings and feedback are owned by Parlé 7 or our licensors and are protected by law. We give you a personal, non-transferable right to use them for your own exam preparation while your account is open. Please don’t copy, sell or publish them.", fr: "Le nom Parlé 7, le logo, l’application, les questions, textes, enregistrements et corrections appartiennent à Parlé 7 ou à ses concédants et sont protégés par la loi. Nous vous accordons un droit personnel et non transférable de les utiliser pour votre propre préparation tant que votre compte est ouvert. Ne les copiez, ne les vendez et ne les publiez pas." }],
  },
  {
    h: { en: "Other services we rely on", fr: "Services tiers que nous utilisons" },
    p: [{ en: "Parlé 7 uses services from other companies, such as Google sign-in, Stripe for payments and AI and speech providers. Their own terms apply to how you use them, and the Service may be affected if they are unavailable. The list of providers is in our Privacy policy.", fr: "Parlé 7 utilise des services d’autres entreprises, comme la connexion Google, Stripe pour les paiements et des fournisseurs d’IA et de reconnaissance vocale. Leurs propres conditions s’appliquent, et le Service peut être touché s’ils sont indisponibles. La liste des fournisseurs figure dans notre Politique de confidentialité." }],
  },
  {
    h: { en: "Changes and availability", fr: "Modifications et disponibilité" },
    p: [{ en: "We keep improving Parlé 7, so features may change, be added or be removed. We try to keep the Service available at all times but can’t promise it will never be interrupted, for example during maintenance. If we remove a major Premium feature, we will tell you in advance and you can cancel.", fr: "Nous améliorons Parlé 7 en continu ; des fonctions peuvent changer, être ajoutées ou retirées. Nous faisons tout pour que le Service reste disponible, sans pouvoir garantir l’absence d’interruption, par exemple pendant la maintenance. Si nous retirons une fonction Premium importante, nous vous préviendrons et vous pourrez annuler." }],
  },
  {
    h: { en: "Suspending or closing an account", fr: "Suspension ou fermeture d’un compte" },
    p: [
      {
        en: "You can stop using Parlé 7 and delete your account at any time from your profile. If you have Premium, cancel it first in Plan and billing so you are not charged again.",
        fr: "Vous pouvez cesser d’utiliser Parlé 7 et supprimer votre compte à tout moment depuis votre profil. Si vous avez Premium, annulez-le d’abord dans Forfait et paiement pour ne plus être prélevé.",
      },
      {
        en: "We may suspend or close an account that seriously or repeatedly breaks these terms, puts others at risk or is used for fraud. When we do, we tell you why in the app unless the law prevents us. If we close your account without a fault on your part, we will refund the unused part of your Premium period.",
        fr: "Nous pouvons suspendre ou fermer un compte qui enfreint gravement ou à répétition ces conditions, met d’autres personnes en danger ou sert à la fraude. Nous vous en indiquons la raison dans l’appli, sauf si la loi nous en empêche. Si nous fermons votre compte sans faute de votre part, nous remboursons la partie inutilisée de votre période Premium.",
      },
    ],
  },
  {
    h: { en: "Our responsibility", fr: "Notre responsabilité" },
    p: [
      {
        en: "We work hard on accuracy and publish how accurate we are, but the Service is provided as it is, and we cannot guarantee any exam result, immigration outcome or that the Service will be error-free.",
        fr: "Nous travaillons fort sur la précision et publions nos résultats, mais le Service est fourni tel quel, et nous ne pouvons garantir aucun résultat d’examen, aucune issue d’immigration, ni l’absence d’erreurs.",
      },
      {
        en: "To the extent the law allows, Parlé 7 is not responsible for indirect losses (such as lost opportunities), and our total responsibility to you for any claim is limited to the amount you paid us in the 12 months before the claim, or $50 CAD if you paid nothing.",
        fr: "Dans la mesure permise par la loi, Parlé 7 n’est pas responsable des pertes indirectes (comme une occasion perdue), et notre responsabilité totale envers vous pour toute réclamation est limitée au montant payé au cours des 12 mois précédant la réclamation, ou à 50 $ CA si vous n’avez rien payé.",
      },
      {
        en: "Nothing in these terms limits rights you have as a consumer that cannot be limited by contract, including under Quebec’s Consumer Protection Act and the consumer laws of your province or country.",
        fr: "Rien dans ces conditions ne limite les droits que vous avez en tant que consommateur et qui ne peuvent être limités par contrat, notamment en vertu de la Loi sur la protection du consommateur du Québec et des lois sur la consommation de votre province ou de votre pays.",
      },
    ],
  },
  {
    h: { en: "Disagreements and applicable law", fr: "Différends et droit applicable" },
    p: [{ en: "If something goes wrong, please write to us first at hello@parle7.com; most problems can be fixed quickly. These terms are governed by the laws of Canada and of the province or territory where you live. If you live outside Canada, you also keep the protection of the mandatory consumer laws of your country. You can bring a claim before the courts where you live.", fr: "En cas de problème, écrivez-nous d’abord à hello@parle7.com ; la plupart des problèmes se règlent vite. Ces conditions sont régies par les lois du Canada et de la province ou du territoire où vous vivez. Si vous vivez hors du Canada, vous gardez la protection des lois impératives sur la consommation de votre pays. Vous pouvez saisir les tribunaux de votre lieu de résidence." }],
  },
  {
    h: { en: "Changes to these terms", fr: "Modifications des conditions" },
    p: [{ en: "We may update these terms as Parlé 7 grows. We will change the date at the top and, for changes that matter to you, tell you by email or in the app at least 30 days before they apply. If you don’t agree with a change, you can cancel and delete your account before it takes effect.", fr: "Nous pouvons mettre à jour ces conditions à mesure que Parlé 7 grandit. Nous changerons la date en haut et, pour les changements importants, vous préviendrons par courriel ou dans l’appli au moins 30 jours avant. Si vous n’êtes pas d’accord, vous pouvez annuler et supprimer votre compte avant leur entrée en vigueur." }],
  },
  {
    h: { en: "Contact", fr: "Contact" },
    p: [{ en: "Questions about these terms: hello@parle7.com.", fr: "Questions sur ces conditions : hello@parle7.com." }],
  },
];

export default function TermsPage() {
  const { t } = useI18n();
  return (
    <LegalPage
      icon={<ScrollText size={24} />}
      kicker={{ en: "Terms of use", fr: "Conditions d’utilisation" }}
      title={{ en: "Plain-language terms.", fr: "Des conditions en langage clair." }}
      updated={UPDATED}
      summary={SUMMARY}
      sections={S}
      aside={
        <div className="rounded-[22px] bg-ink-900 p-5 text-white">
          <Mail size={18} className="text-aqua" />
          <div className="mt-2 font-semibold">{t({ en: "Questions about these terms", fr: "Questions sur ces conditions" })}</div>
          <p className="mt-1 text-[13px] text-white/75">
            <a href="mailto:hello@parle7.com?subject=Terms" className="font-semibold text-white underline underline-offset-4">
              hello@parle7.com
            </a>
          </p>
        </div>
      }
    />
  );
}
