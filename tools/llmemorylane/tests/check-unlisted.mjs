// USER DECISION (forum, 2026-12-08): /llmemorylane/ stays unlisted until it is finalized.
// Fails if the home page links it, if sitemap.xml or feed.xml list it, or if its page lacks
// <meta name="robots" content="noindex">. Other site pages that mention it are a warning.
//
//   node tools/llmemorylane/tests/check-unlisted.mjs

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "./serve.mjs";

const errors = [], warnings = [];
const read = (p) => (existsSync(join(ROOT, p)) ? readFileSync(join(ROOT, p), "utf8") : null);
const LINK = /href\s*=\s*["']?(?:https?:\/\/(?:www\.)?petershamoun\.com)?\/?llmemorylane\b/i;

const home = read("index.html");
if (home == null) errors.push("static/index.html is missing");
else if (LINK.test(home)) errors.push(`static/index.html links /llmemorylane/: ${home.match(new RegExp(".{0,60}" + LINK.source + ".{0,40}", "i"))[0].trim()}`);

for (const f of ["sitemap.xml", "feed.xml"]) {
  const t = read(f);
  if (t == null) { warnings.push(`static/${f} not found`); continue; }
  // The public article is /writing/llmemorylane/. Only the earlier previews
  // directly under /llmemorylane/ must remain absent from the feed and sitemap.
  if (LINK.test(t) || /<(?:loc|id|link)>\s*(?:https?:\/\/(?:www\.)?petershamoun\.com)?\/?llmemorylane\b/i.test(t))
    errors.push(`static/${f} lists the unlisted /llmemorylane/ preview`);
}

const page = read("llmemorylane/index.html");
if (page == null) errors.push("static/llmemorylane/index.html is missing");
else {
  const metas = [...page.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).filter((m) => /name\s*=\s*["']?(robots|googlebot)/i.test(m));
  if (!metas.some((m) => /content\s*=\s*["'][^"']*noindex/i.test(m))) errors.push(`static/llmemorylane/index.html has no <meta name="robots" content="noindex"> (found: ${metas.join(" ") || "none"})`);
}

// any other page on the site that links it (not a failure: the lead may link it on purpose later)
function* walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== "llmemorylane" && n !== "node_modules") yield* walk(p); }
    else if (/\.(html|xml|json|txt|js)$/.test(n)) yield p;
  }
}
for (const p of walk(ROOT)) {
  const rel = relative(ROOT, p);
  if (["index.html", "sitemap.xml", "feed.xml"].includes(rel)) continue;
  const t = readFileSync(p, "utf8");
  if (LINK.test(t) || (rel === "robots.txt" && /llmemorylane/i.test(t) && !/Disallow/i.test(t))) warnings.push(`static/${rel} mentions /llmemorylane/`);
}

console.log("check-unlisted: home page, sitemap.xml, feed.xml, robots meta");
for (const w of warnings) console.log("  warn " + w);
for (const e of errors) console.log("  FAIL " + e);
console.log(errors.length ? `check-unlisted: ${errors.length} error(s)` : `check-unlisted: ok (${warnings.length} warning(s))`);
process.exit(errors.length ? 1 : 0);
