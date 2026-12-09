// Shared helpers for the browser tests: Playwright, a tiny test runner, page helpers.

import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
export let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

export const HERE = dirname(fileURLToPath(import.meta.url));
export const RESULTS = join(HERE, "results");
mkdirSync(RESULTS, { recursive: true });

export const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 },
  laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  desktop: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 },
};

// ---- runner: every test runs, failures are collected, a JSON report is written ----
export function runner(suite) {
  const results = [];
  const only = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
  return {
    results,
    async test(name, fn) {
      if (only && !only.test(name)) return;
      const t0 = Date.now();
      const notes = [];
      try {
        await fn({ note: (m) => notes.push(m) });
        results.push({ name, ok: true, ms: Date.now() - t0, notes });
        console.log(`  ok   ${name}${notes.length ? "\n         " + notes.join("\n         ") : ""}`);
      } catch (e) {
        const msg = (e && e.message ? e.message : String(e)).split("\n").slice(0, 12).join("\n         ");
        results.push({ name, ok: false, ms: Date.now() - t0, error: msg, notes });
        console.log(`  FAIL ${name}\n         ${msg}${notes.length ? "\n         " + notes.join("\n         ") : ""}`);
      }
    },
    finish(extra = {}) {
      const failed = results.filter((r) => !r.ok);
      writeFileSync(join(RESULTS, `${suite}.json`), JSON.stringify({ suite, at: new Date().toISOString(), passed: results.length - failed.length, failed: failed.length, results, ...extra }, null, 2));
      console.log(`${suite}: ${results.length - failed.length} passed, ${failed.length} failed`);
      return failed.length;
    },
  };
}

export const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
export const eq = (a, b, msg) => { if (a !== b) throw new Error(`${msg}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); };

// ---- page helpers ----

// Opens the page and records console errors, page errors and 404s.
export async function open(browser, base, { view = "laptop", hash = "", reducedMotion = "no-preference", before } = {}) {
  const ctx = await browser.newContext({ ...VIEWS[view], reducedMotion });
  const page = await ctx.newPage();
  const log = { errors: [], missingIllus: [] };
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (/Failed to load resource: .*404/.test(m.text())) return; // judged by URL below
    log.errors.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => log.errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() < 400) return;
    const u = r.url();
    if (/\/llmemorylane\/illus\/[^/]+\.svg$/.test(u)) log.missingIllus.push(u.replace(/^.*\/llmemorylane\//, ""));
    else log.errors.push(`${r.status()} ${u}`);
  });
  if (before) await before(page);
  await page.goto(base + hash, { waitUntil: "load" });
  await page.waitForSelector("body.ready", { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  return { ctx, page, log, close: () => ctx.close() };
}

// What the page says about where we are, read from the DOM only.
export const where = (page) => page.evaluate(() => {
  const a = document.querySelector(".stop.current");
  const h = a && a.querySelector("h1, h2");
  const s = document.querySelector(".scrub .handle");
  return {
    i: a ? +a.dataset.i : -1,
    id: a ? (a.id || "").replace(/^stop-/, "") : null,
    title: h ? h.textContent.trim() : null,
    hash: location.hash,
    live: document.getElementById("live").textContent,
    year: (document.querySelector(".readout .year") || {}).textContent,
    valuenow: s ? +s.getAttribute("aria-valuenow") : null,
    valuemax: s ? +s.getAttribute("aria-valuemax") : null,
  };
});

// Wait until the current stop is at rest (its --d offset is 0) and the hash/live region have caught up.
export async function settle(page, extra = 380) {
  await page.waitForFunction(() => {
    const a = document.querySelector(".stop.current");
    if (!a) return false;
    const d = parseFloat(a.style.getPropertyValue("--d") || "0");
    return Math.abs(d) < 0.002;
  }, null, { polling: 40, timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(extra);
}

// A trackpad flick: a ramp up, then an inertial tail that decays over `tail` events,
// with a little deterministic jitter, every `gap` ms. The events are dispatched inside the
// page on a timer, because CDP round trips in a busy container stretch 16 ms gaps to 50-100 ms,
// which no real trackpad does (and which makes big deltas look like mouse-wheel notches).
export async function flick(page, { dy = 1, dx = 0, peak = 60, decay = 0.93, tail = 70, ramp = 4, gap = 16, x, y } = {}) {
  await page.evaluate(({ dy, dx, peak, decay, tail, ramp, gap, x, y }) => new Promise((done) => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const target = document.elementFromPoint(x ?? innerWidth * 0.27, y ?? innerHeight * 0.5) || document.body;
    let k = 0;
    const t0 = performance.now();
    const fire = () => {
      // catch up on any late timer ticks so the stream keeps its real rate
      while (k < ramp + tail && performance.now() - t0 >= k * gap) {
        const m = k < ramp ? peak * (k + 1) / (ramp + 1) : peak * Math.pow(decay, k - ramp);
        const v = Math.max(0.5, m * (0.85 + 0.3 * rnd())) + 0.37; // trackpad deltas are not integers
        target.dispatchEvent(new WheelEvent("wheel", { deltaX: dx * v, deltaY: dy * v, deltaMode: 0, bubbles: true, cancelable: true, clientX: x ?? innerWidth * 0.27, clientY: y ?? innerHeight * 0.5 }));
        k++;
      }
      if (k < ramp + tail) setTimeout(fire, 4); else done();
    };
    fire();
  }), { dy, dx, peak, decay, tail, ramp, gap, x, y });
}

// Every stop id in order, found by walking the page with ArrowRight (reduced motion: instant).
export async function walkIds(page, max = 600) {
  await page.keyboard.press("Home");
  await settle(page, 50);
  const ids = [];
  for (let k = 0; k < max; k++) {
    const w = await where(page);
    ids.push(w.id);
    if (w.i === w.valuemax) break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(30);
  }
  return ids;
}
