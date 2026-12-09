// The live page in Chromium (curl gets Vercel's bot challenge, a 403): status, stop count, noindex, failed
// requests, and whether the live events.json matches this checkout.
//   node tools/llmemorylane/v2/live.mjs [url]     (default https://www.petershamoun.com/llmemorylane/)
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }
const url = process.argv[2] || "https://www.petershamoun.com/llmemorylane/";
const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const bad = [];
p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
p.on("pageerror", (e) => bad.push("pageerror " + e.message));
const res = await p.goto(url, { waitUntil: "networkidle" });
await p.waitForSelector("body.ready", { timeout: 30000 });
console.log(res.status(), url, JSON.stringify(await p.evaluate(() => ({ stops: window.LLMemoryLane.ids.length, robots: document.querySelector('meta[name="robots"]')?.content, title: document.title }))));
if (!/\/v1\/$/.test(url)) {
  const live = await p.evaluate(async () => (await fetch("data/events.json", { cache: "no-store" })).text());
  const local = readFileSync(new URL("../../../static/llmemorylane/data/events.json", import.meta.url), "utf8");
  console.log(live === local ? "events.json: live matches this checkout" : "events.json: live DIFFERS from this checkout (still deploying, or not pushed)");
}
console.log(bad.length ? bad.join("\n") : "no failed requests or page errors");
await b.close();
