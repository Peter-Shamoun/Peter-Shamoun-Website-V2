// The page on a bad day: slow 3G (400 ms RTT, 400 kbit/s) with the CPU throttled 4x, on a phone.
// Reports first paint, when the map is ready, and the frame rate of the first flight.
//   node tools/llmemorylane/v2/stress.mjs   (LLML_PATH=<subpath> tests a page other than /llmemorylane/)
// Budgets: first contentful paint under 4 s, map ready under 9 s, first flight over 30 fps.

import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const srv = await serve(0);
const url = srv.base + (process.env.LLML_PATH ?? "");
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
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  await page.waitForSelector("body.ready", { timeout: 60000 });
  const readyMs = Date.now() - t0;
  const fcp = await page.evaluate(() => (performance.getEntriesByName("first-contentful-paint")[0] || {}).startTime || 0);
  const firstText = await page.evaluate(() => document.querySelector(".year").textContent);
  // the first flight, measured as it plays
  const fl = await page.evaluate(async () => {
    const ft = []; let last = performance.now(), on = true;
    const loop = (t) => { ft.push(t - last); last = t; if (on) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.LLMemoryLane.go(0);
    await new Promise((r) => setTimeout(r, 1600));
    on = false;
    const m = ft.slice(1); const avg = m.reduce((a, b) => a + b, 0) / m.length;
    return { fps: +(1000 / avg).toFixed(1), worst: Math.round(Math.max(...m)) };
  });
  const ok = fcp < 4000 && readyMs < 9000 && fl.fps > 30 && !errs.length;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: first paint ${(fcp / 1000).toFixed(1)} s ("${firstText}"), map ready ${(readyMs / 1000).toFixed(1)} s, first flight ${fl.fps} fps (worst frame ${fl.worst} ms)${errs.length ? ", errors: " + errs.join("; ") : ""}`);
  await ctx.close();
}
await browser.close();
await srv.close();
process.exit(bad ? 1 : 0);
