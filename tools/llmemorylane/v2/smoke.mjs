// Quick look at v2: console errors, a few screenshots. node smoke.mjs [outdir] [w] [h]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { serve } from "./serve.mjs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const OUT = process.argv[2] || "/tmp/v2-smoke";
const W = +process.argv[3] || 1440, H = +process.argv[4] || 900;
mkdirSync(OUT, { recursive: true });
const srv = await serve(0);
const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: W < 700, hasTouch: W < 700, deviceScaleFactor: W < 700 ? 2 : 1 });
const page = await ctx.newPage();
// FAKE_PHOTOS=1 stands in a photos-b.json with the alphago photo that is already on disk
if (process.env.FAKE_PHOTOS) await page.route("**/data/photos-b.json", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify([
  { id: "alphago", file: "alphago.webp", w: 640, h: 700, caption: "Lee Sedol at a press conference, Seoul, March 2016", author: "LG Electronics", licence: "CC BY 2.0", licence_url: "https://creativecommons.org/licenses/by/2.0/", source_url: "https://commons.wikimedia.org/", retrieved: "2026-12-09" },
  { id: "alexnet", file: "missing.webp", caption: "falls back to the drawing", author: "x", licence: "CC0" },
]) }));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console:", m.text()); });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
page.on("response", (r) => { if (r.status() >= 400) console.log(r.status(), r.url()); });
await page.goto(srv.base + (process.env.LLML_PATH ?? "v2/") + (process.argv[5] || ""), { waitUntil: "networkidle" });
await page.waitForSelector("body.ready");
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const idle = () => page.waitForFunction(() => !window.LLMemoryLane.busy, null, { timeout: 5000 }).then(() => page.waitForTimeout(350));
await page.screenshot({ path: `${OUT}/0-overview.png` });
const stops = (process.argv[6] || "0,1,15,16,25,26,29").split(",").map(Number);
for (const i of stops) {
  await page.evaluate((i) => window.LLMemoryLane.go(i), i);
  await idle();
  await page.screenshot({ path: `${OUT}/stop-${String(i).padStart(2, "0")}.png` });
}
console.log("cards mounted:", await page.evaluate(() => window.LLMemoryLane.cards()));
await browser.close();
await srv.close();
