#!/usr/bin/env node
// ink-extent.mjs: report each illustration's ink bounding box (read-only).
//
//   node tools/llmemorylane/ink-extent.mjs                  table for every static/llmemorylane/illus/*.svg
//   node tools/llmemorylane/ink-extent.mjs alexnet now      just these ids
//   ... --json                                              print JSON instead of a table
//
// Each SVG is rendered at 400x400 (its viewBox size) on white in Chromium (playwright), and every
// pixel noticeably darker than white counts as ink. Reported in viewBox units:
//   x0 y0 x1 y1  ink bounding box        w h  its size      long = max(w, h)
//   cx cy        centre of the ink box   fill = long / 400  (how much of the box the drawing uses)
// House target: long between 300 and 370 (ink inside ~40..360). Rows outside are flagged.
// The engine can use fill (or the box) to scale drawings by their true visual size.
// Nothing is written to disk.

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, "../../static/llmemorylane/illus");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const ids = args.filter(a => !a.startsWith("--"));
const all = fs.readdirSync(DIR).filter(f => f.endsWith(".svg") && !f.endsWith(".anim.svg")).map(f => f.slice(0, -4)).sort(); // .anim.svg frames would measure mid-animation
const list = ids.length ? ids : all;

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
await page.setContent("<body style='margin:0;background:#fff'><canvas id=c width=400 height=400></canvas></body>");

const rows = [];
for (const id of list) {
  const svg = fs.readFileSync(path.join(DIR, id + ".svg"), "utf8");
  const vb = (svg.match(/viewBox="([^"]+)"/) || [, "0 0 400 400"])[1].split(/[\s,]+/).map(Number);
  const r = await page.evaluate(async ({ src, vb }) => {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);
    await img.decode();
    const c = document.getElementById("c"), W = 400, H = Math.round(400 * vb[3] / vb[2]);
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i] + d[i + 1] + d[i + 2] < 3 * 225) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const s = vb[2] / W; // back to viewBox units
    return x1 < 0 ? null : { x0: vb[0] + x0 * s, y0: vb[1] + y0 * s, x1: vb[0] + (x1 + 1) * s, y1: vb[1] + (y1 + 1) * s, vbw: vb[2], vbh: vb[3] };
  }, { src: svg, vb });
  if (!r) { rows.push({ id, empty: true }); continue; }
  const w = r.x1 - r.x0, h = r.y1 - r.y0, long = Math.max(w, h);
  const round = n => Math.round(n);
  rows.push({
    id, x0: round(r.x0), y0: round(r.y0), x1: round(r.x1), y1: round(r.y1), w: round(w), h: round(h),
    long: round(long), cx: round((r.x0 + r.x1) / 2), cy: round((r.y0 + r.y1) / 2),
    fill: Math.round(long / Math.max(r.vbw, r.vbh) * 100) / 100, viewBox: `${r.vbw}x${r.vbh}`,
    flag: r.vbw === 400 && r.vbh === 400 && (long < 300 || long > 370) ? (long < 300 ? "small" : "large") : "",
  });
}
await browser.close();

if (asJson) console.log(JSON.stringify(rows, null, 1));
else {
  console.log("id".padEnd(28) + "x0   y0   x1   y1    w    h  long  fill  flag");
  for (const r of rows) {
    if (r.empty) { console.log(r.id.padEnd(28) + "(no ink)"); continue; }
    console.log(r.id.padEnd(28) + [r.x0, r.y0, r.x1, r.y1, r.w, r.h, r.long].map(n => String(n).padStart(4)).join(" ") + "  " + r.fill.toFixed(2) + "  " + r.flag);
  }
  const f = rows.filter(r => r.flag);
  console.log(`\n${rows.length} drawings, ${f.length} outside 300..370: ${f.map(r => `${r.id} (${r.long})`).join(", ") || "none"}`);
}
