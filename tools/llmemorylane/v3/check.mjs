// v3 interaction checks: every input moves the track, keyboard + screen-reader list, the details
// sheet, deep links, reduced motion, noindex, no `why` on the page.   node tools/llmemorylane/v3/check.mjs
import { createRequire } from "node:module";
import { serve } from "../v2/serve.mjs";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const srv = await serve(0);
const url = srv.base + "v3/";
const browser = await pw.chromium.launch();
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? "ok  " : "FAIL"} ${msg}`); if (!c) fails++; };
const Y = (p) => p.evaluate(() => scrollY);

// desktop
{
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  // a normal load makes no 4xx requests at all (the v3/data fallback is for missing files only)
  p.on("response", (r) => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
  await p.goto(url, { waitUntil: "networkidle" });
  ok(errs.length === 0, "no 4xx or errors on load " + errs.join(" "));
  ok(await p.$eval('meta[name="robots"]', (m) => m.content.includes("noindex")), "noindex");
  const n = await p.evaluate(() => window.__v3.stops.length);
  const want = await p.evaluate(async () => {
    const ev = await fetch("data/events.json").then((r) => (r.ok ? r.json() : fetch("../data/events.json").then((r) => r.json())));
    const inc = await fetch("include.json").then((r) => r.json()).catch(() => null);
    return Array.isArray(inc) && inc.length ? ev.filter((e) => inc.includes(e.id)).length : ev.length;
  });
  ok(n === want, `stops follow events.json + include.json (${n} of ${want})`);
  const marks = await p.evaluate(() => document.querySelectorAll(".era-mark").length);
  ok(marks > 0, `marker flags drawn (${marks})`);
  const dates = await p.evaluate(() => window.__v3.stops.map((s) => s.t));
  ok(dates.every((t, i) => !i || t >= dates[i - 1]), "stops in date order");
  const why = await p.evaluate(async () => {
    const ev = await fetch("data/events.json").then((r) => (r.ok ? r.json() : fetch("../data/events.json").then((r) => r.json())));
    const txt = document.documentElement.innerText;
    return ev.filter((e) => e.why && txt.includes(e.why.slice(0, 40))).length;
  });
  ok(why === 0, "no `why` text rendered");

  await p.mouse.move(720, 450);
  await p.mouse.wheel(0, 600); await p.waitForTimeout(300);
  ok((await Y(p)) > 500, "vertical wheel moves the track");
  let y0 = await Y(p);
  await p.mouse.wheel(500, 0); await p.waitForTimeout(300);
  ok((await Y(p)) > y0 + 400, "sideways wheel/trackpad moves the track");
  y0 = await Y(p);
  await p.keyboard.press("ArrowRight"); await p.waitForTimeout(700);
  ok((await Y(p)) > y0 + 300, "→ moves forward");
  y0 = await Y(p);
  await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(700);
  ok((await Y(p)) < y0 - 300, "← moves back");
  y0 = await Y(p);
  await p.mouse.move(900, 400); await p.mouse.down(); await p.mouse.move(500, 400, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
  ok((await Y(p)) > y0 + 350, "mouse drag left moves forward");

  // the year reads continuously
  const years = [];
  for (const f of [0.1, 0.3, 0.5, 0.7, 0.95]) {
    await p.evaluate((f) => scrollTo(0, window.__v3.L() * f), f); await p.waitForTimeout(80);
    years.push(+(await p.textContent(".readout .year")));
  }
  ok(years.every((y, i) => !i || y >= years[i - 1]) && years[0] < years[4], `year climbs ${years.join(" ")}`);

  // keyboard: Tab into the hidden list moves the track to that stop; Enter opens details
  await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
  await p.waitForTimeout(300);
  await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab");
  await p.waitForTimeout(150);
  const foc = await p.evaluate(() => document.activeElement.dataset.i);
  const at = await p.evaluate((i) => Math.abs(scrollY - window.__v3.stops[i].x) < 2, +foc);
  const dbg = await p.evaluate((i) => [scrollY, window.__v3.stops[i].x, document.activeElement.outerHTML.slice(0, 80)], +foc);
  ok(foc != null && at, `Tab reaches stop ${foc} and centres it ${at ? "" : JSON.stringify(dbg)}`);
  await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector(".sheet").open), "Enter opens the details sheet");
  ok(await p.evaluate(() => document.querySelector(".sheet h2").textContent.length > 0 && document.querySelectorAll(".sheet .src a").length > 0), "sheet has title and sources");
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => document.querySelector(".sheet").open)), "Esc closes it");
  ok(await p.evaluate(() => document.activeElement.dataset.i != null), "focus returns to the list");

  // click the centred picture opens details
  await p.evaluate(() => window.__v3.goTo(Math.floor(window.__v3.stops.length / 2), true)); await p.waitForTimeout(150);
  await p.mouse.click(720, 400); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector(".sheet").open), "tap on centred picture opens details");
  await p.keyboard.press("Escape");
  ok(errs.length === 0, "no errors / 404s " + errs.join(" "));
  // images near the camera only
  const loaded = await p.evaluate(() => window.__v3.stops.filter((s) => s.loaded).length);
  ok(n < 12 || loaded < n, `pictures load lazily (${loaded}/${n} after visiting a few places)`);
  await p.close();
}
// deep link + reduced motion
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(url + "#alexnet", { waitUntil: "networkidle" });
  const centred = await p.evaluate(() => { const s = window.__v3.stops.find((s) => s.e.id === "alexnet"); return Math.abs(scrollY - s.x) < 2; });
  ok(centred, "#alexnet opens on AlexNet");
  const y0 = await Y(p);
  await p.keyboard.press("ArrowRight");
  ok((await Y(p)) > y0 + 300, "reduced motion: → jumps at once");
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector(".arrow")).animationName);
  ok(anim === "none", "reduced motion: no nudging arrow");
  await ctx.close();
}
// phone: swipe sideways and vertically
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto(url, { waitUntil: "networkidle" });
  const cdp = await ctx.newCDPSession(p);
  const swipe = async (x0, y0, x1, y1) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let k = 1; k <= 10; k++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + ((x1 - x0) * k) / 10, y: y0 + ((y1 - y0) * k) / 10 }] });
      await p.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await p.waitForTimeout(900);
  };
  let y0 = await Y(p);
  await swipe(320, 400, 60, 405);
  ok((await Y(p)) > y0 + 200, `phone: swipe left moves forward (${y0}→${await Y(p)})`);
  y0 = await Y(p);
  await swipe(200, 600, 200, 300);
  ok((await Y(p)) > y0 + 150, `phone: swipe up moves forward (${y0}→${await Y(p)})`);
  const hs = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok(hs, "phone: no horizontal page scrollbar");
  await ctx.close();
}
await browser.close();
await srv.close();
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
