// The magnifying glass on the whole-map view. Compute scaling makes 1943–1990 a squiggle in the
// bottom-left corner, so over the whole map a hand-drawn lens (illus/scale-magnifier.svg, lens
// centre 170,170, clear radius 112 in its 400 box) sits on that corner and shows it enlarged:
// that stretch of road redrawn big enough to read, with every stop clickable.

import { ROOT, ERAS } from "./data.js";
import { el, NS } from "./sketch.js";
import { photoFiles } from "./photo.js";

const LX = 170, LY = 170, LR = 112;
const f1 = (n) => Math.round(n * 10) / 10;

export class Magnifier {
  constructor(map, stops, world, photos, { pick, until = 1990 }) {
    this.map = map; this.stops = stops; this.world = world; this.photos = photos; this.pick = pick;
    this.early = map.items.filter((it) => (stops[it.i].year || 0) < until);
    this.on = false;
    if (this.early.length < 2) return;
    // the corner to magnify: the early cards and their road
    const last = this.early[this.early.length - 1];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const it of this.early) grow(it.x, it.y, it.R * 0.75);
    for (let j = 0; j <= last.roadIndex; j += 2) grow(map.road[j].x, map.road[j].y, map.road[j].u * 0.2);
    this.box = { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    this.el = document.createElement("div");
    this.el.className = "magnifier";
    this.el.setAttribute("aria-hidden", "true");
    document.body.appendChild(this.el);
    this.build();
  }

  // Inside the lens the early road is redrawn as a little switchback, big enough to read: every
  // stop a framed thumbnail with its year, tinted by era, winters snowed on, era names lettered.
  build() {
    const sv = document.createElementNS(NS, "svg");
    sv.setAttribute("viewBox", "0 0 400 400");
    sv.setAttribute("class", "mag-svg");
    const clip = el("clipPath", { id: "mag-lens" }, el("defs", {}, sv));
    el("circle", { cx: LX, cy: LY, r: LR }, clip);
    const lens = el("g", { "clip-path": "url(#mag-lens)" }, sv);
    el("circle", { cx: LX, cy: LY, r: LR, class: "mag-paper" }, lens);
    this.inner = el("g", {}, lens);
    const N = this.early.length, rows = N > 10 ? 3 : 2, cols = Math.ceil(N / rows);
    const dx = Math.min(40, 140 / Math.max(1, cols - 1)), dy = rows === 3 ? 52 : 60;
    const cell = Math.min(dx, dy) * 0.66;
    const pos = this.early.map((it, n) => {
      const r = Math.floor(n / cols), c = n % cols, cc = r % 2 ? cols - 1 - c : c;
      return [LX + (cc - (cols - 1) / 2) * dx, LY + (r - (rows - 1) / 2) * dy + 4];
    });
    // the road: straight runs joined by hairpins, drawn twice like a pen line
    let d = "";
    pos.forEach(([x, y], n) => {
      if (!n) { d = `M${f1(x - dx * 0.6)} ${f1(y)}L${f1(x)} ${f1(y)}`; return; }
      const [px, py] = pos[n - 1];
      if (py === y) d += `L${f1(x)} ${f1(y)}`;
      else { const side = x > LX ? 1 : -1, bx = px + side * dx * 0.6; d += `C${f1(bx)} ${f1(py)} ${f1(bx)} ${f1(y)} ${f1(x)} ${f1(y)}`; }
    });
    const [lx, ly] = pos[N - 1];
    d += `L${f1(lx + (Math.floor((N - 1) / cols) % 2 ? -1 : 1) * dx * 0.7)} ${f1(ly)}`;
    const g = el("g", {}, this.inner);
    // era tint under each stop, so the districts read as patches
    pos.forEach(([x, y], n) => el("circle", { cx: f1(x), cy: f1(y), r: f1(cell * 0.95), class: "mag-land d-" + this.stops[this.early[n].i].era }, g));
    el("path", { d, class: "mag-road-bed" }, g);
    el("path", { d, class: "mag-road" }, g);
    let lastEra = null;
    pos.forEach(([x, y], n) => {
      const it = this.early[n], s = this.stops[it.i], e = s.raw, p = this.photos.get(e.id);
      const a = el("a", { href: "#" + encodeURIComponent(e.id), tabindex: "-1", class: "mag-stop" }, g);
      el("title", {}, a).textContent = `${s.year}: ${e.title}`;
      el("rect", { x: f1(x - cell / 2), y: f1(y - cell / 2), width: f1(cell), height: f1(cell), rx: 1.5, class: "mag-card" }, a);
      const href = p && !this.world.badPhoto.has(e.id) ? photoFiles(p).small : `${ROOT}illus/${e.illus || e.id}.svg`;
      el("image", { href, x: f1(x - cell * 0.44), y: f1(y - cell * 0.44), width: f1(cell * 0.88), height: f1(cell * 0.88), preserveAspectRatio: p ? "xMidYMid slice" : "xMidYMid meet" }, a);
      el("text", { x: f1(x), y: f1(y + cell / 2 + 8.5), "font-size": 8.5, "text-anchor": "middle", class: "mag-year" }, a).textContent = s.year;
      if (s.era !== lastEra) {
        lastEra = s.era;
        const t = el("text", { x: f1(x - cell / 2), y: f1(y - cell / 2 - 3), "font-size": 8, class: "mag-era" + (ERAS[s.era].cold ? " cold" : "") }, g);
        t.textContent = ERAS[s.era].name.replace(/^the /, "");
      }
    });
    const frame = el("image", { href: ROOT + "illus/scale-magnifier.svg", x: 0, y: 0, width: 400, height: 400, class: "mag-frame" }, sv);
    frame.setAttribute("pointer-events", "none");
    this.el.appendChild(sv);
    const note = document.createElement("p");
    note.className = "mag-note";
    note.textContent = "everything before 1990, magnified";
    this.el.appendChild(note);
  }

  // place the lens over the corner it magnifies, kept inside the safe area; shown on the whole map only
  update(show, camera, safeTop, safeBottom, W) {
    if (!this.el) return;
    if (show !== this.on) { this.on = show; this.el.classList.toggle("on", show); }
    if (!show) return;
    const S = Math.max(230, Math.min(460, Math.min(W * 0.92, (safeBottom - safeTop) * 0.68)));
    const u = S / 400;
    let [sx, sy] = camera.toScreen(this.box.cx, this.box.cy);
    const r = (LR + 16) * u;
    sx = Math.max(r + 6, Math.min(W - r - 6, sx));
    // the whole glass, handle included (it reaches 366,366 in the drawing), stays in the safe area
    sx = Math.min(W - (366 - LX) * u - 4, sx);
    sy = Math.max(safeTop + r + 30, Math.min(safeBottom - (366 - LY) * u, sy));
    this.el.style.width = this.el.style.height = S.toFixed(0) + "px";
    this.el.style.transform = `translate(${(sx - LX * u).toFixed(1)}px, ${(sy - LY * u).toFixed(1)}px)`;
  }
}
