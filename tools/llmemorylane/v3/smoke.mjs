// Smoke test for any LLMemoryLane page after a swap: it loads with no script errors and no 4xx,
// keeps noindex, and its pictures actually arrive (so shared illus/ and photos/ paths resolve).
//   node tools/llmemorylane/v3/smoke.mjs v1/ v2/ ""     (paths under /llmemorylane/)
import { createRequire } from "node:module";
import { serve } from "../v2/serve.mjs";
const require = createRequire(import.meta.url);
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node-tools/node_modules/playwright"); }

const paths = process.argv.slice(2);
if (!paths.length) paths.push("v1/");
const srv = await serve(0);
const browser = await pw.chromium.launch();
let bad = 0;
for (const path of paths) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  p.on("response", (r) => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
  await p.goto(srv.base + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const noindex = await p.$eval('meta[name="robots"]', (m) => m.content.includes("noindex")).catch(() => false);
  const imgs = await p.evaluate(() => {
    const els = [...document.querySelectorAll("img"), ...document.querySelectorAll("image")];
    const ok = els.filter((i) => (i.complete !== undefined ? i.complete && i.naturalWidth > 0 : true) && (i.currentSrc || i.src || i.getAttribute("href")));
    return { total: els.length, loaded: ok.length };
  });
  const good = !errs.length && noindex && imgs.loaded > 0;
  if (!good) bad++;
  console.log(`${good ? "ok  " : "FAIL"} /llmemorylane/${path}: ${imgs.loaded}/${imgs.total} pictures loaded, noindex ${noindex}${errs.length ? ", errors: " + errs.join("; ") : ""}`);
  await p.close();
}
await browser.close();
await srv.close();
process.exit(bad ? 1 : 0);
