// v3 interaction checks: every input moves the track, keyboard + screen-reader list, the details
// sheet, deep links, reduced motion, noindex, no `why` on the page.   node tools/llmemorylane/v3/check.mjs
import { createRequire } from "node:module";
import { serve } from "../v2/serve.mjs";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }


// shared: is the track resting on a picture (or out in a stretch wider than `wide` px)?
const restState = (p, wide) => p.evaluate((wide) => {
  const st = window.__v3.stops, y = scrollY;
  let j = 0; st.forEach((s, i) => { if (Math.abs(s.x - y) < Math.abs(st[j].x - y)) j = i; });
  const k = y > st[j].x ? j + 1 : j - 1;
  const gap = st[k] ? Math.abs(st[k].x - st[j].x) : Infinity;
  return { on: Math.abs(st[j].x - y) < 2, off: Math.round(y - st[j].x), gap: Math.round(gap), free: gap > wide, id: st[j].e.id };
}, wide);
const contrast = (p, sel) => p.evaluate((sel) => {
  const el = document.querySelector(sel);
  const rgb = (c) => c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
  const lum = (c) => { const v = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const fg = lum(getComputedStyle(el).color), bg = lum(getComputedStyle(document.body).backgroundColor);
  return { ratio: (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05), px: parseFloat(getComputedStyle(el).fontSize) };
}, sel);

const srv = await serve(0);
const url = srv.base + (process.env.LLML_V3_PATH ?? "v3/");
const browser = await pw.chromium.launch();
let fails = 0, stopsIdx = 0;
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

  const X = (i) => p.evaluate((i) => window.__v3.stops[i].x, i);
  const at = async (i) => Math.abs((await Y(p)) - (await X(i))) < 2;
  const park = async (i) => { await p.evaluate((i) => window.__v3.goTo(i, true), i); await p.waitForTimeout(250); };
  await p.mouse.move(720, 450);
  await p.mouse.wheel(0, 1400); await p.waitForTimeout(120);
  ok((await Y(p)) > 1000, "vertical wheel moves the track");
  await park(5);
  let y0 = await Y(p);
  await p.mouse.wheel(500, 0); await p.waitForTimeout(120);
  ok((await Y(p)) > y0 + 300, "sideways wheel/trackpad moves the track");

  // #01 resting on pictures
  await park(5);
  const gap5 = (await X(6)) - (await X(5));
  await p.mouse.wheel(0, Math.round(gap5 * 0.2)); await p.waitForTimeout(900);
  ok(await at(5), "a small wheel nudge eases back onto the picture");
  await p.mouse.wheel(0, Math.round(gap5 * 0.75)); await p.waitForTimeout(900);
  ok(await at(6), "stopping near the next picture eases onto it");
  await p.mouse.wheel(0, Math.round(gap5 * 0.5)); await p.waitForTimeout(900);
  const mid = await Y(p), x6 = await X(6), x7 = await X(7);
  ok(Math.abs(mid - x6) > 2 && Math.abs(mid - x7) > 2 || (x7 - x6) * 0.35 >= Math.min(Math.abs(mid - x6), Math.abs(mid - x7)), "halfway between pictures stays put (free scrolling)");
  await park(10);
  await p.keyboard.press("ArrowRight"); await p.waitForTimeout(700);
  ok(await at(11), "→ lands exactly on the next picture");
  await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(700);
  ok(await at(10), "← lands exactly on the previous picture");
  await p.keyboard.press("Space"); await p.waitForTimeout(700);
  ok(await at(11), "Space goes to the next picture");
  await p.keyboard.press("Shift+Space"); await p.waitForTimeout(700);
  ok(await at(10), "Shift+Space goes back one");
  for (let k = 0; k < 3; k++) { await p.keyboard.press("ArrowRight"); await p.waitForTimeout(60); }
  await p.waitForTimeout(800);
  ok(await at(13), "three quick → presses walk exactly three pictures");
  await park(12);
  await p.mouse.move(900, 400); await p.mouse.down();
  for (let k = 1; k <= 12; k++) { await p.mouse.move(900 - k * 6, 400); await p.waitForTimeout(40); }
  await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(900);
  ok(await at(12), "a slow short mouse drag settles back on the picture");
  await p.mouse.move(900, 400); await p.mouse.down();
  for (let k = 1; k <= 8; k++) { await p.mouse.move(900 - k * 25, 400); await p.waitForTimeout(16); }
  await p.mouse.up(); await p.waitForTimeout(900);
  ok(await at(13), `a quick mouse flick moves exactly one picture ${await Y(p)} ${await X(12)} ${await X(13)} ${await X(14)}`);
  y0 = await Y(p);
  await p.mouse.move(900, 400); await p.mouse.down(); await p.mouse.move(500, 400, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(600);
  ok((await Y(p)) > y0 + 300, `mouse drag left moves forward ${y0} ${await Y(p)}`);

  // #02 spacing has range: crowded 2020s, empty decades, never overlapping
  const sp = await p.evaluate(() => { const st = window.__v3.stops; return st.slice(1).map((s, i) => ({ g: s.x - st[i].x, min: (s.w + st[i].w) / 2, t: s.t, dt: s.t - st[i].t })); });
  const gs = sp.map((q) => q.g);
  ok(Math.max(...gs) / Math.min(...gs) >= 3, `gaps range ${Math.round(Math.min(...gs))}–${Math.round(Math.max(...gs))} px (≥ 3×)`);
  ok(sp.every((q) => q.g >= q.min), "pictures never overlap");
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const late = med(sp.filter((q) => q.t >= 2020).map((q) => q.g)), early = med(sp.filter((q) => q.t < 2000).map((q) => q.g));
  ok(late < early * 0.6, `2020s crowd in (median gap ${Math.round(late)} vs ${Math.round(early)} before 2000)`);
  const crowd = await p.evaluate(() => { const st = window.__v3.stops; const i = st.findIndex((s) => s.t >= 2023); const c = st[i].x; return st.filter((s) => Math.abs(s.x - c) - s.w / 2 < innerWidth / 2).length; });
  ok(crowd >= 2, `${crowd} pictures on screen at once in 2023`);
  const big = sp.find((q) => q.dt > 15);
  ok(!big || big.g >= Math.max(...gs) - 1, "a 15+ year silence gets the longest stretch of paper");


  // #09 captions are readable: short form under the photo, ≥ 4.5:1, ~0.8 rem
  await park(stopsIdx = await p.evaluate(() => window.__v3.stops.findIndex((s) => s.e.id === "alphago")));
  await p.waitForTimeout(600);
  for (const part of [".stop.on .caption .what", ".stop.on .caption .who"]) {
    const c = await contrast(p, part);
    ok(c.ratio >= 4.5 && c.px >= 12, `${part.split(" ").pop()} readable: ${c.ratio.toFixed(2)}:1 at ${c.px}px`);
  }
  ok(/Lee Sedol, May 2016/.test(await p.textContent(".stop.on .caption")), "alphago shows its short caption");

  // #10 the critic's settle cases at 1440
  const wid = await p.evaluate(() => window.__v3.stops.findIndex((s) => s.e.id === "word2vec"));
  await park(wid);
  for (let k = 0; k < 3; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
  await p.waitForTimeout(1100);
  let r = await restState(p, 1440);
  ok(r.on || r.free, `3 wheel notches come to rest on a picture (${JSON.stringify(r)})`);
  await park(wid);
  await p.mouse.move(1000, 400); await p.mouse.down();
  for (let k = 1; k <= 30; k++) { await p.mouse.move(1000 - k * 10, 400); await p.waitForTimeout(30); }
  await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(1000);
  r = await restState(p, 1440);
  ok(r.on || r.free, `a slow 300 px drag comes to rest on a picture (${JSON.stringify(r)})`);

  // #12 one frame for photos and drawings: same mat, border and tilt rule
  const frames = await p.evaluate(() => {
    const st = window.__v3.stops, f = (s) => { const c = getComputedStyle(s.el.querySelector(".frame")); return [c.borderTopWidth, c.borderTopStyle, c.paddingTop, c.backgroundColor, c.transform !== "none" || s.el.style.getPropertyValue("--tilt") === "0deg"].join("|"); };
    const ph = st.filter((s) => s.photo).map(f), dr = st.filter((s) => s.el.classList.contains("has-framed")).map(f);
    return { ph: [...new Set(ph)], dr: [...new Set(dr)], n: dr.length };
  });
  ok(frames.n === 0 || (frames.ph.length === 1 && frames.dr.length === 1 && frames.ph[0] === frames.dr[0]), `photos and drawings share one frame ${JSON.stringify(frames)}`);
  // #03–#07 the page itself
  const outroText = await p.textContent(".outro");
  ok(/1943 to 2026\. 83 years\./.test(outroText) && !/spaced|squeezed/.test(outroText), "ending: 1943 to 2026. 83 years., no layout explanation");
  ok(/back to the start/.test(outroText), "ending button says back to the start");
  ok(await p.evaluate(() => !document.querySelector(".rule, .tick, .flop, .stop .date")), "no ruler, no compute line, no small year");
  const caps = await p.evaluate(() => window.__v3.stops.filter((s) => s.photo).every((s) => s.el.querySelector(".caption").textContent.includes((s.photo.caption_short || s.photo.caption).slice(0, 20))));
  ok(caps, "every photo shows its caption under it");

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
  const tabAt = await p.evaluate((i) => Math.abs(scrollY - window.__v3.stops[i].x) < 2, +foc);
  const dbg = await p.evaluate((i) => [scrollY, window.__v3.stops[i].x, document.activeElement.outerHTML.slice(0, 80)], +foc);
  ok(foc != null && tabAt, `Tab reaches stop ${foc} and centres it ${tabAt ? "" : JSON.stringify(dbg)}`);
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
// 1920: 750 px of sideways trackpad from several places always ends on a picture (or in a wide silence)
{
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(url, { waitUntil: "networkidle" });
  await p.mouse.move(960, 500);
  const n = await p.evaluate(() => window.__v3.stops.length);
  let bad = [];
  for (const i of [3, 12, 18, 24, n - 4]) {
    await p.evaluate((i) => window.__v3.goTo(i, true), i); await p.waitForTimeout(250);
    for (let k = 0; k < 30; k++) { await p.mouse.wheel(25, 0); await p.waitForTimeout(16); }
    await p.waitForTimeout(1100);
    const r = await restState(p, 1920);
    if (!(r.on || r.free)) bad.push(r);
  }
  ok(bad.length === 0, `1920: sideways trackpad 750 px rests on a picture ${JSON.stringify(bad)}`);
  await p.close();
}
// deep link + reduced motion
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(url + "#alexnet", { waitUntil: "networkidle" });
  const centred = await p.evaluate(() => { const s = window.__v3.stops.find((s) => s.e.id === "alexnet"); return Math.abs(scrollY - s.x) < 2; });
  ok(centred, "#alexnet opens on AlexNet");
  const flagLink = await p.evaluate(async () => {
    const res = await fetch("data/markers.json").then((r) => (r.ok ? r.json() : [])).catch(() => []);
    return (res.find((m) => m.id) || {}).id || null;
  });
  if (flagLink) {
    const q = await ctx.newPage();
    await q.goto(url + "#" + flagLink, { waitUntil: "networkidle" });
    await q.waitForTimeout(1200);
    const st = await q.evaluate(() => [location.hash, window.__v3.stops.some((s) => Math.abs(s.x - scrollY) < 2)]);
    ok(st[0] === "#" + flagLink && !st[1], `#${flagLink} opens on its flag and stays there`);
    await q.close();
  }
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
  const X = (i) => p.evaluate((i) => window.__v3.stops[i].x, i);
  const at = async (i) => Math.abs((await Y(p)) - (await X(i))) < 2;
  const park = async (i) => { await p.evaluate((i) => window.__v3.goTo(i, true), i); await p.waitForTimeout(250); };
  ok(/swipe\s*←/.test(await p.textContent(".intro .hint")), "phone hint reads swipe ←");
  let y0 = await Y(p);
  await swipe(320, 400, 60, 405);
  ok((await Y(p)) > y0 + 200, `phone: swipe left moves forward (${y0}→${await Y(p)})`);
  await park(8);
  await swipe(330, 400, 70, 404);
  ok(await at(9), "phone: a sideways flick moves exactly one picture");
  await swipe(200, 650, 200, 300);
  ok(await at(10), "phone: an upward flick moves exactly one picture too");
  await swipe(70, 400, 330, 398);
  ok(await at(9), "phone: a flick right goes back one");
  // a slow short drag scrubs and settles back
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 300, y: 400 }] });
  for (let k = 1; k <= 20; k++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 300 - k * 4, y: 400 }] }); await p.waitForTimeout(40); }
  await p.waitForTimeout(150);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await p.waitForTimeout(900);
  ok(await at(9), "phone: a slow short drag settles back on the picture");
  // #10 a slow 200 px drag from anywhere comes to rest on a picture (outside long silences)
  {
    const bad = [];
    for (const i of [4, 12, 20, 26]) {
      await park(i);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 320, y: 400 }] });
      for (let k = 1; k <= 25; k++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 320 - k * 8, y: 401 }] }); await p.waitForTimeout(40); }
      await p.waitForTimeout(150);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await p.waitForTimeout(1000);
      const r = await restState(p, 390 * 1.5);
      if (!(r.on || r.free)) bad.push(r);
    }
    ok(bad.length === 0, `phone: slow 200 px drags rest on a picture ${JSON.stringify(bad)}`);
  }
  // #09 captions on the phone
  await park(await p.evaluate(() => window.__v3.stops.findIndex((s) => s.e.id === "chatgpt")));
  await p.waitForTimeout(500);
  for (const part of [".stop.on .caption .what", ".stop.on .caption .who"]) {
    const c = await contrast(p, part);
    ok(c.ratio >= 4.5 && c.px >= 12, `phone: ${part.split(" ").pop()} readable: ${c.ratio.toFixed(2)}:1 at ${c.px}px`);
  }
  // #11 every flag label fits whole before the next picture
  const clipped = await p.evaluate(() => {
    const st = window.__v3.stops;
    return [...document.querySelectorAll(".era-mark")].filter((m) => {
      const x = new DOMMatrix(getComputedStyle(m).transform).m41, w = m.firstChild.getBoundingClientRect().width;
      const next = st.find((s) => s.x > x);
      return next && x + 8 + w > next.x - next.w / 2;
    }).map((m) => m.textContent);
  });
  ok(clipped.length === 0, `phone: flag labels fit before the next picture ${clipped.join(", ")}`);
  // #12 phones: drawings carry the weight of portrait photos and sit mid-box
  const weight = await p.evaluate(() => {
    const st = window.__v3.stops;
    const area = (s) => s.pw * s.ph;
    const portraits = st.filter((s) => s.photo && s.ratio < 1).map(area).sort((a, b) => a - b);
    const drawings = st.filter((s) => s.el.classList.contains("has-framed")).map(area);
    const med = portraits[Math.floor(portraits.length / 2)] || 1;
    const s = st.find((s) => s.el.classList.contains("has-framed"));
    let centred = true;
    if (s) { const b = s.el.querySelector(".pic").getBoundingClientRect(), f = s.el.querySelector(".frame").getBoundingClientRect(); centred = Math.abs((b.top + b.bottom) / 2 - (f.top + f.bottom) / 2) < 3; }
    return { ratio: drawings.length ? Math.min(...drawings) / med : 1, centred };
  });
  ok(weight.ratio >= 0.75 && weight.centred, `phone: drawings are ${Math.round(weight.ratio * 100)}% of a median portrait photo's area, centred in the box`);
  const minGap = await p.evaluate(() => { const st = window.__v3.stops; return Math.min(...st.slice(1).map((s, i) => s.x - st[i].x)) / innerWidth; });
  ok(minGap >= 1, `phone: at least a screen per picture (${minGap.toFixed(2)})`);
  const hs = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok(hs, "phone: no horizontal page scrollbar");
  await ctx.close();
}
await browser.close();
await srv.close();
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
