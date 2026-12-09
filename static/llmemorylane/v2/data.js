// Loads milestones, eras, drawings' ink boxes and photo credits, and turns milestones into stops
// for the readout (year, gauge, record). Derived from v1's data.js, without era/intro/outro cards.
//
// v2's own data is in data/ next to this page (the editor's canon build). Shared files
// (illus/, photos/, data/photos-*.json) live next to v1 for now, one folder up from v2/;
// when v2 moves into place the prefix drops out on its own.

export const ROOT = /\/v2\/(index\.html)?$/.test(location.pathname) ? "../" : "";

export const ERAS = {
  "cybernetics":    { name: "cybernetics",          from: 1943 },
  "golden-age":     { name: "the golden age",       from: 1956 },
  "winter-1":       { name: "the first AI winter",  from: 1974, cold: true },
  "expert-systems": { name: "expert systems",       from: 1980 },
  "winter-2":       { name: "the second AI winter", from: 1987, cold: true },
  "statistical":    { name: "statistical learning", from: 1994 },
  "deep-learning":  { name: "deep learning",        from: 2012 },
  "attention":      { name: "attention",            from: 2017 },
  "scale":          { name: "scale",                from: 2022 },
};
export const ERA_IDS = Object.keys(ERAS);
export const FLOP_MIN = 3;

// Until the lead writer rebuilds events.json for the canon, v1's 148 are cut down to these.
// canon-ids.json (written by tools/llmemorylane/v2/canon-ids.mjs from research/canon.md) wins when present.
const PROTO_IDS = [
  "mcculloch-pitts", "turing-test", "dartmouth", "perceptron", "eliza", "perceptrons-book", "lighthill",
  "xcon", "backprop", "lisp-crash", "lenet", "td-gammon", "deep-blue", "lstm", "imagenet", "alexnet",
  "gans", "resnet", "alphago", "transformer", "bert", "gpt-2", "gpt-3", "alphafold2", "chatgpt", "gpt-4",
  "o1", "deepseek-r1", "gpt-4-5", "now",
];
const CANON_MAX = 70;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

async function getJSON(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch (e) { return null; }
}
const list = (x, key) => (Array.isArray(x) ? x : x && Array.isArray(x[key]) ? x[key] : []);

export async function loadAll() {
  let [ev, eras, extent, pa, pb] = await Promise.all([
    getJSON("data/events.json"), getJSON("data/eras.json"), getJSON(ROOT + "illus/extent.json"),
    getJSON(ROOT + "data/photos-a.json"), getJSON(ROOT + "data/photos-b.json"),
  ]);
  if (!list(ev, "events").length && ROOT) {
    // no canon build yet: v1's file, cut down to the canon
    [ev, eras] = await Promise.all([getJSON(ROOT + "data/events.json"), eras || getJSON(ROOT + "data/eras.json")]);
  }
  let events = list(ev, "events").filter((e) => e && typeof e.id === "string" && e.title);
  if (events.length > CANON_MAX) {
    const canon = await getJSON("canon-ids.json");
    const ids = Array.isArray(canon) && canon.length ? canon : PROTO_IDS;
    const keep = new Set(ids);
    events = events.filter((e) => keep.has(e.id));
  }
  // photo records the lead turned down (weak provenance); the drawing shows instead
  const SKIP = new Set(["mcculloch-pitts"]);
  const photos = new Map();
  for (const p of [...list(pa, "photos"), ...list(pb, "photos")]) {
    const key = p && (p.milestone || p.id); // a record may carry its own id and name the milestone
    if (key && p.file && !photos.has(key) && !SKIP.has(p.id) && !SKIP.has(key)) photos.set(key, p);
  }
  return { events, eras: list(eras, "eras"), extent: extent && typeof extent === "object" ? extent : {}, photos };
}

function eraFor(year) {
  let id = ERA_IDS[0];
  for (const e of ERA_IDS) if (year >= ERAS[e].from) id = e;
  return id;
}
const num = (v) => (typeof v === "number" && isFinite(v) && v > 0 ? v : null);

// Gauge ranges: the meter starts zoomed in (10^3..10^15) and zooms out when a stop runs off the end.
const LEVELS = [15, 21, 27];
const rangeFor = (log) => {
  for (const L of LEVELS) if (log == null || log <= L - 0.2) return L;
  return Math.ceil((log + 0.2) / 3) * 3;
};

export function buildStops(events) {
  const stops = [];
  let known = null, rec = null;
  for (const e of events) {
    const date = String(e.date || "");
    const year = parseInt(date.slice(0, 4), 10) || null;
    const month = parseInt(date.slice(5, 7), 10);
    const flop = num(e.compute_flop);
    const log = flop ? Math.log10(flop) : null;
    const era = ERAS[e.era] ? e.era : year ? eraFor(year) : "cybernetics";
    const s = {
      type: "event", id: e.id, raw: e, year, era, log,
      dateLabel: year ? (month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${year}` : String(year)) : "",
      gaugeLog: log != null ? log : known,
      estimated: log == null,
      estimate: typeof e.estimate === "string" ? e.estimate : null,
      name: e.short || e.title,
      // a model whose compute was never published is not the same as no training run (#25)
      undisclosed: log == null && (e.compute_note === "undisclosed" || e.kind === "model"),
    };
    const name = e.compute_of || e.short || e.title;
    if (log != null && rec) {
      if (log - rec.log >= 1) s.jump = { factor: Math.pow(10, log - rec.log), than: rec.name };
      else if (log < rec.log - 0.3) s.below = { fraction: Math.pow(10, log - rec.log), of: rec.name };
    }
    if (log != null && (!rec || log > rec.log)) rec = { log, name };
    // The record marker: the editor's fact-checked `record` (the largest known neural-network run
    // at that date, with record_basis saying so) when the stop has the field; null means no record
    // yet. Stops without the field fall back to the record among canon stops.
    if ("record" in e) {
      const r = e.record && num(e.record.flop) ? e.record : null;
      s.recLog = r ? Math.log10(r.flop) : null;
      s.recName = r ? r.model || "" : null;
      s.recGuess = !!(r && /speculative/.test(String(r.estimate || r.confidence || "")));
      s.recBasis = typeof e.record_basis === "string" ? e.record_basis : "";
    } else {
      s.recLog = rec ? rec.log : null;
      s.recName = rec ? rec.name : null;
    }
    if (s.undisclosed === false && e.compute_note === "undisclosed") s.undisclosed = true;
    if (log != null) known = log;
    // footprint: by compute; with no number, after 1958 it takes 0.6 of the record's footprint so
    // late events sit at the scale of their era instead of the 1943 size
    const ref = s.recLog != null ? s.recLog : rec ? rec.log : null;
    // No number: before 1958, one unit. A model that kept its compute secret is drawn at the
    // record holder's size for its date (it was a frontier run, #25); other events at 0.6 of it.
    s.k = log != null ? footprint(log) : year && year < 1958 ? 1 : Math.max(1, (s.undisclosed ? 1 : 0.6) * footprint(ref));
    stops.push(s);
  }
  for (let i = 0; i < stops.length; i++) if (stops[i].year == null) stops[i].year = i ? stops[i - 1].year : 1943;
  let max = null;
  stops.forEach((s, i) => {
    if (s.gaugeLog != null) max = max == null ? s.gaugeLog : Math.max(max, s.gaugeLog);
    s.range = rangeFor(max);
    s.rezoom = i > 0 && s.range > stops[i - 1].range;
  });
  return stops;
}

// A milestone's footprint: one unit is a 960 px card. Training compute grows it 15% per decade
// past 10^6 FLOP, so GPT-4 is about three AlexNets wide and nine in area. No training run: one unit.
export const UNIT = 960;
export function footprint(log) {
  if (log == null) return 1;
  return Math.pow(1.15, Math.max(0, Math.min(28, log) - 6));
}
