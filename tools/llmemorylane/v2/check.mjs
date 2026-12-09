// End-to-end checks for v2, the map. `node tools/llmemorylane/v2/check.mjs` (exit 1 on any failure).
// Walk keys, deep links, overview and resume, click-to-fly, drag/wheel/pinch, phone swipe and
// pinch, reduced motion (cuts, no snow), snow in the winters, the hidden list and live region,
// virtualisation, no sideways scroll, the first-view budget, console errors and axe.

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }
let AXE = null;
try { AXE = readFileSync(new URL("../tests/node_modules/axe-core/axe.min.js", import.meta.url), "utf8"); } catch { /* axe optional */ }

const srv = await serve(0);
const URL0 = srv.base + (process.env.LLML_PATH ?? "v2/"); // LLML_PATH= after the release swap
const browser = await pw.chromium.launch();
let failed = 0;
const ok = (m) => console.log("  ok   " + m);
const bad = (m) => { failed++; console.log("  FAIL " + m); };
const expect = (c, m) => (c ? ok(m) : bad(m));

async function open(view, hash = "", { reduced = false } = {}) {
  const ctx = await browser.newContext({ ...view, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  const bytes = { gz: 0 };
  page.on("pageerror", (e) => bad(`page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) bad(`console: ${m.text()}`); });
  page.on("response", async (r) => {
    const u = r.url();
    if (r.status() >= 400) { if (!/photos-[ab]\.json$/.test(u)) bad(`${r.status()} ${u}`); return; }
    if (/\/(illus|photos)\/|\/data\/[^/]+\.json$/.test(u)) return;
    try { bytes.gz += gzipSync(await r.body()).length; } catch { /* */ }
  });
  await page.goto(URL0 + hash, { waitUntil: "networkidle" });
  await page.waitForSelector("body.ready");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return { ctx, page, bytes };
}
// at rest: no flight, and none about to start (a card may refit ~120 ms after arriving)
const idle = async (page) => {
  for (let k = 0; k < 2; k++) { await page.waitForFunction(() => !window.LLMemoryLane.busy, null, { timeout: 8000 }); await page.waitForTimeout(300); }
};
const L = (page) => page.evaluate(() => ({ i: window.LLMemoryLane.index, free: window.LLMemoryLane.free, cam: window.LLMemoryLane.camera, hash: location.hash, live: document.getElementById("live").textContent, cards: window.LLMemoryLane.cards(), n: window.LLMemoryLane.ids.length }));

const DESK = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

// ---------- desktop ----------
console.log("\ndesktop 1440x900");
{
  const { ctx, page, bytes } = await open(DESK);
  expect(bytes.gz < 150 * 1024, `first view ${(bytes.gz / 1024).toFixed(1)} KB gzipped (budget 150, without data, drawings, photos)`);
  let s = await L(page);
  expect(s.i === -1 && s.cam.z < 0.05, "lands on the whole map");
  // the magnifying glass over 1943–1990, and its stops are clickable
  expect(await page.isVisible(".magnifier.on"), "the magnifier shows over the early corner");
  const lensStop = await page.evaluate(() => { const a = document.querySelectorAll(".magnifier .mag-stop")[3]; const r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, n: document.querySelectorAll(".magnifier .mag-stop").length }; });
  await page.mouse.click(lensStop.x, lensStop.y); await idle(page);
  expect((await L(page)).i === 3, `clicking a stop in the lens flies there (${lensStop.n} stops in the lens)`);
  expect(!(await page.isVisible(".magnifier.on")), "the magnifier hides away from the whole map");
  await page.keyboard.press("o"); await idle(page);
  await page.evaluate(() => window.LLMemoryLane.go(-1 + 1, { cut: true }));
  await page.evaluate(() => { history.replaceState(null, "", location.pathname); });
  await page.reload({ waitUntil: "networkidle" }); await page.waitForSelector("body.ready"); await page.waitForTimeout(300);
  s = await L(page);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  await page.keyboard.press("ArrowRight"); await idle(page); await page.waitForTimeout(200);
  s = await L(page);
  expect(s.i === 0 && s.hash === "#" + ids[0], `→ starts the walk at ${ids[0]} (hash ${s.hash})`);
  expect(/Stop 1 of/.test(s.live), `live region: "${s.live}"`);
  await page.keyboard.press("ArrowRight"); await idle(page);
  await page.keyboard.press("Space"); await idle(page);
  s = await L(page);
  expect(s.i === 2, "→ and space step forward");
  await page.keyboard.press("ArrowLeft"); await idle(page);
  expect((await L(page)).i === 1, "← steps back");
  expect(s.cards < s.n, `virtualised: ${s.cards} of ${s.n} cards built`);
  await page.keyboard.press("o"); await idle(page);
  s = await L(page);
  expect(s.cam.z < 0.05 && s.free, "O shows the whole map");
  expect(await page.isVisible("#resume"), "'back to the walk' shows after leaving the walk");
  await page.keyboard.press("r"); await idle(page);
  s = await L(page);
  expect(s.i === 1 && !s.free, "R goes back to the walk where it left off");
  // drag
  await page.mouse.move(900, 500); await page.mouse.down();
  for (let k = 1; k <= 10; k++) await page.mouse.move(900 - k * 30, 500, { steps: 1 });
  await page.mouse.up(); await idle(page);
  s = await L(page);
  expect(s.free, "dragging takes the camera");
  // wheel notch zooms around the cursor, trackpad pinch too, trackpad scroll pans
  const z0 = s.cam.z;
  await page.mouse.move(720, 450); await page.mouse.wheel(0, 100); await idle(page);
  const z1 = (await L(page)).cam.z;
  expect(z1 < z0 * 0.9, `mouse wheel notch zooms out (${z0.toFixed(3)} → ${z1.toFixed(3)})`);
  await page.evaluate(() => { for (let k = 0; k < 10; k++) document.getElementById("map").dispatchEvent(new WheelEvent("wheel", { deltaY: -8, ctrlKey: true, clientX: 700, clientY: 400, bubbles: true, cancelable: true })); });
  const z2 = (await L(page)).cam.z;
  expect(z2 > z1 * 1.3, "trackpad pinch zooms in");
  const x0 = (await L(page)).cam.x;
  await page.evaluate(async () => { for (let k = 0; k < 6; k++) { document.getElementById("map").dispatchEvent(new WheelEvent("wheel", { deltaX: 12.5, deltaY: 3.25, clientX: 700, clientY: 400, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 16)); } });
  expect(Math.abs((await L(page)).cam.x - x0) > 1, "trackpad two-finger scroll pans");
  // click a card to fly to it (from a wider view, so neighbours are on screen)
  await page.evaluate(() => window.LLMemoryLane.go(20)); await idle(page);
  await page.keyboard.press("o"); await idle(page);
  const target = await page.evaluate(() => {
    for (const el of document.querySelectorAll(".ms")) {
      const i = +el.dataset.i;
      if (i === 20) continue;
      const r = el.querySelector(".pic").getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x > 20 && x < innerWidth - 20 && y > 180 && y < innerHeight - 100 && document.elementFromPoint(x, y)?.closest(".ms") === el) return { i, x, y };
    }
    return null;
  });
  if (target) { await page.mouse.click(target.x, target.y); await idle(page); expect((await L(page)).i === target.i, `clicking a neighbouring card flies to it (${target.i})`); }
  else bad("no neighbouring card on screen to click");
  // hidden list: focus flies the camera
  await page.evaluate(() => document.querySelectorAll("#stops a.go")[5].focus()); await idle(page);
  expect((await L(page)).i === 5, "focusing a milestone in the hidden list flies there");
  expect(await page.evaluate(() => document.querySelectorAll("#stops > li").length === window.LLMemoryLane.ids.length), "hidden ordered list mirrors the walk");
  expect(await page.evaluate(() => !!document.querySelector(".ms.kfocus")), "the focused milestone's card is ringed");
  await page.evaluate(() => document.activeElement.blur());
  // animated drawings: the framed stop only
  const animId = await page.evaluate(async () => {
    const list = await (await fetch((location.pathname.includes("/v2/") ? "../" : "") + "illus/anim.json")).json();
    return window.LLMemoryLane.ids.find((id) => list.includes(id) && !window.LLMemoryLane.hasPhoto(id));
  });
  if (animId) {
    await page.evaluate((id) => window.LLMemoryLane.go(window.LLMemoryLane.ids.indexOf(id)), animId); await idle(page); await page.waitForTimeout(600);
    const src = await page.evaluate(() => document.querySelector(".ms.here .pic > img").getAttribute("src"));
    expect(/\.anim\.svg/.test(src), `the framed stop's drawing animates (${animId})`);
    await page.keyboard.press("ArrowRight"); await idle(page);
    expect(await page.evaluate((id) => ![...document.querySelectorAll(".ms .pic > img")].some((im) => im.src.includes(id + ".anim")), animId), "and goes still when the walk moves on");
  } else bad("no stop with an animated drawing and no photo to test");
  // snow in a winter
  const winter = ids.indexOf("lighthill");
  if (winter >= 0) {
    await page.evaluate((i) => window.LLMemoryLane.go(i), winter); await idle(page); await page.waitForTimeout(1700);
    const px = await page.evaluate(() => { const c = document.querySelector(".snow"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
    expect(px > 200, `it snows in the first winter (${px} px)`);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways page scroll");
  if (AXE) {
    await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] } })).violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0].target}`));
    expect(!v.length, `axe: ${v.length ? v.join("; ") : "no violations"}`);
  }
  await ctx.close();
}

// ---------- deep link ----------
{
  const { ctx, page } = await open(DESK, "#alexnet");
  const s = await L(page);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  expect(s.i === ids.indexOf("alexnet"), "#alexnet opens on AlexNet");
  await page.evaluate(() => { location.hash = "#gpt-4"; }); await idle(page);
  expect((await L(page)).i === ids.indexOf("gpt-4"), "changing the hash flies there");
  await ctx.close();
}

// ---------- reduced motion ----------
console.log("\nreduced motion");
{
  const { ctx, page } = await open(DESK, "", { reduced: true });
  await page.keyboard.press("ArrowRight");
  const busy = await page.evaluate(() => window.LLMemoryLane.busy);
  expect(!busy && (await L(page)).i === 0, "steps cut instead of flying");
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  await page.evaluate((i) => window.LLMemoryLane.go(i), ids.indexOf("lighthill")); await page.waitForTimeout(1500);
  const px = await page.evaluate(() => { const c = document.querySelector(".snow"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  expect(px === 0, "no snow");
  await page.evaluate((i) => window.LLMemoryLane.go(i), ids.indexOf("now")); await page.waitForTimeout(800);
  expect(await page.evaluate(() => ![...document.querySelectorAll(".ms .pic > img")].some((im) => /\.anim\.svg/.test(im.src))), "no animated drawings");
  await ctx.close();
}

// ---------- phone ----------
for (const view of [PHONE, { ...PHONE, viewport: { width: 360, height: 740 } }]) {
  console.log(`\nphone ${view.viewport.width}x${view.viewport.height}`);
  const { ctx, page } = await open(view);
  const W = view.viewport.width, H = view.viewport.height;
  const c = await ctx.newCDPSession(page);
  const touch = async (pts) => {
    await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts[0].map(([x, y], id) => ({ x, y, id })) });
    for (const f of pts.slice(1)) { await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: f.map(([x, y], id) => ({ x, y, id })) }); await page.waitForTimeout(16); }
    await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await page.tap("#next"); await idle(page);
  expect((await L(page)).i === 0, "'start the walk' button");
  // quick flick left: next stop
  await touch(Array.from({ length: 6 }, (_, k) => [[W * 0.8 - k * 30, H * 0.55]]));
  await idle(page);
  const sw = await L(page);
  expect(sw.i === 1, `a quick swipe steps the walk (at ${sw.i}, free ${sw.free})`);
  // slow drag: pans
  await touch(Array.from({ length: 30 }, (_, k) => [[W * 0.5, H * 0.6 - k * 6]]));
  await idle(page);
  expect((await L(page)).free, "a slow one-finger drag pans the map");
  const z0 = (await L(page)).cam.z;
  await touch(Array.from({ length: 12 }, (_, k) => [[W / 2 - 30 - k * 8, H / 2], [W / 2 + 30 + k * 8, H / 2]]));
  await idle(page);
  const z1 = (await L(page)).cam.z;
  expect(z1 > z0 * 1.5, `pinch zooms (${z0.toFixed(3)} → ${z1.toFixed(3)})`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways page scroll");
  const spill = await page.evaluate(() => [...document.querySelectorAll(".hud, .walk")].map((e) => e.getBoundingClientRect()).filter((r) => r.left < -1 || r.right > innerWidth + 1).length);
  expect(!spill, "HUD and walk bar fit the screen");
  await ctx.close();
}

await browser.close();
await srv.close();
console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
