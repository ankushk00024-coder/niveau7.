import type { Bi } from "@/lib/i18n";
import type { NoFeedback } from "@/lib/guided/feedback";

/** What happened when there is no feedback: never says or hints that the learner spoke badly. */
export const NO_FEEDBACK: Record<NoFeedback, Bi> = {
  denied: { en: "The microphone is blocked. Allow it for this site (the icon next to the address bar, or your browser’s settings), then try again.", fr: "Le micro est bloqué. Autorisez-le pour ce site (l’icône à côté de la barre d’adresse, ou les réglages du navigateur), puis réessayez." },
  no_mic: { en: "We couldn’t find a microphone. Connect one, then try again.", fr: "Aucun micro détecté. Branchez-en un, puis réessayez." },
  mic_busy: { en: "The microphone didn’t start. Another app may be using it. Close it, then try again.", fr: "Le micro n’a pas démarré. Une autre application l’utilise peut-être. Fermez-la, puis réessayez." },
  unsupported: { en: "This browser can’t record. Open Parlé 7 in Chrome, Safari or Edge to use the mic.", fr: "Ce navigateur ne peut pas enregistrer. Ouvrez Parlé 7 dans Chrome, Safari ou Edge pour utiliser le micro." },
  too_short: { en: "That recording was too short to use. Tap the mic, speak, then tap Stop.", fr: "Cet enregistrement est trop court. Touchez le micro, parlez, puis touchez Arrêter." },
  silent: { en: "We didn’t hear a voice in that recording. Check your mic or move closer to it.", fr: "Nous n’avons pas entendu de voix dans cet enregistrement. Vérifiez votre micro ou rapprochez-vous." },
  unmatched: { en: "We couldn’t match the recording to this sentence. Background noise can cause this.", fr: "Nous n’avons pas pu associer l’enregistrement à cette phrase. Un bruit de fond peut en être la cause." },
  unreliable: { en: "We couldn’t check this one reliably, so there is no feedback.", fr: "Nous n’avons pas pu vérifier de façon fiable, donc pas de commentaire." },
  failed: { en: "The check didn’t work this time. The problem is on our side, not your speaking.", fr: "La vérification n’a pas fonctionné. Le problème vient de nous, pas de votre façon de parler." },
  timeout: { en: "The check took too long, so we stopped waiting.", fr: "La vérification a pris trop de temps, nous avons arrêté d’attendre." },
  offline: { en: "Your recording couldn’t be sent. Check your connection.", fr: "Votre enregistrement n’a pas pu être envoyé. Vérifiez votre connexion." },
  daily_limit: { en: "You’ve reached today’s limit for checks. It starts again tomorrow. You can still listen, repeat and finish the lesson.", fr: "Vous avez atteint la limite de vérifications du jour. Elle repart demain. Vous pouvez encore écouter, répéter et finir la leçon." },
  no_access: { en: "Pronunciation checks aren’t open on your plan right now. You can still finish the lesson.", fr: "Les vérifications ne sont pas ouvertes avec votre forfait pour le moment. Vous pouvez quand même finir la leçon." },
};
