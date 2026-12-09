// v3 on a bad day: slow 3G (400 ms RTT, 400 kbit/s) with the CPU throttled 4x on a phone, and
// fast 3G with 4x CPU on a laptop. Reports first paint, when the track is ready, when the first
// picture has arrived, and the frame rate of gliding through five pictures.
//   node tools/llmemorylane/v3/stress.mjs
// Budgets: first paint under 4 s, track ready under 9 s, first picture under 12 s, glide over 30 fps.

import { createRequire } from "node:module";
import { serve } from "../v2/serve.mjs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const srv = await serve(0);
const url = srv.base + (process.env.LLML_V3_PATH ?? "v3/");
const browser = await pw.chromium.launch();
let bad = 0;
for (const [name, view, net] of [
  ["phone, slow 3G, 4x CPU", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, { latency: 400, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 }],
  ["laptop, fast 3G, 4x CPU", { viewport: { width: 1440, height: 900 } }, { latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 90 * 1024 }],
]) {
  const ctx = await browser.newContext(view);
  const page = await ctx.newPage();
  const c = await ctx.newCDPSession(page);
  await c.send("Network.enable");
  await c.send("Network.emulateNetworkConditions", { offline: false, ...net });
  await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("response", (r) => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  await page.waitForSelector("html.ready", { timeout: 60000 });
  const readyMs = Date.now() - t0;
  const fcp = await page.evaluate(() => (performance.getEntriesByName("first-contentful-paint")[0] || {}).startTime || 0);
  // the first picture, as you'd meet it: go there and wait for it to decode
  await page.evaluate(() => window.__v3.goTo(0, true));
  await page.waitForFunction(() => { const i = window.__v3.stops[0].img; return i.complete && i.naturalWidth > 0; }, null, { timeout: 60000 });
  const picMs = Date.now() - t0;
  const first = await page.evaluate(() => { const i = window.__v3.stops[0].img; return i.currentSrc.split("/").pop(); });
  // glide picture to picture five times and time the frames
  const fl = await page.evaluate(async () => {
    const ft = []; let last = performance.now(), on = true;
    const loop = (t) => { ft.push(t - last); last = t; if (on) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    for (let i = 1; i <= 5; i++) { window.__v3.goTo(i); await new Promise((r) => setTimeout(r, 450)); }
    on = false;
    const m = ft.slice(1); const avg = m.reduce((a, b) => a + b, 0) / m.length;
    return { fps: +(1000 / avg).toFixed(1), worst: Math.round(Math.max(...m)) };
  });
  const ok = fcp < 4000 && readyMs < 9000 && picMs < 12000 && fl.fps > 30 && !errs.length;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: first paint ${(fcp / 1000).toFixed(1)} s, track ready ${(readyMs / 1000).toFixed(1)} s, first picture ${(picMs / 1000).toFixed(1)} s (${first}), gliding ${fl.fps} fps (worst frame ${fl.worst} ms)${errs.length ? ", errors: " + errs.join("; ") : ""}`);
  await ctx.close();
}
await browser.close();
await srv.close();
process.exit(bad ? 1 : 0);
