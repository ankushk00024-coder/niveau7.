/** Notification text for the engagement messages (sent by /api/streak/remind). Pure, EN/FR. */
export type EngageKind = "msg_install" | "msg_upgrade" | "msg_winback" | "msg_cancel";

/** The notification for each engagement message (short, honest, no guilt), opening the right screen. */
export function engagePush(kind: EngageKind, l: "en" | "fr", d: Record<string, unknown>) {
  const fr = l === "fr";
  switch (kind) {
    case "msg_install":
      return { title: fr ? "Parlé 7 à un geste" : "Parlé 7, one tap away", body: fr ? "Ajoutez Parlé 7 à votre écran d’accueil : 10 secondes, on vous montre où toucher." : "Add Parlé 7 to your home screen: 10 seconds, we’ll show you where to tap.", url: "/app?install=1", tag: "install-app" };
    case "msg_upgrade":
      return {
        title: fr ? "Vous pratiquez beaucoup !" : "You practise a lot!",
        body: fr ? `${d.free_sessions ?? 20} séances gratuites. Premium ajoute l’oral avec l’examinateur IA, la prononciation et les examens blancs, sans limite.` : `${d.free_sessions ?? 20} free sessions. Premium adds the AI speaking examiner, pronunciation and practice exams, with no limits.`,
        url: "/app/plans?from=push",
        tag: "upgrade",
      };
    case "msg_cancel":
      return { title: fr ? "Pouvons-nous vous demander pourquoi ?" : "Can we ask why?", body: fr ? "Dites-nous en un geste ce qui n’a pas marché. Votre Premium reste actif jusqu’à la fin de la période." : "Tell us in one tap what didn’t work. Your Premium stays on until the end of your period.", url: "/app", tag: "cancel-why" };
    default: {
      const days = Number(d.idle_days ?? 1);
      const lines = fr
        ? [["Votre français vous attend", "5 minutes aujourd’hui suffisent. Reprenez où vous en étiez."], ["Un petit pas aujourd’hui ?", "Une écoute ou quelques mots : votre niveau avance."], ["On garde votre place", "Votre progression est enregistrée. Revenez quand vous voulez."]]
        : [["Your French is waiting", "5 minutes today is enough. Pick up where you left off."], ["One small step today?", "One listening set or a few words keeps your level moving."], ["We kept your place", "Your progress is saved. Come back whenever you like."]];
      const [title, body] = lines[days % lines.length];
      return { title, body, url: "/app", tag: "winback" };
    }
  }
}
