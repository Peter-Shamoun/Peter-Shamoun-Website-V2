// Validates static/llmemorylane/data/events.json (and eras.json) against spec.md's content model
// and writing rules. Exits 1 on any error; warnings are printed but don't fail.
//
//   node tools/llmemorylane/tests/check-data.mjs [--json]

import { readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(here, "../../../static/llmemorylane");
const DATA = join(SITE, "data");

export const ERA_IDS = ["cybernetics", "golden-age", "winter-1", "expert-systems", "winter-2", "statistical", "deep-learning", "attention", "scale"];
export const KINDS = ["model", "paper", "event", "system", "dataset", "book", "hardware"];
export const ESTIMATES = ["epoch-likely", "epoch-speculative", "leaked"]; // forum data-schema, lead-writer 2026-12-08
const REQUIRED = ["id", "date", "title", "kicker", "blurb", "era", "kind", "illus", "sources"];
const NULLABLE_NUM = ["compute_flop", "params"];
const KNOWN = new Set([...REQUIRED, ...NULLABLE_NUM, "more", "alt", "status", "estimate", "compute_of", "short", "size", "line"]);
const ERA_FIELDS = ["id", "title", "years", "caption"];

// spec.md "Writing rules"
export const SPEC_BANNED = ["revolutionized", "revolutionised", "revolutionize", "paved the way", "paves the way", "groundbreaking", "pivotal", "testament", "landscape", "delve", "delves", "delving", "tapestry"];
// humanizer skill, pattern 7 (AI vocabulary) plus the unambiguous watch-words from patterns 1, 3, 4
export const AI_VOCAB = ["additionally", "align with", "aligns with", "crucial", "emphasizing", "emphasising", "enduring", "enhance", "enhances", "enhancing", "fostering", "foster", "garner", "garnered", "interplay", "intricate", "intricacies", "showcase", "showcases", "showcasing", "underscore", "underscores", "underscoring", "vibrant", "serves as", "stands as", "setting the stage", "indelible", "deeply rooted", "evolving", "focal point", "boasts", "exemplifies", "renowned", "breathtaking", "stunning", "nestled", "in the heart of", "profound"];
// ambiguous ones ("key" the noun, "highlight" the noun): warn only
export const AI_VOCAB_SOFT = ["key", "highlight", "highlights", "highlighting", "valuable", "realm", "notably", "seamless", "seamlessly", "robust", "harness", "harnessing", "game-changer", "game-changing"];
const NOT_JUST = /\bnot (just|only|merely)\b[^.;]{0,80}\bbut\b/i;

const BLURB_MAX = 70, MORE_MAX = 120;
const words = (s) => (s.trim().match(/\S+/g) || []).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const reWord = (w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[/\\^$*+?.()|[\]{}]/g, "\\$&").replace(/ /g, "\\s+")}(?=$|[^\\p{L}])`, "iu");

// "YYYY", "YYYY-MM" or "YYYY-MM-DD", and a real calendar date
export function parseDate(d) {
  if (typeof d !== "string") return null;
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(d);
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : null, da = m[3] ? +m[3] : null;
  if (y < 1800 || y > 2100) return null;
  if (mo != null && (mo < 1 || mo > 12)) return null;
  if (da != null) { const t = new Date(Date.UTC(y, mo - 1, da)); if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== da) return null; }
  // [earliest, latest] day this date can mean, so "2026-12" is not "before" 2026-12-04
  const lo = Date.UTC(y, (mo || 1) - 1, da || 1);
  const hi = da ? lo : mo ? Date.UTC(y, mo, 0) : Date.UTC(y, 11, 31);
  return { lo, hi };
}

export function httpsOk(u) {
  if (typeof u !== "string" || /\s/.test(u)) return false;
  try { const x = new URL(u); return x.protocol === "https:" && /\./.test(x.hostname) && !/^(localhost|127\.|example\.)/.test(x.hostname); } catch { return false; }
}

export function checkEvents(events, { illusDir = join(SITE, "illus"), eras = null } = {}) {
  const errors = [], warnings = [];
  const E = (id, m) => errors.push(`${id}: ${m}`), W = (id, m) => warnings.push(`${id}: ${m}`);
  if (!Array.isArray(events)) { errors.push("events.json is not an array"); return { errors, warnings }; }
  const ids = new Map();
  let prev = null, emTotal = 0;
  events.forEach((e, i) => {
    const id = (e && typeof e.id === "string" && e.id) || `#${i}`;
    if (!e || typeof e !== "object") return E(id, "not an object");
    for (const f of REQUIRED) if (e[f] == null || e[f] === "" || (Array.isArray(e[f]) && !e[f].length)) E(id, `missing ${f}`);
    for (const f of NULLABLE_NUM) {
      if (!(f in e)) E(id, `missing ${f} (use null when unknown)`);
      else if (e[f] !== null && !(typeof e[f] === "number" && isFinite(e[f]) && e[f] > 0)) E(id, `${f} must be a positive number or null, got ${JSON.stringify(e[f])}`);
    }
    for (const k of Object.keys(e)) if (!KNOWN.has(k)) W(id, `unknown field "${k}"`);
    for (const f of ["id", "date", "title", "kicker", "blurb", "more", "era", "kind", "illus", "alt", "status", "estimate", "compute_of", "short"]) if (e[f] != null && typeof e[f] !== "string") E(id, `${f} must be a string`);
    if (typeof e.id === "string") {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) E(id, "id is not kebab-case");
      if (["end", ""].includes(e.id) || e.id.startsWith("era-") || e.id.startsWith("stop-")) E(id, "id collides with an engine stop id (end, era-*, stop-*)");
      if (ids.has(e.id)) E(id, `duplicate id (also at index ${ids.get(e.id)})`); else ids.set(e.id, i);
    }
    if (e.era != null && !ERA_IDS.includes(e.era)) E(id, `unknown era "${e.era}"`);
    if (e.kind != null && !KINDS.includes(e.kind)) E(id, `unknown kind "${e.kind}"`);
    if (e.estimate != null && !ESTIMATES.includes(e.estimate)) E(id, `estimate must be null or one of ${ESTIMATES.join(", ")}, got ${JSON.stringify(e.estimate)}`);
    // small stops carry a one-sentence `line` instead of the full blurb (lead-writer, forum 2026-12-09)
    if (e.size === "small" && !(typeof e.line === "string" && e.line.trim())) E(id, "small stop has no `line`");
    if (e.line != null && typeof e.line !== "string") E(id, "line must be a string");
    if (typeof e.line === "string" && words(e.line) > 30) E(id, `line is ${words(e.line)} words (a one-sentence line, max 30)`);
    else if (typeof e.line === "string" && words(e.line) > 20) W(id, `line is ${words(e.line)} words (writers' brief says 20 or fewer)`);
    if (typeof e.line === "string" && e.size !== "small") W(id, "has a `line` but is not a small stop (the line is unused)");
    if (e.size != null && e.size !== "small") E(id, `size must be null or "small", got ${JSON.stringify(e.size)}`);
    if (e.status != null && e.status !== "claimed") W(id, `status "${e.status}" is not one the engine knows (only "claimed")`);

    const d = parseDate(e.date);
    if (e.date != null && !d) E(id, `date "${e.date}" is not YYYY, YYYY-MM or YYYY-MM-DD`);
    // order: each entry may not start after the latest point the previous one could mean.
    // "now" is allowed to be last whatever its date says.
    if (d) {
      if (prev && d.hi < prev.d.lo && e.id !== "now") E(id, `out of order: ${e.date} comes after ${prev.id} (${prev.date})`);
      prev = { d, id, date: e.date };
    }
    if (e.id === "now" && i !== events.length - 1) E(id, `"now" must be the last entry (it is at ${i} of ${events.length})`);

    if (typeof e.blurb === "string") { const n = words(e.blurb); if (n > BLURB_MAX) E(id, `blurb is ${n} words (max ${BLURB_MAX})`); }
    if (typeof e.more === "string") { const n = words(e.more); if (n > MORE_MAX) E(id, `more is ${n} words (max ${MORE_MAX})`); }
    if (e.short != null && (typeof e.short !== "string" || !e.short.trim())) E(id, "short must be a non-empty string");
    if (typeof e.short === "string" && e.short.length > 40) W(id, `short is ${e.short.length} chars; it goes inside sentences`);
    if (e.compute_of != null && e.compute_flop == null && e.params == null) W(id, "compute_of is set but there is no compute_flop or params");
    if (typeof e.title === "string" && e.title.length > 60) W(id, `title is ${e.title.length} chars; the jump line quotes it in a sentence`);

    if (typeof e.illus === "string" && e.illus) {
      if (!/^[a-z0-9-]+$/.test(e.illus)) E(id, `illus "${e.illus}" is not a bare kebab-case name`);
      else if (!existsSync(join(illusDir, e.illus + ".svg"))) W(id, `illus/${e.illus}.svg does not exist yet`);
    }

    if (Array.isArray(e.sources)) e.sources.forEach((s, k) => {
      if (!s || typeof s !== "object") return E(id, `sources[${k}] is not an object`);
      if (!s.label || typeof s.label !== "string") E(id, `sources[${k}] has no label`);
      if (!httpsOk(s.url)) E(id, `sources[${k}].url is not a well-formed https URL: ${JSON.stringify(s.url)}`);
    });
    else if (e.sources != null) E(id, "sources must be an array");

    // prose
    for (const f of ["title", "short", "kicker", "blurb", "line", "more", "alt"]) {
      const t = e[f];
      if (typeof t !== "string") continue;
      const em = (t.match(/—/g) || []).length;
      emTotal += em;
      if (em >= 2) E(id, `${f} has ${em} em dashes (spec bans em-dash chains)`);
      else if (em === 1) W(id, `${f} has an em dash`);
      if (/ -- | – /.test(t)) W(id, `${f} uses a spaced dash as an em-dash stand-in`);
      for (const w of SPEC_BANNED) if (reWord(w).test(t)) E(id, `${f} uses banned word "${w}" (spec.md Writing rules)`);
      for (const w of AI_VOCAB) if (reWord(w).test(t)) E(id, `${f} uses AI-vocabulary "${w}" (humanizer skill)`);
      for (const w of AI_VOCAB_SOFT) if (reWord(w).test(t)) W(id, `${f} uses "${w}" (humanizer watch-word, check it reads naturally)`);
      if (NOT_JUST.test(t)) E(id, `${f} has a "not just X but Y" construction`);
      if (/[\u{1F300}-\u{1FAFF}\u2728]/u.test(t)) E(id, `${f} contains an emoji`);
    }
  });
  if (eras && eras.length) {
    const used = new Set(events.map((e) => e && e.era));
    for (const er of eras) if (!used.has(er.id)) W(`eras.json/${er.id}`, "era has no milestones");
  }
  return { errors, warnings, stats: { count: events.length, emTotal } };
}

export function checkEras(eras) {
  const errors = [], warnings = [];
  const E = (id, m) => errors.push(`eras.json/${id}: ${m}`), W = (id, m) => warnings.push(`eras.json/${id}: ${m}`);
  if (!Array.isArray(eras)) { errors.push("eras.json is not an array"); return { errors, warnings }; }
  const seen = new Set();
  let last = -1;
  eras.forEach((er, i) => {
    const id = (er && er.id) || `#${i}`;
    for (const f of ERA_FIELDS) if (!er || typeof er[f] !== "string" || !er[f]) E(id, `missing ${f}`);
    if (!ERA_IDS.includes(er.id)) E(id, "unknown era id");
    if (seen.has(er.id)) E(id, "duplicate era"); seen.add(er.id);
    const k = ERA_IDS.indexOf(er.id);
    if (k >= 0 && k < last) E(id, "eras out of order"); last = Math.max(last, k);
    if (typeof er.years === "string" && !/^\d{4}–(\d{4}|now)$/.test(er.years)) W(id, `years "${er.years}" is not "YYYY–YYYY" or "YYYY–now"`);
    for (const f of ["title", "caption", "sign"]) {
      const t = er && er[f];
      if (typeof t !== "string") continue;
      if ((t.match(/—/g) || []).length >= 2) E(id, `${f} has an em-dash chain`);
      for (const w of SPEC_BANNED) if (reWord(w).test(t)) E(id, `${f} uses banned word "${w}"`);
      for (const w of AI_VOCAB) if (reWord(w).test(t)) E(id, `${f} uses AI-vocabulary "${w}"`);
      if (f === "caption" && words(t) > BLURB_MAX) E(id, `caption is ${words(t)} words (max ${BLURB_MAX})`);
    }
  });
  for (const id of ERA_IDS) if (!seen.has(id)) W(id, "era has no entry in eras.json (engine falls back to a default title)");
  return { errors, warnings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const errors = [], warnings = [];
  let events = null, eras = null;
  try { const raw = JSON.parse(readFileSync(join(DATA, "events.json"), "utf8")); events = Array.isArray(raw) ? raw : raw.events; }
  catch (e) { errors.push(`events.json: cannot read or parse: ${e.message}`); }
  if (existsSync(join(DATA, "eras.json"))) {
    try { eras = JSON.parse(readFileSync(join(DATA, "eras.json"), "utf8")); }
    catch (e) { errors.push(`eras.json: cannot parse: ${e.message}`); }
  }
  let stats = {};
  if (events) { const r = checkEvents(events, { eras }); errors.push(...r.errors); warnings.push(...r.warnings); stats = r.stats; }
  if (eras) { const r = checkEras(eras); errors.push(...r.errors); warnings.push(...r.warnings); }
  if (process.argv.includes("--json")) { console.log(JSON.stringify({ errors, warnings, stats }, null, 2)); }
  else {
    console.log(`check-data: ${stats.count ?? 0} milestones, ${stats.emTotal ?? 0} em dashes in prose`);
    for (const w of warnings) console.log("  warn " + w);
    for (const e of errors) console.log("  FAIL " + e);
    console.log(errors.length ? `check-data: ${errors.length} error(s), ${warnings.length} warning(s)` : `check-data: ok (${warnings.length} warning(s))`);
  }
  process.exit(errors.length ? 1 : 0);
}
