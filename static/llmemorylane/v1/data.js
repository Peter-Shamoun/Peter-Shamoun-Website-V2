// Loads the milestones and turns them into stops: intro, one per milestone, outro.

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
const ERA_IDS = Object.keys(ERAS);

// Log10 of training compute that maps to the smallest and the largest drawing.
export const FLOP_MIN = 3, FLOP_MAX = 27;
const SCALE_LO = 5, SCALE_HI = 26, K_MIN = 0.3, K_MAX = 1;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

async function getJSON(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch (e) { return null; }
}

export async function loadEvents() {
  const [ev, eras, extent] = await Promise.all([getJSON("data/events.json"), getJSON("data/eras.json"), getJSON("../illus/extent.json")]);
  let events = Array.isArray(ev) ? ev : ev && ev.events, from = "data/events.json";
  if (!Array.isArray(events) || !events.length) { events = (await getJSON("data/fixture.json")) || []; from = "data/fixture.json"; }
  return { events, from, eras: Array.isArray(eras) ? eras : [], extent: extent && typeof extent === "object" ? extent : {} };
}

function eraFor(year) {
  let id = ERA_IDS[0];
  for (const e of ERA_IDS) if (year >= ERAS[e].from) id = e;
  return id;
}

const num = (v) => (typeof v === "number" && isFinite(v) && v > 0 ? v : null);

export function scaleFor(log) {
  if (log == null) return K_MIN;
  const t = Math.min(1, Math.max(0, (log - SCALE_LO) / (SCALE_HI - SCALE_LO)));
  return K_MIN + (K_MAX - K_MIN) * Math.pow(t, 1.15);
}

// Gauge ranges: the meter starts zoomed in (10^3..10^15) and zooms out when a stop runs off the end.
const LEVELS = [15, 21, 27];
const rangeFor = (log) => {
  for (const L of LEVELS) if (log == null || log <= L - 0.2) return L;
  return Math.ceil((log + 0.2) / 3) * 3;
};
// Rungs: the first time the record crosses each of these, the camera pulls back and the
// last rung's record-holder shrinks to scale beside the new one.
const RUNGS = [15, 21, 25, 26.5];

export function buildStops(events, eras = []) {
  const eraInfo = new Map(eras.filter((x) => x && ERAS[x.id]).map((x) => [x.id, x]));
  const seen = new Set(), seenEra = new Set();
  const stops = [{ type: "intro", id: "", era: "intro" }];
  let known = null, rec = null, rungRef = null, rung = 0;
  for (const e of events) {
    if (!e || typeof e.id !== "string" || !e.title || seen.has(e.id)) continue;
    seen.add(e.id);
    const date = String(e.date || "");
    const year = parseInt(date.slice(0, 4), 10) || null;
    const month = parseInt(date.slice(5, 7), 10);
    const flop = num(e.compute_flop);
    const log = flop ? Math.log10(flop) : null;
    const era = ERAS[e.era] ? e.era : year ? eraFor(year) : "cybernetics";
    // an era title card before the first stop of each era
    if (!seenEra.has(era)) {
      seenEra.add(era);
      const info = eraInfo.get(era) || {};
      stops.push({
        type: "era", id: "era-" + era, era, year,
        info: { title: info.title || ERAS[era].name[0].toUpperCase() + ERAS[era].name.slice(1), years: info.years || "", caption: info.caption || "", sign: info.sign || ERAS[era].name.replace(/^the /, "") },
        gaugeLog: known, estimated: false,
      });
    }
    const s = {
      type: "event",
      id: e.id,
      raw: e,
      year,
      dateLabel: year ? (month >= 1 && month <= 12 ? `${MONTHS[month - 1]} ${year}` : String(year)) : "",
      era,
      log,
      params: num(e.params),
      // the gauge holds the last known value through stops without a training run
      gaugeLog: log != null ? log : known,
      estimated: log == null,
      claimed: e.status === "claimed",
      estimate: typeof e.estimate === "string" ? e.estimate : null,
      jump: null,
    };
    // the record so far, and how this stop compares with it
    const name = e.compute_of || e.short || e.title;
    s.name = e.short || e.title;
    if (log != null && rec) {
      if (log - rec.log >= 1) s.jump = { factor: Math.pow(10, log - rec.log), than: rec.name };
      else if (log < rec.log - 0.3) s.below = { fraction: Math.pow(10, log - rec.log), of: rec.name };
    }
    const me = log != null && e.illus ? { name, title: e.title, illus: e.illus, log, year, k: scaleFor(log) } : null;
    if (log != null) {
      let crossed = false;
      while (rung < RUNGS.length && log >= RUNGS[rung] && (!rec || rec.log < RUNGS[rung])) { rung++; crossed = true; }
      while (rung < RUNGS.length && rec && rec.log >= RUNGS[rung]) rung++;
      if (crossed && rungRef && me) s.rung = { ...rungRef, ratio: Math.pow(10, rungRef.log - log) };
      // the first anchor is the first real learning machine (≥ 10^5 FLOP: the perceptron), not a relay mouse
      if (me && log >= 5 && (!rungRef || crossed)) rungRef = me;
      if (!rec || log > rec.log) rec = { log, name };
    }
    s.recLog = rec ? rec.log : null;
    s.recName = rec ? rec.name : null;
    // no training run: size has no meaning, so keep these modest
    s.k = log != null ? scaleFor(log) : Math.min(0.55, scaleFor(s.gaugeLog));
    if (log != null) known = log;
    stops.push(s);
  }
  stops.push({ type: "outro", id: "end", era: "outro", gaugeLog: known, estimated: false });
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (s.year == null) s.year = i === 0 ? (stops[1] && stops[1].year) : stops[i - 1].year;
  }
  // the meter's range at each stop, and where it has to zoom out
  let max = null;
  stops.forEach((s, i) => {
    if (s.gaugeLog != null) max = max == null ? s.gaugeLog : Math.max(max, s.gaugeLog);
    s.range = rangeFor(max);
    s.rezoom = i > 0 && s.range > stops[i - 1].range;
  });
  return stops;
}

export function sourceSummary(events) {
  const hosts = new Map();
  let total = 0;
  for (const e of events) for (const s of (e && e.sources) || []) {
    try {
      const h = new URL(s.url).hostname.replace(/^www\./, "");
      hosts.set(h, (hosts.get(h) || 0) + 1);
      total++;
    } catch (err) { /* skip malformed url */ }
  }
  const top = [...hosts.entries()].sort((a, b) => b[1] - a[1]);
  return { total, sites: hosts.size, top };
}
