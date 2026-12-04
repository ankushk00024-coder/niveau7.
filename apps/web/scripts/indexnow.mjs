#!/usr/bin/env node
/**
 * IndexNow ping (audit E5): tells Bing (and through it ChatGPT Search / Copilot), Yandex, Naver and Seznam that pages changed.
 * Runs after each production deploy (.github/workflows/indexnow.yml). Reads every URL from the live sitemap, or takes URLs as
 * arguments: node scripts/indexnow.mjs https://www.parle7.com/pricing
 * The key is public by design: it is the file public/<key>.txt that proves we own the site.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://www.parle7.com";
const pub = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const keyFile = readdirSync(pub).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error("IndexNow key file missing in public/");
const key = readFileSync(join(pub, keyFile), "utf8").trim();

let urls = process.argv.slice(2);
if (!urls.length) {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
if (!urls.length) throw new Error("no URLs to submit");

const r = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "www.parle7.com", key, keyLocation: `${SITE}/${keyFile}`, urlList: urls }),
});
console.log(`IndexNow: ${r.status} for ${urls.length} URLs`);
if (r.status >= 400) process.exit(1);
