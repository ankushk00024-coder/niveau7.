import { describe, expect, it } from "vitest";
import { canGuide, detectDevice, deviceName } from "./device";
import { STEPS } from "./steps";

const UA = {
  iphone26: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
  iphone17: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneInsta: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0",
  ipadOs: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0",
  winChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winEdge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  macFirefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.5; rv:131.0) Gecko/20100101 Firefox/131.0",
};

describe("detectDevice", () => {
  it("iPhone Safari 26 → ••• at the bottom right", () => {
    const d = detectDevice({ ua: UA.iphone26, touchPoints: 5 });
    expect(d).toMatchObject({ os: "ios", browser: "safari", form: "phone", method: "ios_safari_26", spot: "bottom-right", safari: 26 });
  });
  it("older iPhone Safari → Share in the bottom middle", () => {
    expect(detectDevice({ ua: UA.iphone17, touchPoints: 5 })).toMatchObject({ method: "ios_safari", spot: "bottom-center" });
  });
  it("iPhone Chrome → Share in the address bar", () => {
    expect(detectDevice({ ua: UA.iphoneChrome })).toMatchObject({ browser: "chrome", method: "ios_chrome", spot: "top-right" });
  });
  it("in-app browsers must open Safari/Chrome first", () => {
    expect(detectDevice({ ua: UA.iphoneInsta })).toMatchObject({ browser: "inapp", method: "inapp", spot: "none" });
  });
  it("iPad reporting a Mac user agent", () => {
    expect(detectDevice({ ua: UA.ipadOs, touchPoints: 5 })).toMatchObject({ os: "ipados", form: "tablet", method: "ipad_safari", spot: "top-right" });
  });
  it("Android Chrome / Samsung / Firefox", () => {
    expect(detectDevice({ ua: UA.android })).toMatchObject({ os: "android", form: "phone", method: "android_chrome", spot: "top-right" });
    expect(detectDevice({ ua: UA.samsung })).toMatchObject({ browser: "samsung", method: "android_samsung", spot: "bottom-right" });
    expect(detectDevice({ ua: UA.androidFirefox })).toMatchObject({ browser: "firefox", method: "android_firefox" });
  });
  it("computers: Chrome/Edge install, Mac Safari dock, Firefox can't", () => {
    expect(detectDevice({ ua: UA.winChrome })).toMatchObject({ os: "windows", form: "desktop", method: "desktop_chromium" });
    expect(detectDevice({ ua: UA.winEdge })).toMatchObject({ browser: "edge", method: "desktop_chromium" });
    expect(detectDevice({ ua: UA.macSafari, touchPoints: 0 })).toMatchObject({ os: "mac", method: "mac_safari", spot: "top-center" });
    const ff = detectDevice({ ua: UA.macFirefox });
    expect(ff.method).toBe("none");
    expect(canGuide(ff)).toBe(false);
  });
  it("opened from the home screen → no guide", () => {
    const d = detectDevice({ ua: UA.iphone26, standalone: true });
    expect(d.installed).toBe(true);
    expect(canGuide(d)).toBe(false);
  });
  it("every guided method has 3–4 steps in both languages", () => {
    for (const [m, steps] of Object.entries(STEPS)) {
      expect(steps.length, m).toBeGreaterThanOrEqual(3);
      expect(steps.length, m).toBeLessThanOrEqual(4);
      for (const s of steps) expect(s.title.en && s.title.fr, m).toBeTruthy();
    }
  });
  it("staff label", () => {
    expect(deviceName(detectDevice({ ua: UA.iphone26 }))).toBe("iPhone · Safari 26");
    expect(deviceName(detectDevice({ ua: UA.samsung }))).toBe("Android · Samsung Internet");
  });
});

import { installSteps, render } from "@/lib/email/templates";
describe("install reminder e-mail", () => {
  it("uses the learner's browser steps and links to the in-app guide", () => {
    const m = render("install_app", { locale: "en", name: "Asha Rao", appUrl: "https://www.parle7.com", method: "ios_safari_26" });
    expect(m.subject).toContain("home screen");
    expect(m.html).toContain("https://www.parle7.com/app?install=1");
    expect(m.text).toContain("tap ••• at the bottom right");
    const f = render("install_app", { locale: "fr", appUrl: "https://www.parle7.com", method: "android_chrome" });
    expect(f.text).toContain("touchez ⋮");
    expect(installSteps("unknown", "en")).toHaveLength(3);
  });
});
