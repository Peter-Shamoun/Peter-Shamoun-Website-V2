// axe-core on the intro, three stops (an era card, a winter stop, AlexNet) and the outro,
// at 1440 and 390. Fails on serious or critical violations; moderate/minor are listed.
//
//   node tools/llmemorylane/tests/a11y.mjs

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { serve } from "./serve.mjs";
import { pw, runner, open, where, settle } from "./lib.mjs";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const srv = await serve();
const BASE = process.env.BASE || srv.base;
const browser = await pw.chromium.launch();
const T = runner("a11y");
const events = await (await fetch(srv.base + "data/events.json")).json();
const winter = events.find((e) => /^winter/.test(e.era));

const STOPS = [
  ["intro", ""],
  ["era card", "#era-" + events[0].era],
  ["winter stop", "#" + (winter || events[1]).id],
  ["alexnet", "#alexnet"],
  ["outro", "#end"],
];

const all = [];
for (const view of ["laptop", "phone"]) {
  for (const [name, hash] of STOPS) {
    await T.test(`axe: ${name} (${view})`, async ({ note }) => {
      const o = await open(browser, BASE, { view, hash });
      try {
        await settle(o.page, 900); // let the drawing fade in, so contrast is judged on the final frame
        const at = await where(o.page);
        if (hash && at.hash !== hash) throw new Error(`deep link ${hash} landed on ${at.hash}`);
        // open "read more" so its text is checked too
        await o.page.evaluate(() => document.querySelectorAll(".stop.current details").forEach((d) => (d.open = true)));
        await o.page.addScriptTag({ content: AXE });
        const r = await o.page.evaluate(async () => {
          const res = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
          return res.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(" "), summary: (n.failureSummary || "").split("\n").slice(0, 3).join(" ") })) , count: v.nodes.length }));
        });
        for (const v of r) all.push({ view, stop: name, ...v });
        const bad = r.filter((v) => v.impact === "serious" || v.impact === "critical");
        for (const v of r.filter((v) => !bad.includes(v))) note(`${v.impact} ${v.id} x${v.count}: ${v.help} (${v.nodes.map((n) => n.target).join(", ")})`);
        if (bad.length) throw new Error(bad.map((v) => `${v.impact} ${v.id} x${v.count}: ${v.help}\n  ` + v.nodes.map((n) => `${n.target} :: ${n.summary}`).join("\n  ")).join("\n"));
      } finally { await o.close(); }
    });
  }
}

await browser.close();
await srv.close();
process.exit(T.finish({ violations: all }) ? 1 : 0);
