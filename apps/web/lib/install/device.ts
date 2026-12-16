/**
 * Which device and browser is this, and how does someone put Parlé 7 on its home screen?
 * Pure (takes the user agent etc. as input) so every path is unit-tested.
 *
 * Where the browser's own button sits (the guide's arrow points there — the browser bar is outside the page):
 *  - iPhone Safari, iOS 26+ (compact tabs, the default): "…" at the bottom right → Share → Add to Home Screen
 *    (Safari 26 freezes the OS number in the UA at 18_6, so the version comes from "Version/26").
 *  - iPhone Safari, iOS ≤ 18: Share in the bottom bar (middle) → Add to Home Screen.
 *  - iPad Safari: Share at the top right → Add to Home Screen.
 *  - iPhone/iPad Chrome (iOS 16.4+): Share in the address bar (top right) → Add to Home Screen.
 *  - Android Chrome / Edge / Opera: ⋮ at the top right → Install app / Add to home screen (or our one-tap button when the
 *    browser offers `beforeinstallprompt`).
 *  - Samsung Internet: ≡ at the bottom right → Add page to → Home screen.
 *  - Android Firefox: ⋮ → Add to Home screen.
 *  - Chrome / Edge on a computer: the install icon at the right of the address bar (or ⋮ → Cast, save and share → Install).
 *  - Safari on a Mac (17+): File → Add to Dock (or Share → Add to Dock).
 *  - Firefox on a computer: can't install web apps → no guide.
 *  - In-app browsers (Instagram, Facebook…): open in Safari/Chrome first.
 */

export type DeviceOs = "ios" | "ipados" | "android" | "mac" | "windows" | "linux" | "chromeos" | "other";
export type DeviceBrowser = "safari" | "chrome" | "edge" | "firefox" | "samsung" | "opera" | "inapp" | "other";
export type DeviceForm = "phone" | "tablet" | "desktop";
export type InstallMethod =
  | "ios_safari_26"
  | "ios_safari"
  | "ipad_safari"
  | "ios_chrome"
  | "ios_other"
  | "android_chrome"
  | "android_samsung"
  | "android_firefox"
  | "desktop_chromium"
  | "mac_safari"
  | "inapp"
  | "none";
/** Where the arrow points: the browser's button is just outside the page at this edge. */
export type ArrowSpot = "bottom-right" | "bottom-center" | "top-right" | "top-center" | "none";

export interface DeviceInfo {
  os: DeviceOs;
  browser: DeviceBrowser;
  form: DeviceForm;
  /** opened from the home screen / dock as an app */
  installed: boolean;
  method: InstallMethod;
  spot: ArrowSpot;
  /** Safari major version (iOS/Mac), else null */
  safari: number | null;
}

export interface DeviceInput {
  ua: string;
  /** navigator.maxTouchPoints (iPadOS reports a Mac UA) */
  touchPoints?: number;
  /** display-mode: standalone or navigator.standalone */
  standalone?: boolean;
}

const INAPP = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\/|; wv\)|GSA\//i;

export function detectDevice({ ua, touchPoints = 0, standalone = false }: DeviceInput): DeviceInfo {
  const s = ua || "";
  const iPadDesktopUa = /Macintosh/.test(s) && touchPoints > 1;
  const os: DeviceOs = /iPad/.test(s) || iPadDesktopUa
    ? "ipados"
    : /iPhone|iPod/.test(s)
      ? "ios"
      : /Android/.test(s)
        ? "android"
        : /CrOS/.test(s)
          ? "chromeos"
          : /Macintosh|Mac OS X/.test(s)
            ? "mac"
            : /Windows/.test(s)
              ? "windows"
              : /Linux/.test(s)
                ? "linux"
                : "other";
  const apple = os === "ios" || os === "ipados";
  const browser: DeviceBrowser = INAPP.test(s)
    ? "inapp"
    : /EdgiOS|EdgA|Edg\//.test(s)
      ? "edge"
      : /SamsungBrowser/.test(s)
        ? "samsung"
        : /OPR\/|OPiOS|OPT\//.test(s)
          ? "opera"
          : /FxiOS|Firefox\//.test(s)
            ? "firefox"
            : /CriOS|Chrome\//.test(s)
              ? "chrome"
              : /Safari\//.test(s) && /Version\//.test(s)
                ? "safari"
                : apple && /AppleWebKit/.test(s)
                  ? "inapp" // WKWebView inside another app (no "Safari/" token)
                  : "other";
  const form: DeviceForm = os === "ipados" || (os === "android" && !/Mobile/.test(s)) ? "tablet" : os === "ios" || os === "android" ? "phone" : "desktop";
  const v = /Version\/(\d+)/.exec(s);
  const safari = browser === "safari" && v ? Number(v[1]) : null;

  let method: InstallMethod = "none";
  if (browser === "inapp") method = "inapp";
  else if (apple) {
    if (browser === "safari") method = os === "ipados" ? "ipad_safari" : (safari ?? 0) >= 26 ? "ios_safari_26" : "ios_safari";
    else if (browser === "chrome") method = "ios_chrome";
    else method = "ios_other";
  } else if (os === "android") {
    if (browser === "samsung") method = "android_samsung";
    else if (browser === "firefox") method = "android_firefox";
    else if (browser === "chrome" || browser === "edge" || browser === "opera") method = "android_chrome";
  } else if (os === "mac" && browser === "safari") method = (safari ?? 0) >= 17 ? "mac_safari" : "none";
  else if ((os === "windows" || os === "mac" || os === "linux" || os === "chromeos") && (browser === "chrome" || browser === "edge")) method = "desktop_chromium";

  const spot: ArrowSpot =
    method === "ios_safari_26" || method === "android_samsung"
      ? "bottom-right"
      : method === "ios_safari"
        ? "bottom-center"
        : method === "ipad_safari" || method === "ios_chrome" || method === "android_chrome" || method === "android_firefox" || method === "desktop_chromium"
          ? "top-right"
          : method === "mac_safari"
            ? "top-center"
            : "none";

  return { os, browser, form, installed: standalone, method, spot, safari };
}

/** The guide can help on this device (and the app isn't already open from the home screen). */
export function canGuide(d: DeviceInfo): boolean {
  return !d.installed && d.method !== "none";
}

/** Short label for staff ("iPhone · Safari 26"). */
export function deviceName(d: Pick<DeviceInfo, "os" | "browser" | "safari">): string {
  const os = { ios: "iPhone", ipados: "iPad", android: "Android", mac: "Mac", windows: "Windows", linux: "Linux", chromeos: "Chromebook", other: "Other" }[d.os];
  const br = { safari: "Safari", chrome: "Chrome", edge: "Edge", firefox: "Firefox", samsung: "Samsung Internet", opera: "Opera", inapp: "In-app browser", other: "Browser" }[d.browser];
  return `${os} · ${br}${d.safari ? ` ${d.safari}` : ""}`;
}

/** Read the current browser (client only). */
export function currentDevice(): DeviceInfo | null {
  if (typeof navigator === "undefined" || typeof window === "undefined") return null;
  let standalone = false;
  try {
    standalone = window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: window-controls-overlay)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {}
  return detectDevice({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints ?? 0, standalone });
}
