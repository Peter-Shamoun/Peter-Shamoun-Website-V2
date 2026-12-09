// A tiny rough.js-style pen for the page chrome (gauge, scrubber, buttons, placeholders).
// Seeded so every drawing is stable between visits. About 2 KB instead of rough.js's 27 KB.

export const NS = "http://www.w3.org/2000/svg";

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

// One pencil pass from (x1,y1) to (x2,y2): a cubic with jittered ends and a slight bow.
function pass(r, x1, y1, x2, y2, rough, bow, soft) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const off = Math.min(len * 0.05 + 0.4, 2.2) * rough * (soft ? 0.5 : 1);
  const j = () => (r() * 2 - 1) * off;
  const px = -(y2 - y1) / len, py = (x2 - x1) / len;
  const b = (r() * 2 - 1) * bow * Math.min(len * 0.012, 2.6);
  const d = 0.2 + r() * 0.2;
  const cx1 = x1 + (x2 - x1) * d + px * b + j(), cy1 = y1 + (y2 - y1) * d + py * b + j();
  const cx2 = x1 + (x2 - x1) * 2 * d + px * b + j(), cy2 = y1 + (y2 - y1) * 2 * d + py * b + j();
  return `M${f(x1 + j())} ${f(y1 + j())}C${f(cx1)} ${f(cy1)} ${f(cx2)} ${f(cy2)} ${f(x2 + j())} ${f(y2 + j())}`;
}

export function line(x1, y1, x2, y2, seed = 1, { rough = 1, bow = 1, once = false } = {}) {
  const r = rng(seed);
  const a = pass(r, x1, y1, x2, y2, rough, bow, false);
  return once ? a : a + pass(r, x1, y1, x2, y2, rough, bow, true);
}

export function poly(pts, seed = 1, opts = {}) {
  let d = "";
  for (let i = 0; i < pts.length - 1; i++) d += line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], seed * 31 + i, opts);
  return d;
}

export function rect(x, y, w, h, seed = 1, opts = {}) {
  return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], seed, opts);
}

// Smooth closed-ish curve through points (Catmull-Rom to cubic Bezier).
function curve(p) {
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

export function ellipse(cx, cy, w, h, seed = 1, { rough = 1, once = false } = {}) {
  const r = rng(seed);
  let d = "";
  for (let k = 0; k < (once ? 1 : 2); k++) {
    const n = Math.max(9, Math.round((w + h) / 14));
    const a0 = r() * Math.PI * 2, over = 0.25 + r() * 0.2, pts = [];
    for (let i = 0; i <= n + 1; i++) {
      const a = a0 + (i / n) * (Math.PI * 2 + over);
      const j = 1 + (r() * 2 - 1) * 0.035 * rough;
      pts.push([cx + Math.cos(a) * (w / 2) * j, cy + Math.sin(a) * (h / 2) * j]);
    }
    d += curve(pts);
  }
  return d;
}

// Hachure lines at `angle` degrees filling a rectangle, each one a single jittered pass.
export function hachure(x, y, w, h, seed = 1, { gap = 6, angle = -41, rough = 0.7 } = {}) {
  const r = rng(seed);
  const t = Math.tan((angle * Math.PI) / 180);
  const dx = h / t; // horizontal run of one line across the height (negative for -41)
  let d = "";
  const from = Math.min(x, x - dx), to = Math.max(x + w, x + w - dx);
  for (let k = from; k <= to; k += gap) {
    // line from (k, y+h) to (k+|dx|, y)
    let x1 = k, y1 = y + h, x2 = k + Math.abs(dx), y2 = y;
    const s = (y1 - y2) / (x2 - x1);
    if (x1 < x) { y1 -= (x - x1) * s; x1 = x; }
    if (x2 > x + w) { y2 += (x2 - x - w) * s; x2 = x + w; }
    if (x2 - x1 < 1) continue;
    d += pass(r, x1, y1, x2, y2, rough, 0.5, false);
  }
  return d;
}

export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

export function path(d, attrs = {}, parent) {
  return el("path", Object.assign({ d, fill: "none", stroke: "currentColor", "stroke-width": 1.4, "stroke-linecap": "round", "stroke-linejoin": "round" }, attrs), parent);
}

export function svg(w, h, cls, parent) {
  return el("svg", { class: cls, width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true", focusable: "false" }, parent);
}
