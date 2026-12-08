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
  }

  x(i) { return this.pad + (i / Math.max(1, this.stops.length - 1)) * (this.w - this.pad * 2); }
  index(px) { return Math.round(((px - this.pad) / (this.w - this.pad * 2)) * (this.stops.length - 1)); }

  draw() {
    const w = (this.w = this.rail.clientWidth), H = this.rail.clientHeight;
    this.pad = 14;
    this.rail.querySelectorAll(".band, svg.base").forEach((n) => n.remove());
    const base = svg(w, H, "base", null);
    this.rail.prepend(base);
    const y = Math.round(H * 0.62);
    // bands: runs of stops in the same era
    const st = this.stops;
    const step = (w - this.pad * 2) / Math.max(1, st.length - 1);
    let i = 1;
    while (i < st.length - 1) {
      let j = i;
      while (j + 1 < st.length - 1 && st[j + 1].era === st[i].era) j++;
      const band = document.createElement("div");
      band.className = "band";
      band.dataset.era = st[i].era;
      const left = this.x(i) - step / 2, right = this.x(j) + step / 2;
      band.style.left = left + "px";
      band.style.width = right - left + "px";
      const name = document.createElement("span");
      name.textContent = ERAS[st[i].era].name.replace(/^the /, "");
      band.appendChild(name);
      const yr = document.createElement("i");
      yr.textContent = st[i].year || "";
      band.appendChild(yr);
      band.setAttribute("aria-hidden", "true");
      this.rail.insertBefore(band, base.nextSibling);
      requestAnimationFrame(() => {
        band.classList.toggle("tight", name.scrollWidth > right - left - 8);
        band.classList.toggle("tiny", right - left < 34);
      });
      i = j + 1;
    }
    let ticks = "";
    for (let k = 0; k < st.length; k++) {
      const x = this.x(k).toFixed(1);
      const tall = k === 0 || k === st.length - 1;
      ticks += `M${x} ${y - (tall ? 7 : 4)}L${x} ${y + (tall ? 7 : 4)}`;
    }
    path(line(4, y, w - 4, y, 21, { rough: 0.9, bow: 0.4 }), { class: "axis", "stroke-width": 1.6 }, base);
    path(ticks, { class: "stop-ticks", "stroke-width": 1.2 }, base);
    this.y = y;
    this.handle.style.top = y + "px";
  }

  // Follow the animated position (unless the user is holding the handle).
  render(pos, target) {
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
      this.handle.style.transform = `translate(${px.toFixed(1)}px, -50%)`;
      this.seek(i, true);
    });
    rail.addEventListener("pointermove", (e) => {
      const { px, i } = at(e);
      if (this.dragging) {
        this.handle.style.transform = `translate(${px.toFixed(1)}px, -50%)`;
        this.seek(i, true);
      }
      if (e.pointerType === "mouse") this.showTip(i);
    });
    const end = () => {
      if (!this.dragging) return;
      this.dragging = false;
      this.root.classList.remove("dragging");
      this.seek(this.valueNow, false);
    };
    rail.addEventListener("pointerup", end);
    rail.addEventListener("pointercancel", end);
    rail.addEventListener("pointerleave", () => this.tip.classList.remove("on"));
    this.handle.addEventListener("keydown", (e) => {
      const n = this.stops.length - 1, v = this.valueNow || 0;
      const map = { ArrowRight: v + 1, ArrowUp: v + 1, ArrowLeft: v - 1, ArrowDown: v - 1, PageUp: v + 5, PageDown: v - 5, Home: 0, End: n };
      if (!(e.key in map)) return;
      e.preventDefault();
      e.stopPropagation();
      this.seek(Math.max(0, Math.min(n, map[e.key])), false);
    });
  }

  showTip(i) {
    this.tip.textContent = this.label(i);
    const x = Math.max(70, Math.min(this.w - 70, this.x(i)));
    this.tip.style.transform = `translate(${x.toFixed(1)}px, 0) translateX(-50%)`;
    this.tip.classList.add("on");
  }
}
