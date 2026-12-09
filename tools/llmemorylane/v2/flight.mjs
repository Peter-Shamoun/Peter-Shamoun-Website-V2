// Camera checks for v2: frame rate during flights, drags and zooms, and screenshot sequences of
// flights (with a fake clock, so frames are evenly spaced and nothing is skipped).
//
//   node tools/llmemorylane/v2/flight.mjs [--out dir] [--fps-only] [--shots-only] [--query "?layer=0"]
//
// Headless Chromium here has no GPU, so absolute fps is a floor; a laptop with a GPU does better.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes("--" + k);
const OUT = arg("out", "/tmp/v2-flight");
const Q = arg("query", "");
mkdirSync(OUT, { recursive: true });

const srv = await serve(0);
const URL = srv.base + (process.env.LLML_PATH ?? "v2/") + Q;
const browser = await pw.chromium.launch({ args: ["--enable-gpu-rasterization", "--ignore-gpu-blocklist"] });
const results = [];

async function open(view) {
  const ctx = await browser.newContext(view);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  return { ctx, page };
}
async function ready(page) {
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForSelector("body.ready");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
}
const idle = (page) => page.waitForFunction(() => !window.LLMemoryLane.busy, null, { timeout: 8000 }).then(() => page.waitForTimeout(300));

// record frame intervals while `act` runs, until the camera rests
async function measure(page, name, act) {
  await page.evaluate(() => {
    window.__ft = []; let last = performance.now();
    const gen = (window.__gen = (window.__gen || 0) + 1);
    const loop = (t) => { if (gen !== window.__gen) return; window.__ft.push(t - last); last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await act();
  await idle(page);
  const ft = await page.evaluate(() => { window.__gen++; return window.__ft.slice(1); });
  const moving = ft.slice(0, Math.max(1, ft.length - 18)); // drop the rest frames at the end
  const avg = moving.reduce((a, b) => a + b, 0) / moving.length;
  const sorted = [...moving].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
  const long = moving.filter((x) => x > 25).length;
  const r = { name, frames: moving.length, fps: +(1000 / avg).toFixed(1), p95: +p95.toFixed(1), over25ms: long };
  results.push(r);
  console.log(`  ${name.padEnd(34)} ${String(r.fps).padStart(5)} fps  p95 ${String(r.p95).padStart(5)} ms  >25ms: ${long}/${moving.length}`);
}

if (!has("shots-only")) {
  for (const view of [
    { name: "desktop", viewport: { width: 1440, height: 900 } },
    { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ]) {
    console.log(`\nfps, ${view.name}${Q ? " " + Q : ""}`);
    const { ctx, page } = await open(view);
    await ready(page);
    const go = (i) => page.evaluate((i) => window.LLMemoryLane.go(i), i);
    await measure(page, "overview -> first stop", () => go(0));
    await measure(page, "step (1 -> 2)", () => go(1));
    await measure(page, "step (21 -> 22, AlexNet -> word2vec)", async () => { await go(21); await idle(page); await page.evaluate(() => window.__ft.length = 0); await go(22); });
    await measure(page, "long arc (2 -> 41)", async () => { await go(2); await idle(page); await page.evaluate(() => window.__ft.length = 0); await go(41); });
    await measure(page, "long arc back (41 -> 3)", () => go(3));
    await measure(page, "to the whole map", () => page.evaluate(() => window.LLMemoryLane.overview()));
    await go(20); await idle(page);
    const W = view.viewport.width, H = view.viewport.height;
    await measure(page, "drag + fling", async () => {
      if (view.name === "phone") {
        const c = await ctx.newCDPSession(page);
        const tp = (type, x, y) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
        await tp("touchStart", W * 0.8, H * 0.5);
        for (let k = 1; k <= 20; k++) { await tp("touchMove", W * 0.8 - k * 12, H * 0.5 - k * 3); await page.waitForTimeout(16); }
        await tp("touchEnd");
      } else {
        await page.mouse.move(W * 0.7, H * 0.5);
        await page.mouse.down();
        for (let k = 1; k <= 24; k++) { await page.mouse.move(W * 0.7 - k * 22, H * 0.5 - k * 6); await page.waitForTimeout(16); }
        await page.mouse.up();
      }
    });
    if (view.name === "desktop") {
      await measure(page, "wheel zoom out (mouse notches)", async () => {
        await page.mouse.move(W / 2, H / 2);
        for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(50); }
      });
      await measure(page, "trackpad pinch in", async () => {
        for (let k = 0; k < 30; k++) { await page.evaluate(([x, y]) => document.getElementById("map").dispatchEvent(new WheelEvent("wheel", { deltaY: -6, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true })), [W * 0.4, H * 0.5]); await page.waitForTimeout(16); }
      });
    } else {
      await measure(page, "pinch zoom", async () => {
        const c = await ctx.newCDPSession(page);
        const tp = (type, d) => c.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: W / 2 - d, y: H / 2, id: 1 }, { x: W / 2 + d, y: H / 2, id: 2 }] });
        await tp("touchStart", 40);
        for (let k = 1; k <= 20; k++) { await tp("touchMove", 40 + k * 5); await page.waitForTimeout(16); }
        await tp("touchEnd", 0);
      });
    }
    await ctx.close();
  }
}

// screenshot sequences, on a fake clock
if (!has("fps-only")) {
  const seqs = [
    { name: "step-alexnet-to-word2vec", from: "alexnet", to: "word2vec" },
    { name: "step-llama-to-gpt4", from: "llama", to: "gpt-4" },
    { name: "arc-alexnet-to-gpt4", from: "alexnet", to: "gpt-4" },
  ];

  for (const view of [{ name: "desktop", viewport: { width: 1440, height: 900 } }, { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]) {
    for (const s of seqs) {
      if (view.name === "phone" && s.name !== "step-llama-to-gpt4") continue;
      const { ctx, page } = await open(view);
      await page.goto(URL, { waitUntil: "networkidle" });
      await page.waitForSelector("body.ready");
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate((id) => window.LLMemoryLane.go(window.LLMemoryLane.ids.indexOf(id), { cut: true }), s.from);
      await page.waitForTimeout(600);
      // hand-cranked clock: each shot is `dt` ms further into the flight
      await page.evaluate(() => { window.__llmlT = 0; window.__llmlNow = () => window.__llmlT; });
      await page.evaluate((id) => window.LLMemoryLane.go(window.LLMemoryLane.ids.indexOf(id)), s.to);
      const dir = join(OUT, `${view.name}-${s.name}`);
      mkdirSync(dir, { recursive: true });
      for (let f = 0; f <= 13; f++) {
        await page.waitForTimeout(250); // let images decode in real time
        await page.screenshot({ path: join(dir, `${String(f).padStart(2, "0")}.png`) });
        await page.evaluate((dt) => { window.__llmlT += dt; }, +arg("dt", 150));
      }
      console.log(`shots: ${dir}`);
      await ctx.close();
    }
  }
}

await browser.close();
await srv.close();
if (results.length) console.log("\n" + JSON.stringify(results));
