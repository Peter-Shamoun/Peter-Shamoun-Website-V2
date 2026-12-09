// v3 check: scroll the page start to end, save N frames and a contact-sheet strip, measure fps,
// and fail on console errors or 404s.
//   node tools/llmemorylane/v3/strip.mjs <outdir> [width height frames]
// Needs playwright (global install at /opt/node-tools is used if no local one).

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { serve } from "../v2/serve.mjs";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const [out = "shots", W = "1440", H = "900", N = "16"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const srv = await serve(0);
const browser = await pw.chromium.launch();
const phone = +W < 640;
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone });
const errors = [];
// 404s are judged by URL below (v3/data/ may legitimately be missing), not by console text
page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
page.on("response", (r) => r.status() >= 400 && !/\/v3\/data\//.test(r.url()) && errors.push(`${r.status()} ${r.url()}`));
await page.goto(srv.base + (process.env.LLML_V3_PATH ?? "v3/"), { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const L = await page.evaluate(() => window.__v3.L());

// frames: evenly spaced in scroll distance, plus one sat exactly on a few stops
const files = [];
for (let k = 0; k < +N; k++) {
  const y = Math.round((L * k) / (+N - 1));
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(450);
  const f = `${out}/f${String(k).padStart(2, "0")}.png`;
  await page.screenshot({ path: f });
  files.push(f);
}

// fps: a continuous wheel scroll from start to end at a steady rate
await page.evaluate(() => scrollTo(0, 0));
await page.waitForTimeout(300);
const fps = await page.evaluate(async (L) => {
  const times = [];
  let y = 0;
  return await new Promise((done) => {
    const step = (t) => {
      times.push(t);
      y += 40; // ~2400 px/s at 60 Hz: a brisk trackpad fling
      scrollTo(0, y);
      if (y < L && times.length < 900) requestAnimationFrame(step);
      else {
        const d = times.slice(1).map((t, i) => t - times[i]);
        d.sort((a, b) => a - b);
        const avg = (times[times.length - 1] - times[0]) / (times.length - 1);
        done({ frames: times.length, fps: +(1000 / avg).toFixed(1), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d[d.length - 1].toFixed(1) });
      }
    };
    requestAnimationFrame(step);
  });
}, L);

await browser.close();
await srv.close();
console.log(JSON.stringify({ W: +W, H: +H, L, fps, errors }, null, 1));

// contact sheet with python/PIL (4 across)
const { execFileSync } = await import("node:child_process");
execFileSync("python3", ["-c", `
import sys
from PIL import Image
fs=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f) for f in fs]; w,h=ims[0].size
cols=4; sc=0.25 if w>800 else 0.5
tw,th=int(w*sc),int(h*sc); rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(cols*tw+(cols+1)*6,rows*th+(rows+1)*6),'#888')
for i,im in enumerate(ims):
  sheet.paste(im.convert('RGB').resize((tw,th)),(6+(i%cols)*(tw+6),6+(i//cols)*(th+6)))
sheet.save(out)
`, `${out}/strip.png`, ...files]);
console.log(`${out}/strip.png`);
