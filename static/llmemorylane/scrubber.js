// The year scrubber along the bottom: era bands, a tick per stop, and a draggable handle.
// Stops are spaced evenly (not by date), so the crowded 2020s stay usable.

import { ERAS } from "./data.js";
import { line, ellipse, path, svg } from "./sketch.js";

export class Scrubber {
  constructor(root, stops, { seek, label }) {
    this.root = root;
    this.stops = stops;
    this.seek = seek;
    this.label = label;
    this.rail = root.querySelector(".rail");
    this.handle = root.querySelector(".handle");
    this.tip = root.querySelector(".tip");
    this.dragging = false;
    this.handle.setAttribute("aria-valuemax", String(stops.length - 1));
    const ring = svg(34, 34, "ring", this.handle);
    path(ellipse(17, 17, 24, 24, 4, { rough: 0.8 }), { "stroke-width": 1.8 }, ring);
    this.bind();
    this.draw();
    new ResizeObserver(() => this.draw()).observe(this.rail);
  }

  x(i) { return this.pad + (i / Math.max(1, this.stops.length - 1)) * (this.w - this.pad * 2); }
  index(px) { return Math.round(((px - this.pad) / (this.w - this.pad * 2)) * (this.stops.length - 1)); }

  // Everything is placed from stop indices with the same x(), so bands, ticks, years and the
  // handle always agree. A band runs from the tick of its first stop (the era card) to the
  // tick where the next band starts.
  draw() {
    const w = (this.w = this.rail.clientWidth), H = this.rail.clientHeight;
    if (!w) return;
    this.pad = 14;
    this.rail.querySelectorAll(".band, .yr, svg.base").forEach((n) => n.remove());
    const base = svg(w, H, "base", null);
    this.rail.prepend(base);
    const y = Math.round(H * 0.62);
    const st = this.stops, last = st.length - 1;
    const starts = [];
    for (let i = 1; i < last; i++) if (st[i].era !== st[i - 1].era) starts.push(i);
    let prevYearRight = -Infinity;
    starts.forEach((i, k) => {
      const end = k + 1 < starts.length ? starts[k + 1] : last;
      const left = this.x(i), right = this.x(end);
      const band = document.createElement("div");
      band.className = "band";
      band.dataset.era = st[i].era;
      band.setAttribute("aria-hidden", "true");
      band.style.left = left.toFixed(1) + "px";
      band.style.width = (right - left).toFixed(1) + "px";
      // labels and years come from eras.json (via the era card), so they match the cards
      const info = st[i].info || {};
      const full = info.sign || ERAS[st[i].era].name.replace(/^the /, "");
      const name = document.createElement("span");
      name.textContent = full;
      band.appendChild(name);
      if (ERAS[st[i].era].cold) {
        // narrow winter bands still say "winter": a pen snowflake
        const flake = svg(14, 14, "flake", band);
        path(line(7, 1, 7, 13, 61, { rough: 0.3, once: true }) + line(2, 4, 12, 10, 62, { rough: 0.3, once: true }) + line(2, 10, 12, 4, 63, { rough: 0.3, once: true }), { "stroke-width": 1.3 }, flake);
      }
      this.rail.insertBefore(band, base.nextSibling);
      requestAnimationFrame(() => band.classList.toggle("tight", name.scrollWidth > right - left - 6));
      // the year under the band's first tick, unless it would collide with the last one
      const yr = document.createElement("span");
      yr.className = "yr";
      yr.setAttribute("aria-hidden", "true");
      yr.textContent = (info.years && info.years.slice(0, 4)) || st[i].year || "";
      yr.style.left = left.toFixed(1) + "px";
      if (left < prevYearRight + 6) yr.hidden = true;
      else prevYearRight = left + 34;
      this.rail.appendChild(yr);
    });
    let ticks = "", tall = "";
    for (let k = 0; k <= last; k++) {
      const x = this.x(k).toFixed(1);
      if (k === 0 || k === last || starts.includes(k)) tall += `M${x} ${y - 8}L${x} ${y + 8}`;
      else ticks += `M${x} ${y - 4}L${x} ${y + 4}`;
    }
    path(line(4, y, w - 4, y, 21, { rough: 0.9, bow: 0.4 }), { class: "axis", "stroke-width": 1.6 }, base);
    path(ticks, { class: "stop-ticks", "stroke-width": 1.1 }, base);
    path(tall, { class: "axis", "stroke-width": 1.5 }, base);
    this.y = y;
    this.handle.style.top = y + "px";
    if (this.pos != null) this.render(this.pos, this.valueNow);
  }

  // Follow the animated position (unless the user is holding the handle).
  render(pos, target) {
    this.pos = pos;
    if (!this.dragging) this.handle.style.transform = `translate(${this.x(pos).toFixed(1)}px, -50%)`;
    if (target !== this.valueNow) {
      this.valueNow = target;
      this.handle.setAttribute("aria-valuenow", String(target));
      this.handle.setAttribute("aria-valuetext", this.label(target));
    }
  }

  bind() {
    const rail = this.rail;
    const at = (e) => {
      const r = rail.getBoundingClientRect();
      const px = Math.max(this.pad, Math.min(this.w - this.pad, e.clientX - r.left));
      return { px, i: Math.max(0, Math.min(this.stops.length - 1, this.index(px))) };
    };
    rail.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      rail.setPointerCapture(e.pointerId);
      this.dragging = true;
      this.root.classList.add("dragging");
      this.handle.focus({ preventScroll: true });
      const { px, i } = at(e);
      this.dragIdx = i;
      this.handle.style.transform = `translate(${px.toFixed(1)}px, -50%)`;
      this.seek(i, true);
    });
    rail.addEventListener("pointermove", (e) => {
      const { px, i } = at(e);
      if (this.dragging) {
        this.dragIdx = i;
        this.handle.style.transform = `translate(${px.toFixed(1)}px, -50%)`;
        this.seek(i, true);
      }
      if (e.pointerType === "mouse" || this.dragging) this.showTip(i);
    });
    const end = () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.root.classList.remove("dragging");
      // where the pointer was, not valueNow: a click can go down and up before the next frame
      this.seek(this.dragIdx != null ? this.dragIdx : this.valueNow, false);
      this.dragIdx = null;
    };
    rail.addEventListener("pointerup", end);
    rail.addEventListener("pointercancel", end);
    rail.addEventListener("pointerleave", () => this.tip.classList.remove("on"));
    this.handle.addEventListener("keydown", (e) => {
      const n = this.stops.length - 1, v = this.valueNow || 0;
      const map = { ArrowRight: v + 1, ArrowUp: v + 1, ArrowLeft: v - 1, ArrowDown: v - 1, PageUp: v - 5, PageDown: v + 5, Home: 0, End: n };
      if (!(e.key in map)) return;
      e.preventDefault();
      e.stopPropagation();
      this.seek(Math.max(0, Math.min(n, map[e.key])), false);
    });
  }

  showTip(i) {
    const s = this.stops[i], era = ERAS[s.era];
    const card = this.stops.find((x) => x.type === "era" && x.era === s.era);
    const eraTxt = era ? ` · ${(card && card.info.title) || era.name}${card && card.info.years ? " " + card.info.years : ""}` : "";
    this.tip.textContent = this.label(i) + eraTxt;
    const x = Math.max(70, Math.min(this.w - 70, this.x(i)));
    this.tip.style.transform = `translate(${x.toFixed(1)}px, 0) translateX(-50%)`;
    this.tip.classList.add("on");
  }
}
