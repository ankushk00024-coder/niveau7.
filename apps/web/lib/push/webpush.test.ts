import { describe, expect, it } from "vitest";
import { b64u, decryptPayload, encryptPayload, generateVapid, unb64u, vapidAuth } from "./webpush";

async function browserSub() {
  const ua = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const p256dh = b64u(await crypto.subtle.exportKey("raw", ua.publicKey));
  return { ua, auth, sub: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh, auth: b64u(auth) } };
}

describe("web push", () => {
  it("base64url round-trips", () => {
    const b = crypto.getRandomValues(new Uint8Array(33));
    expect(unb64u(b64u(b))).toEqual(b);
  });

  it("encrypts a payload the browser can decrypt (aes128gcm)", async () => {
    const { ua, auth, sub } = await browserSub();
    const msg = new TextEncoder().encode(JSON.stringify({ title: "Your 12-day streak ends at midnight", body: "🔥" }));
    const body = await encryptPayload(sub, msg);
    expect(body[16] << 24 | body[17] << 16 | body[18] << 8 | body[19]).toBe(4096);
    expect(body[20]).toBe(65);
    const plain = await decryptPayload(body, ua, auth);
    expect(new TextDecoder().decode(plain)).toContain("12-day streak");
  });

  it("rejects malformed subscription keys", async () => {
    await expect(encryptPayload({ p256dh: "abc", auth: "def" }, new Uint8Array([1]))).rejects.toThrow("bad_subscription_keys");
  });

  it("signs a VAPID JWT for the push service origin that verifies with the public key", async () => {
    const keys = await generateVapid();
    expect(unb64u(keys.publicKey)).toHaveLength(65);
    const h = await vapidAuth("https://fcm.googleapis.com/fcm/send/abc", keys, "mailto:hello@parle7.com", 1_800_000_000_000);
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h)!;
    expect(m).toBeTruthy();
    const claims = JSON.parse(new TextDecoder().decode(unb64u(m[2])));
    expect(claims).toMatchObject({ aud: "https://fcm.googleapis.com", sub: "mailto:hello@parle7.com", exp: 1_800_000_000 + 43_200 });
    const pub = await crypto.subtle.importKey("raw", unb64u(m[4]), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, unb64u(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
    expect(ok).toBe(true);
  });
});
