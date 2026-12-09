// Where everything sits on the map. Pure geometry, no DOM: a road winds from 1943 (bottom left)
// up and to the right, and each milestone is set beside it, alternating sides, as big as its
// training compute says. The road widens and its bends stretch as the milestones grow.

import { UNIT, footprint } from "./data.js";
import { rng } from "./sketch.js";

const TH0 = -0.36;          // general heading: right and a little up (y grows downward)
const BEND = 0.62;          // how far the road swings either side of that heading
// Each card is boxed in a circle: the landscape card is 1060 x 680 (half-diagonal 630),
// the portrait (phone) card 440 x 960 (half-diagonal 528).
const RAD = 0.66;

export function layoutMap(stops) {
  const r = rng(1943);
  const items = [];
  const road = []; // {x, y, u, th}
  let x = 0, y = 0, th = TH0, phase = 0.9, u = UNIT * ((stops[0] && stops[0].k) || 1) * 1.4;
  const push = () => road.push({ x, y, u, th });
  push();
  // a lead-in before the first stop, where the title stands
  const advance = (dist) => {
    let left = dist;
    while (left > 0) {
      const ds = Math.min(left, u * 0.06);
      phase += ds / (u * 1.05);
      th = TH0 + BEND * Math.sin(phase);
      x += Math.cos(th) * ds; y += Math.sin(th) * ds;
      left -= ds;
      push();
    }
  };
  advance(u * 1.6);

  let side = -1;
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const k = s.k || footprint(s.log);
    const R = RAD * UNIT * k;
    const prev = items[i - 1];
    // the road's scale eases toward the next milestone's, so it widens ahead of a giant
    const goalU = UNIT * Math.max(k, prev ? prev.k * 0.75 : k);
    if (prev) advance(Math.max(prev.R, R) * 0.55);
    let tries = 0, placed = null;
    while (!placed && tries < 4000) {
      tries++;
      u += (goalU - u) * 0.08;
      const half = u * 0.09;
      const nx = -Math.sin(th), ny = Math.cos(th);
      const off = R + half + UNIT * 0.06 * k;
      for (const sd of [side, -side]) {
        const cx = x + nx * sd * off, cy = y + ny * sd * off;
        if (items.every((o) => Math.hypot(o.x - cx, o.y - cy) >= (o.R + R) * 1.02) &&
            road.every((p, j) => j > road.length - 3 || Math.hypot(p.x - cx, p.y - cy) >= R + p.u * 0.09 + 8)) {
          placed = { cx, cy, sd };
          break;
        }
      }
      if (!placed) advance(u * 0.05);
    }
    const jitter = (r() * 2 - 1) * 0.025;
    const it = {
      i, id: s.id, era: s.era, k, R,
      x: placed.cx, y: placed.cy, side: placed.sd,
      rot: (th - TH0) * 0.42 + jitter,
      at: { x, y, th }, // where its signpost stands on the road
      roadIndex: road.length - 1,
    };
    items.push(it);
    side = -placed.sd;
  }
  advance((items.length ? items[items.length - 1].R : UNIT) * 1.4);

  // keep the road from growing past the end of the line: a trailing stub
  const xs = [], ys = [];
  for (const it of items) { xs.push(it.x - it.R, it.x + it.R); ys.push(it.y - it.R, it.y + it.R); }
  for (const p of road) { xs.push(p.x - p.u * 0.3, p.x + p.u * 0.3); ys.push(p.y - p.u * 0.3, p.y + p.u * 0.3); }
  const bbox = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };

  // eras: the stretch of road each one covers, from halfway after the previous era's last stop
  const eras = [];
  for (const it of items) {
    let e = eras[eras.length - 1];
    if (!e || e.id !== it.era) { e = { id: it.era, items: [] }; eras.push(e); }
    e.items.push(it);
  }
  eras.forEach((e, n) => {
    const first = e.items[0], last = e.items[e.items.length - 1];
    const prevLast = n ? eras[n - 1].items[eras[n - 1].items.length - 1] : null;
    const next = eras[n + 1] ? eras[n + 1].items[0] : null;
    e.from = prevLast ? Math.round((prevLast.roadIndex + first.roadIndex) / 2) : 0;
    e.to = next ? Math.round((last.roadIndex + next.roadIndex) / 2) : road.length - 1;
  });
  return { items, road, bbox, eras };
}

// The framing for one milestone: centre, zoom and roll. `fill` (0..1) is how much of the safe area
// the card takes: the walk gives small, early cards a modest share of the screen and lets the big
// ones crowd it, so size reads as you arrive (#20).
export function frameFor(it, box, safe, fill = 1) {
  // the camera rolls only a quarter of the card's lean, at most 4° (#23): the card sits a little
  // askew in the frame, like paper on a desk, and the horizon doesn't rock from stop to stop
  const R = Math.max(-0.07, Math.min(0.07, it.rot * 0.25));
  const a = Math.abs(it.rot - R);
  const w0 = box.w * it.k * 1.03, h0 = (box.h + 36) * it.k; // a little air for the frame strokes
  const w = w0 * Math.cos(a) + h0 * Math.sin(a), h = h0 * Math.cos(a) + w0 * Math.sin(a);
  const z = Math.min(safe.w / w, safe.h / h) * fill;
  // the safe area may sit off-centre (HUD on top, controls below): shift the camera to match
  const dx = -safe.cx / z, dy = -safe.cy / z;
  const cr = Math.cos(R), sr = Math.sin(R);
  return { x: it.x + cr * dx - sr * dy, y: it.y + sr * dx + cr * dy, z, r: R };
}

// Two neighbouring cards in one shot, true to size: the pull-back on a step where size jumps.
export function pairFor(a, b, safe, r = 0) {
  const x0 = Math.min(a.x - a.R, b.x - b.R), x1 = Math.max(a.x + a.R, b.x + b.R);
  const y0 = Math.min(a.y - a.R, b.y - b.R), y1 = Math.max(a.y + a.R, b.y + b.R);
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  const w = (x1 - x0) * c + (y1 - y0) * s, h = (y1 - y0) * c + (x1 - x0) * s;
  const z = Math.min(safe.w / w, safe.h / h) * 0.94;
  const dx = -safe.cx / z, dy = -safe.cy / z, cr = Math.cos(r), sr = Math.sin(r);
  return { x: (x0 + x1) / 2 + cr * dx - sr * dy, y: (y0 + y1) / 2 + sr * dx + cr * dy, z, r };
}

// The whole map. Upright on wide screens; on tall ones it may turn up to 40° if that lets it
// fill more of the screen (the road runs corner to corner, so a phone gains a lot).
export function overviewFor(map, safe, turn = false) {
  const pts = [];
  for (const it of map.items) pts.push([it.x - it.R, it.y - it.R], [it.x + it.R, it.y + it.R], [it.x - it.R, it.y + it.R], [it.x + it.R, it.y - it.R]);
  for (let j = 0; j < map.road.length; j += 8) pts.push([map.road[j].x, map.road[j].y]);
  const b0 = map.bbox;
  if (!turn) pts.push([b0.x0, b0.y0], [b0.x1, b0.y0]); // the title's corner (phones letter the title in the HUD)
  let best = null;
  for (let deg = turn ? -40 : 0; deg <= (turn ? 40 : 0); deg += 5) {
    const r = (deg * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    // screen-aligned coordinates of each point when the camera is turned by r
    for (const [x, y] of pts) {
      const u = c * x + sn * y, v = -sn * x + c * y;
      if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
    }
    const z = Math.min(safe.w / (x1 - x0), safe.h / (y1 - y0)) * (deg ? 0.97 : 1);
    if (!best || z > best.z * 1.08) {
      const u = (x0 + x1) / 2 - safe.cx / z, v = (y0 + y1) / 2 - safe.cy / z;
      best = { x: c * u - sn * v, y: sn * u + c * v, z, r };
    }
  }
  return best;
}

// Where along the walk is the point (wx, wy)? A fractional stop index, by projecting onto the
// chain of milestone centres. The readout glides with it while you drag.
export function walkPos(items, wx, wy) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < items.length - 1; i++) {
    const a = items[i], b = items[i + 1];
    const vx = b.x - a.x, vy = b.y - a.y, L = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((wx - a.x) * vx + (wy - a.y) * vy) / L));
    const px = a.x + vx * t, py = a.y + vy * t;
    const d = Math.hypot(wx - px, wy - py) / ((a.R + b.R) / 2);
    if (d < bd) { bd = d; best = i + t; }
  }
  if (items.length === 1) best = 0;
  return best;
}

// Is a run of text, from (x, y) along angle `a`, `len` long and `fs` tall, clear of every card
// and of the road? Checked as a chain of circles along the baseline.
function clear(map, x, y, a, len, fs) {
  const c = Math.cos(a), s = Math.sin(a), nx = Math.sin(a), ny = -Math.cos(a);
  for (let d = 0; d <= len; d += fs * 0.5) {
    const px = x + c * d + nx * fs * 0.35, py = y + s * d + ny * fs * 0.35;
    for (const it of map.items) if (Math.hypot(it.x - px, it.y - py) < it.R * 0.98 + fs * 0.5) return false;
    for (let j = 0; j < map.road.length; j += 2) {
      const p = map.road[j];
      if (Math.abs(p.x - px) < p.u && Math.abs(p.y - py) < p.u && Math.hypot(p.x - px, p.y - py) < p.u * 0.16 + fs * 0.5) return false;
    }
  }
  return true;
}

// Era names: along the road near where each district starts, on whichever side is free.
export function placeEraNames(map, name) {
  for (const e of map.eras) {
    const label = name(e.id);
    e.label = null;
    for (let t = 0.04; t < 0.9 && !e.label; t += 0.04) {
      const j = Math.min(map.road.length - 1, Math.round(e.from + (e.to - e.from) * t));
      const p = map.road[j];
      for (const fsK of [0.3, 0.22, 0.16]) {
        const fs = p.u * fsK, len = label.length * fs * 0.52;
        for (const off of [0.32, 0.55, 0.8, 1.05]) {
          for (const sd of [1, -1]) {
            const x = p.x - Math.sin(p.th) * p.u * off * sd - Math.cos(p.th) * len * 0.2;
            const y = p.y + Math.cos(p.th) * p.u * off * sd - Math.sin(p.th) * len * 0.2 + (sd > 0 ? fs * 0.8 : 0);
            if (clear(map, x, y, p.th, len, fs)) { e.label = { x, y, a: p.th, fs, text: label }; break; }
          }
          if (e.label) break;
        }
        if (e.label) break;
      }
    }
  }
}

// The map's title: as big as fits in an empty stretch of the map, preferring the top left.
export function placeTitle(map, chars) {
  const { bbox } = map;
  const bw = bbox.x1 - bbox.x0, bh = bbox.y1 - bbox.y0;
  for (let fs = Math.min(bw * 0.08, bh * 0.18); fs > bw * 0.015; fs *= 0.88) {
    const len = chars * fs * 0.52, tall = fs * 2.3;
    for (let gy = 0; gy <= 1; gy += 0.05) {
      for (let gx = 0; gx <= 1; gx += 0.05) {
        const x = bbox.x0 + gx * Math.max(0, bw - len), y = bbox.y0 + fs + gy * Math.max(0, bh - tall);
        if (clear(map, x, y, 0, len, fs) && clear(map, x, y + fs * 0.7, 0, len, fs * 0.4) && clear(map, x, y + fs * 1.15, 0, len, fs * 0.35)) return { x, y, fs };
      }
    }
  }
  return { x: bbox.x0, y: bbox.y0 - bw * 0.03, fs: bw * 0.03 };
}
