// The readout pinned to the top: the year, the era, and the training-compute gauge (log scale).

import { ERAS, FLOP_MIN, FLOP_MAX } from "./data.js";
import { flopHTML, compare, power, bigNumber } from "./format.js";
import { line, rect, hachure, path, el, svg, rng } from "./sketch.js";

const lerp = (a, b, t) => a + (b - a) * t;

export class Readout {
  constructor(root, stops) {
    this.root = root;
    this.stops = stops;
    this.yearEl = root.querySelector(".year");
    this.eraEl = root.querySelector(".era");
    this.flopEl = root.querySelector(".flop");
    this.cmpEl = root.querySelector(".compare");
    this.box = root.querySelector(".gauge-art");
    this.last = { year: null, flop: null, near: -1 };
    this.draw();
  }

  draw() {
    const w = Math.max(160, Math.round(this.box.clientWidth));
    const narrow = w < 420;
    const h = narrow ? 40 : 46;
    this.box.textContent = "";
    const s = svg(w, h, "gauge-svg", this.box);
    const bx = 2, by = 4, bw = w - 4, bh = narrow ? 16 : 20;
    this.geo = { bx, bw };
    // frost texture and icicles, faded in by CSS in the winters
    const frost = el("g", { class: "frost-art" }, s);
    path(hachure(bx + 1, by + 1, bw - 2, bh - 2, 5, { gap: 7, angle: 41, rough: 0.6 }), { class: "rime", "stroke-width": 1 }, frost);
    const r = rng(11);
    let ice = "";
    for (let x = bx + 8; x < bx + bw - 6; x += 13 + r() * 16) {
      const len = 4 + r() * (narrow ? 5 : 9), half = 2 + r() * 1.6;
      ice += `M${(x - half).toFixed(1)} ${by + bh + 1}L${x.toFixed(1)} ${(by + bh + 1 + len).toFixed(1)}L${(x + half).toFixed(1)} ${by + bh + 1}`;
    }
    path(ice, { class: "icicles", "stroke-width": 1.2 }, frost);
    // the compute fill: hachure clipped to the current value
    const clip = el("clipPath", { id: "gauge-clip" }, el("defs", {}, s));
    this.clipRect = el("rect", { x: bx, y: by - 2, width: 0, height: bh + 4 }, clip);
    path(hachure(bx + 1, by + 1, bw - 2, bh - 2, 3, { gap: 4.5, rough: 0.5 }), { class: "fill", "stroke-width": 1.6, "clip-path": "url(#gauge-clip)" }, s);
    // outline and decade ticks
    path(rect(bx, by, bw, bh, 7, { rough: 0.8 }), { class: "outline", "stroke-width": 1.5 }, s);
    let ticks = "";
    const every = narrow ? 6 : 3;
    for (let e = FLOP_MIN; e <= FLOP_MAX; e++) {
      const x = bx + ((e - FLOP_MIN) / (FLOP_MAX - FLOP_MIN)) * bw;
      const major = e % every === 0;
      if (e > FLOP_MIN && e < FLOP_MAX) ticks += `M${x.toFixed(1)} ${by + bh - (major ? 7 : 4)}L${x.toFixed(1)} ${by + bh}`;
      if (major) {
        const t = el("text", { x: x.toFixed(1), y: h - 2, "text-anchor": e === FLOP_MIN ? "start" : e === FLOP_MAX ? "end" : "middle", class: "tick-label" }, s);
        t.textContent = "10";
        el("tspan", { dy: -5, class: "tick-exp" }, t).textContent = String(e);
      }
    }
    path(ticks, { class: "ticks", "stroke-width": 1 }, s);
    // the needle
    this.needle = el("g", { class: "needle" }, s);
    path(line(0, by - 3, 0, by + bh + 3, 5, { rough: 0.5 }), { "stroke-width": 2.2 }, this.needle);
    this.last.near = -1;
  }

  // pos is a fractional stop index; the year and the gauge glide between neighbours.
  render(pos) {
    const st = this.stops, n = st.length;
    const a = Math.max(0, Math.min(n - 1, Math.floor(pos))), b = Math.min(n - 1, a + 1), t = Math.max(0, Math.min(1, pos - a));
    const near = Math.round(Math.max(0, Math.min(n - 1, pos)));
    const A = st[a], B = st[b], N = st[near];

    const ya = A.year, yb = B.year == null ? ya : B.year;
    const year = ya == null ? "" : String(Math.round(lerp(ya, yb, t)));
    if (year !== this.last.year) { this.yearEl.textContent = year; this.last.year = year; }

    const la = A.gaugeLog == null ? FLOP_MIN : A.gaugeLog, lb = B.gaugeLog == null ? FLOP_MIN : B.gaugeLog;
    const log = lerp(la, lb, t);
    const { bx, bw } = this.geo;
    const x = bx + ((log - FLOP_MIN) / (FLOP_MAX - FLOP_MIN)) * bw;
    this.clipRect.setAttribute("width", Math.max(0, x - bx).toFixed(1));
    this.needle.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
    this.root.classList.toggle("empty", log <= FLOP_MIN + 0.01);

    const ft = N.type === "intro" || (N.gaugeLog == null && log <= FLOP_MIN + 0.01) ? "no training yet" : flopHTML(log);
    if (ft !== this.last.flop) { this.flopEl.innerHTML = ft; this.last.flop = ft; }

    if (near !== this.last.near) {
      this.last.near = near;
      this.eraEl.textContent = N.type === "intro" ? "the walk starts here" : N.type === "outro" ? "the walk so far" : ERAS[N.era].name;
      this.root.classList.toggle("grey", N.type === "event" && N.estimated);
      this.root.classList.toggle("frost", !!(ERAS[N.era] && ERAS[N.era].cold));
      this.cmpEl.textContent = this.comparison(N);
    }
  }

  comparison(s) {
    if (s.type === "intro") return "How much arithmetic went into training each model. Watch it climb.";
    if (s.type === "outro") {
      const known = this.stops.filter((x) => x.type === "event" && x.log != null);
      if (known.length < 2) return "";
      const lo = Math.min(...known.map((x) => x.log)), hi = Math.max(...known.map((x) => x.log));
      return `From ${power(lo)} to ${power(hi)} FLOP: ${bigNumber(Math.pow(10, hi - lo))} times more arithmetic`;
    }
    if (s.log != null) return compare(s.log);
    if (s.gaugeLog == null) return "Nothing was trained here, so the meter stays empty";
    return "No training run here, so the meter holds the last number";
  }
}
