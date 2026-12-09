// The v3 share image: the title and five framed pictures on the ground line with their years,
// in v3's own look. 1200×630, about 80 KB.   node tools/llmemorylane/v3/og.mjs
// Writes static/llmemorylane/v3/og.png (pictures are read from the local site via serve.mjs).
import { createRequire } from "node:module";
import { serve } from "../v2/serve.mjs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "../../../static/llmemorylane/v3/og.png"), raw = out.replace(/\.png$/, "-raw.png");
const srv = await serve(0); const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
// a blank page on the same origin, so the site's font and pictures load
await p.goto(srv.base + "v3/include.json");
const pics = [["perceptron","../photos/perceptron-640.webp",1958,-0.6],["deep-blue","../photos/deep-blue-640.webp",1997,0.5],["alexnet","../photos/alexnet-640.webp",2012,-0.3],["alphago","../photos/alphago-640.webp",2016,0.6],["llama","../illus/v3/llama.svg",2023,-0.4]];
await p.setContent(`<!doctype html><html><head><base href="${srv.base}v3/"><style>
@font-face{font-family:Virgil;src:url(/assets/fonts/Virgil.woff2)}
body{margin:0;width:1200px;height:630px;background:#fbfaf6;color:#1e1e1e;font-family:Virgil;overflow:hidden;position:relative}
h1{position:absolute;top:34px;left:0;right:0;text-align:center;margin:0;font:400 76px/1 Virgil}
.sub{position:absolute;top:126px;left:0;right:0;text-align:center;font:26px Virgil;color:#5f5f68}
.row{position:absolute;left:0;right:0;top:200px;height:300px;display:flex;align-items:flex-end;justify-content:center;gap:22px}
.f{background:#fff;border:1.5px solid #1e1e1e;padding:6px;height:var(--h)}
.f img{display:block;height:100%;}
.f.d{overflow:hidden}.f.d img{transform:scale(1.08)}
.ground{position:absolute;left:0;right:0;top:503px;height:2px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='14'%3E%3Cpath d='M0 7c60-1.2 110 .9 170 .2s120-1.6 190-.4 130 1.4 180 .3 70-.5 100-.1' fill='none' stroke='%232b2b2b' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E") repeat-x 0 -6px/640px 14px;height:14px;top:497px}
.yrs{position:absolute;top:522px;left:0;right:0;display:flex;justify-content:center;gap:26px;font:24px Virgil}
.yrs span{text-align:center}
</style></head><body><h1>LLMemoryLane</h1><p class="sub">Machine learning, 1943 to now.</p>
<div class="row">${pics.map(([id,src,y,t],i)=>`<div class="f ${src.endsWith('svg')?'d':''}" style="--h:${[168,196,136,188,158][i]}px;transform:rotate(${t}deg)" data-y="${y}"><img src="${src}"></div>`).join("")}</div>
<div class="ground"></div><div class="yrs"></div></body></html>`);
await p.evaluate(() => document.fonts.ready);
await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
// years under each picture, centred on it
await p.evaluate(() => { const y = document.querySelector(".yrs"); y.style.display = "block"; for (const f of document.querySelectorAll(".f")) { const r = f.getBoundingClientRect(); const s = document.createElement("span"); s.textContent = f.dataset.y; s.style.cssText = `position:absolute;left:${r.left + r.width / 2}px;transform:translateX(-50%)`; y.appendChild(s); } });
await p.screenshot({ path: raw });
await b.close(); await srv.close();
// 128 colours keeps it near 80 KB with no visible banding on paper, ink and photos
execFileSync("python3", ["-c", `
import sys, os
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(sys.argv[2], optimize=True)
os.remove(sys.argv[1])
print(sys.argv[2], im.size, os.path.getsize(sys.argv[2]), "bytes")
`, raw, out], { stdio: "inherit" });
