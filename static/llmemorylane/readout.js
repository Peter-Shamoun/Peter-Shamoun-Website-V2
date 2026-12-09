// The readout pinned to the top: the year, the era, and the training-compute gauge (log scale).
//
// Two moments live here. The gauge starts zoomed in (10^3..10^15); when a stop runs off the end,
// the needle overshoots, the scale holds for a beat, then zooms out to make room. And long jumps
// (Home/End, the scrubber) don't animate the stage through every stop: the year and the
// needle "whoosh" from where they were to where they land.

import { ERAS, FLOP_MIN } from "./data.js";
import { flopHTML, flopWords, compare, power, bigNumber } from "./format.js";
import { line, rect, hachure, path, el, svg, rng } from "./sketch.js";

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const HOLD = 650, ZOOM = 1200, WHOOSH = 620;

export class Readout {
  constructor(root, stops) {
    this.root = root;
    this.stops = stops;
    this.whenEl = root.querySelector(".when");
    this.yearEl = root.querySelector(".year");
    this.eraEl = root.querySelector(".era");
    this.flopEl = root.querySelector(".flop");
    this.cmpEl = root.querySelector(".compare");
    this.box = root.querySelector(".gauge-art");
    this.maxRange = Math.max(...stops.map((s) => s.range || 15));
    // what the HTML already shows counts as written, so the first render doesn't repaint it
    this.last = { year: this.yearEl.textContent, flop: null, near: -1, max: -1 };
    this.cur = { year: stops[0].year || 0, log: FLOP_MIN, max: stops[0].range || 15 };
    this.hold = null;
    this.tw = null;
    this.pin = null; // {year, era}: text to show instead, e.g. over the whole map
    // the constructor may run twice (a stub readout paints before the data arrives)
    if (!root.querySelector(".offscale")) {
      const off = document.createElement("span");
      off.className = "offscale";
      off.setAttribute("aria-hidden", "true");
      off.textContent = "off the scale!";
      root.querySelector(".gauge").appendChild(off);
      const sp = svg(64, 40, "speed", this.whenEl);
      path(line(4, 10, 54, 9, 3, { rough: 0.6, once: true }) + line(14, 20, 60, 20, 4, { rough: 0.6, once: true }) + line(2, 30, 50, 31, 5, { rough: 0.6, once: true }), { "stroke-width": 1.8 }, sp);
    }
    this.box.setAttribute("role", "meter");
    this.box.setAttribute("aria-label", "Training compute");
    this.box.setAttribute("aria-valuemin", String(FLOP_MIN));
    this.draw();
    if (Readout.ro) Readout.ro.disconnect();
    let lastW = this.box.clientWidth;
    Readout.ro = new ResizeObserver(() => {
      const w = this.box.clientWidth;
      if (Math.abs(w - lastW) < 1) return;
      lastW = w;
      this.draw();
      if (this.args) this.render(...this.args);
    });
    Readout.ro.observe(this.box);
  }

  draw() {
    const w = Math.max(160, Math.round(this.box.clientWidth));
    const narrow = w < 420;
    const h = narrow ? 52 : 58;
    this.box.textContent = "";
    const s = svg(w, h, "gauge-svg", this.box);
    const bx = 2, by = 15, bw = w - 4, bh = narrow ? 16 : 20;
    this.geo = { bx, by, bw, bh, h };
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
    path(rect(bx, by, bw, bh, 7, { rough: 0.8 }), { class: "outline", "stroke-width": 1.5 }, s);
    // one tick and one label per decade; layout() slides them when the scale zooms
    this.ticks = [];
    const tg = el("g", { class: "ticks" }, s);
    for (let e = FLOP_MIN + 1; e <= this.maxRange; e++) {
      const t = el("line", { y1: by + bh - (e % 3 ? 4 : 7), y2: by + bh, "stroke-width": 1 }, tg);
      const lab = el("text", { y: h - 2, "text-anchor": "middle", class: "tick-label" }, s);
      lab.textContent = "10";
      el("tspan", { dy: -5, class: "tick-exp" }, lab).textContent = String(e);
      this.ticks.push({ e, t, lab });
    }
    const first = (this.firstLab = el("text", { x: bx, y: h - 2, "text-anchor": "start", class: "tick-label" }, s));
    first.textContent = "10";
    el("tspan", { dy: -5, class: "tick-exp" }, first).textContent = String(FLOP_MIN);
    // the record so far: a pencil mark, labelled when the current stop is below it
    this.recG = el("g", { class: "record" }, s);
    path(line(0, by - 4, 0, by + bh + 2, 9, { rough: 0.4, once: true }), { "stroke-width": 1.4, "stroke-dasharray": "3 3" }, this.recG);
    this.recLab = el("text", { x: -4, y: by - 4, "text-anchor": "end", class: "rec-label" }, this.recG);

    // the needle
    this.needle = el("g", { class: "needle" }, s);
    path(line(0, by - 3, 0, by + bh + 3, 5, { rough: 0.5 }), { "stroke-width": 2.2 }, this.needle);
    this.last.near = -1;
    this.last.max = -1;
  }

  layout(max) {
    const { bx, bw } = this.geo;
    const span = max - FLOP_MIN;
    // label step from the real width: keep labels at least ~30 px apart
    const px = bw / span;
    const every = [3, 6, 9, 12].find((k) => px * k >= 30) || 12;
    const firstE = every === 3 ? 6 : every;
    this.firstLab.classList.toggle("off", px * (firstE - FLOP_MIN) < 30);
    for (const { e, t, lab } of this.ticks) {
      const x = bx + ((e - FLOP_MIN) / span) * bw;
      const inside = e < max - 0.05;
      t.setAttribute("x1", x.toFixed(1));
      t.setAttribute("x2", x.toFixed(1));
      t.style.display = inside ? "" : "none";
      lab.setAttribute("x", x.toFixed(1));
      lab.setAttribute("text-anchor", Math.abs(e - max) < 0.05 ? "end" : "middle");
      lab.classList.toggle("off", e % every !== 0 || e > max + 0.05);
    }
  }

  // A stop was chosen. Stepping forward onto a stop that outgrows the scale arms the overshoot.
  arrive(i, prev) {
    const s = this.stops[i];
    this.hold = !still.matches && s.rezoom && prev === i - 1 ? { i, from: this.stops[prev].range, settleAt: 0 } : null;
  }

  // A long jump: glide the readout from what it shows now to wherever pos ends up.
  whoosh(dir) {
    if (still.matches) return;
    this.tw = { y0: this.cur.year, l0: this.cur.log, r0: this.cur.max, t0: performance.now() };
    this.whenEl.classList.remove("whoosh", "rev");
    void this.whenEl.offsetWidth;
    this.whenEl.classList.add("whoosh");
    this.whenEl.classList.toggle("rev", dir < 0);
  }

  busy() { return !!(this.tw || this.hold); }

  // pos is a fractional stop index; the year and the gauge glide between neighbours.
  render(pos, target, settled) {
    this.args = [pos, target, settled];
    const now = performance.now();
    const st = this.stops, n = st.length;
    const a = Math.max(0, Math.min(n - 1, Math.floor(pos))), b = Math.min(n - 1, a + 1), t = Math.max(0, Math.min(1, pos - a));
    const near = Math.round(Math.max(0, Math.min(n - 1, pos)));
    const A = st[a], B = st[b], N = st[near];

    let year = lerp(A.year || 0, B.year == null ? A.year || 0 : B.year, t);
    let log = lerp(A.gaugeLog == null ? FLOP_MIN : A.gaugeLog, B.gaugeLog == null ? FLOP_MIN : B.gaugeLog, t);
    let max = lerp(A.range, B.range, t);
    const ra = A.recLog == null ? null : A.recLog, rb = B.recLog == null ? ra : B.recLog;
    const rec = ra == null ? rb : lerp(ra, rb, t);

    if (this.tw) {
      const k = Math.min(1, (now - this.tw.t0) / WHOOSH), e = ease(k);
      year = lerp(this.tw.y0, year, e);
      log = lerp(this.tw.l0, log, e);
      max = lerp(this.tw.r0, max, e);
      if (k >= 1) { this.tw = null; this.whenEl.classList.remove("whoosh"); }
    }
    let over = false;
    const H = this.hold;
    if (H) {
      if (target !== H.i) this.hold = null;
      else {
        if (settled && !H.settleAt) H.settleAt = now;
        const k = H.settleAt ? Math.min(1, Math.max(0, (now - H.settleAt - HOLD) / ZOOM)) : 0;
        max = lerp(H.from, max, ease(k));
        over = k < 0.35;
        if (k >= 1) this.hold = null;
      }
    }
    this.cur = { year, log, max };

    // Digits only ever belong to a real stop: the flight's destination (this.fix) or the nearest
    // stop while dragging. The bar and needle may glide in between; the printed figure doesn't.
    const di = this.fix ? this.fix.i : near, D = st[di];
    if (this.fix && this.fix.year != null) year = this.fix.year;
    this.root.classList.toggle("moving", !settled);
    const ys = this.pin ? this.pin.year : A.year == null ? "" : String(Math.round(year));
    if (ys !== this.last.year) { this.yearEl.textContent = ys; this.last.year = ys; }

    if (Math.abs(max - this.last.max) > 0.001) { this.layout(max); this.last.max = max; }
    const { bx, bw } = this.geo;
    let x = bx + ((log - FLOP_MIN) / (max - FLOP_MIN)) * bw;
    const beyond = x > bx + bw + 0.5;
    if (beyond) x = bx + bw + Math.min(18, 7 + (x - bx - bw) * 0.04) + (over ? Math.sin(now / 45) * 1.5 : 0);
    this.clipRect.setAttribute("width", Math.max(0, Math.min(bw, x - bx)).toFixed(1));
    this.needle.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
    if (rec != null && N.type !== "intro") {
      const rx = Math.min(bx + bw, bx + ((rec - FLOP_MIN) / (max - FLOP_MIN)) * bw);
      this.recG.setAttribute("transform", `translate(${rx.toFixed(1)} 0)`);
      // on a narrow gauge, drop the basis (and then "then") rather than run out of the box
      if (this.fitRec) {
        this.fitRec = false;
        const room = Math.max(rx - bx, bx + bw - rx) - 6;
        const tsp = this.recLab.querySelector(".rec-basis");
        try {
          if (tsp && this.recLab.getComputedTextLength() > room) { tsp.textContent = "· biggest known run"; if (this.recLab.getComputedTextLength() > room) tsp.remove(); }
          if (this.recLab.getComputedTextLength() > room) this.recLab.firstChild.textContent = this.recLab.firstChild.textContent.replace("record then: ", "record: ");
        } catch (err) { /* not laid out yet */ }
      }
      // labels hang left of the mark, or right of it when it sits near the start of the bar
      const side = rx - bx < bw * 0.45 ? "start" : "end";
      if (side !== this.recSide) {
        this.recSide = side;
        this.recLab.setAttribute("text-anchor", side); this.recLab.setAttribute("x", side === "end" ? -4 : 4);
      }
      this.recG.style.opacity = rec - log > 0.15 ? 1 : 0;
    } else this.recG.style.opacity = 0;
    this.root.classList.toggle("over", beyond && !!H);
    this.root.classList.toggle("empty", log <= FLOP_MIN + 0.01);

    const dl = this.pin ? log : D.gaugeLog;
    const approx = D.log != null && D.estimate ? "≈ " : "";
    const none = D.gaugeLog == null && !this.pin;
    const ft = !this.pin && D.undisclosed ? "undisclosed" : none ? "no training yet" : `<span aria-hidden="true">${approx}${flopHTML(dl)}${approx ? ' <span class="est">est.</span>' : ""}</span><span class="sr-only">${approx ? "about " : ""}${flopWords(dl)}</span>`;
    if (ft !== this.last.flop) { this.flopEl.innerHTML = ft; this.last.flop = ft; }

    const nearKey = this.pin ? -2 : di;
    if (nearKey !== this.last.near) {
      this.last.near = nearKey;
      this.eraEl.textContent = this.pin ? this.pin.era : ERAS[D.era].name;
      this.root.classList.toggle("grey", D.estimated || D.undisclosed);
      // "record then: GPT-4", and in small type what the record is: record_basis, shortened
      this.recLab.textContent = D.recName ? `record then: ${D.recName}${D.recGuess ? " (a guess)" : ""}` : "";
      if (D.recName && D.recBasis) {
        const basis = D.recBasis.replace(/^largest known neural-network training run/, "biggest known neural-net run");
        el("tspan", { class: "rec-basis", dx: 5 }, this.recLab).textContent = `· ${basis}`;
      }
      this.fitRec = true;
      const v = D.gaugeLog == null ? FLOP_MIN : D.gaugeLog;
      this.box.setAttribute("aria-valuemax", String(D.range || 27));
      this.box.setAttribute("aria-valuenow", v.toFixed(1));
      this.box.setAttribute("aria-valuetext", (D.undisclosed ? "not disclosed" : D.gaugeLog == null ? "nothing trained yet" : `${flopWords(v)}${D.estimated ? ", held from the last model" : ""}`) +
        (D.recName && D.recLog != null ? `; record then: ${D.recName}, ${flopWords(D.recLog)}${D.recBasis ? ` (${D.recBasis})` : ""}` : ""));
      this.root.classList.toggle("frost", !!(ERAS[D.era] && ERAS[D.era].cold));
      this.cmpEl.textContent = this.pin ? this.pin.cmp || "" : this.comparison(D);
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
    if (s.type === "era") return s.gaugeLog == null ? "Nothing has been trained yet, so the meter is empty" : "Between eras the meter holds the last number";
    if (s.log != null) return compare(s.log);
    if (s.undisclosed) return s.recLog != null ? `Not disclosed. The biggest known run by then was about ${power(s.recLog)} FLOP` : "Not disclosed";
    if (s.gaugeLog == null) return "Nothing was trained here, so the meter stays empty";
    return "No training run here, so the meter holds the last number";
  }
}
