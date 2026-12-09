// Where everything sits on the map. Pure geometry, no DOM: a road winds from 1943 (bottom left)
// up and to the right, and each milestone is set beside it, alternating sides, as big as its
// training compute says. The road widens and its bends stretch as the milestones grow.

import { UNIT, footprint } from "./data.js";
import { rng } from "./sketch.js";

const TH0 = -0.36;          // general heading: right and a little up (y grows downward)
const BEND = 0.62;          // how far the road swings either side of that heading
// Each card is boxed in a circle: the landscape card is 960 x 600 (half-diagonal 566),
// the portrait (phone) card 440 x 880 (half-diagonal 492).
const RAD = 0.6;

export function layoutMap(stops) {
  const r = rng(1943);
  const items = [];
  const road = []; // {x, y, u, th}
  let x = 0, y = 0, th = TH0, phase = 0.9, u = UNIT * footprint(stops[0] && stops[0].log) * 1.4;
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
    const k = footprint(s.log);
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

// The framing for one milestone: centre, zoom and rotation so its card fills the safe area.
export function frameFor(it, box, safe) {
  const w = box.w * it.k, h = box.h * it.k;
  const z = Math.min(safe.w / w, safe.h / h);
  // the safe area may sit off-centre (HUD on top, controls below): shift the camera to match
  const ox = safe.cx, oy = safe.cy; // screen offset of the safe centre from the screen centre
  const c = Math.cos(it.rot), s = Math.sin(it.rot);
  const dx = -ox / z, dy = -oy / z;
  return { x: it.x + c * dx - s * dy, y: it.y + s * dx + c * dy, z, r: it.rot };
}

// The whole map, upright.
export function overviewFor(bbox, safe) {
  const w = bbox.x1 - bbox.x0, h = bbox.y1 - bbox.y0;
  const z = Math.min(safe.w / w, safe.h / h);
  return { x: (bbox.x0 + bbox.x1) / 2 - safe.cx / z, y: (bbox.y0 + bbox.y1) / 2 - safe.cy / z, z, r: 0 };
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
