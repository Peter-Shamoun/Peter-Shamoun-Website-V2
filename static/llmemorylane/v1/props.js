// LLMemoryLane: the roadside. A thin hand-drawn road along the bottom of the stage with small
// era props (illus/props/*) that scroll past at a parallax ratio, so the walk has a lane.
//
// Self-contained: one import, one call, one update per frame.
//   import { createProps } from "./props.js";
//   const props = createProps(stageEl, { stops });   // stops from buildStops()
//   ...in render(): props.update(pos);                 // pos = the fractional stop index
//
// Per frame it only writes transforms on a handful of elements: no layout reads, and widths are
// measured on resize. Images are created lazily for stops near the viewport and dropped when far.
// Placement is deterministic (seeded by stop id), so a stop always has the same roadside.
// Under prefers-reduced-motion it shows the road as a static band and no props.
// Decorative only: aria-hidden, empty alts, pointer-events none.

const BASE = "../illus/props/";
const DEF = { ratio: 0.6, keep: 3, perStop: 2, base: BASE };

// eras that have no props of their own borrow a neighbour's
const ERA_ALIAS = { intro: null, outro: "scale" };

// FNV-1a, 31-bit
function hash(s) {
  let h = 0x811c9dc5;
  for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return h >>> 1;
}
function rng(seed) {
  let a = seed || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const PROPS_CSS = `
.props-band { position: absolute; left: 0; right: 0; bottom: 0; height: var(--props-h, 132px); z-index: 0; pointer-events: none; overflow: hidden; contain: strict; }
.props-road { position: absolute; left: 0; bottom: 0; height: calc(var(--props-h, 132px) * .25); width: calc(100% + 2 * var(--props-tile, 640px)); background-repeat: repeat-x; background-size: auto 100%; will-change: transform; }
.props-band img { position: absolute; left: 0; bottom: 0; will-change: transform; transition: opacity .5s ease; }
.props-band img.pending { opacity: 0; }
@media (max-width: 700px) { .props-band { --props-h: 84px; } }
@media (prefers-reduced-motion: reduce) { .props-band img { display: none; } .props-road { will-change: auto; } }
`;

export function createProps(container, opts = {}) {
  const o = { ...DEF, ...opts };
  const stops = o.stops || [];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const band = document.createElement("div");
  band.className = "props-band";
  band.setAttribute("aria-hidden", "true");
  const road = document.createElement("div");
  road.className = "props-road";
  road.style.backgroundImage = `url("${o.base}road.svg")`;
  band.appendChild(road);
  container.insertBefore(band, container.firstChild);

  let W = 0, H = 0, tileW = 0, manifest = null, byEra = new Map(), lastPos = 0;
  const live = new Map(); // stop index -> [{img, x, w}]

  function measure() {
    W = container.clientWidth || innerWidth;
    H = band.clientHeight || 132;
    tileW = (H * 0.25) * (640 / 40);
    road.style.setProperty("--props-tile", tileW + "px");
    road.style.width = W + 2 * tileW + "px";
    // sizes depend on H, so rebuild what is shown
    for (const i of [...live.keys()]) drop(i);
    update(lastPos);
  }

  // which props stand by stop i, and where (fraction of the stop's span, in parallax space)
  function layout(i, avoid) {
    const s = stops[i];
    if (!s || !manifest) return [];
    const era = s.era in ERA_ALIAS ? ERA_ALIAS[s.era] : s.era;
    const pool = era && byEra.get(era);
    if (!pool || !pool.length) return [];
    const r = rng(hash((s.id || "stop") + ":" + i));
    const n = s.type === "era" ? o.perStop + 1 : o.perStop;
    const out = [], used = new Set(avoid === false ? [] : layout(i - 1, false).map((x) => x.p.file));
    for (let k = 0; k < n; k++) {
      let p = pool[Math.floor(r() * pool.length)];
      for (let t = 0; t < 4 && used.has(p.file); t++) p = pool[Math.floor(r() * pool.length)];
      used.add(p.file);
      const slot = (k + 0.15 + r() * 0.5) / n; // spread along the span, never stacked
      out.push({ p, frac: slot });
    }
    return out;
  }

  function build(i) {
    // every prop was drawn to scale in a 160-tall box, so map that box to the band height
    const k = (H * 0.92) / 160;
    const els = layout(i).map(({ p, frac }) => {
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.className = "pending";
      img.onload = () => img.classList.remove("pending");
      const w = Math.round(p.w * k);
      const h = Math.round(p.h * k);
      img.width = w; img.height = h;
      // stand the prop's ground line (anchor_y) on the road's top edge
      img.style.bottom = Math.round(H * 0.25 * 0.75 - h * (1 - p.anchor_y / p.h)) + "px"; // ground line on the road edge
      img.src = o.base + p.file.replace(/^props\//, "");
      band.appendChild(img);
      return { img, x: frac, w };
    });
    live.set(i, els);
  }
  function drop(i) {
    for (const { img } of live.get(i) || []) img.remove();
    live.delete(i);
  }

  function update(pos) {
    lastPos = pos;
    if (!W) return;
    const span = W * o.ratio;                  // one stop's width of ground
    const shift = pos * span;                  // how far the ground has scrolled
    if (still.matches) { road.style.transform = `translate3d(${-tileW}px,0,0)`; return; } // a static band
    road.style.transform = `translate3d(${-(((shift % tileW) + tileW) % tileW) - tileW}px,0,0)`;
    if (!manifest) return;
    // stops whose span overlaps the viewport, plus a margin
    const lo = Math.max(0, Math.floor(pos - (W / 2) / span) - 1);
    const hi = Math.min(stops.length - 1, Math.ceil(pos + (W / 2) / span) + 1);
    for (const i of [...live.keys()]) if (i < lo - o.keep || i > hi + o.keep) drop(i);
    for (let i = lo; i <= hi; i++) {
      if (!live.has(i)) build(i);
      // the span of stop i is centred on the screen when pos === i
      const left = W / 2 + (i - pos) * span - span / 2;
      for (const e of live.get(i)) e.img.style.transform = `translate3d(${Math.round(left + e.x * span - e.w / 2)}px,0,0)`;
    }
  }

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => measure()) : null;
  if (ro) ro.observe(container); else addEventListener("resize", measure);
  still.addEventListener?.("change", () => { for (const i of [...live.keys()]) drop(i); update(lastPos); });

  const ready = (o.manifest ? Promise.resolve(o.manifest) : fetch(o.base + "props.json").then((r) => r.json()))
    .then((m) => {
      manifest = m;
      byEra = new Map();
      for (const p of m.props || []) {
        if (!byEra.has(p.era)) byEra.set(p.era, []);
        byEra.get(p.era).push(p);
      }
      measure();
    })
    .catch(() => {}); // no props.json: the road alone still draws

  measure();
  return {
    el: band,
    ready,
    update,
    resize: measure,
    destroy() { ro && ro.disconnect(); band.remove(); live.clear(); },
  };
}
