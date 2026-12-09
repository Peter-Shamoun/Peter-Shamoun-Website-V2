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
const URL0 = srv.base + (process.env.LLML_PATH ?? ""); // the released page; LLML_PATH=<subpath> to test another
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
  await page.mouse.move(500, 500); await page.mouse.down(); // on the picture side, not the reading sheet
  for (let k = 1; k <= 10; k++) await page.mouse.move(500 - k * 30, 500, { steps: 1 });
  await page.mouse.up(); await idle(page);
  s = await L(page);
  expect(s.free, "dragging takes the camera");
  // wheel notch zooms around the cursor, trackpad pinch too, trackpad scroll pans
  const z0 = s.cam.z;
  await page.mouse.move(400, 450); await page.mouse.wheel(0, 100); await idle(page);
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


// ---------- round 3: size, more, ending, honest readout, roll, zoom cap, overview layout ----------
console.log("\nround 3");
{
  const { ctx, page } = await open(DESK);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  const go = async (id, opt) => { await page.evaluate(([i, o]) => window.LLMemoryLane.go(i, o), [ids.indexOf(id), opt]); await idle(page); };
  // the walk shows size: GPT-4's card takes more of the screen than AlexNet's, and the step into it pulls back first
  const share = () => page.evaluate(() => { const r = document.querySelector(".ms.here .pic").getBoundingClientRect(); return r.width * r.height / (innerWidth * innerHeight); });
  await go("alexnet", { cut: true }); const sA = await share();
  await go("gpt-4", { cut: true }); const sG = await share();
  expect(sG > sA * 1.15, `GPT-4's card fills more of the screen than AlexNet's (${(sG * 100).toFixed(0)}% vs ${(sA * 100).toFixed(0)}%)`);
  await go(ids[ids.indexOf("gpt-4") - 1], { cut: true });
  await page.evaluate(() => window.LLMemoryLane.step(1));
  let minZ = 9;
  for (let k = 0; k < 40; k++) { minZ = Math.min(minZ, (await L(page)).cam.z); await page.waitForTimeout(40); }
  await idle(page);
  const zG = (await L(page)).cam.z;
  expect(minZ < zG * 0.7, `stepping into GPT-4 pulls back to show both cards first (z ${minZ.toFixed(3)} → ${zG.toFixed(3)})`);
  // roll never more than 4°
  let maxR = 0;
  for (const id of ["lenet", "resnet", "gpt-3", "chatgpt", "gpt-4"]) { if (ids.includes(id)) { await go(id, { cut: true }); maxR = Math.max(maxR, Math.abs((await L(page)).cam.r)); } }
  expect(maxR <= 0.0702, `camera roll stays within 4° (max ${(maxR * 57.3).toFixed(1)}°)`);
  // digits mid-flight belong to real stops only
  await go("alexnet", { cut: true });
  const real = new Set();
  for (const id of ["alexnet", "word2vec"]) { await go(id, { cut: true }); real.add(await page.evaluate(() => document.querySelector(".flop").textContent)); }
  await go("alexnet", { cut: true });
  await page.evaluate((i) => window.LLMemoryLane.go(i), ids.indexOf("word2vec"));
  const seen = new Set();
  for (let k = 0; k < 30; k++) { seen.add(await page.evaluate(() => document.querySelector(".flop").textContent)); await page.waitForTimeout(30); }
  await idle(page);
  const fake = [...seen].filter((t) => !real.has(t));
  expect(!fake.length, `no in-between compute figures mid-flight${fake.length ? ": " + fake.join(" | ") : ""}`);
  // undisclosed, not "no training run"
  if (ids.includes("o1")) {
    await go("o1", { cut: true });
    const t = await page.evaluate(() => document.querySelector(".flop").textContent + " / " + document.querySelector(".compare").textContent);
    expect(/undisclosed/i.test(t) && !/No training run/.test(t), `o1's gauge: "${t}"`);
  }
  // read more: Enter turns the reading sheet to the longer story and the camera leans in; ↑ comes back
  await go("alexnet");
  const z0 = (await L(page)).cam;
  await page.keyboard.press("Enter"); await idle(page);
  const z1 = (await L(page)).cam;
  expect(/more of the story/.test(await page.textContent(".reader")) && z1.z > z0.z * 1.1, "Enter opens 'more' on the sheet and the camera leans in");
  await page.keyboard.press("ArrowUp"); await idle(page);
  expect(!/more of the story/.test(await page.textContent(".reader")), "↑ goes back to the card");
  expect(await page.evaluate(() => { const t = document.getElementById("stops").innerText; return !/\.\./.test(t) && /DNNresearch|auction/i.test(t); }), "the hidden list carries 'more' and has no '..'");
  // zoom cap near a big card
  await go("now", { cut: true });
  const zf = (await L(page)).cam.z;
  await page.mouse.move(720, 450);
  for (let k = 0; k < 30; k++) await page.mouse.wheel(0, -100);
  await idle(page);
  const zc = (await L(page)).cam.z;
  expect(zc <= zf * 2.6, `zooming in stops at about 2.5x the framing (${(zc / zf).toFixed(2)}x)`);
  // the ending: → on the last stop shows the whole road and offers the walk again
  await go("now", { cut: true });
  await page.keyboard.press("ArrowRight"); await idle(page);
  const e = await L(page);
  expect(e.cam.z < 0.05 && /whole road/.test(e.live) && /walk it again/.test(await page.textContent("#next")), "→ at the end pulls back to the whole road, with 'walk it again'");
  expect(await page.isVisible(".finale.on .finale-line"), `the ending writes its line on the map: "${(await page.textContent(".finale-line").catch(() => "")).trim()}"`);
  await page.keyboard.press("ArrowRight"); await idle(page);
  expect((await L(page)).i === 0, "and → walks it again from 1943");
  await ctx.close();
}
for (const view of [DESK, { viewport: { width: 1920, height: 1080 } }, PHONE, { ...PHONE, viewport: { width: 360, height: 740 } }]) {
  const { ctx, page } = await open(view);
  const hits = await page.evaluate(() => {
    const R = (el) => el && el.getBoundingClientRect();
    const mag = document.querySelector(".magnifier"), u = mag.getBoundingClientRect().width / 400;
    const m = R(mag), lens = { left: m.left + 44 * u, top: m.top + 44 * u, right: m.left + 296 * u, bottom: m.top + 296 * u };
    const parts = { lens };
    const others = { title: R(document.querySelector(".map-title:not(.start) text")), hud: R(document.querySelector(".readout")), walk: R(document.querySelector(".walk")) };
    const hit = (a, b) => a && b && b.width !== 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const out = [];
    for (const [k, a] of Object.entries(parts)) for (const [j, b] of Object.entries(others)) if (hit(a, b)) out.push(`${k}/${j}`);
    if (m.right > innerWidth + 1) out.push("handle off screen");
    return out;
  });
  expect(!hits.length, `${view.viewport.width}: the magnifier and its note clear the title, HUD and walk bar${hits.length ? " (" + hits.join(", ") + ")" : ""}`);
  await ctx.close();
}

// ---------- round 4: reading sizes and level text at rest (#50), far labels never break a word (#52) ----------
for (const [view, body, credit] of [[DESK, 17, 11], [{ viewport: { width: 1920, height: 1080 } }, 17, 11], [PHONE, 15, 11], [{ ...PHONE, viewport: { width: 360, height: 740 } }, 15, 11]]) {
  const { ctx, page } = await open(view);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  const bad = [];
  for (const id of ids) {
    await page.evaluate((i) => window.LLMemoryLane.go(i, { cut: true }), ids.indexOf(id));
    await page.waitForTimeout(140);
    const m = await page.evaluate(() => {
      const r = document.querySelector(".reader");
      if (!r || r.hidden) return { hidden: true };
      const px = (sel) => { const e = r.querySelector(sel); return e ? parseFloat(getComputedStyle(e).fontSize) : 99; };
      const t = getComputedStyle(r).transform;
      return { body: px(".r-text"), credit: px(".r-photo .credit"), why: px(".r-why"), level: t === "none" };
    });
    if (m.hidden || m.body < body || m.credit < credit || !m.level) bad.push(`${id} ${JSON.stringify(m)}`);
  }
  expect(!bad.length, `${view.viewport.width}: every stop's words at rest are level, body ≥ ${body} px, credit ≥ ${credit} px${bad.length ? ": " + bad.slice(0, 3).join("; ") : ""}`);
  // overview: no far label breaks inside a word
  await page.evaluate(() => window.LLMemoryLane.overview()); await idle(page);
  const broken = await page.evaluate(() => {
    const out = [];
    for (const t of document.querySelectorAll('.ms[data-lod="far"] .t')) {
      // every word, as laid out: one line box each
      const walker = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      for (let node; (node = walker.nextNode());) {
        const txt = node.textContent; let at = 0;
        for (const w of txt.split(/(\s+)/)) {
          if (w.trim()) { const r = document.createRange(); r.setStart(node, at); r.setEnd(node, at + w.length); if (r.getClientRects().length > 1) out.push(w); }
          at += w.length;
        }
      }
    }
    return out;
  });
  expect(!broken.length, `${view.viewport.width}: far labels keep their words whole${broken.length ? " (" + broken.join(", ") + ")" : ""}`);
  await ctx.close();
}

// ---------- round 5: the year at rest is the stop's own (#60); old v1 links (#61) ----------
console.log("\nround 5");
for (const view of [DESK, { ...PHONE, viewport: { width: 360, height: 740 } }]) {
  const { ctx, page } = await open(view);
  const { ids, years } = await page.evaluate(() => ({ ids: window.LLMemoryLane.ids, years: window.LLMemoryLane.years }));
  const wrong = [];
  await page.keyboard.press("ArrowRight"); await idle(page);
  for (let i = 0; i < 18; i++) {
    const y = await page.evaluate(() => document.querySelector(".readout .year").textContent);
    if (y !== String(years[i])) wrong.push(`${ids[i]}: ${y} vs ${years[i]}`);
    await page.keyboard.press("ArrowRight"); await idle(page);
  }
  expect(!wrong.length, `${view.viewport.width}: walking the first 18 stops, the year at rest is each stop's own${wrong.length ? " (" + wrong.join(", ") + ")" : ""}`);
  await ctx.close();
}
{
  let r = await open(DESK, "#alphazero");
  await idle(r.page);
  const a = await L(r.page);
  const ids = await r.page.evaluate(() => window.LLMemoryLane.ids);
  const sheet = await r.page.textContent(".reader");
  expect(a.i === ids.indexOf("alphago") && /old link/.test(sheet) && /more of the story/.test(sheet), "#alphazero (folded) opens AlphaGo's longer story with a note");
  await r.ctx.close();
  r = await open(DESK, "#bogus-id");
  expect((await L(r.page)).i === -1, "#bogus-id stays on the whole map");
  await r.ctx.close();
  const ctx = await browser.newContext(DESK), page = await ctx.newPage();
  await page.goto(URL0 + "#gpt-oss");
  await page.waitForURL(/\/v1\/#gpt-oss$/, { timeout: 6000 }).then(() => ok("#gpt-oss (cut) goes to /llmemorylane/v1/#gpt-oss after a note"), () => bad(`#gpt-oss didn't go to v1 (at ${page.url()})`));
  await ctx.close();
}

// ---------- round 6: graceful failures; roadside props ----------
console.log("\nround 6");
for (const [what, pattern, status] of [["photos-a.json", "**/data/photos-a.json", 500], ["props.json", "**/illus/props/props.json", 404], ["eras.json", "**/data/eras.json", 500], ["extent.json", "**/illus/extent.json", 404], ["every photo file", "**/photos/*.webp", 404], ["every drawing", "**/illus/*.svg", 404]]) {
  const ctx = await browser.newContext(DESK), page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route(pattern, (r) => r.fulfill({ status, body: "nope" }));
  await page.goto(URL0 + "#alphago", { waitUntil: "networkidle" });
  const ready = await page.waitForSelector("body.ready", { timeout: 8000 }).then(() => true, () => false);
  await page.waitForTimeout(600);
  const shown = await page.evaluate(() => !!document.querySelector(".reader:not([hidden]) .r-title"));
  expect(ready && shown && !errs.length, `with ${what} failing (${status}), the map still loads and AlphaGo reads${errs.length ? ": " + errs.join("; ") : ""}`);
  await ctx.close();
}
{
  const ctx = await browser.newContext(DESK), page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/data/events.json", (r) => r.abort());
  await page.goto(URL0, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const msg = await page.textContent("#walk-label");
  expect(/didn't load/.test(msg) && !errs.length, `with events.json unreachable, the page says so ("${msg.trim()}")`);
  await ctx.close();
}
{
  const { ctx, page } = await open(DESK);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  await page.evaluate((i) => window.LLMemoryLane.go(i, { cut: true }), ids.indexOf("alexnet"));
  await page.mouse.move(400, 450);
  for (let k = 0; k < 3; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(80); }
  await idle(page);
  const pr = await page.evaluate(() => window.LLMemoryLane.props());
  const overlap = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".ms .pic")].map((e) => e.getBoundingClientRect());
    let n = 0;
    for (const p of document.querySelectorAll(".prop")) {
      const r = p.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cards.some((c) => cx > c.left && cx < c.right && cy > c.top && cy < c.bottom)) n++;
    }
    return n;
  });
  expect(pr.placed >= 20 && pr.shown > 0 && overlap === 0, `roadside props: ${pr.placed} placed, ${pr.shown} on screen near AlexNet, none on a picture`);
  await page.keyboard.press("o"); await idle(page);
  expect((await page.evaluate(() => window.LLMemoryLane.props())).shown === 0, "props hide on the whole map (level of detail)");
  await ctx.close();
}

// ---------- round 7: on phones the sheet shows date, title and the first line of text on arrival (#100) ----------
for (const view of [PHONE, { ...PHONE, viewport: { width: 360, height: 740 } }]) {
  const { ctx, page } = await open(view);
  const ids = await page.evaluate(() => window.LLMemoryLane.ids);
  const buried = [];
  for (const id of ids) {
    await page.evaluate((i) => window.LLMemoryLane.go(i, { cut: true }), ids.indexOf(id));
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const r = document.querySelector(".reader"); if (!r || r.hidden) return { hidden: true };
      const b = r.getBoundingClientRect().bottom - 8;
      const t = r.querySelector(".r-title").getBoundingClientRect(), d = r.querySelector(".r-date").getBoundingClientRect(), x = r.querySelector(".r-text").getBoundingClientRect();
      return { ok: r.scrollTop === 0 && d.bottom <= b && t.bottom <= b && x.top + 22 <= b, title: t.bottom - b, text: x.top + 22 - b };
    });
    if (!m.ok) buried.push(`${id} ${JSON.stringify(m)}`);
  }
  expect(!buried.length, `${view.viewport.width}: every stop's date, title and first line of text show without scrolling${buried.length ? ": " + buried.slice(0, 4).join("; ") : ""}`);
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
  await touch(Array.from({ length: 6 }, (_, k) => [[W * 0.8 - k * 30, H * 0.3]]));
  await idle(page);
  const sw = await L(page);
  expect(sw.i === 1, `a quick swipe steps the walk (at ${sw.i}, free ${sw.free})`);
  // slow drag: pans
  await touch(Array.from({ length: 30 }, (_, k) => [[W * 0.5 - k * 5, H * 0.32]]));
  await idle(page);
  expect((await L(page)).free, "a slow one-finger drag pans the map");
  const z0 = (await L(page)).cam.z;
  await touch(Array.from({ length: 12 }, (_, k) => [[W / 2 - 30 - k * 8, H * 0.3], [W / 2 + 30 + k * 8, H * 0.3]]));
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
