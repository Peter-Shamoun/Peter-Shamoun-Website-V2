// Data rules for v2 (events.json, photo records, drawings): prints FAIL lines, exits 1 on any.
//   node tools/llmemorylane/v2/datacheck.mjs
// Field rules are documented in the runbook (LLMemoryLane repo, docs/RUNBOOK.md, section 4.2).
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const S = fileURLToPath(new URL("../../../static/llmemorylane/", import.meta.url)), J = (f) => JSON.parse(readFileSync(S + f, "utf8"));
const ev = J("data/events.json"), extent = J("illus/extent.json"), photos = [...J("data/photos-a.json"), ...J("data/photos-b.json")];
const ERAS = J("data/eras.json").map((e) => e.id), KINDS = ["paper", "event", "system", "book", "model", "hardware", "dataset"];
const EST = [null, "epoch-likely", "epoch-speculative", "leaked"], FREE = /^(Public domain|CC0|CC BY( |-SA )\d)/;
const KEYS = ["id", "date", "title", "short", "kicker", "text", "more", "why", "era", "kind", "compute_flop", "params", "estimate", "compute_of", "record", "record_basis", "illus", "alt", "sources"];
const words = (s) => String(s || "").split(/\s+/).filter(Boolean).length;
let n = 0; const fail = (m) => { n++; console.log("FAIL " + m); };
const ids = new Set(); let last = "";
if (ev.length > 70) fail(`${ev.length} stops: over 70, data.js (CANON_MAX) will cut the page to its prototype list`);
for (const e of ev) {
  for (const k of KEYS) if (!(k in e)) fail(`${e.id}: missing ${k}`);
  for (const k of Object.keys(e)) if (!KEYS.includes(k) && !["status", "compute_note"].includes(k)) fail(`${e.id}: unknown field ${k}`);
  if (ids.has(e.id)) fail(`${e.id}: duplicate id`); ids.add(e.id);
  if (!/^\d{4}(-\d\d){0,2}$/.test(e.date)) fail(`${e.id}: date ${e.date}`);
  if (e.date < last && !last.startsWith(e.date)) fail(`${e.id}: out of date order (${e.date} after ${last})`); last = e.date;
  if (!ERAS.includes(e.era)) fail(`${e.id}: era ${e.era}`);
  if (!KINDS.includes(e.kind)) fail(`${e.id}: kind ${e.kind}`);
  if (!EST.includes(e.estimate)) fail(`${e.id}: estimate ${e.estimate}`);
  if ("status" in e && e.status !== "claimed") fail(`${e.id}: status ${e.status}`);
  if ("compute_note" in e && e.compute_note !== "undisclosed") fail(`${e.id}: compute_note ${e.compute_note}`);
  if (e.record_basis !== "largest known neural-network training run (Epoch AI)") fail(`${e.id}: record_basis`);
  if (words(e.text) > 45) fail(`${e.id}: text ${words(e.text)} words (max 45)`);
  if (words(e.more) > 120) fail(`${e.id}: more ${words(e.more)} words (max 120)`);
  if (!e.sources?.length || e.sources.some((s) => !s.label || !/^https?:\/\//.test(s.url))) fail(`${e.id}: sources`);
  if (!existsSync(`${S}illus/${e.illus}.svg`)) fail(`${e.id}: no illus/${e.illus}.svg`);
  if (!extent[e.illus]) fail(`${e.id}: no entry in illus/extent.json`);
}
for (const p of photos) {
  if (!ids.has(p.milestone)) console.log(`note: photo ${p.id} is for ${p.milestone}, which is not a stop (unused)`);
  for (const f of [p.file, p.file_1280]) if (!existsSync(S + "photos/" + f)) fail(`photo ${p.id}: no photos/${f}`);
  if (!FREE.test(p.licence)) fail(`photo ${p.id}: licence "${p.licence}" is not PD/CC0/CC BY/CC BY-SA`);
  for (const k of ["caption", "author", "licence_url", "source_url", "retrieved", "alt"]) if (!p[k]) fail(`photo ${p.id}: missing ${k}`);
}
console.log(`${ev.length} stops, ${photos.length} photo records: ${n ? n + " problem(s)" : "ok"}`);
process.exit(n ? 1 : 0);
