// Share images. A share image travels without its page, so it can't carry photo credits:
// it may only use photos whose licence needs none (public domain, CC0) plus our own drawings.
// ALLOW below enforces that. Every photo request during a render is checked against it, and the
// run fails if anything else is even requested.
//
//   node tools/llmemorylane/v3/og.mjs        v3: static/llmemorylane/v3/og.png
//   node tools/llmemorylane/v3/og.mjs v2     v2: static/llmemorylane/og.png (the map's overview)
//
// v3's image is the title and five framed pictures on the ground line with their years. v2's is
// the live overview rendered at 2400×1260 with the HUD hidden and every non-allowed photo
// replaced by its drawing, cropped about 6% and downsampled. Both come out at 1200×630 and
// roughly 80–150 KB.

import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { serve, ROOT } from "../v2/serve.mjs";

const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

// ---- the rule: licences a share image may use without a credit ----
export const ALLOW = /^(public domain|cc0)\b/i;

const site = join(ROOT, "llmemorylane");
const photos = ["photos-a.json", "photos-b.json"].flatMap((f) => JSON.parse(readFileSync(join(site, "data", f), "utf8")));
const allowed = photos.filter((p) => ALLOW.test(p.licence || ""));
const okFiles = new Set(allowed.flatMap((p) => [p.file, p.file_1280].filter(Boolean)));

const which = process.argv[2] === "v2" ? "v2" : "v3";
const srv = await serve(0);
const b = await pw.chromium.launch();
const blocked = [];
// guard every photo request: only allowed files may load
async function guard(page) {
  await page.route("**/llmemorylane/photos/**", (route) => {
    const f = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop());
    if (okFiles.has(f)) return route.continue();
    blocked.push(f);
    return route.abort();
  });
  // pages that read the photo lists see only the allowed records, so they fall back to drawings
  await page.route("**/llmemorylane/data/photos-*.json", async (route) => {
    const r = await route.fetch();
    const list = await r.json();
    await route.fulfill({ response: r, json: list.filter((p) => ALLOW.test(p.licence || "")) });
  });
}
const quantize = (raw, out, crop) => execFileSync("python3", ["-c", `
import sys, os, json
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
c = json.loads(sys.argv[3])
if c: im = im.crop(tuple(c))
im = im.resize((1200, 630), Image.LANCZOS)
im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(sys.argv[2], optimize=True)
os.remove(sys.argv[1])
print(sys.argv[2], im.size, os.path.getsize(sys.argv[2]), "bytes")
`, raw, out, JSON.stringify(crop || null)], { stdio: "inherit" });

if (which === "v3") {
  const out = join(site, "v3/og.png"), raw = out.replace(/\.png$/, "-raw.png");
  const ev = JSON.parse(readFileSync(join(site, "v3/data/events.json"), "utf8"));
  const v3ill = existsSync(join(site, "illus/v3/index.json")) ? JSON.parse(readFileSync(join(site, "illus/v3/index.json"), "utf8")).map((d) => d.id || d) : [];
  // five frames across the years; a stop without an allowed photo uses its drawing
  const PICK = ["perceptron", "darpa-grand-challenge", "dqn", "stable-diffusion", "llama"];
  const frames = PICK.map((id) => {
    const e = ev.find((x) => x.id === id);
    const ph = allowed.find((p) => (p.milestone || p.id) === id);
    if (ph) return { y: e.date.slice(0, 4), src: `../photos/${ph.file}`, r: (ph.w || 640) / (ph.h || 480), d: false };
    if (v3ill.includes(id)) return { y: e.date.slice(0, 4), src: `../illus/v3/${id}.svg`, r: 4 / 3, d: true };
    return { y: e.date.slice(0, 4), src: `../illus/${e.illus || id}.svg`, r: 1, d: false };
  });
  // one height for all with a little rhythm, scaled so the row fills about 1120 px
  const rhythm = [1, 1.08, 0.92, 1.06, 0.95];
  const gap = 22, mat = 15, room = 1120;
  let H = 200;
  const width = (H) => frames.reduce((a, f, i) => a + H * rhythm[i] * f.r + mat, 0) + gap * (frames.length - 1);
  while (width(H) > room) H -= 2;
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await guard(p);
  await p.goto(srv.base + "v3/include.json");
  await p.setContent(`<!doctype html><html><head><base href="${srv.base}v3/"><style>
@font-face{font-family:Virgil;src:url(/assets/fonts/Virgil.woff2)}
body{margin:0;width:1200px;height:630px;background:#fbfaf6;color:#1e1e1e;font-family:Virgil;overflow:hidden;position:relative}
h1{position:absolute;top:100px;left:0;right:0;text-align:center;margin:0;font:400 76px/1 Virgil}
.sub{position:absolute;top:192px;left:0;right:0;text-align:center;font:26px Virgil;color:#5f5f68}
.row{position:absolute;left:0;right:0;top:180px;height:300px;display:flex;align-items:flex-end;justify-content:center;gap:${gap}px}
.f{background:#fff;border:1.5px solid #1e1e1e;padding:6px;overflow:hidden}
.f img{display:block;width:100%;height:100%;object-fit:cover}
.f.d img{transform:scale(1.08)}
.ground{position:absolute;left:0;right:0;top:477px;height:14px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='14'%3E%3Cpath d='M0 7c60-1.2 110 .9 170 .2s120-1.6 190-.4 130 1.4 180 .3 70-.5 100-.1' fill='none' stroke='%232b2b2b' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E") repeat-x 0 0/640px 14px}
.yrs span{position:absolute;top:502px;transform:translateX(-50%);font:24px Virgil}
</style></head><body><h1>LLMemoryLane</h1><p class="sub">Machine learning, 1943 to now.</p>
<div class="row">${frames.map((f, i) => `<div class="f ${f.d ? "d" : ""}" data-y="${f.y}" style="width:${(H * rhythm[i] * f.r).toFixed(0)}px;height:${(H * rhythm[i]).toFixed(0)}px;transform:rotate(${[-0.6, 0.5, -0.3, 0.6, -0.4][i]}deg)"><img src="${f.src}"></div>`).join("")}</div>
<div class="ground"></div><div class="yrs"></div></body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
  await p.evaluate(() => { const y = document.querySelector(".yrs"); for (const f of document.querySelectorAll(".f")) { const r = f.getBoundingClientRect(); const s = document.createElement("span"); s.textContent = f.dataset.y; s.style.left = `${r.left + r.width / 2}px`; y.appendChild(s); } });
  await p.screenshot({ path: raw });
  if (blocked.length) throw new Error("non-allowed photos were requested: " + blocked.join(", "));
  quantize(raw, out);
} else {
  // the v2 map's overview, as the page draws it, with only allowed photos
  const out = join(site, "og.png"), raw = out.replace(/\.png$/, "-raw.png");
  const path = process.env.LLML_V2_PATH ?? "";
  const p = await b.newPage({ viewport: { width: 2400, height: 1260 }, deviceScaleFactor: 1 });
  await guard(p);
  await p.goto(srv.base + path, { waitUntil: "networkidle" });
  await p.waitForFunction(() => document.body.classList.contains("ready") || window.LLMemoryLane, null, { timeout: 30000 });
  await p.waitForTimeout(3000);
  await p.addStyleTag({ content: ".hud,.minimap,.walk,.home-nav,.toast{display:none!important}" });
  await p.waitForTimeout(500);
  await p.screenshot({ path: raw });
  if (blocked.length) throw new Error("non-allowed photos were requested: " + blocked.join(", "));
  // about 6% tighter, same 1.905 aspect
  const cw = Math.round(2400 * 0.94), ch = Math.round(cw * 630 / 1200);
  const x = Math.round((2400 - cw) / 2), y = Math.round((1260 - ch) / 2);
  quantize(raw, out, [x, y, x + cw, y + ch]);
}
await b.close();
await srv.close();
