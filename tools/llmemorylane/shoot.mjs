// Screenshots and smoke tests for /llmemorylane/.
//
//   python3 -m http.server 8374 --directory static &
//   node tools/llmemorylane/shoot.mjs [--url http://localhost:8374/llmemorylane/] [--out /tmp/llml-shots] [--extra id,id]
//
// Takes the intro, the first three milestones, the first winter stop and the outro at
// 1440x900 and 390x844; checks wheel (with a fake inertial trackpad tail), keys, swipe and
// deep links; adds up the first-view bytes; and fails on console errors. 404s for
// illus/*.svg and data/events.json are expected while those files are being written,
// so they are listed but do not fail the run.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { tmpdir } from "node:os";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg("url", "http://localhost:8374/llmemorylane/");
const OUT = arg("out", join(tmpdir(), "llml-shots"));
mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: "phone", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];

const problems = [];
const expected404 = new Set();
const fail = (m) => { problems.push(m); console.log("  FAIL " + m); };
const ok = (m) => console.log("  ok   " + m);

const browser = await pw.chromium.launch();

async function open(view, hash = "") {
  const ctx = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, isMobile: view.isMobile, hasTouch: view.hasTouch });
  const page = await ctx.newPage();
  const bytes = { raw: 0, gz: 0 };
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (/Failed to load resource: .*404/.test(m.text())) return; // judged by URL below
    fail(`${view.name} console: ${m.text()}`);
  });
  page.on("pageerror", (e) => fail(`${view.name} page error: ${e.message}`));
  page.on("response", async (r) => {
    const u = r.url();
    if (r.status() === 404) {
      if (/\/llmemorylane\/(illus\/[^/]+\.svg|data\/events\.json)$/.test(u)) expected404.add(u.replace(/^.*\/llmemorylane\//, ""));
      else fail(`404 ${u}`);
      return;
    }
    // the first-view budget is the critical path: data/*.json loads after first paint, illustrations lazily
    if (/\/illus\/|\/data\/[^/]+\.json$/.test(u)) return;
    try { const b = await r.body(); bytes.raw += b.length; bytes.gz += gzipSync(b).length; } catch { /* redirects etc. */ }
  });
  await page.goto(BASE + hash, { waitUntil: "networkidle" });
  await page.waitForSelector("body.ready");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  return { ctx, page, bytes };
}

const current = (page) => page.evaluate(() => ({ hash: location.hash, i: +document.querySelector(".stop.current").dataset.i, live: document.getElementById("live").textContent }));

for (const view of VIEWS) {
  console.log(`\n${view.name} ${view.viewport.width}x${view.viewport.height}`);
  const { ctx, page, bytes } = await open(view);
  console.log(`  first view (critical path, without data/*.json): ${(bytes.raw / 1024).toFixed(1)} KB raw, ${(bytes.gz / 1024).toFixed(1)} KB gzipped`);
  if (bytes.gz > 150 * 1024) fail(`first view over 150 KB gzipped`);

  const stops = await page.evaluate(() => window.LLMemoryLane.stops);
  const events = stops.filter((s) => s.type === "event");
  await page.screenshot({ path: join(OUT, `${view.name}-0-intro.png`) });

  // no horizontal page scroll
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (sw > 0) fail(`page scrolls sideways by ${sw}px`); else ok("no sideways page scroll");

  // keys: ArrowRight from the intro goes to the first milestone and updates the hash
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  let c = await current(page);
  if (c.i === 1 && c.hash === "#" + stops[1].id) ok(`ArrowRight -> ${c.hash}, live: "${c.live}"`); else fail(`ArrowRight landed on ${JSON.stringify(c)}`);

  if (!view.hasTouch) {
    // one trackpad flick with a long inertial tail must move exactly one stop
    await page.mouse.move(700, 450);
    // dispatched in the page at 60 Hz: Playwright's mouse.wheel round-trips make the gaps irregular,
    // so its big early deltas look like mouse-wheel notches (see the wheel section below)
    await page.evaluate(() => new Promise((res) => {
      let k = 0;
      const t = setInterval(() => {
        window.dispatchEvent(new WheelEvent("wheel", { deltaY: Math.max(0.5, 60 * Math.pow(0.93, k)), bubbles: true, cancelable: true }));
        if (++k >= 70) { clearInterval(t); res(); }
      }, 16);
    }));
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.i === 2) ok("trackpad flick with inertia moved one stop"); else fail(`trackpad flick moved to stop ${c.i}, wanted 2`);
    await page.keyboard.press("Home");
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.i === 0 && c.hash === "") ok("Home -> intro, hash cleared"); else fail(`Home landed on ${JSON.stringify(c)}`);
    // a long jump cuts to the end instead of flying past every stop
    await page.evaluate(() => {
      window.__seen = new Set();
      const t0 = performance.now();
      const look = () => {
        document.querySelectorAll(".stage .stop").forEach((a) => { if (a.style.visibility !== "hidden") window.__seen.add(a.dataset.i); });
        if (performance.now() - t0 < 1200) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.keyboard.press("End");
    await page.waitForTimeout(1300);
    c = await current(page);
    const seen = await page.evaluate(() => window.__seen.size);
    if (c.hash === "#end") ok("End -> outro"); else fail(`End landed on ${JSON.stringify(c)}`);
    if (seen <= 4) ok(`End cut straight there (${seen} stops shown on the way)`); else fail(`End flew past ${seen} stops`);
    const dom = await page.evaluate(() => ({ nodes: document.querySelectorAll("*").length, articles: document.querySelectorAll(".stage .stop").length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }));
    console.log(`  dom: ${dom.nodes} elements, ${dom.articles} articles built of ${stops.length}, JS heap ${dom.heap} MB`);
    if (dom.articles > 14) fail(`${dom.articles} articles in the DOM; virtualisation is off`);
    // the gauge runs off its scale and zooms out
    const rz = stops.findIndex((s) => s.rezoom && s.type === "event");
    if (rz > 0) {
      await page.evaluate((i) => window.LLMemoryLane.go(i), rz - 1);
      await page.waitForTimeout(1300);
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(900);
      const over = await page.evaluate(() => document.querySelector(".readout").classList.contains("over"));
      await page.screenshot({ path: join(OUT, `${view.name}-6-offscale-${stops[rz].id}.png`) });
      await page.waitForTimeout(2000);
      const after = await page.evaluate(() => document.querySelector(".readout").classList.contains("over"));
      await page.screenshot({ path: join(OUT, `${view.name}-6-rezoomed-${stops[rz].id}.png`) });
      if (over && !after) ok(`gauge ran off the scale at ${stops[rz].id}, then zoomed out`); else fail(`off-scale moment at ${stops[rz].id}: over=${over} after=${after}`);
    }
  } else {
    // swipe left with a real touch sequence
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", 320, 420);
    for (let x = 320; x >= 120; x -= 25) { await touch("touchMove", x, 424); await page.waitForTimeout(16); }
    await touch("touchEnd");
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.i === 2) ok(`swipe left -> ${c.hash}`); else fail(`swipe landed on ${JSON.stringify(c)}`);
  }
  await ctx.close();

  // deep links: three milestones, the first winter stop, the outro
  const picks = events.slice(0, 3).map((e, k) => [`${k + 1}-${e.id}`, "#" + e.id]);
  const winter = events.find((e) => /^winter/.test(e.era));
  if (winter) picks.push([`4-winter-${winter.id}`, "#" + winter.id]); else fail("no winter stop in the data");
  picks.push(["5-outro", "#end"]);
  const card = stops.find((s) => s.type === "era" && /^winter/.test(s.era)) || stops.find((s) => s.type === "era");
  if (card) picks.push([`7-card-${card.id}`, "#" + card.id]);
  const rev = stops.find((s) => s.reveal);
  if (rev) picks.push([`8-reveal-${rev.id}`, "#" + rev.id]);
  const cl = stops.find((s) => s.claimed);
  if (cl) picks.push([`9-claimed-${cl.id}`, "#" + cl.id]);
  for (const id of (arg("extra", "") || "").split(",").filter(Boolean)) picks.push([`x-${id}`, "#" + id]);
  for (const [name, hash] of picks) {
    const o = await open(view, hash);
    if (name.includes("winter")) {
      await o.page.waitForTimeout(1800); // let the snow fade in
      const snow = await o.page.evaluate(() => { const c = document.querySelector(".snow"); return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0); });
      if (snow) ok("snow is falling in the winter"); else fail("no snow in the winter");
    }
    if (stops.find((s) => "#" + s.id === hash && s.rung)) await o.page.waitForTimeout(3600); // let the zoom-out rung finish
    const at = await current(o.page);
    if (at.hash !== hash) fail(`deep link ${hash} landed on ${at.hash}`);
    const over = await o.page.evaluate(() => { const a = document.querySelector(".stop.current"); return a.scrollHeight - a.clientHeight; });
    if (over > 0) console.log(`  note ${name}: text scrolls by ${over}px`);
    await o.page.screenshot({ path: join(OUT, `${view.name}-${name}.png`) });
    await o.ctx.close();
  }
}

// ---- layout guards from the critic's issues (#10, #11, #13) ----
console.log("\nlayout guards");
for (const w of [1280, 1440, 1920, 2560]) {
  const o = await open({ name: `title-${w}`, viewport: { width: w, height: Math.round(w * 0.5625) }, deviceScaleFactor: 1 });
  const fit = await o.page.evaluate(() => { const t = document.querySelector(".intro .title"); return [t.scrollWidth, t.clientWidth]; });
  if (fit[0] <= fit[1]) ok(`intro title fits at ${w}px (${fit[0]} <= ${fit[1]})`); else fail(`intro title clipped at ${w}px: ${fit[0]} > ${fit[1]}`);
  await o.ctx.close();
}
for (const w of [360, 390]) {
  const v = { name: `readout-${w}`, viewport: { width: w, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const o = await open(v, "#riemann-alpoge");
  const out = await o.page.evaluate(() => [...document.querySelectorAll(".readout *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 0.5 && getComputedStyle(e).opacity !== "0" && !e.closest(".off, .sr-only"); }).map((e) => e.className.baseVal ?? e.className));
  if (!out.length) ok(`readout stays inside ${w}px`); else fail(`readout spills past ${w}px: ${[...new Set(out)].join(", ")}`);
  await o.ctx.close();
}
{
  const o = await open({ name: "laptop", viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const ids = await o.page.evaluate(() => window.LLMemoryLane.ids);
  const over = [];
  for (let i = 1; i < ids.length; i++) {
    await o.page.evaluate((k) => window.LLMemoryLane.go(k), i);
    await o.page.waitForTimeout(120);
    const d = await o.page.evaluate(() => { const t = document.querySelector(".stop.current .text"); return t ? t.scrollHeight - t.clientHeight : 0; });
    if (d > 2) over.push(`${ids[i]} (${d}px)`);
  }
  if (!over.length) ok("every stop fits at 1366x768 with read more closed"); else fail(`text overflows at 1366x768: ${over.join(", ")}`);
  await o.ctx.close();
}

// ---- wheel regressions (#15) ----
console.log("\nwheel");
{
  const o = await open(VIEWS[0], "#alexnet");
  const start = await o.page.evaluate(() => window.LLMemoryLane.index);
  const run = async (label, want, fn) => {
    await o.page.evaluate((s) => window.LLMemoryLane.go(s), start);
    await o.page.waitForTimeout(900);
    await o.page.evaluate(fn);
    await o.page.waitForTimeout(1300);
    const got = (await o.page.evaluate(() => window.LLMemoryLane.index)) - start;
    if (want(got)) ok(`${label}: moved ${got}`); else fail(`${label}: moved ${got}`);
  };
  const fire = `(evs) => new Promise((res) => { let i = 0; const go = () => { if (i >= evs.length) return res(); const [dy, mode, wait] = evs[i++]; window.dispatchEvent(new WheelEvent("wheel", { deltaY: dy, deltaMode: mode, bubbles: true, cancelable: true })); setTimeout(go, wait); }; go(); })`;
  const flick = Array.from({ length: 90 }, (_, k) => [Math.max(0.5, 80 * Math.pow(0.95, k)), 0, 16]);
  await run("one inertial trackpad flick", (g) => g === 1, new Function(`return (${fire})(${JSON.stringify(flick)})`));
  await run("two flicks, second during the first's tail", (g) => g === 2, new Function(`return (${fire})(${JSON.stringify([...flick.slice(0, 40), ...flick])})`));
  await run("5 mouse notches 150 ms apart", (g) => g === 5, new Function(`return (${fire})(${JSON.stringify(Array(5).fill([100, 0, 150]))})`));
  await run("5 mouse notches 50 ms apart", (g) => g >= 3 && g <= 5, new Function(`return (${fire})(${JSON.stringify(Array(5).fill([100, 0, 50]))})`));
  await run("5 line-mode notches (Firefox)", (g) => g === 5, new Function(`return (${fire})(${JSON.stringify(Array(5).fill([3, 1, 120]))})`));
  await run("steady two-finger scroll, 4 px/frame for 3 s", (g) => g >= 3, new Function(`return (${fire})(${JSON.stringify(Array(180).fill([4, 0, 16]))})`));
  await o.ctx.close();
}

await browser.close();
if (expected404.size) console.log(`\nexpected 404s (not written yet): ${[...expected404].sort().join(", ")}`);
console.log(`\nscreenshots in ${OUT}`);
if (problems.length) { console.log(`\n${problems.length} problem(s)`); process.exit(1); }
console.log("\nall good");
