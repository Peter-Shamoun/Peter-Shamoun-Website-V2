// Old v1 links (#61): writes static/llmemorylane/aliases.json from the cut list in the planning repo's
// research/canon.md §3. A folded id points at the stop that now tells its story; a cut id is marked
// "v1" (the longer walk at /llmemorylane/v1/). Later folds the canon made after §3 was written are
// listed in LATER. Chains (zeta-zeros → quasi-riemann → riemann-alpoge) are followed to a live stop.
//
//   node tools/llmemorylane/v2/aliases.mjs [path/to/canon.md]

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, "../../../static/llmemorylane");
const canon = readFileSync(process.argv[2] || "/home/user/LLMemoryLane/research/canon.md", "utf8");
const live = new Set(JSON.parse(readFileSync(resolve(site, "data/events.json"), "utf8")).map((e) => e.id));

// folds decided after the cut list was written (lead, round 3)
const LATER = { "quasi-riemann": "riemann-alpoge", "lisp-crash": "xcon", copilot: "claude-code" }; // Copilot is told on the coding-agents stop

const raw = { ...LATER };
const sec = canon.slice(canon.indexOf("## 3."), canon.indexOf("### What v1 missed"));
for (const m of sec.matchAll(/^- `([a-z0-9-]+)`: (fold → `?([a-z0-9-]+)`?|cut)/gm)) {
  const [, id, , to] = m;
  if (!(id in raw)) raw[id] = to || "v1";
}
const out = {};
for (const id of Object.keys(raw)) {
  if (live.has(id)) continue; // restored to the canon (claude-code)
  let to = raw[id], hops = 0;
  while (to !== "v1" && !live.has(to) && raw[to] && hops++ < 5) to = raw[to];
  out[id] = to === "v1" || live.has(to) ? to : "v1";
}
writeFileSync(resolve(site, "aliases.json"), JSON.stringify(out, null, 0) + "\n");
const folded = Object.values(out).filter((v) => v !== "v1").length;
console.log(`aliases.json: ${Object.keys(out).length} old ids, ${folded} folded into a stop, ${Object.keys(out).length - folded} in v1 only`);
