"use client";

import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";
import { useI18n, type Bi } from "@/lib/i18n";

/**
 * Privacy policy. Every statement here must match what the app really does (see CLAUDE.md decisions log):
 * providers, data kept, retention, staff access. Update this page whenever data handling changes.
 */
const UPDATED = "2026-12-31";

const SUMMARY: Bi[] = [
  { en: "We collect what we need to teach you: your account, your goal, your practice and your scores.", fr: "Nous recueillons ce qu’il faut pour vous faire progresser : votre compte, votre objectif, votre pratique et vos scores." },
  { en: "We never sell your data and we show no ads.", fr: "Nous ne vendons jamais vos données et n’affichons aucune publicité." },
  { en: "Practice recordings stay on your device. Text or audio is sent to an AI provider only to score the task you asked for.", fr: "Les enregistrements d’entraînement restent sur votre appareil. Le texte ou l’audio n’est envoyé à un fournisseur d’IA que pour noter la tâche demandée." },
  { en: "Stripe handles payments; we never see your full card number.", fr: "Stripe traite les paiements ; nous ne voyons jamais votre numéro de carte complet." },
  { en: "You can correct your profile, withdraw consents and delete your account at any time from your profile.", fr: "Vous pouvez corriger votre profil, retirer vos consentements et supprimer votre compte à tout moment depuis votre profil." },
];

const S: LegalSection[] = [
  {
    h: { en: "Who we are and what this covers", fr: "Qui nous sommes et ce que couvre cette politique" },
    p: [
      {
        en: "Parlé 7 (“Parlé 7”, “we”, “us”) is an online app that helps people prepare for the TEF Canada and TCF Canada French exams. This policy explains what personal information we collect when you use our website www.parle7.com and the Parlé 7 app (together, the “Service”), why we collect it, who we share it with, how long we keep it and the choices and rights you have.",
        fr: "Parlé 7 (« Parlé 7 », « nous ») est une application en ligne qui aide à préparer les examens de français TEF Canada et TCF Canada. Cette politique explique quels renseignements personnels nous recueillons lorsque vous utilisez le site www.parle7.com et l’application Parlé 7 (ensemble, le « Service »), pourquoi, avec qui nous les partageons, combien de temps nous les gardons, ainsi que vos choix et vos droits.",
      },
      {
        en: "We follow Canada’s Personal Information Protection and Electronic Documents Act (PIPEDA) and Quebec’s Act respecting the protection of personal information in the private sector (Law 25). If you live elsewhere, the privacy laws of your country may give you additional rights, and we respect them.",
        fr: "Nous respectons la Loi sur la protection des renseignements personnels et les documents électroniques (LPRPDE) et la Loi sur la protection des renseignements personnels dans le secteur privé du Québec (Loi 25). Si vous vivez ailleurs, les lois de votre pays peuvent vous accorder des droits supplémentaires, que nous respectons.",
      },
    ],
  },
  {
    h: { en: "Information you give us", fr: "Les renseignements que vous nous donnez" },
    p: [],
    items: [
      { en: "Account: your email address and, if you sign in with Google, the name and profile picture on your Google account.", fr: "Compte : votre adresse courriel et, si vous vous connectez avec Google, le nom et la photo de votre compte Google." },
      { en: "Profile: your name, first language, birth year, country or province, time zone and app language. We use your first language to explain feedback in it and your birth year to confirm you are 18 or over.", fr: "Profil : votre nom, votre langue maternelle, votre année de naissance, votre pays ou province, votre fuseau horaire et la langue de l’appli. La langue maternelle sert à expliquer les corrections dans votre langue ; l’année de naissance, à confirmer que vous avez 18 ans ou plus." },
      { en: "Your goal: the immigration goal you choose, your exam (TEF or TCF Canada), target level, exam month, study hours per week and when you like to practise.", fr: "Votre objectif : l’objectif d’immigration choisi, votre examen (TEF ou TCF Canada), le niveau visé, le mois d’examen, vos heures d’étude par semaine et vos moments préférés." },
      { en: "Your practice: answers to the level check and practice questions, texts you write, transcripts of what you say, and the scores, levels, mistakes and plans we calculate from them.", fr: "Votre pratique : vos réponses au test de niveau et aux exercices, les textes que vous écrivez, les transcriptions de ce que vous dites, ainsi que les scores, niveaux, erreurs et plans que nous en tirons." },
      { en: "Voice: if you turn on voice practice, your microphone is used while you answer. Recordings are kept on your device for the period you choose (30, 90 or 365 days) and you can delete them all at any time. For pronunciation practice, the short recording of the sentence you read is sent to our pronunciation provider to be scored.", fr: "Voix : si vous activez la pratique orale, votre micro est utilisé pendant vos réponses. Les enregistrements restent sur votre appareil pour la durée choisie (30, 90 ou 365 jours) et vous pouvez tous les supprimer à tout moment. Pour la prononciation, le court enregistrement de la phrase lue est envoyé à notre fournisseur de prononciation pour être noté." },
      { en: "Official results you choose to upload (for example a TEF or TCF certificate), to verify your result and, only with your consent, to measure how accurate our predictions are.", fr: "Les résultats officiels que vous choisissez de téléverser (par exemple une attestation TEF ou TCF), pour vérifier votre résultat et, seulement avec votre accord, mesurer la précision de nos prévisions." },
      { en: "Messages you send us through “Help & feedback” or by email.", fr: "Les messages que vous nous envoyez via « Aide et commentaires » ou par courriel." },
      { en: "Payments: if you subscribe to Premium, Stripe collects your card or wallet details and billing address. We receive and keep your subscription status, invoices (amount, tax, date), the billing country and the last four digits and brand of your card — never the full card number.", fr: "Paiements : si vous vous abonnez à Premium, Stripe recueille vos données de carte ou de portefeuille et votre adresse de facturation. Nous recevons et gardons l’état de votre abonnement, vos factures (montant, taxes, date), le pays de facturation, ainsi que la marque et les quatre derniers chiffres de votre carte — jamais le numéro complet." },
    ],
  },
  {
    h: { en: "Information collected when you use the Service", fr: "Les renseignements recueillis quand vous utilisez le Service" },
    p: [],
    items: [
      { en: "Learning activity: the time you actively spend in each part of the app (counted only while the page is open and you are using it), when you open the app, the practice you complete and its score, your streak and your level over time. We use this to plan your study, show your progress and understand which features help people most.", fr: "Activité d’apprentissage : le temps passé activement dans chaque partie de l’appli (compté seulement quand la page est ouverte et que vous l’utilisez), quand vous ouvrez l’appli, les exercices terminés et leur score, votre série et votre niveau dans le temps. Cela nous sert à planifier vos études, montrer vos progrès et comprendre quelles fonctions aident le plus." },
      { en: "Sign-in information: when you sign in, we send you a security email that shows the time, your device type (for example “Chrome on Android”) and an approximate location (city and country) worked out from your internet address. We keep only the device type in our records.", fr: "Connexion : à chaque connexion, nous vous envoyons un courriel de sécurité indiquant l’heure, le type d’appareil (par exemple « Chrome sur Android ») et un lieu approximatif (ville et pays) déduit de votre adresse internet. Nous ne gardons que le type d’appareil." },
      { en: "Streak reminders: your reminder time and choices (e-mail, notifications). If you turn on notifications, your browser gives us a notification address for that device (a web address at Apple, Google or Mozilla plus encryption keys); we use it only to send your reminders, the message is encrypted so the notification service cannot read it, and the address is deleted when you turn notifications off or it stops working. You can turn reminders off at any time on the Streak page.", fr: "Rappels de série : votre heure de rappel et vos choix (courriel, notifications). Si vous activez les notifications, votre navigateur nous donne une adresse de notification pour cet appareil (une adresse web chez Apple, Google ou Mozilla et des clés de chiffrement) ; elle sert uniquement à vos rappels, le message est chiffré pour que le service de notification ne puisse pas le lire, et l’adresse est supprimée quand vous désactivez les notifications ou qu’elle ne fonctionne plus. Vous pouvez désactiver les rappels à tout moment sur la page Série." },
      { en: "Devices: for each browser you use Parlé 7 in, we record the kind of device and browser (for example “iPhone, Safari 26” or “Android, Chrome”), whether it is a phone, tablet or computer, the phone model when an Android browser shares it (for example “Pixel 8” or “SM-S918B”; iPhones and computers don’t share a model), whether Parlé 7 has been added to that device’s home screen or Dock and when, how many times you opened it and when you last did, together with a random identifier stored on the device. We don’t record your full browser details, your internet address, your phone number or any identifier from the phone’s maker for this, and we keep at most your 20 most recently used browsers.", fr: "Appareils : pour chaque navigateur où vous utilisez Parlé 7, nous enregistrons le type d’appareil et de navigateur (par exemple « iPhone, Safari 26 » ou « Android, Chrome »), s’il s’agit d’un téléphone, d’une tablette ou d’un ordinateur, le modèle du téléphone lorsqu’un navigateur Android le communique (par exemple « Pixel 8 » ou « SM-S918B » ; les iPhone et les ordinateurs ne le communiquent pas), si Parlé 7 a été ajouté à l’écran d’accueil ou au Dock de cet appareil et quand, combien de fois vous l’avez ouvert et la date de la dernière fois, avec un identifiant aléatoire stocké sur l’appareil. Nous n’enregistrons pour cela ni le détail complet de votre navigateur, ni votre adresse internet, ni votre numéro de téléphone, ni aucun identifiant du fabricant, et nous gardons au plus vos 20 derniers navigateurs utilisés." },
      { en: "Ratings and suggestions: if you rate Parlé 7 (out of 5) and write a suggestion, we keep them with your account, the day you sent them, your device type (phone, computer or home-screen app) and how many days you had used the app, so our team can read them and contact you about your problem if needed. We ask once you have used the app on 3 different days (a pop-up and one e-mail); sending a review is always optional. We may show a review on our website: the stars, your words and your first name only. Write to hello@parle7.com and we take yours down.", fr: "Notes et suggestions : si vous notez Parlé 7 (sur 5) et écrivez une suggestion, nous les gardons avec votre compte, la date d’envoi, votre type d’appareil (téléphone, ordinateur ou application sur l’écran d’accueil) et le nombre de jours d’utilisation, pour que notre équipe puisse les lire et vous contacter au sujet de votre problème si besoin. Nous le demandons après 3 jours d’utilisation différents (une fenêtre et un courriel) ; envoyer un avis est toujours facultatif. Nous pouvons montrer un avis sur notre site : les étoiles, vos mots et votre prénom seulement. Écrivez à hello@parle7.com et nous retirons le vôtre." },
      { en: "Technical information: like every website, our hosting provider receives your IP address, browser type and the pages you request, and keeps these logs for a short time to run the Service securely.", fr: "Renseignements techniques : comme pour tout site, notre hébergeur reçoit votre adresse IP, votre navigateur et les pages demandées, et garde ces journaux peu de temps pour faire fonctionner le Service en sécurité." },
    ],
    after: [{ en: "We do not use advertising trackers, we do not build advertising profiles and we do not track you on other websites.", fr: "Nous n’utilisons aucun traceur publicitaire, ne créons aucun profil publicitaire et ne vous suivons pas sur d’autres sites." }],
  },
  {
    h: { en: "Google sign-in", fr: "Connexion avec Google" },
    p: [
      {
        en: "If you choose “Continue with Google”, Google shares your name, email address and profile picture with us. We use them only to create and secure your account, show your name in the app and contact you about your account. We do not ask for access to your Gmail, contacts, Drive or any other Google data.",
        fr: "Si vous choisissez « Continuer avec Google », Google nous transmet votre nom, votre adresse courriel et votre photo de profil. Nous les utilisons seulement pour créer et sécuriser votre compte, afficher votre nom dans l’appli et vous écrire au sujet de votre compte. Nous ne demandons pas l’accès à Gmail, à vos contacts, à Drive ni à aucune autre donnée Google.",
      },
      {
        en: "Our use of information received from Google follows the Google API Services User Data Policy, including its Limited Use requirements. We never sell it, use it for advertising or share it with anyone except the service providers listed below that help us run Parlé 7.",
        fr: "Notre utilisation des renseignements reçus de Google respecte la Politique relative aux données utilisateur des services d’API Google, y compris ses exigences d’utilisation limitée. Nous ne les vendons jamais, ne les utilisons pas pour la publicité et ne les partageons qu’avec les fournisseurs listés ci-dessous qui nous aident à faire fonctionner Parlé 7.",
      },
    ],
  },
  {
    h: { en: "How we use your information", fr: "Comment nous utilisons vos renseignements" },
    p: [],
    items: [
      { en: "To provide the Service: create your account, keep you signed in, run practice, score your answers, build your study plan and show your progress.", fr: "Fournir le Service : créer votre compte, vous garder connecté, faire fonctionner les exercices, noter vos réponses, bâtir votre plan d’étude et afficher vos progrès." },
      { en: "To handle Premium: open and renew your subscription, send receipts and payment emails, and meet our tax and accounting obligations.", fr: "Gérer Premium : activer et renouveler votre abonnement, envoyer reçus et courriels de paiement, et respecter nos obligations fiscales et comptables." },
      { en: "To keep your account safe: sign-in alerts, preventing abuse and fraud, and enforcing our Terms of use.", fr: "Protéger votre compte : alertes de connexion, prévention des abus et de la fraude, et application de nos conditions d’utilisation." },
      { en: "To send messages you can expect: account, security, payment and practice reminders. Product news is sent only if you turn it on in your profile.", fr: "Envoyer des messages attendus : compte, sécurité, paiements et rappels de pratique. Les nouveautés ne sont envoyées que si vous les activez dans votre profil." },
      { en: "To adapt Parlé 7 to how you use it: we look at how much you practise (sessions, minutes, active days, which features you open, whether the app is on your home screen) to decide which tips and pop-ups to show, to give very heavy use of the free features a short 30-minute break so they stay free for everyone, and to send you reminders (to come back, to add the app, or about Premium, sometimes with a personal price to thank regular learners). If you turn off renewal of a subscription, we ask why. This never changes what you paid for, and you can turn off reminder e-mails in your profile and notifications in your device settings.", fr: "Adapter Parlé 7 à votre usage : nous regardons combien vous pratiquez (séances, minutes, jours actifs, fonctions ouvertes, app sur l’écran d’accueil) pour choisir les conseils et fenêtres à afficher, donner une courte pause de 30 minutes en cas d’usage très intensif des fonctions gratuites afin qu’elles restent gratuites pour tous, et vous envoyer des rappels (pour revenir, ajouter l’app ou découvrir Premium, parfois avec un prix personnel pour remercier les plus réguliers). Si vous désactivez le renouvellement d’un abonnement, nous vous demandons pourquoi. Cela ne change jamais ce que vous avez payé, et vous pouvez désactiver les courriels de rappel dans votre profil et les notifications dans les réglages de votre appareil." },
      { en: "To help you use Parlé 7 like an app: your device information lets us show the right steps (and arrows) to add Parlé 7 to your home screen, fix problems that only happen on some phones or browsers, and send you one reminder about it (a notification and an e-mail) about a week after you join if no device has it yet. Our support staff can see your devices on your account to help you.", fr: "Vous aider à utiliser Parlé 7 comme une app : les renseignements sur vos appareils nous permettent d’afficher les bonnes étapes (et flèches) pour ajouter Parlé 7 à votre écran d’accueil, de corriger des problèmes propres à certains téléphones ou navigateurs, et de vous envoyer un seul rappel à ce sujet (une notification et un courriel) environ une semaine après votre inscription si aucun appareil ne l’a encore. Notre équipe de soutien peut voir vos appareils dans votre compte pour vous aider." },
      { en: "To improve Parlé 7: we look at overall usage (for example how many people finish a practice exam). Samples of your writing or speaking are used to improve scoring only if you turn on “Help improve scoring”, and they are anonymised first.", fr: "Améliorer Parlé 7 : nous regardons l’usage global (par exemple combien de personnes terminent un examen blanc). Vos textes ou enregistrements ne servent à améliorer la notation que si vous activez « Aider à améliorer la notation », et ils sont anonymisés d’abord." },
      { en: "To answer you when you contact us, and to comply with the law.", fr: "Vous répondre quand vous nous écrivez, et respecter la loi." },
    ],
  },
  {
    h: { en: "AI and automated scoring", fr: "IA et notation automatique" },
    p: [
      {
        en: "Parlé 7 uses automated systems to score practice and write feedback. These scores are practice estimates to guide your study; they are never used to make decisions about you outside the app, and they are not official exam results. You can always ask us to review a result.",
        fr: "Parlé 7 utilise des systèmes automatisés pour noter vos exercices et rédiger des commentaires. Ces scores sont des estimations d’entraînement pour guider vos études ; ils ne servent jamais à prendre des décisions vous concernant hors de l’appli et ne sont pas des résultats officiels. Vous pouvez toujours nous demander de revoir un résultat.",
      },
      {
        en: "To score a task or answer a question to Soya, our French tutor, we send only what is needed — for example your text, the transcript of your answer, the question to translate, or your message to Soya with the recent messages of that conversation and your French level, exam and explanation language — to our AI provider, Google (Gemini API). We do not send your name or email. During this preview, the Gemini API terms that apply to us allow Google to keep content it receives and use it to improve its services, including review by people. Please don’t put personal details such as your address or ID numbers in practice answers. Before the commercial launch we will move to a paid plan under which Google does not use this content to improve its products, and we will update this page.",
        fr: "Pour noter une tâche ou répondre à une question posée à Soya, notre tutrice de français, nous envoyons seulement ce qui est nécessaire — par exemple votre texte, la transcription de votre réponse, la question à traduire, ou votre message à Soya avec les messages récents de cette conversation et votre niveau, examen et langue d’explication — à notre fournisseur d’IA, Google (API Gemini). Nous n’envoyons ni votre nom ni votre courriel. Pendant cet aperçu, les conditions de l’API Gemini qui s’appliquent à nous permettent à Google de conserver le contenu reçu et de l’utiliser pour améliorer ses services, y compris par une relecture humaine. Évitez donc d’inclure des renseignements personnels (adresse, numéros d’identité) dans vos réponses. Avant le lancement commercial, nous passerons à une offre payante où Google n’utilise pas ce contenu pour améliorer ses produits, et nous mettrons cette page à jour.",
      },
      {
        en: "Speech-to-text in speaking practice is first done by your browser’s or phone’s own speech service (for example Google in Chrome or Apple on iPhone), under that company’s privacy terms. When it can’t understand an answer, the recording of that answer is sent once to our AI provider (Google Gemini API) to be written down; it is not stored by us on the server. Pronunciation recordings are scored by our pronunciation provider, Lingolix. Your conversations with Soya are saved in your account so you can come back to them; you can delete any of them in Soya at any time, and they are deleted with your account.",
        fr: "La transcription de la parole à l’oral est d’abord faite par le service vocal de votre navigateur ou de votre téléphone (par exemple Google dans Chrome ou Apple sur iPhone), selon les conditions de cette entreprise. S’il ne comprend pas une réponse, l’enregistrement de cette réponse est envoyé une fois à notre fournisseur d’IA (API Google Gemini) pour être transcrit ; nous ne le conservons pas sur le serveur. Les enregistrements de prononciation sont notés par notre fournisseur de prononciation, Lingolix. Vos conversations avec Soya sont enregistrées dans votre compte pour que vous puissiez y revenir ; vous pouvez en supprimer une à tout moment dans Soya, et elles sont supprimées avec votre compte.",
      },
    ],
  },
  {
    h: { en: "Who we share it with", fr: "Avec qui nous les partageons" },
    p: [{ en: "We do not sell or rent your personal information. We share it only as follows:", fr: "Nous ne vendons ni ne louons vos renseignements personnels. Nous les partageons seulement ainsi :" }],
    items: [
      { en: "Service providers who run parts of Parlé 7 for us, under contracts that limit their use of your data to providing their service: Supabase (database, sign-in and file storage), Vercel (website hosting), Google (Google sign-in and the Gemini AI used for scoring, feedback and translation), ElevenLabs (makes the speaking characters’ voices; it receives only their French sentences, nothing about you), Lingolix (pronunciation scoring), Stripe (payments and invoices) and Brevo (account, payment and reminder emails). Notifications you turn on are delivered by your browser’s own service (Apple, Google or Mozilla), encrypted end to end.", fr: "Les fournisseurs qui font fonctionner des parties de Parlé 7 pour nous, sous contrat limitant l’usage de vos données à leur service : Supabase (base de données, connexion et fichiers), Vercel (hébergement du site), Google (connexion Google et l’IA Gemini utilisée pour la notation, les commentaires et la traduction), ElevenLabs (crée la voix des personnages de l’expression orale ; ne reçoit que leurs phrases en français, rien sur vous), Lingolix (notation de la prononciation), Stripe (paiements et factures) et Brevo (courriels de compte, de paiement et de rappel). Les notifications que vous activez passent par le service de votre navigateur (Apple, Google ou Mozilla), chiffrées de bout en bout." },
      { en: "Other learners (leaderboard): Parlé 7’s leaderboard shows learners who practised in the last 7 days or since they joined, with only a first name and last initial, practice time, number of sessions and streak — never your e-mail, level or answers. You can hide yourself any time with “Show me on the leaderboard” on the Squad page.", fr: "Autres apprenants (classement) : le classement de Parlé 7 montre les apprenants ayant pratiqué ces 7 derniers jours ou depuis leur inscription, avec seulement le prénom et l’initiale du nom, le temps de pratique, le nombre de séances et la série — jamais votre courriel, votre niveau ni vos réponses. Vous pouvez vous masquer à tout moment avec « M’afficher au classement » sur la page Escouade." },
      { en: "Instructors you contact: when you write to an instructor on Parlé 7, they see your first name and last initial, the exam you are preparing and its month, how long you have been on Parlé 7, what time it is for you (so sessions are planned at a good hour), and the messages you send them — never your e-mail, phone number or practice answers. Messages, session cards (with the Google Meet link) and the notes they share are stored in your account. To keep everyone safe, messages are checked automatically: phone numbers, e-mail addresses, links, other apps and outside-payment details are hidden, and the Parlé 7 team can see those hidden parts and how many messages each side sent, but not your ordinary messages. When you book a free demo call, we e-mail you before it starts, the instructor tells us whether you could join, and our team can see that answer. Live sessions take place on Google Meet, under Google’s privacy terms. If an instructor’s profile has an introduction video, it plays from YouTube or Vimeo, which receive your IP address and browser details, as on any site that shows their videos. If you apply to teach, we keep what you send (name, e-mail, country, background, evidence links and offer) to review your application.", fr: "Les professeurs que vous contactez : quand vous écrivez à un professeur sur Parlé 7, il voit votre prénom et l’initiale de votre nom, l’examen que vous préparez et son mois, depuis quand vous êtes sur Parlé 7, l’heure qu’il est chez vous (pour planifier les séances à une bonne heure), et les messages que vous lui envoyez — jamais votre courriel, votre numéro ni vos réponses d’entraînement. Les messages, les cartes de séance (avec le lien Google Meet) et les notes partagées sont gardés dans votre compte. Pour la sécurité de tous, les messages sont vérifiés automatiquement : numéros de téléphone, adresses courriel, liens, autres applis et moyens de paiement externes sont masqués, et l’équipe Parlé 7 peut voir ces parties masquées et le nombre de messages envoyés par chacun, mais pas vos messages ordinaires. Quand vous réservez une démo gratuite, nous vous écrivons avant le début, le professeur nous dit si vous avez pu la rejoindre, et notre équipe voit cette réponse. Les séances en direct ont lieu sur Google Meet, selon les conditions de confidentialité de Google. Si le profil d’un professeur contient une vidéo de présentation, elle est lue depuis YouTube ou Vimeo, qui reçoivent votre adresse IP et des informations sur votre navigateur, comme sur tout site qui affiche leurs vidéos. Si vous postulez pour enseigner, nous gardons ce que vous envoyez (nom, courriel, pays, parcours, liens de preuve et offre) pour examiner votre candidature." },
      { en: "Instructors’ accounts and payments: if you teach on Parlé 7, we keep your account (e-mail and a scrambled password we can’t read), the profile you publish, every change you make to it, the agreement you signed (name, version, date), your sales, and the payout details you give us so we can pay you. If you send us a video to promote your profile, we also keep its link, your Instagram name and the permission you gave to edit and post it; you can ask us to take it down at any time. Learners see your published profile, never your e-mail or payout details. If you pay an instructor on Parlé 7, Stripe takes the payment; the instructor sees what you bought and the amount, never your card. Our team sees payments to handle refunds and pay instructors.", fr: "Comptes et paiements des professeurs : si vous enseignez sur Parlé 7, nous gardons votre compte (courriel et mot de passe brouillé que nous ne pouvons pas lire), le profil que vous publiez, chaque modification, l’entente signée (nom, version, date), vos ventes et les coordonnées de versement que vous nous donnez pour vous payer. Si vous nous envoyez une vidéo pour promouvoir votre profil, nous gardons aussi son lien, votre nom Instagram et la permission de la monter et de la publier ; vous pouvez demander son retrait à tout moment. Les apprenants voient votre profil publié, jamais votre courriel ni vos coordonnées de versement. Si vous payez un professeur sur Parlé 7, Stripe traite le paiement ; le professeur voit ce que vous avez acheté et le montant, jamais votre carte. Notre équipe voit les paiements pour gérer les remboursements et payer les professeurs." },
      { en: "Your squad: if you join a squad, its members see your first name, your level from measured skills, your best skill, minutes practised today and this week, and your streak. Nothing else.", fr: "Votre escouade : si vous en rejoignez une, ses membres voient votre prénom, votre niveau mesuré, votre meilleure compétence, vos minutes de pratique du jour et de la semaine, et votre série. Rien d’autre." },
      { en: "A consultant or school, only if you join one and only what you choose to share (levels, readiness, activity and, if you allow it, writing samples). Recordings, messages, payments and your first language are never shared.", fr: "Un consultant ou une école, seulement si vous le rejoignez et seulement ce que vous choisissez de partager (niveaux, préparation, activité et, si vous l’autorisez, des extraits écrits). Enregistrements, messages, paiements et langue maternelle ne sont jamais partagés." },
      { en: "Our team: a small number of authorised staff can see account and learning information to give support, prevent abuse and manage subscriptions. Access depends on their role and every administrative action is recorded in an audit log that cannot be edited.", fr: "Notre équipe : un petit nombre d’employés autorisés peuvent voir les renseignements de compte et d’apprentissage pour le soutien, la prévention des abus et la gestion des abonnements. L’accès dépend de leur rôle et chaque action administrative est inscrite dans un journal d’audit non modifiable." },
      { en: "The law: when we must, to comply with a valid legal request, or to protect the rights, safety and property of our users or of Parlé 7.", fr: "La loi : lorsque nous y sommes tenus, pour répondre à une demande légale valide, ou pour protéger les droits, la sécurité et les biens de nos utilisateurs ou de Parlé 7." },
      { en: "A business change: if Parlé 7 is sold or merged, your information may move to the new owner, who must respect this policy; we will tell you before it happens.", fr: "Un changement d’entreprise : si Parlé 7 est vendue ou fusionnée, vos renseignements peuvent passer au nouveau propriétaire, qui devra respecter cette politique ; nous vous en informerons avant." },
    ],
  },
  {
    h: { en: "Cookies and storage on your device", fr: "Témoins et stockage sur votre appareil" },
    p: [
      {
        en: "We use only what the app needs to work. Your browser’s storage keeps you signed in, remembers your language and settings and holds your practice recordings. One secure cookie (“p7_keep”, readable only by our server, kept up to 400 days) keeps you signed in if your browser clears its storage; it is deleted when you sign out. If you open a creator’s link (parle7.com/r/…), two cookies remember it for up to 30 days: “p7_ref” (the creator’s link name and platform, so we can credit the creator and apply their discount after you sign in; deleted once that is done) and “p7_vid” (a random number, readable only by our server, so a click is counted once per day). They contain nothing about you, and the creator never sees your name or e-mail. Stripe sets its own cookies on its checkout pages to prevent fraud.",
        fr: "Nous utilisons seulement ce qui est nécessaire au fonctionnement de l’appli. Le stockage de votre navigateur vous garde connecté, mémorise votre langue et vos réglages, et conserve vos enregistrements d’entraînement. Un témoin sécurisé (« p7_keep », lisible seulement par notre serveur, gardé jusqu’à 400 jours) vous garde connecté si votre navigateur efface son stockage ; il est supprimé à la déconnexion. Si vous ouvrez le lien d’un créateur (parle7.com/r/…), deux témoins le mémorisent jusqu’à 30 jours : « p7_ref » (le nom du lien du créateur et la plateforme, pour créditer le créateur et appliquer son rabais après votre connexion; supprimé ensuite) et « p7_vid » (un nombre au hasard, lisible seulement par notre serveur, pour compter un clic une fois par jour). Ils ne contiennent rien sur vous, et le créateur ne voit jamais votre nom ni votre courriel. Stripe place ses propres témoins sur ses pages de paiement pour prévenir la fraude.",
      },
      { en: "We use no advertising or third-party analytics cookies, so there is nothing to opt out of.", fr: "Nous n’utilisons aucun témoin publicitaire ni d’analyse tiers ; il n’y a donc rien à refuser." },
    ],
  },
  {
    h: { en: "Where your information is stored", fr: "Où vos renseignements sont stockés" },
    p: [
      {
        en: "During this preview, our database is hosted by Supabase in the United States (US East, North Virginia) and the website by Vercel. Our other providers may process data in the United States, the European Union or other countries. Wherever it is processed, your information is protected by contracts and by the safeguards described here, but it may be accessible to the courts and authorities of those countries. We plan to move our database to a Canadian data region before the commercial launch and will tell you when we do.",
        fr: "Pendant cet aperçu, notre base de données est hébergée par Supabase aux États-Unis (est des États-Unis, Virginie du Nord) et le site par Vercel. Nos autres fournisseurs peuvent traiter des données aux États-Unis, dans l’Union européenne ou ailleurs. Où qu’ils soient traités, vos renseignements sont protégés par des contrats et par les mesures décrites ici, mais ils peuvent être accessibles aux tribunaux et autorités de ces pays. Nous prévoyons de déplacer notre base de données dans une région canadienne avant le lancement commercial et vous en informerons.",
      },
    ],
  },
  {
    h: { en: "How long we keep it", fr: "Combien de temps nous les gardons" },
    p: [],
    items: [
      { en: "Account, profile and learning data: for as long as your account is open.", fr: "Compte, profil et données d’apprentissage : tant que votre compte est ouvert." },
      { en: "Usage signals and the messages we sent you: while your account is open (counts and dates only); your answer to “why did you cancel” is kept with your account.", fr: "Signaux d’usage et messages envoyés : tant que votre compte est ouvert (nombres et dates seulement) ; votre réponse à « pourquoi avez-vous annulé » est gardée avec votre compte." },
      { en: "Device records: while your account is open (only your 20 most recently used browsers are kept); deleted with your account.", fr: "Renseignements sur les appareils : tant que votre compte est ouvert (seuls vos 20 derniers navigateurs utilisés sont gardés) ; supprimés avec votre compte." },
      { en: "Practice recordings: on your device, for the period you choose (30, 90 or 365 days), or until you delete them.", fr: "Enregistrements d’entraînement : sur votre appareil, pour la durée choisie (30, 90 ou 365 jours) ou jusqu’à leur suppression." },
      { en: "When you delete your account: your profile is removed straight away and the rest of your personal information within 30 days.", fr: "Quand vous supprimez votre compte : votre profil est retiré immédiatement et le reste de vos renseignements personnels dans les 30 jours." },
      { en: "Payment records (invoices, refunds): kept for as long as tax law requires (in Canada, generally six years), without your name or email once your account is deleted.", fr: "Dossiers de paiement (factures, remboursements) : conservés aussi longtemps que l’exige la loi fiscale (au Canada, généralement six ans), sans votre nom ni votre courriel une fois le compte supprimé." },
      { en: "Audit logs of staff actions: kept to protect accounts; email addresses in them are removed when an account is deleted.", fr: "Journaux d’audit des actions du personnel : conservés pour protéger les comptes ; les adresses courriel y sont retirées à la suppression d’un compte." },
    ],
  },
  {
    h: { en: "How we protect it", fr: "Comment nous les protégeons" },
    p: [
      {
        en: "All traffic is encrypted (HTTPS) and data is encrypted at rest by our providers. Every table in our database is protected so each person can reach only their own data. Staff access is limited by role and logged. Payment details are handled by Stripe, which is certified to the highest payment-card security standard (PCI DSS Level 1). No system is perfectly secure; if a breach affects you and creates a risk of serious harm, we will tell you and the authorities as the law requires.",
        fr: "Tous les échanges sont chiffrés (HTTPS) et les données sont chiffrées au repos par nos fournisseurs. Chaque table de notre base de données est protégée pour que chacun n’accède qu’à ses propres données. L’accès du personnel est limité par rôle et journalisé. Les données de paiement sont gérées par Stripe, certifié au plus haut niveau de sécurité des cartes (PCI DSS niveau 1). Aucun système n’est parfaitement sûr ; si un incident vous touche et crée un risque de préjudice grave, nous vous en informerons, ainsi que les autorités, comme la loi l’exige.",
      },
    ],
  },
  {
    h: { en: "Your choices and rights", fr: "Vos choix et vos droits" },
    p: [],
    items: [
      { en: "Access and a copy: ask us for a copy of the personal information we hold about you; we will answer within 30 days.", fr: "Accès et copie : demandez-nous une copie des renseignements que nous détenons sur vous ; nous répondons dans les 30 jours." },
      { en: "Correction: edit your profile at any time in the app, or ask us to correct anything else.", fr: "Rectification : modifiez votre profil à tout moment dans l’appli, ou demandez-nous de corriger autre chose." },
      { en: "Deletion: use “Delete my account” at the bottom of your profile, or ask us.", fr: "Suppression : utilisez « Supprimer mon compte » au bas de votre profil, ou demandez-nous." },
      { en: "Consents: turn voice practice, “Help improve scoring” and product news on or off in your profile; delete all recordings in one tap.", fr: "Consentements : activez ou désactivez la pratique orale, « Aider à améliorer la notation » et les nouveautés dans votre profil ; supprimez tous les enregistrements d’un geste." },
      { en: "Portability and other rights: where your local law gives you more rights (for example in the European Union or India), contact us and we will help.", fr: "Portabilité et autres droits : si la loi de votre pays vous donne plus de droits (par exemple dans l’Union européenne ou en Inde), écrivez-nous et nous vous aiderons." },
    ],
    after: [
      {
        en: "To use any of these rights, email hello@parle7.com from the address on your account. If you are not satisfied with our answer, you can complain to the Office of the Privacy Commissioner of Canada (priv.gc.ca) or, in Quebec, the Commission d’accès à l’information (cai.gouv.qc.ca), or to the data protection authority where you live.",
        fr: "Pour exercer ces droits, écrivez à hello@parle7.com depuis l’adresse de votre compte. Si notre réponse ne vous satisfait pas, vous pouvez porter plainte au Commissariat à la protection de la vie privée du Canada (priv.gc.ca) ou, au Québec, à la Commission d’accès à l’information (cai.gouv.qc.ca), ou auprès de l’autorité de votre pays.",
      },
    ],
  },
  {
    h: { en: "Age", fr: "Âge" },
    p: [{ en: "Parlé 7 is for people aged 18 and over. We do not knowingly collect information from anyone younger. If you think a minor has created an account, contact us and we will delete it.", fr: "Parlé 7 est réservé aux personnes de 18 ans et plus. Nous ne recueillons pas sciemment de renseignements sur des personnes plus jeunes. Si vous pensez qu’un mineur a créé un compte, écrivez-nous et nous le supprimerons." }],
  },
  {
    h: { en: "Changes to this policy", fr: "Modifications de cette politique" },
    p: [{ en: "We will update this page when our practices change and change the date at the top. If a change materially affects how we use your information, we will tell you by email or in the app before it takes effect.", fr: "Nous mettrons cette page à jour quand nos pratiques changent, avec la date en haut. Si un changement modifie de façon importante l’usage de vos renseignements, nous vous en informerons par courriel ou dans l’appli avant qu’il s’applique." }],
  },
  {
    h: { en: "Contact and person in charge of privacy", fr: "Contact et responsable de la vie privée" },
    p: [
      {
        en: "For any question about privacy, write to hello@parle7.com with “Privacy” in the subject. Our privacy officer, the person in charge of the protection of personal information at Parlé 7 under Quebec’s Law 25, can be reached by email at the same address.",
        fr: "Pour toute question sur la vie privée, écrivez à hello@parle7.com avec « Vie privée » en objet. Notre responsable de la protection des renseignements personnels, désigné conformément à la Loi 25 du Québec, est joignable par courriel à la même adresse.",
      },
    ],
  },
];

export default function PrivacyPage() {
  const { t } = useI18n();
  return (
    <LegalPage
      icon={<Lock size={24} />}
      kicker={{ en: "Privacy policy", fr: "Politique de confidentialité" }}
      title={{ en: "Your data, your call.", fr: "Vos données, votre choix." }}
      updated={UPDATED}
      summary={SUMMARY}
      sections={S}
      aside={
        <div className="rounded-[22px] bg-ink-900 p-5 text-white" data-testid="privacy-officer">
          <Mail size={18} className="text-aqua" />
          <div className="mt-2 font-semibold">{t({ en: "Privacy officer", fr: "Responsable de la vie privée" })}</div>
          <p className="mt-1 text-[13px] text-white/75">
            {t({ en: "Reach our privacy officer by email: ", fr: "Écrivez à notre responsable : " })}
            <a href="mailto:hello@parle7.com?subject=Privacy" className="font-semibold text-white underline underline-offset-4">
              hello@parle7.com
            </a>
          </p>
          <Link href="/app/me" className="mt-3 inline-block text-[13px] font-semibold text-aqua">
            {t({ en: "Manage consents or delete my account", fr: "Gérer mes consentements ou supprimer mon compte" })}
          </Link>
        </div>
      }
    />
  );
}
