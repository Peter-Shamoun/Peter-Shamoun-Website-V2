// The minimap: the whole road in a little pencil sketch, with the camera's view drawn on it
// as "you are here". Click or tap it to fly to the nearest milestone.

import { ERAS } from "./data.js";
import { path, el, svg, ellipse, rect } from "./sketch.js";

export class Minimap {
  constructor(root, map, { pick }) {
    this.root = root;
    this.map = map;
    this.pick = pick;
    this.draw();
    root.addEventListener("click", (e) => {
      const r = this.svg.getBoundingClientRect();
      const x = (e.clientX - r.left) / this.s + this.ox, y = (e.clientY - r.top) / this.s + this.oy;
      let best = 0, bd = Infinity;
      for (const it of this.map.items) {
        const d = Math.hypot(it.x - x, it.y - y) / Math.max(1, Math.sqrt(it.k));
        if (d < bd) { bd = d; best = it.i; }
      }
      this.pick(best);
    });
  }

  draw() {
    const { bbox, road, items } = this.map;
    this.root.querySelectorAll("svg").forEach((s) => s.remove());
    const cs = getComputedStyle(this.root);
    const W = parseFloat(cs.width) || 200, H = parseFloat(cs.height) || 130, pad = 6;
    const bw = bbox.x1 - bbox.x0, bh = bbox.y1 - bbox.y0;
    const s = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
    this.s = s;
    this.ox = bbox.x0 - (W / s - bw) / 2;
    this.oy = bbox.y0 - (H / s - bh) / 2;
    const X = (x) => ((x - this.ox) * s).toFixed(1), Y = (y) => ((y - this.oy) * s).toFixed(1);
    const sv = (this.svg = svg(W, H, "mm", this.root));
    path(rect(1.5, 1.5, W - 3, H - 3, 17, { rough: 0.7 }), { "stroke-width": 1.2, class: "mm-box" }, sv);
    // the road, coloured by era
    let lastEra = null, d = "";
    const flush = (era) => { if (d) path(d, { "stroke-width": 2.2, class: "mm-road" + (ERAS[era] && ERAS[era].cold ? " cold" : "") }, sv); d = ""; };
    const eraAt = (j) => { for (const e of this.map.eras) if (j >= e.from && j <= e.to) return e.id; return null; };
    for (let j = 0; j < road.length; j += 3) {
      const era = eraAt(j);
      if (era !== lastEra && d) { d += `L${X(road[j].x)} ${Y(road[j].y)}`; flush(lastEra); }
      d += (d ? "L" : "M") + `${X(road[j].x)} ${Y(road[j].y)}`;
      lastEra = era;
    }
    flush(lastEra);
    for (const it of items) el("circle", { cx: X(it.x), cy: Y(it.y), r: Math.max(1.2, Math.min(4.5, it.R * s * 0.5)).toFixed(1), class: "mm-dot" }, sv);
    this.here = el("polygon", { class: "mm-view" }, sv);
    this.dot = el("circle", { r: 3, class: "mm-here" }, sv);
  }

  view(camera, W, H) {
    if (!this.here) return;
    const c = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => camera.toWorld(x, y));
    this.here.setAttribute("points", c.map(([x, y]) => `${((x - this.ox) * this.s).toFixed(1)},${((y - this.oy) * this.s).toFixed(1)}`).join(" "));
    const v = camera.view;
    this.dot.setAttribute("cx", ((v.x - this.ox) * this.s).toFixed(1));
    this.dot.setAttribute("cy", ((v.y - this.oy) * this.s).toFixed(1));
  }
}
