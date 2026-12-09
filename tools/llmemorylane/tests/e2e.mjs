// End-to-end behaviour tests for /llmemorylane/ (Playwright + preinstalled Chromium).
// Everything goes through what a visitor can do (keys, wheel, touch, mouse, URL) and what
// the page shows (the current <article>, the hash, the live region, the slider's aria values).
//
//   node tools/llmemorylane/tests/e2e.mjs            (serves static/ itself on a free port)
//   ONLY=wheel node tools/llmemorylane/tests/e2e.mjs (run tests whose name matches)

import { serve } from "./serve.mjs";
import { pw, runner, open, where, settle, flick, walkIds, assert, eq, VIEWS } from "./lib.mjs";

const srv = await serve();
const BASE = process.env.BASE || srv.base;
const browser = await pw.chromium.launch();
const T = runner("e2e");
console.log(`e2e against ${BASE}`);

const events = await (await fetch(srv.base + "data/events.json")).json();
const firstEvent = events[0];
const alex = events.find((e) => e.id === "alexnet");
const winter = events.find((e) => /^winter/.test(e.era));

// ---------------------------------------------------------------- loading
for (const view of Object.keys(VIEWS)) {
  await T.test(`loads with no console errors (${view})`, async ({ note }) => {
    const o = await open(browser, BASE, { view });
    // walk a few stops so lazy code paths (illus, era cards) run too
    for (let k = 0; k < 4; k++) { await o.page.keyboard.press("ArrowRight"); await o.page.waitForTimeout(250); }
    await settle(o.page);
    await o.close();
    if (o.log.missingIllus.length) note(`missing illustrations (404, not a failure): ${[...new Set(o.log.missingIllus)].join(", ")}`);
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  });
}

// ---------------------------------------------------------------- keys
await T.test("ArrowRight / ArrowLeft step one stop and keep the hash in sync", async () => {
  const o = await open(browser, BASE);
  try {
    let w = await where(o.page);
    eq(w.i, 0, "starts on the intro");
    eq(w.hash, "", "intro has no hash");
    await o.page.keyboard.press("ArrowRight"); await settle(o.page);
    w = await where(o.page);
    eq(w.i, 1, "ArrowRight from the intro");
    eq(w.hash, "#" + w.id, "hash follows the stop");
    await o.page.keyboard.press("ArrowRight"); await o.page.keyboard.press("ArrowRight"); await settle(o.page);
    eq((await where(o.page)).i, 3, "two quick presses queue two stops");
    await o.page.keyboard.press("ArrowLeft"); await settle(o.page);
    eq((await where(o.page)).i, 2, "ArrowLeft");
    await o.page.keyboard.press("Space"); await settle(o.page);
    eq((await where(o.page)).i, 3, "Space goes forward");
    await o.page.keyboard.press("Home"); await settle(o.page);
    w = await where(o.page);
    eq(w.i, 0, "Home goes to the intro");
    eq(w.hash, "", "Home clears the hash");
    await o.page.keyboard.press("ArrowLeft"); await settle(o.page);
    eq((await where(o.page)).i, 0, "ArrowLeft at the intro stays put");
    await o.page.keyboard.press("End"); await settle(o.page, 700);
    w = await where(o.page);
    eq(w.hash, "#end", "End goes to the outro");
    eq(w.i, w.valuemax, "outro is the last stop");
    await o.page.keyboard.press("ArrowRight"); await settle(o.page);
    eq((await where(o.page)).i, w.valuemax, "ArrowRight at the outro stays put");
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- wheel / trackpad
const wheelCase = async (name, fn) => T.test(`wheel: ${name}`, async () => {
  const o = await open(browser, BASE, { hash: "#" + firstEvent.id });
  try {
    const vp = VIEWS.laptop.viewport;
    await o.page.mouse.move(vp.width * 0.27, vp.height * 0.5); // over the drawing, not the text column
    const start = (await where(o.page)).i;
    const want = await fn(o.page);
    await settle(o.page, 600);
    const got = (await where(o.page)).i - start;
    eq(got, want, "stops moved");
  } finally { await o.close(); }
});
await wheelCase("one short trackpad flick moves exactly one stop", async (p) => { await flick(p); return 1; });
await wheelCase("one hard flick with a 2 s inertial tail moves exactly one stop", async (p) => { await flick(p, { peak: 140, decay: 0.965, tail: 140 }); return 1; });
await wheelCase("one medium flick moves exactly one stop", async (p) => { await flick(p, { peak: 90, decay: 0.95, tail: 100 }); return 1; });
await wheelCase("one gentle flick (small deltas) still moves one stop", async (p) => { await flick(p, { peak: 18, decay: 0.9, tail: 30 }); return 1; });
await wheelCase("one horizontal (deltaX) flick moves exactly one stop", async (p) => { await flick(p, { dy: 0, dx: 1 }); return 1; });
await wheelCase("two flicks with a pause between move two stops", async (p) => { await flick(p); await p.waitForTimeout(500); await flick(p); return 2; });
await wheelCase("a flick up after a flick down comes back", async (p) => { await flick(p); await p.waitForTimeout(500); await flick(p, { dy: -1 }); return 0; });
await wheelCase("three mouse-wheel notches move three stops", async (p) => {
  for (let k = 0; k < 3; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(260); }
  return 3;
});

// ---------------------------------------------------------------- swipe
await T.test("swipe left / right on a phone moves one stop each way", async () => {
  const o = await open(browser, BASE, { view: "phone", hash: "#" + firstEvent.id });
  try {
    const cdp = await o.ctx.newCDPSession(o.page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const swipe = async (from, to) => {
      await touch("touchStart", from, 300);
      const n = 9;
      for (let k = 1; k <= n; k++) { await touch("touchMove", from + ((to - from) * k) / n, 302); await o.page.waitForTimeout(16); }
      await touch("touchEnd");
      await settle(o.page, 500);
    };
    const start = (await where(o.page)).i;
    await swipe(330, 110);
    eq((await where(o.page)).i, start + 1, "swipe left");
    await swipe(80, 300);
    eq((await where(o.page)).i, start, "swipe right");
    // a mostly vertical drag must not change stops (it scrolls the text)
    await touch("touchStart", 200, 500);
    for (let k = 1; k <= 8; k++) { await touch("touchMove", 200 + k * 3, 500 - k * 30); await o.page.waitForTimeout(16); }
    await touch("touchEnd");
    await settle(o.page, 500);
    eq((await where(o.page)).i, start, "vertical drag stays on the stop");
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- scrubber
await T.test("scrubber: dragging the rail lands on the stop under the pointer", async () => {
  const o = await open(browser, BASE);
  try {
    const rail = await o.page.locator(".scrub .rail").boundingBox();
    const max = (await where(o.page)).valuemax;
    const y = rail.y + rail.height * 0.62;
    const pad = 14;
    const xAt = (f) => rail.x + pad + f * (rail.width - 2 * pad);
    await o.page.mouse.move(xAt(0.1), y);
    await o.page.mouse.down();
    for (let k = 1; k <= 12; k++) { await o.page.mouse.move(xAt(0.1 + (0.5 * k) / 12), y); await o.page.waitForTimeout(20); }
    await o.page.mouse.up();
    await settle(o.page, 600);
    let w = await where(o.page);
    const want = Math.round(0.6 * max);
    assert(Math.abs(w.i - want) <= 1, `released at 60% of the rail, landed on stop ${w.i}, wanted about ${want} of ${max}`);
    eq(w.valuenow, w.i, "slider aria-valuenow matches the stop");
    assert(w.hash === "#" + w.id, `hash ${w.hash} does not match stop ${w.id}`);
    // all the way right is the outro
    await o.page.mouse.move(xAt(0.6), y); await o.page.mouse.down();
    await o.page.mouse.move(rail.x + rail.width + 40, y, { steps: 8 }); await o.page.mouse.up();
    await settle(o.page, 700);
    w = await where(o.page);
    eq(w.hash, "#end", "dragging past the right end");
    // a click (no drag) on the rail near the start, held for a normal 40 ms
    await o.page.mouse.click(xAt(0), y, { delay: 40 });
    await settle(o.page, 700);
    eq((await where(o.page)).i, 0, "click at the left end");
    // keyboard on the slider
    await o.page.locator(".scrub .handle").focus();
    await o.page.keyboard.press("ArrowRight"); await settle(o.page);
    eq((await where(o.page)).i, 1, "ArrowRight on the focused slider");
    await o.page.keyboard.press("End"); await settle(o.page, 700);
    eq((await where(o.page)).hash, "#end", "End on the focused slider");
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  } finally { await o.close(); }
});

await T.test("scrubber: a quick click (down and up in the same frame) lands where clicked", async () => {
  const o = await open(browser, BASE, { hash: "#end" });
  try {
    const rail = await o.page.locator(".scrub .rail").boundingBox();
    await o.page.mouse.click(rail.x + 14, rail.y + rail.height * 0.62, { delay: 0 });
    await settle(o.page, 900);
    eq((await where(o.page)).i, 0, "stop after a fast click at the left end of the rail, starting from the outro");
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- deep links + history
await T.test("deep link #alexnet opens AlexNet with its year", async () => {
  assert(alex, "no alexnet entry in events.json");
  const o = await open(browser, BASE, { hash: "#alexnet" });
  try {
    const w = await where(o.page);
    eq(w.id, "alexnet", "current article");
    eq(w.title, alex.title, "heading");
    eq(w.hash, "#alexnet", "hash kept");
    eq(w.year, alex.date.slice(0, 4), "readout year");
    const vis = await o.page.evaluate(() => { const r = document.querySelector(".stop.current h2").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width > 0; });
    assert(vis, "AlexNet heading is not on screen");
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  } finally { await o.close(); }
});

await T.test("deep link to an unknown id falls back to the intro without errors", async () => {
  const o = await open(browser, BASE, { hash: "#no-such-stop" });
  try { eq((await where(o.page)).i, 0, "stop"); assert(!o.log.errors.length, o.log.errors.join("\n")); } finally { await o.close(); }
});

await T.test("back button: moving between stops adds no history; one Back leaves the page", async () => {
  const o = await open(browser, BASE, { before: (p) => p.goto(srv.base.replace(/llmemorylane\/$/, "robots.txt")) });
  try {
    const len0 = await o.page.evaluate(() => history.length);
    for (let k = 0; k < 4; k++) { await o.page.keyboard.press("ArrowRight"); await settle(o.page, 120); }
    await settle(o.page);
    const len = await o.page.evaluate(() => history.length);
    eq(len - len0, 0, "history entries added by walking 4 stops");
    await o.page.goBack();
    await o.page.waitForTimeout(300);
    assert(/robots\.txt$/.test(o.page.url()), `Back went to ${o.page.url()}, wanted the previous page`);
  } finally { await o.close(); }
});

await T.test("back button: hash links visited in the page go back stop by stop", async () => {
  const o = await open(browser, BASE);
  try {
    await o.page.evaluate(() => { location.hash = "#alexnet"; }); await settle(o.page, 800);
    await o.page.evaluate(() => { location.hash = "#transformer"; }); await settle(o.page, 800);
    eq((await where(o.page)).id, "transformer", "after following #transformer");
    await o.page.goBack(); await settle(o.page, 800);
    eq((await where(o.page)).id, "alexnet", "Back");
    await o.page.goForward(); await settle(o.page, 800);
    eq((await where(o.page)).id, "transformer", "Forward");
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- reduced motion
const snowPixels = (page) => page.evaluate(() => {
  const c = document.querySelector("canvas.snow");
  if (!c || !c.width) return 0;
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
  return n;
});
const canvasFrames = (page, ms) => page.evaluate((ms) => new Promise((ok) => {
  // count rAF frames where the snow canvas changes
  const c = document.querySelector("canvas.snow"), x = c.getContext("2d");
  let last = null, changes = 0;
  const t0 = performance.now();
  (function f() {
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let h = 0; for (let i = 3; i < d.length; i += 97) h = (h * 31 + d[i]) | 0;
    if (last !== null && h !== last) changes++;
    last = h;
    if (performance.now() - t0 < ms) requestAnimationFrame(f); else ok(changes);
  })();
}), ms);

await T.test("snow falls in the winter (control for the reduced-motion test)", async () => {
  assert(winter, "no winter-era entry in events.json");
  const o = await open(browser, BASE, { hash: "#" + winter.id });
  try {
    await o.page.waitForTimeout(1800);
    assert((await snowPixels(o.page)) > 0, `no snow pixels at #${winter.id}`);
    assert((await canvasFrames(o.page, 600)) > 5, "snow canvas is not animating");
  } finally { await o.close(); }
});

await T.test("reduced motion: no snow animation, instant transitions", async () => {
  const o = await open(browser, BASE, { hash: "#" + winter.id, reducedMotion: "reduce" });
  try {
    await o.page.waitForTimeout(1800);
    eq(await snowPixels(o.page), 0, "snow pixels on the canvas");
    eq(await canvasFrames(o.page, 600), 0, "frames where the snow canvas changed");
    const before = (await where(o.page)).i;
    await o.page.keyboard.press("ArrowRight");
    await o.page.waitForTimeout(60);
    const d = await o.page.evaluate(() => parseFloat(document.querySelector(".stop.current").style.getPropertyValue("--d") || "0"));
    eq((await where(o.page)).i, before + 1, "stop after ArrowRight");
    assert(Math.abs(d) < 0.002, `new stop is still sliding 60 ms after the key press (--d ${d})`);
    assert(!o.log.errors.length, o.log.errors.join("\n"));
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- keyboard-only + screen reader
await T.test("keyboard only: intro -> first milestone -> a sources link", async ({ note }) => {
  const o = await open(browser, BASE);
  try {
    const focused = () => o.page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return { tag: "BODY" };
      const stop = a.closest(".stop");
      const r = a.getBoundingClientRect();
      return {
        tag: a.tagName, cls: a.className && a.className.baseVal == null ? a.className : "", text: (a.textContent || "").trim().slice(0, 40),
        inStop: stop ? (stop.classList.contains("current") ? "current" : "other") : "none",
        onScreen: r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight,
        inSources: !!a.closest(".stop.current .sources"),
        outline: getComputedStyle(a).outlineStyle !== "none" || getComputedStyle(a).boxShadow !== "none",
      };
    });
    const path = [];
    // 1. Tab to the intro's "scroll" button and press it
    let f;
    for (let k = 0; k < 8; k++) {
      await o.page.keyboard.press("Tab");
      f = await focused(); path.push(`${f.tag}.${f.cls}`);
      assert(f.inStop !== "other", `focus went into a hidden stop: ${JSON.stringify(f)}`);
      if (f.cls && /\bhint\b/.test(f.cls)) break;
    }
    assert(f && /\bhint\b/.test(f.cls), `never reached the intro's scroll button by Tab; path: ${path.join(" > ")}`);
    await o.page.keyboard.press("Enter"); await settle(o.page);
    let w = await where(o.page);
    eq(w.i, 1, "Enter on the scroll button");
    // 2. arrows until the first milestone, focus should have followed into the stop
    for (let k = 0; k < 4 && w.id !== firstEvent.id; k++) { await o.page.keyboard.press("ArrowRight"); await settle(o.page); w = await where(o.page); }
    eq(w.id, firstEvent.id, "reached the first milestone by keys");
    f = await focused();
    if (f.inStop !== "current") note(`after moving, focus is on ${f.tag}.${f.cls} (not inside the current stop)`);
    // 3. Tab to a sources link inside the current stop
    path.length = 0;
    let found = false;
    for (let k = 0; k < 12; k++) {
      await o.page.keyboard.press("Tab");
      f = await focused(); path.push(`${f.tag}${f.inStop === "current" ? "" : "(" + f.inStop + ")"} "${f.text}"`);
      assert(f.inStop !== "other", `focus went into a hidden stop: ${path.join(" > ")}`);
      if (f.inSources) { found = true; break; }
      // sources may sit inside a "read more" disclosure: open it like a keyboard user would
      if (f.tag === "SUMMARY" && f.inStop === "current" && !(await o.page.evaluate(() => document.activeElement.parentElement.open))) {
        await o.page.keyboard.press("Enter");
        path.push("[Enter]");
        assert(await o.page.evaluate(() => document.activeElement.parentElement.open), "Enter on the summary did not open it");
      }
    }
    assert(found, `no sources link within 12 Tabs; path: ${path.join(" > ")}`);
    assert(f.onScreen, `focused sources link is off screen: ${JSON.stringify(f)}`);
    assert(f.outline, "focused sources link has no visible focus style");
    eq((await where(o.page)).id, firstEvent.id, "Tab did not change the stop");
  } finally { await o.close(); }
});

await T.test("aria-live region announces the title and year of each stop", async () => {
  const o = await open(browser, BASE, { hash: "#alexnet" });
  try {
    const attrs = await o.page.evaluate(() => { const l = document.getElementById("live"); return { live: l.getAttribute("aria-live"), atomic: l.getAttribute("aria-atomic"), hidden: l.closest("[aria-hidden=true]") != null }; });
    eq(attrs.live, "polite", "aria-live");
    assert(!attrs.hidden, "live region is inside aria-hidden");
    let w = await where(o.page);
    assert(w.live.includes(alex.title) && w.live.includes(alex.date.slice(0, 4)), `live says "${w.live}" at #alexnet`);
    await o.page.keyboard.press("ArrowRight"); await settle(o.page);
    w = await where(o.page);
    assert(w.live.includes(w.title), `live says "${w.live}", heading is "${w.title}"`);
    await o.page.keyboard.press("End"); await settle(o.page, 700);
    w = await where(o.page);
    assert(w.live.trim().length > 0, "nothing announced at the outro");
    // each stop is an <article> with a heading that labels it
    const art = await o.page.evaluate(() => { const a = document.querySelector(".stop.current"); const l = a.getAttribute("aria-labelledby"); return { tag: a.tagName, labelled: !!(l && document.getElementById(l)) }; });
    eq(art.tag, "ARTICLE", "stop element");
    assert(art.labelled, "current stop's aria-labelledby does not point at a heading");
  } finally { await o.close(); }
});

// ---------------------------------------------------------------- layout at every viewport, every stop
for (const view of Object.keys(VIEWS)) {
  await T.test(`no horizontal page scroll (${view} ${VIEWS[view].viewport.width}px)`, async () => {
    const o = await open(browser, BASE, { view, reducedMotion: "reduce" });
    try {
      const bad = [];
      const ids = await walkIds(o.page);
      for (const id of [ids[0], ids[1], ids[Math.floor(ids.length / 2)], "end"]) {
        await o.page.evaluate((id) => { location.hash = id ? "#" + id : ""; }, id); await settle(o.page, 80);
        const r = await o.page.evaluate(() => { scrollTo(200, 0); const x = scrollX; return { sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: innerWidth, x }; });
        if (r.sw > r.iw || r.bw > r.iw || r.x !== 0) bad.push(`${id || "intro"}: scrollWidth ${r.sw}/${r.bw} > ${r.iw} or scrollX ${r.x}`);
      }
      assert(!bad.length, bad.join("\n"));
    } finally { await o.close(); }
  });
}

const layoutFailures = {};
for (const view of Object.keys(VIEWS)) {
  await T.test(`text fits at ${view} ${VIEWS[view].viewport.width}x${VIEWS[view].viewport.height} on every stop`, async ({ note }) => {
    const o = await open(browser, BASE, { view, reducedMotion: "reduce" });
    try {
      const ids = await walkIds(o.page);
      const bad = [], scrolls = [];
      const tall = VIEWS[view].viewport.width >= 1024; // desktop layout: text column must not need scrolling
      for (const id of ids) {
        await o.page.evaluate((id) => { location.hash = id ? "#" + id : ""; }, id);
        await settle(o.page, 60);
        const r = await o.page.evaluate(() => {
          const a = document.querySelector(".stop.current");
          const text = a.querySelector(".text");
          const top = document.querySelector(".top").getBoundingClientRect();
          const scrub = document.querySelector(".scrub").getBoundingClientRect();
          const out = [];
          // anything poking out sideways past the viewport
          for (const el of a.querySelectorAll(".text *")) {
            const rr = el.getBoundingClientRect();
            if (!rr.width) continue;
            if (rr.right > innerWidth + 1 || rr.left < -1) { out.push(`<${el.tagName.toLowerCase()} class="${el.className}"> spills sideways (${Math.round(rr.left)}..${Math.round(rr.right)} of ${innerWidth})`); break; }
          }
          // clipped sideways inside its own box (long words, URLs)
          if (text.scrollWidth > text.clientWidth + 1) out.push(`.text is ${text.scrollWidth - text.clientWidth}px wider than its box`);
          // the scroll container (the text column on desktop, the whole stop on narrow screens)
          const box = getComputedStyle(text).overflowY === "visible" ? a : text;
          const br = box.getBoundingClientRect();
          // visible part of the box must sit between the header and the scrubber
          const visTop = Math.max(br.top, a.getBoundingClientRect().top), visBot = Math.min(br.bottom, a.getBoundingClientRect().bottom);
          const tr = text.getBoundingClientRect();
          if (Math.max(visTop, tr.top) < top.bottom - 2 && tr.bottom > top.bottom) out.push(`text is under the header (${Math.round(Math.max(visTop, tr.top))} < ${Math.round(top.bottom)})`);
          if (Math.min(visBot, tr.bottom) > scrub.top + 2 && tr.top < scrub.top) out.push(`text is under the scrubber (${Math.round(Math.min(visBot, tr.bottom))} > ${Math.round(scrub.top)})`);
          // content hidden with no way to scroll to it
          const scrollable = /auto|scroll/.test(getComputedStyle(box).overflowY);
          const over = box.scrollHeight - box.clientHeight;
          if (over > 1 && !scrollable) out.push(`${over}px of text is cut off and cannot be scrolled`);
          return { out, over: over > 1 ? over : 0, box: box === text ? "text" : "stop" };
        });
        for (const m of r.out) bad.push(`#${id || "intro"}: ${m}`);
        if (r.over) (tall ? bad : scrolls).push(`#${id || "intro"}: ${r.box} needs ${r.over}px of scrolling${tall ? " on a desktop screen" : ""}`);
      }
      if (scrolls.length) note(`${scrolls.length} of ${ids.length} stops scroll (allowed below 1024px): ${scrolls.slice(0, 6).map((s) => s.split(":")[0]).join(" ")}${scrolls.length > 6 ? " ..." : ""}`);
      layoutFailures[view] = bad;
      assert(!bad.length, `${bad.length} of ${ids.length} stops:\n${bad.join("\n")}`);
    } finally { await o.close(); }
  });
}

await browser.close();
await srv.close();
process.exit(T.finish({ base: BASE, layoutFailures }) ? 1 : 0);
