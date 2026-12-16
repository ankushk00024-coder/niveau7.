/**
 * The install steps per browser (EN/FR), in the words and icons the person will see on their own screen.
 * `glyph` names the browser button drawn in the guide so people recognise it.
 */
import type { InstallMethod } from "./device";

type T = { en: string; fr: string };
export type Glyph = "share" | "dots" | "dots-v" | "menu" | "add-home" | "add" | "install" | "dock" | "browser" | "check";
export interface Step {
  glyph: Glyph;
  title: T;
  hint?: T;
}

const ADD_HOME: Step = {
  glyph: "add-home",
  title: { en: "Tap “Add to Home Screen”", fr: "Touchez « Sur l’écran d’accueil »" },
  hint: { en: "Scroll down the list if you don’t see it.", fr: "Faites défiler la liste si vous ne le voyez pas." },
};
const ADD_IOS: Step = {
  glyph: "add",
  title: { en: "Tap “Add”", fr: "Touchez « Ajouter »" },
  hint: { en: "Parlé 7 appears on your Home Screen. Open it from there.", fr: "Parlé 7 apparaît sur votre écran d’accueil. Ouvrez-le depuis là." },
};

export const STEPS: Record<Exclude<InstallMethod, "none">, Step[]> = {
  ios_safari_26: [
    { glyph: "dots", title: { en: "Tap ••• at the bottom right", fr: "Touchez ••• en bas à droite" }, hint: { en: "It’s next to the address bar.", fr: "C’est à côté de la barre d’adresse." } },
    { glyph: "share", title: { en: "Tap “Share”", fr: "Touchez « Partager »" } },
    { ...ADD_HOME, hint: { en: "Tap “View More” if you don’t see it.", fr: "Touchez « Plus » si vous ne le voyez pas." } },
    { glyph: "add", title: { en: "Keep “Open as Web App” on, tap “Add”", fr: "Gardez « Ouvrir comme app web » activé, touchez « Ajouter »" }, hint: ADD_IOS.hint },
  ],
  ios_safari: [
    { glyph: "share", title: { en: "Tap Share at the bottom", fr: "Touchez Partager en bas" }, hint: { en: "The square with an arrow pointing up.", fr: "Le carré avec une flèche vers le haut." } },
    ADD_HOME,
    ADD_IOS,
  ],
  ipad_safari: [
    { glyph: "share", title: { en: "Tap Share at the top right", fr: "Touchez Partager en haut à droite" }, hint: { en: "The square with an arrow pointing up.", fr: "Le carré avec une flèche vers le haut." } },
    ADD_HOME,
    ADD_IOS,
  ],
  ios_chrome: [
    { glyph: "share", title: { en: "Tap Share in the address bar", fr: "Touchez Partager dans la barre d’adresse" }, hint: { en: "At the top right of Chrome.", fr: "En haut à droite de Chrome." } },
    ADD_HOME,
    ADD_IOS,
  ],
  ios_other: [
    { glyph: "browser", title: { en: "Open parle7.com in Safari", fr: "Ouvrez parle7.com dans Safari" }, hint: { en: "This browser can’t add apps to the Home Screen.", fr: "Ce navigateur ne peut pas ajouter d’app à l’écran d’accueil." } },
    { glyph: "share", title: { en: "Tap Share", fr: "Touchez Partager" } },
    ADD_HOME,
  ],
  android_chrome: [
    { glyph: "dots-v", title: { en: "Tap ⋮ at the top right", fr: "Touchez ⋮ en haut à droite" } },
    { glyph: "add-home", title: { en: "Tap “Add to home screen”", fr: "Touchez « Ajouter à l’écran d’accueil »" }, hint: { en: "On some phones it says “Install app”.", fr: "Sur certains téléphones : « Installer l’application »." } },
    { glyph: "install", title: { en: "Tap “Install”", fr: "Touchez « Installer »" }, hint: { en: "Parlé 7 appears with your other apps.", fr: "Parlé 7 apparaît avec vos autres apps." } },
  ],
  android_samsung: [
    { glyph: "menu", title: { en: "Tap ≡ at the bottom right", fr: "Touchez ≡ en bas à droite" } },
    { glyph: "add-home", title: { en: "Tap “Add page to”", fr: "Touchez « Ajouter la page à »" } },
    { glyph: "install", title: { en: "Choose “Home screen”", fr: "Choisissez « Écran d’accueil »" }, hint: { en: "Then tap “Add”.", fr: "Puis touchez « Ajouter »." } },
  ],
  android_firefox: [
    { glyph: "dots-v", title: { en: "Tap ⋮", fr: "Touchez ⋮" }, hint: { en: "Next to the address bar.", fr: "À côté de la barre d’adresse." } },
    { glyph: "add-home", title: { en: "Tap “Add to Home screen”", fr: "Touchez « Ajouter à l’écran d’accueil »" } },
    { glyph: "install", title: { en: "Tap “Add”", fr: "Touchez « Ajouter »" } },
  ],
  desktop_chromium: [
    { glyph: "install", title: { en: "Click the install icon in the address bar", fr: "Cliquez sur l’icône d’installation dans la barre d’adresse" }, hint: { en: "At the right end. No icon? Menu ⋮ › Cast, save and share › Install page as app.", fr: "Tout à droite. Pas d’icône ? Menu ⋮ › Caster, enregistrer et partager › Installer la page en tant qu’app." } },
    { glyph: "add", title: { en: "Click “Install”", fr: "Cliquez sur « Installer »" } },
    { glyph: "check", title: { en: "Parlé 7 opens in its own window", fr: "Parlé 7 s’ouvre dans sa propre fenêtre" }, hint: { en: "Pin it to your taskbar or Dock.", fr: "Épinglez-le à la barre des tâches ou au Dock." } },
  ],
  mac_safari: [
    { glyph: "share", title: { en: "Click Share in the toolbar", fr: "Cliquez sur Partager dans la barre d’outils" }, hint: { en: "Or use the File menu.", fr: "Ou le menu Fichier." } },
    { glyph: "dock", title: { en: "Choose “Add to Dock”", fr: "Choisissez « Ajouter au Dock »" } },
    { glyph: "add", title: { en: "Click “Add”", fr: "Cliquez sur « Ajouter »" }, hint: { en: "Parlé 7 opens from your Dock like an app.", fr: "Parlé 7 s’ouvre depuis le Dock comme une app." } },
  ],
  inapp: [
    { glyph: "dots", title: { en: "Tap ••• or the share icon of this app", fr: "Touchez ••• ou l’icône de partage de cette app" } },
    { glyph: "browser", title: { en: "Choose “Open in browser”", fr: "Choisissez « Ouvrir dans le navigateur »" }, hint: { en: "Safari on iPhone, Chrome on Android.", fr: "Safari sur iPhone, Chrome sur Android." } },
    ADD_HOME,
  ],
};

/** Words for the person's home screen: "Home Screen" (phone), "Dock" (Mac Safari), "computer" (desktop install). */
export function placeName(method: InstallMethod): T {
  if (method === "mac_safari") return { en: "Dock", fr: "Dock" };
  if (method === "desktop_chromium") return { en: "computer", fr: "ordinateur" };
  return { en: "home screen", fr: "écran d’accueil" };
}
