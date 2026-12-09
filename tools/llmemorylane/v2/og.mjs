// The share image: the map's own overview, page chrome hidden, rendered at 2400x1260, cropped about 6%
// tighter (keeping the magnifier whole) and reduced to 1200x630 with 256 colours (Python + Pillow).
//   node tools/llmemorylane/v2/og.mjs [out.png]      (default static/llmemorylane/og.png)
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }
const out = process.argv[2] || fileURLToPath(new URL("../../../static/llmemorylane/og.png", import.meta.url));
const raw = "/tmp/llml-og-raw.png";
const srv = await serve(0), b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 2400, height: 1260 } });
await p.goto(srv.base, { waitUntil: "networkidle" }); await p.waitForSelector("body.ready"); await p.waitForTimeout(2500);
await p.addStyleTag({ content: ".hud,.minimap,.walk,.home-nav,.toast{display:none!important}" }); await p.waitForTimeout(400);
await p.screenshot({ path: raw }); await b.close(); await srv.close();
execFileSync("python3", ["-I", "-c", `import sys
from PIL import Image
im = Image.open(sys.argv[1]); W, H = im.size
im = im.crop((round(W*0.005), round(H*0.03), round(W*0.945), round(H*0.97))).resize((1200, 630), Image.LANCZOS)
im.quantize(256).save(sys.argv[2], optimize=True)`, raw, out], { stdio: "inherit" });
console.log("wrote", out, "(look at it before committing)");
