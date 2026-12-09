// Draws the map into the world layer: era districts, the road, signposts, the title lettered on
// the ground, and the milestone cards. Cards are virtualised (built only near the viewport) and
// change level of detail with their size on screen: a dot, a title, a picture, the full card.

import { ROOT, ERAS, UNIT } from "./data.js";
import { placeEraNames, placeTitle } from "./layout.js";
import { photoFiles, creditHTML } from "./photo.js";
import { line, rect, ellipse, path, el, rng, NS } from "./sketch.js";

const f1 = (n) => Math.round(n * 10) / 10;

// screen px per card px, where each level of detail starts
const LOD = { show: 0.03, far: 0.03, mid: 0.2, near: 0.42 };

export class World {
  constructor(root, map, stops, { extent = {}, photos = new Map(), box }) {
    this.root = root;
    this.map = map;
    this.stops = stops;
    this.extent = extent;
    this.photos = photos;
    this.box = box;
    this.cards = new Map(); // i -> {el, lod}
    this.here = -1; this.focused = -1; this.readI = -1; this.animI = -1; this.animIds = null; this.animN = 0;
    this.badPhoto = new Set(); // ids whose photo failed to load: show the drawing
    this.chunks = [];
    this.labels = [];
    this.drawGround();
    this.propLayer = document.createElement("div");
    this.propLayer.className = "props";
    root.appendChild(this.propLayer);
    this.props = [];
    this.layer = document.createElement("div");
    this.layer.className = "cards";
    root.appendChild(this.layer);
  }

  // ---------- the ground: districts, road, signposts, title ----------
  drawGround() {
    const { road, eras, items, bbox } = this.map;
    // one svg per district, so the browser can skip the ones off screen
    for (const e of eras) {
      const pts = road.slice(e.from, e.to + 1);
      const wide = (p) => p.u * 1.25;
      const L = pts.map((p) => [p.x - Math.sin(p.th) * wide(p), p.y + Math.cos(p.th) * wide(p)]);
      const Rr = pts.map((p) => [p.x + Math.sin(p.th) * wide(p), p.y - Math.cos(p.th) * wide(p)]);
      const poly = L.concat(Rr.reverse());
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const b = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      const sv = this.svgAt(b, "district d-" + e.id + (ERAS[e.id] && ERAS[e.id].cold ? " cold" : ""));
      const sm = smooth(poly, 3);
      el("path", { d: closed(sm), class: "land" }, sv);
      path(roughClosed(sm, hash(e.id), pts[0].u * 0.012), { class: "land-edge", "stroke-width": 1.4, "vector-effect": "non-scaling-stroke" }, sv);
      if (ERAS[e.id] && ERAS[e.id].cold) this.snow(sv, pts, hash(e.id));
      e.svg = sv;
      e.bbox = b;
    }
    // the road on top, in short pieces: the browser only paints the pieces on screen
    const edges = [-1, 1].map((sd) => road.map((p) => [p.x - Math.sin(p.th) * p.u * 0.09 * sd, p.y + Math.cos(p.th) * p.u * 0.09 * sd]));
    const N = road.length, step = 16;
    const posts = new Map();
    for (const it of items) {
      const k = Math.min(N - 2, Math.floor(it.roadIndex / step) * step);
      if (!posts.has(k)) posts.set(k, []);
      posts.get(k).push(it);
    }
    let acc = 0;
    const yearsLettered = new Set();
    for (let i = 0; i < N - 1; i += step) {
      const j = Math.min(N - 1, i + step + 1);
      const u = road[i].u;
      const mine = posts.get(i) || [];
      const pts = edges[0].slice(i, j + 1).concat(edges[1].slice(i, j + 1));
      for (const it of mine) pts.push([it.at.x - it.R, it.at.y - it.R], [it.at.x + it.R, it.at.y + it.R]);
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = road[j].u * 0.2;
      const sv = this.svgAt({ x0: Math.min(...xs) - m, y0: Math.min(...ys) - m, x1: Math.max(...xs) + m, y1: Math.max(...ys) + m }, "road");
      el("path", { d: closed(edges[0].slice(i, j + 1).concat(edges[1].slice(i, j + 1).reverse())), class: "asphalt" }, sv);
      for (let sd = 0; sd < 2; sd++) path(roughOpen(edges[sd].slice(i, j + 1), i * 7 + sd, u * 0.006), { class: "road-edge", "stroke-width": 1.8, "vector-effect": "non-scaling-stroke" }, sv);
      let dash = "";
      for (let q = Math.max(1, i); q < j; q++) {
        const p = road[q], o = road[q - 1];
        acc += Math.hypot(p.x - o.x, p.y - o.y);
        if (acc > p.u * 0.36) {
          acc = 0;
          const L = p.u * 0.14;
          dash += `M${f1(p.x)} ${f1(p.y)}L${f1(p.x + Math.cos(p.th) * L)} ${f1(p.y + Math.sin(p.th) * L)}`;
        }
      }
      if (dash) path(dash, { class: "road-dash", "stroke-width": f1(u * 0.012) }, sv);
      // signposts: a stone on the road, a dotted spur toward the card, and the year
      for (const it of mine) {
        const st = this.stops[it.i], a = it.at, pu = UNIT * it.k;
        const g = el("g", { class: "post" }, sv);
        const dx = it.x - a.x, dy = it.y - a.y, d = Math.hypot(dx, dy) || 1;
        const reach = d - it.R * 0.72;
        path(line(a.x, a.y, a.x + (dx / d) * reach, a.y + (dy / d) * reach, it.i + 3, { rough: 0.6, once: true }), { "stroke-width": 1.4, "stroke-dasharray": "4 5", "vector-effect": "non-scaling-stroke" }, g);
        el("circle", { cx: f1(a.x), cy: f1(a.y), r: f1(pu * 0.045), class: "stone" }, g);
        path(ellipse(a.x, a.y, pu * 0.09, pu * 0.09, it.i + 11, { once: true }), { "stroke-width": 1.6, "vector-effect": "non-scaling-stroke" }, g);
        // each year is lettered once, at its first post (#102)
        if (st.year && !yearsLettered.has(st.year)) {
          yearsLettered.add(st.year);
          const t = el("text", { x: f1(a.x - (dx / d) * pu * 0.13), y: f1(a.y - (dy / d) * pu * 0.13 + pu * 0.018), "font-size": f1(pu * 0.05), "text-anchor": "middle", class: "post-year" }, g);
          t.textContent = st.year;
        }
      }
    }
    // era names lettered on the ground, near where each district starts
    placeEraNames(this.map, (id) => ERAS[id].name);
    for (const e of eras) {
      const L = e.label;
      if (!L) continue;
      const len = L.text.length * L.fs * 0.6 * 3.5; // room to grow: see eraLabels()
      const sv = this.svgAt({ x0: L.x - len, y0: L.y - len, x1: L.x + len, y1: L.y + len }, "label");
      const t = el("text", { x: f1(L.x), y: f1(L.y), "font-size": f1(L.fs), class: "era-name" + (ERAS[e.id].cold ? " cold" : ""), transform: `rotate(${((L.a * 180) / Math.PI).toFixed(1)} ${f1(L.x)} ${f1(L.y)})` }, sv);
      t.textContent = L.text;
      this.labels.push({ t, L, e, sc: 1, on: true });
    }
    // the title, lettered large in the empty corner above the start, to be read from the whole-map view
    const T = placeTitle(this.map, 13), fs = T.fs;
    this.titleBox = { x0: T.x - fs * 0.2, y0: T.y - fs, x1: T.x + fs * 6.8, y1: T.y + fs * 1.2 };
    const ttl = el("g", { class: "map-title" }, this.svgAt({ x0: T.x - fs, y0: T.y - fs * 1.2, x1: T.x + fs * 8, y1: T.y + fs * 1.6 }, "label"));
    const tx = T.x, ty = T.y;
    el("text", { x: f1(tx), y: f1(ty), "font-size": f1(fs) }, ttl).textContent = "LLMemoryLane";
    path(line(tx, ty + fs * 0.16, tx + fs * 6.4, ty + fs * 0.12, 5, { rough: 1 }), { "stroke-width": f1(fs * 0.03), class: "underline" }, ttl);
    const sub = el("text", { x: f1(tx + fs * 0.04), y: f1(ty + fs * 0.62), "font-size": f1(fs * 0.3), class: "sub" }, ttl);
    sub.textContent = "a map of machine learning, 1943 to now";
    const sub2 = el("text", { x: f1(tx + fs * 0.04), y: f1(ty + fs * 1.04), "font-size": f1(fs * 0.22), class: "sub" }, ttl);
    sub2.textContent = "the more compute it took, the bigger it's drawn";
    // and a sign where the road begins
    const st = road[0], su = st.u;
    const sg = el("g", { class: "map-title start" }, this.svgAt({ x0: st.x - su, y0: st.y - su, x1: st.x + su, y1: st.y + su }, "label"));
    el("text", { x: f1(st.x - su * 0.2), y: f1(st.y + su * 0.5), "font-size": f1(su * 0.16), "text-anchor": "middle" }, sg).textContent = "start here";
  }

  svgAt(b, cls) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    const sv = document.createElementNS(NS, "svg");
    sv.setAttribute("class", "ground " + cls);
    sv.setAttribute("viewBox", `${f1(b.x0)} ${f1(b.y0)} ${f1(w)} ${f1(h)}`);
    sv.setAttribute("width", f1(w));
    sv.setAttribute("height", f1(h));
    sv.setAttribute("aria-hidden", "true");
    sv.style.transform = `translate(${f1(b.x0)}px, ${f1(b.y0)}px)`;
    this.root.appendChild(sv);
    this.chunks.push({ el: sv, b, on: true, size: Math.max(w, h) });
    return sv;
  }

  snow(sv, pts, seed) {
    // pen asterisks scattered over the district, and a few drifts along the verge
    const r = rng(seed);
    let d = "";
    for (let n = 0; n < pts.length * 1.2; n++) {
      const p = pts[Math.floor(r() * pts.length)];
      const ang = r() * 6.28, dist = p.u * (0.25 + r() * 0.95) * (r() < 0.5 ? -1 : 1);
      const x = p.x - Math.sin(p.th) * dist + Math.cos(ang) * p.u * 0.1, y = p.y + Math.cos(p.th) * dist;
      const s = p.u * (0.02 + r() * 0.025), a0 = r() * 3;
      if (this.map.items.some((it) => Math.hypot(it.x - x, it.y - y) < it.R * 0.9)) continue;
      for (let k = 0; k < 3; k++) {
        const a = a0 + (k * Math.PI) / 3;
        d += `M${f1(x - Math.cos(a) * s)} ${f1(y - Math.sin(a) * s)}L${f1(x + Math.cos(a) * s)} ${f1(y + Math.sin(a) * s)}`;
      }
    }
    path(d, { class: "flakes", "stroke-width": 1.3, "vector-effect": "non-scaling-stroke" }, sv);
  }

  // ---------- cards ----------
  update(view, W, H, moving) {
    const { items } = this.map;
    // the visible part of the world, as an axis-aligned box around the rotated screen, plus a margin
    const c = Math.cos(view.r), s = Math.sin(view.r);
    const hw = (W / 2 / view.z) * 1.35, hh = (H / 2 / view.z) * 1.35;
    const ex = Math.abs(c) * hw + Math.abs(s) * hh, ey = Math.abs(s) * hw + Math.abs(c) * hh;
    const vx0 = view.x - ex, vx1 = view.x + ex, vy0 = view.y - ey, vy1 = view.y + ey;
    for (const ch of this.chunks) {
      const b = ch.b;
      const on = b.x1 > vx0 && b.x0 < vx1 && b.y1 > vy0 && b.y0 < vy1 && ch.size * view.z > 3;
      if (on !== ch.on) { ch.on = on; ch.el.style.display = on ? "" : "none"; }
    }
    this.eraLabels(view.z);
    this.updateProps(view, vx0, vx1, vy0, vy1);
    for (const it of items) {
      const e = view.z * it.k;
      const vis = e >= LOD.show && Math.abs(it.x - view.x) < ex + it.R && Math.abs(it.y - view.y) < ey + it.R;
      let card = this.cards.get(it.i);
      if (!vis) {
        if (card) { card.el.remove(); this.cards.delete(it.i); }
        continue;
      }
      if (!card) { card = this.build(it); this.cards.set(it.i, card); }
      const lod = e < LOD.mid ? "far" : e < LOD.near ? "mid" : "near";
      if (lod !== card.lod) card.el.dataset.lod = card.lod = lod;
      // body text is built when the camera rests, so a flight doesn't stall on layout
      if (lod !== "far" && !card.filled && (!moving || lod === "near" && e > 0.8)) this.fill(card);
      if (lod === "near") this.sharpen(card, e);
      if (lod === "far") {
        // Titles stay readable from far away: counter-scale them, but never so big that a word has
        // to break (#52). From afar a card shows its short name when it has a shorter one.
        if (!card.farText) {
          const r = this.stops[it.i].raw, sh = r.short && r.short.length < r.title.length && !/^[a-z]/.test(r.short) ? r.short : r.title;
          card.farText = sh;
          card.longest = Math.max(...sh.split(/\s+/).map((w) => w.length));
        }
        if (!card.farSet) {
          // each word in its own unbreakable box: hyphens ("GPT-4", "unit-distance") don't split either
          card.farSet = true;
          card.title.innerHTML = card.farText.split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
        }
        const fs = Math.min(150, 15 / e, (this.box.portrait ? 430 : 1040) / (card.longest * 0.62));
        if (Math.abs(fs - card.fs) > card.fs * 0.06 || !card.fs) { card.fs = fs; card.title.style.fontSize = fs.toFixed(0) + "px"; }
      } else if (card.fs) {
        card.fs = 0; card.title.style.fontSize = "";
        if (card.farSet) { card.farSet = false; card.title.textContent = this.stops[it.i].raw.title; }
      }
    }
  }

  // Era names grow (up to 3.5x) to stay readable when zoomed out, and step aside for districts
  // too small to letter on screen (the magnifier names those).
  eraLabels(z) {
    for (const lb of this.labels) {
      const b = lb.e.bbox, big = Math.max(b.x1 - b.x0, b.y1 - b.y0) * z;
      const on = big > 140;
      if (on !== lb.on) { lb.on = on; lb.t.style.display = on ? "" : "none"; }
      if (!on) continue;
      const sc = Math.max(1, Math.min(3.5, 17 / (lb.L.fs * z)));
      if (Math.abs(sc - lb.sc) < lb.sc * 0.04) continue;
      lb.sc = sc;
      const { x, y, a } = lb.L;
      lb.t.setAttribute("transform", `rotate(${((a * 180) / Math.PI).toFixed(1)} ${f1(x)} ${f1(y)}) translate(${f1(x)} ${f1(y)}) scale(${sc.toFixed(3)}) translate(${f1(-x)} ${f1(-y)})`);
    }
  }

  // the finale: the road lights up from 1943 to now, piece by piece, in about a second
  lightRoad(on) {
    clearTimeout(this.lightT);
    const pieces = this.chunks.filter((c) => c.el.classList.contains("road"));
    if (!on) { pieces.forEach((c) => c.el.classList.remove("lit")); return; }
    let n = 0;
    const next = () => {
      const end = Math.min(pieces.length, n + Math.ceil(pieces.length / 30));
      for (; n < end; n++) pieces[n].el.classList.add("lit");
      if (n < pieces.length) this.lightT = setTimeout(next, 1100 / 30);
    };
    this.lightT = setTimeout(next, 1500);
  }

  // ---------- roadside life: illus-2's era props scattered along the verge ----------
  // Seeded, era-matched, clear of cards, labels and the title; shown only between 14 and 900 px tall
  // on screen (level of detail) and built only near the viewport (virtualised).
  setProps(meta) {
    const list = (meta && Array.isArray(meta.props) ? meta.props : []).filter((p) => p && p.file && p.era && p.w && p.h);
    if (!list.length) return;
    const byEra = {};
    for (const p of list) (byEra[p.era] = byEra[p.era] || []).push(p);
    const { road, items, eras } = this.map;
    const r = rng(1957);
    const eraAt = (j) => { for (const e of eras) if (j >= e.from && j <= e.to) return e.id; return eras[eras.length - 1].id; };
    const labels = [];
    for (const lb of this.labels) { const L = lb.L, len = L.text.length * L.fs * 0.55; labels.push({ x: L.x + Math.cos(L.a) * len / 2, y: L.y + Math.sin(L.a) * len / 2, r: len / 2 + L.fs }); }
    const tb = this.titleBox;
    const out = [];
    // place prop `pr` beside road point j at height `hgt`, on `side`, as near the verge as it fits
    const place = (j, pr, hgt, side, reaches, extra = {}) => {
      const p = road[j], sc = hgt / pr.h, wid = pr.w * sc, rad = Math.max(wid, hgt) * 0.6;
      for (const reach of reaches) {
        const off = p.u * (reach + r() * 0.08) + wid * 0.3;
        const gx = p.x - Math.sin(p.th) * off * side, gy = p.y + Math.cos(p.th) * off * side; // ground point
        const cx = gx, cy = gy - hgt * 0.5;
        // clear of every card's actual sheet (landscape 1060 x 680 or portrait 440 x 960, plus a margin)
        const hitsCard = items.some((it) => {
          const dx = cx - it.x, dy = cy - it.y, c = Math.cos(it.rot), sn = Math.sin(it.rot);
          const lx = Math.abs(c * dx + sn * dy) / it.k, ly = Math.abs(-sn * dx + c * dy) / it.k, m = (rad / it.k) + 12;
          return (lx < 530 + m && ly < 380 + m) || (lx < 220 + m && ly < 480 + m);
        });
        if (hitsCard || labels.some((l) => Math.hypot(l.x - cx, l.y - cy) < l.r + rad)) continue;
        if (tb && cx + rad > tb.x0 && cx - rad < tb.x1 && cy + rad > tb.y0 && cy - rad < tb.y1) continue;
        let onRoad = false; // a bend may bring the road back near
        for (let k = Math.max(0, j - 80); k < Math.min(road.length, j + 80) && !onRoad; k += 2) onRoad = Math.hypot(road[k].x - cx, road[k].y - cy) < road[k].u * 0.11 + rad * 0.7;
        if (onRoad || out.some((o) => Math.hypot(o.cx - cx, o.cy - cy) < o.rad + rad)) continue;
        const ay = (pr.anchor_y || pr.h) * sc;
        const prop = { file: pr.file, name: pr.name || "", x: gx - wid / 2, y: gy - ay, w: wid, h: pr.h * sc, cx, cy, rad, rot: (p.th + 0.36) * 0.42, el: null, ...extra };
        out.push(prop);
        return prop;
      }
      return null;
    };
    // One landmark per era, about 2.5x the others (#102), on the stretch of road a flight crosses:
    // from the middle of the district outwards until it fits.
    const LANDMARK = { "cybernetics": "telegraph pole", "golden-age": "vintage car", "winter-1": "snowy pine", "expert-systems": "desk terminal",
      "winter-2": "lisp machine for sale", "statistical": "bookshelf", "deep-learning": "gaming tower", "attention": "server rack", "scale": "cooling tower" };
    for (const e of eras) {
      const pool = byEra[e.id];
      if (!pool) continue;
      const pr = pool.find((q) => q.name === LANDMARK[e.id]) || pool[0];
      const mid = Math.round((e.from + e.to) / 2), span = Math.max(1, e.to - e.from);
      for (let t = 0, done = false; t < span * 0.6 && !done; t += 2) {
        for (const j of [mid + t, mid - t]) {
          if (j < 1 || j >= road.length || done) continue;
          for (const sd of [1, -1]) if (!done && place(j, pr, road[j].u * 0.72, sd, [0.25, 0.5, 0.8, 1.1, 1.4], { landmark: true })) done = true;
        }
      }
    }
    // then the scatter
    let acc = 0, side = 1;
    for (let j = 1; j < road.length; j++) {
      const p = road[j], q = road[j - 1];
      acc += Math.hypot(p.x - q.x, p.y - q.y);
      if (acc < p.u * 0.22) continue;
      acc = r() * p.u * 0.12;
      if (r() < 0.15) continue; // sparse
      const pool = byEra[eraAt(j)];
      if (!pool) continue;
      const pr = pool[Math.floor(r() * pool.length)];
      side = r() < 0.7 ? -side : side;
      place(j, pr, p.u * (0.26 + r() * 0.1), side, [0.2, 0.42, 0.7, 0.95]);
    }
    this.props = out;
  }

  updateProps(view, vx0, vx1, vy0, vy1) {
    // far views (a 1943 card under 40 px) show no props at all: the map reads as a map
    for (const p of this.props) {
      const px = p.h * view.z;
      const on = view.z * UNIT > 40 && px > 14 && px < (p.landmark ? 1400 : 900) && p.cx + p.rad > vx0 && p.cx - p.rad < vx1 && p.cy + p.rad > vy0 && p.cy - p.rad < vy1;
      if (on && !p.el) {
        const im = new Image();
        im.alt = ""; im.decoding = "async"; im.draggable = false;
        im.className = "prop";
        im.width = Math.round(p.w); im.height = Math.round(p.h);
        im.style.transform = `translate(${f1(p.x)}px,${f1(p.y)}px) rotate(${p.rot.toFixed(3)}rad)`;
        im.onerror = () => { im.remove(); p.el = null; p.dead = true; };
        if (!p.dead) { im.src = ROOT + "illus/" + p.file; this.propLayer.appendChild(im); p.el = im; }
      } else if (!on && p.el) { p.el.remove(); p.el = null; }
    }
  }

  setBox(box) {
    this.box = box;
    for (const c of this.cards.values()) c.el.remove();
    this.cards.clear();
  }

  current(i) { this.mark("here", this.here, i); this.here = i; }
  // the framed card whose words are on the reading sheet: its own copy steps aside
  reading(i) { this.mark("reading", this.readI, i); this.readI = i; }

  // Animated drawings (illus/anim.json lists the ids with an <id>.anim.svg twin): only on the
  // framed stop at rest, only where the drawing is shown (not a photo), never with reduced motion.
  animate(i) {
    const prev = this.animI;
    this.animI = i;
    if (prev >= 0 && prev !== i) this.still(this.cards.get(prev));
    if (i < 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!this.animIds) {
      this.animIds = fetch(ROOT + "illus/anim.json").then((r) => (r.ok ? r.json() : [])).catch(() => []).then((a) => (this.animIds = new Set(Array.isArray(a) ? a : [])));
    }
    if (this.animIds instanceof Promise) { this.animIds.then(() => this.animate(this.animI)); return; }
    const card = this.cards.get(i);
    if (card) this.moving(card);
  }
  moving(card) {
    const e = this.stops[card.it.i].raw, id = e.illus || e.id;
    const img = card.el.querySelector(".pic > img:not(.photo)");
    if (!img || !(this.animIds instanceof Set) || !this.animIds.has(id)) return;
    img.addEventListener("error", () => this.still(card), { once: true });
    img.src = `${ROOT}illus/${id}.anim.svg#r${++this.animN}`; // a fresh fragment restarts the clock
    card.anim = true;
  }
  still(card) {
    if (!card || !card.anim) return;
    card.anim = false;
    const e = this.stops[card.it.i].raw;
    const img = card.el.querySelector(".pic > img:not(.photo)");
    if (img) img.src = `${ROOT}illus/${e.illus || e.id}.svg`;
  }
  focus(i) { this.mark("kfocus", this.focused, i); this.focused = i; }
  mark(cls, from, to) {
    const a = this.cards.get(from), b = this.cards.get(to);
    if (a) a.el.classList.remove(cls);
    if (b) b.el.classList.add(cls);
  }

  build(it) {
    const s = this.stops[it.i], e = s.raw;
    const d = document.createElement("div");
    d.className = "ms" + (ERAS[s.era] && ERAS[s.era].cold ? " cold" : "");
    d.dataset.i = it.i;
    if (it.i === this.here) d.classList.add("here");
    if (it.i === this.focused) d.classList.add("kfocus");
    if (it.i === this.readI) d.classList.add("reading");
    d.style.transform = `translate(${f1(it.x)}px,${f1(it.y)}px) rotate(${it.rot.toFixed(4)}rad) scale(${it.k.toFixed(4)})`;
    d.innerHTML = `<div class="card"><figure class="pic"></figure><div class="txt"><p class="date">${esc(s.dateLabel)}</p><h2 class="t">${esc(e.title)}</h2></div></div>`;
    this.layer.appendChild(d);
    const card = { el: d, lod: "", filled: false, fs: 0, title: d.querySelector(".t"), it };
    // a stamp of the 1943 card, to scale, on the big ones: the person-for-scale of an architect's drawing (#20)
    if (it.k >= 6 && !this.box.portrait) {
      const g = document.createElement("div");
      g.className = "ghost";
      g.style.width = (1060 / it.k).toFixed(1) + "px";
      g.style.height = (680 / it.k).toFixed(1) + "px";
      g.innerHTML = `<span>1943's card, to scale</span>`;
      d.querySelector(".card").appendChild(g);
    }
    this.picture(card);
    if (it.i === this.animI && this.animIds instanceof Set) this.moving(card);
    return card;
  }

  picture(card) {
    const e = this.stops[card.it.i].raw;
    const p = this.photos.get(e.id);
    const fig = card.el.querySelector(".pic");
    fig.textContent = "";
    if (p && !this.badPhoto.has(e.id)) return this.photo(card, fig, p);
    const F = this.box.pic;
    this.frame(fig, 0, 0, F, F, card.it.i + 5);
    const img = new Image();
    img.decoding = "async";
    img.alt = "";
    img.draggable = false;
    const ink = this.extent[e.illus];
    if (ink) {
      const [x0, y0, x1, y1] = ink;
      const k = Math.min((F * 0.84) / (x1 - x0), (F * 0.84) / (y1 - y0));
      img.width = img.height = Math.round(400 * k);
      img.style.left = f1(F / 2 - ((x0 + x1) / 2) * k) + "px";
      img.style.top = f1(F / 2 - ((y0 + y1) / 2) * k) + "px";
    } else { img.width = img.height = F; img.style.left = img.style.top = "0px"; }
    img.src = ROOT + "illus/" + (e.illus || e.id) + ".svg";
    fig.appendChild(img);
  }

  // A photograph in a pen-drawn frame, its caption and credit written underneath.
  photo(card, fig, p) {
    const F = this.box.pic, a = p.w && p.h ? p.w / p.h : 0.92;
    // room for the caption (Virgil, ~9.5 px a character) and the credit line under the photo
    const capW = Math.max(F * 0.8, Math.min(F, (F - 120) * a));
    const creditLen = [p.author, p.licence, "Photo: , · source"].join("").length;
    const cf = this.box.portrait ? 22 : 19, rf = this.box.portrait ? 17 : 12.5; // caption and credit sizes (style.css)
    const capH = 22 + Math.ceil(((p.caption || "").length * cf * 0.55) / capW) * cf * 1.32 + Math.ceil((creditLen * rf * 0.55) / capW) * rf * 1.4;
    let w = Math.min(F, (F - capH) * a), h = w / a;
    // on portrait cards the words follow straight on, so a wide photo doesn't leave a gap
    const x = (F - w) / 2, y = this.box.portrait ? 0 : Math.max(0, (F - capH - h) / 2);
    if (this.box.portrait) fig.style.height = Math.ceil(Math.min(F, h + 16 + capH)) + "px";
    fig.classList.add("is-photo");
    const files = photoFiles(p);
    const img = new Image();
    img.decoding = "async";
    img.alt = "";
    img.draggable = false;
    img.width = Math.round(w); img.height = Math.round(h);
    img.style.left = f1(x) + "px"; img.style.top = f1(y) + "px";
    img.className = "photo";
    let tries = 0;
    img.onerror = () => {
      // the small file may not exist: try the big one, then fall back to the drawing
      if (tries++ === 0 && img.src !== new URL(files.big, location.href).href) img.src = files.big;
      else { this.badPhoto.add(p.id); card.photo = null; fig.classList.remove("is-photo"); this.picture(card); }
    };
    img.src = files.small;
    card.photo = { img, files, w };
    fig.appendChild(img);
    this.frame(fig, x, y, w, h, card.it.i + 5);
    const cap = document.createElement("figcaption");
    cap.style.top = f1(y + h + 16) + "px";
    cap.style.left = f1(x) + "px";
    cap.style.width = f1(Math.max(w, F * 0.8)) + "px";
    cap.innerHTML = `<span class="cap">${esc(p.caption || "")}</span><span class="credit">${creditHTML(p, esc, ' tabindex="-1"')}</span>`;
    fig.appendChild(cap);
  }

  frame(fig, x, y, w, h, seed) {
    const svgF = document.createElementNS(NS, "svg");
    svgF.setAttribute("class", "frame");
    svgF.setAttribute("aria-hidden", "true");
    svgF.setAttribute("viewBox", `-12 -12 ${f1(w + 24)} ${f1(h + 24)}`);
    svgF.style.cssText = `left:${f1(x - 12)}px;top:${f1(y - 12)}px;width:${f1(w + 24)}px;height:${f1(h + 24)}px`;
    path(rect(-6, -6, w + 12, h + 12, seed, { rough: 1.1 }), { "stroke-width": 2 }, svgF);
    fig.appendChild(svgF);
  }

  // when a photo is shown big on a sharp screen, swap in the 1280 file
  sharpen(card, e) {
    const P = card.photo;
    if (!P || P.big) return;
    if (P.w * e * (devicePixelRatio || 1) > 700) { P.big = true; P.img.src = P.files.big; }
  }

  fill(card) {
    if (card.filled) return;
    card.filled = true;
    const e = this.stops[card.it.i].raw;
    const txt = card.el.querySelector(".txt");
    const extra = document.createElement("div");
    extra.className = "body";
    const text = e.text ?? (e.line && e.size === "small" ? e.line : e.blurb);
    const all = e.sources || [];
    const src = all.slice(0, 2).map((x) => `<a href="${esc(x.url)}" tabindex="-1" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("");
    const claimed = e.status === "claimed" ? `<p class="claimed">claimed, not yet confirmed</p>` : "";
    extra.innerHTML = `<p class="kicker">${esc(e.kicker || "")}</p>${claimed}<p class="blurb">${esc(text || "")}</p>` +
      `${e.why ? `<p class="why"><span>why it's here</span> ${esc(e.why)}</p>` : ""}${src ? `<div class="src"><span>sources</span>${src}${all.length > 2 ? `<details><summary tabindex="-1">${all.length - 2} more</summary>${all.slice(2).map((x) => `<a href="${esc(x.url)}" tabindex="-1" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("")}</details>` : ""}</div>` : ""}`;
    if (e.more) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "more-b"; b.tabIndex = -1;
      b.textContent = "read more ↘";
      extra.appendChild(b);
    }
    txt.appendChild(extra);
  }

  // "read more": a second sheet beside the card with the longer story; the camera moves in to it (#21)
  showMore(i, on) {
    for (const c of this.cards.values()) if (c.more && (c.it.i !== i || !on)) c.more.hidden = true;
    const card = this.cards.get(i);
    if (!card || !on) return;
    if (!card.more) {
      const e = this.stops[i].raw;
      const m = document.createElement("div");
      m.className = "more-panel";
      m.innerHTML = `<p class="more-h">more on ${esc(e.short && e.short.length < e.title.length ? e.short : e.title)}</p>` +
        String(e.more || "").split(/\n\n+/).map((t) => `<p>${esc(t)}</p>`).join("") +
        `<button type="button" class="less-b" tabindex="-1">↖ back to the card</button>`;
      const sv = document.createElementNS(NS, "svg");
      sv.setAttribute("class", "more-frame"); sv.setAttribute("aria-hidden", "true");
      m.prepend(sv);
      card.el.appendChild(m);
      card.more = m;
      requestAnimationFrame(() => {
        const w = m.offsetWidth, h = m.offsetHeight;
        sv.setAttribute("viewBox", `-8 -8 ${w + 16} ${h + 16}`);
        sv.style.cssText = `width:${w + 16}px;height:${h + 16}px`;
        path(rect(0, 0, w, h, i + 41, { rough: 1 }), { "stroke-width": 1.8 }, sv);
      });
    }
    card.more.hidden = false;
  }
  // where the "more" sheet sits, as a pseudo-card the camera can frame
  moreSpot(i) {
    const it = this.map.items[i], P = this.box.portrait;
    const lx = P ? 0 : 530 + 40 + 290, ly = P ? 480 + 40 + 420 : 0;
    const c = Math.cos(it.rot), s = Math.sin(it.rot);
    return { it: { x: it.x + it.k * (c * lx - s * ly), y: it.y + it.k * (s * lx + c * ly), k: it.k, rot: it.rot, R: it.R }, box: P ? { w: 440, h: 840 } : { w: 580, h: 680 } };
  }

  // How tall the card's content really is (in card px), when it outgrows its box: long kickers,
  // tall photos. 0 when it fits or isn't built.
  needH(i) {
    const card = this.cards.get(i);
    if (!card || !card.filled) return 0;
    const c = card.el.querySelector(".card");
    const kids = [...c.children].map((k) => k.offsetHeight);
    const need = this.box.portrait ? kids.reduce((a, b) => a + b, 0) + 24 : Math.max(...kids) + 16;
    return need > this.box.h ? need : 0;
  }

  cardAt(target) {
    const m = target && target.closest && target.closest(".ms");
    return m ? +m.dataset.i : -1;
  }
}

// ---------- little geometry helpers ----------
function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 997; }
function smooth(p, n) {
  for (let k = 0; k < n; k++) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = q;
  }
  return p;
}
function closed(p) { return "M" + p.map((q) => f1(q[0]) + " " + f1(q[1])).join("L") + "Z"; }
function roughOpen(p, seed, j) {
  const r = rng(seed + 1);
  const pts = p.filter((_, i) => i % 3 === 0 || i === p.length - 1).map((q) => [q[0] + (r() - 0.5) * j, q[1] + (r() - 0.5) * j]);
  return "M" + pts.map((q) => f1(q[0]) + " " + f1(q[1])).join("L");
}
function roughClosed(p, seed, j) {
  const r = rng(seed);
  const pts = p.filter((_, i) => i % 6 === 0).map((q) => [q[0] + (r() - 0.5) * j, q[1] + (r() - 0.5) * j]);
  pts.push(pts[0], pts[1]);
  return "M" + pts.map((q) => f1(q[0]) + " " + f1(q[1])).join("L");
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
