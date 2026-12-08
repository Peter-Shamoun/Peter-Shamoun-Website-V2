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
    if (/\/illus\//.test(u)) return; // illustrations are not part of the first-view budget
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
  console.log(`  first view: ${(bytes.raw / 1024).toFixed(1)} KB raw, ${(bytes.gz / 1024).toFixed(1)} KB gzipped`);
  if (bytes.gz > 150 * 1024) fail(`first view over 150 KB gzipped`);

  const data = await page.evaluate(async () => {
    for (const u of ["data/events.json", "data/fixture.json"]) { const r = await fetch(u); if (r.ok) return r.json(); }
    return [];
  });
  await page.screenshot({ path: join(OUT, `${view.name}-0-intro.png`) });

  // no horizontal page scroll
  const sw = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (sw > 0) fail(`page scrolls sideways by ${sw}px`); else ok("no sideways page scroll");

  // keys: ArrowRight from the intro goes to the first milestone and updates the hash
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  let c = await current(page);
  if (c.i === 1 && c.hash === "#" + data[0].id) ok(`ArrowRight -> ${c.hash}, live: "${c.live}"`); else fail(`ArrowRight landed on ${JSON.stringify(c)}`);

  if (!view.hasTouch) {
    // one trackpad flick with a long inertial tail must move exactly one stop
    await page.mouse.move(700, 450);
    for (let k = 0; k < 70; k++) { await page.mouse.wheel(0, Math.max(1, 60 * Math.pow(0.93, k))); await page.waitForTimeout(12); }
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.i === 2) ok("trackpad flick with inertia moved one stop"); else fail(`trackpad flick moved to stop ${c.i}, wanted 2`);
    await page.keyboard.press("Home");
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.i === 0 && c.hash === "") ok("Home -> intro, hash cleared"); else fail(`Home landed on ${JSON.stringify(c)}`);
    await page.keyboard.press("End");
    await page.waitForTimeout(900);
    c = await current(page);
    if (c.hash === "#end") ok("End -> outro"); else fail(`End landed on ${JSON.stringify(c)}`);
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
  const picks = data.slice(0, 3).map((e, k) => [`${k + 1}-${e.id}`, "#" + e.id]);
  const winter = data.find((e) => /^winter/.test(e.era));
  if (winter) picks.push([`4-winter-${winter.id}`, "#" + winter.id]); else fail("no winter stop in the data");
  picks.push(["5-outro", "#end"]);
  for (const id of (arg("extra", "") || "").split(",").filter(Boolean)) picks.push([`x-${id}`, "#" + id]);
  for (const [name, hash] of picks) {
    const o = await open(view, hash);
    if (name.includes("winter")) {
      await o.page.waitForTimeout(1800); // let the snow fade in
      const snow = await o.page.evaluate(() => { const c = document.querySelector(".snow"); return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0); });
      if (snow) ok("snow is falling in the winter"); else fail("no snow in the winter");
    }
    const at = await current(o.page);
    if (at.hash !== hash) fail(`deep link ${hash} landed on ${at.hash}`);
    const over = await o.page.evaluate(() => { const a = document.querySelector(".stop.current"); return a.scrollHeight - a.clientHeight; });
    if (over > 0) console.log(`  note ${name}: text scrolls by ${over}px`);
    await o.page.screenshot({ path: join(OUT, `${view.name}-${name}.png`) });
    await o.ctx.close();
  }
}

await browser.close();
if (expected404.size) console.log(`\nexpected 404s (not written yet): ${[...expected404].sort().join(", ")}`);
console.log(`\nscreenshots in ${OUT}`);
if (problems.length) { console.log(`\n${problems.length} problem(s)`); process.exit(1); }
console.log("\nall good");
