// Lighthouse on the local build, mobile and desktop presets (best of two runs for performance).
//   node tools/llmemorylane/v2/lighthouse.mjs   (LLML_PATH=<subpath> tests a page other than /llmemorylane/)
// Prints the four category scores and every audit that isn't passing; SEO is expected to lose
// points for noindex (the page is unlisted on purpose). Reports go to /tmp/llml-lighthouse-*.json.

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { serve } from "./serve.mjs";

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const lh = join(here, "../tests/node_modules/.bin/lighthouse");
function chrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const d of readdirSync("/opt/pw-browsers").filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
    const p = `/opt/pw-browsers/${d}/chrome-linux64/chrome`;
    if (existsSync(p)) return p;
  }
  throw new Error("no chromium under /opt/pw-browsers");
}
const srv = await serve(0);
const url = srv.base + (process.env.LLML_PATH ?? "");
let worst = 100;
for (const preset of ["mobile", "desktop"]) {
  const out = `/tmp/llml-lighthouse-${preset}.json`;
  const args = [url, "--quiet", "--output=json", `--output-path=${out}`, "--chrome-flags=--headless --no-sandbox", "--only-categories=performance,accessibility,best-practices,seo"];
  if (preset === "desktop") args.push("--preset=desktop");
  const runs = [];
  for (let k = 0; k < 2; k++) {
    await run(lh, args, { env: { ...process.env, CHROME_PATH: chrome() }, timeout: 240000, maxBuffer: 64 << 20 });
    runs.push(JSON.parse(readFileSync(out, "utf8")));
  }
  const best = runs.sort((a, b) => b.categories.performance.score - a.categories.performance.score)[0];
  const s = Object.fromEntries(Object.entries(best.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
  const a = best.audits;
  console.log(`\n${preset}: performance ${s.performance} · accessibility ${s.accessibility} · best practices ${s["best-practices"]} · seo ${s.seo} (noindex on purpose)`);
  console.log(`  FCP ${a["first-contentful-paint"].displayValue} · LCP ${a["largest-contentful-paint"].displayValue} · TBT ${a["total-blocking-time"].displayValue} · CLS ${a["cumulative-layout-shift"].displayValue} · ${(a["total-byte-weight"].numericValue / 1024).toFixed(0)} KB total`);
  const failing = Object.values(a).filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== "informative" && x.scoreDisplayMode !== "notApplicable" && x.scoreDisplayMode !== "manual");
  for (const x of failing) console.log(`  · ${x.id} (${x.score}): ${x.title}${x.displayValue ? " — " + x.displayValue : ""}`);
  for (const k of ["performance", "accessibility", "best-practices"]) worst = Math.min(worst, s[k]);
}
await srv.close();
console.log(`\nlowest of performance / accessibility / best practices: ${worst}${worst >= 95 ? " (ok)" : " (under 95)"}`);
process.exit(worst >= 95 ? 0 : 1);
