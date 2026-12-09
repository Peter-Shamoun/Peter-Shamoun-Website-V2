// The camera: one CSS matrix on one world layer. It can cut, fly (pan + zoom + a little rotation,
// on a zoom-out arc when the jump is long), coast after a drag, and zoom smoothly around a point.
//
// A view is {x, y, z, r}: the world point under the screen centre, the zoom (screen px per world
// unit) and the rotation (radians). Flights follow van Wijk & Nuij's "smooth and efficient zooming
// and panning" path, the one d3.interpolateZoom uses, so a long jump rises, travels and lands.

// tests can drive time by hand (window.__llmlNow), so flight frames can be screenshotted evenly
const clock = () => (window.__llmlNow ? window.__llmlNow() : performance.now());
const RHO = 1.42, RHO2 = RHO * RHO, RHO4 = RHO2 * RHO2;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const angleTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// view triples [x, y, w], w = how many world units the short side of the screen spans
function zoomPath(a, b) {
  const [ux0, uy0, w0] = a, [ux1, uy1, w1] = b;
  const dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy;
  if (d2 < 1e-12 * w0 * w0) {
    const S = Math.log(w1 / w0) / RHO;
    return { S: Math.abs(S), at: (t) => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(RHO * t * S)] };
  }
  const d1 = Math.sqrt(d2);
  const b0 = (w1 * w1 - w0 * w0 + RHO4 * d2) / (2 * w0 * RHO2 * d1);
  const b1 = (w1 * w1 - w0 * w0 - RHO4 * d2) / (2 * w1 * RHO2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const S = (r1 - r0) / RHO, ch = Math.cosh(r0), sh = Math.sinh(r0);
  return {
    S,
    at(t) {
      const s = t * S, u = (w0 / (RHO2 * d1)) * (ch * Math.tanh(RHO * s + r0) - sh);
      return [ux0 + u * dx, uy0 + u * dy, (w0 * ch) / Math.cosh(RHO * s + r0)];
    },
  };
}

export class Camera {
  constructor(el, { onChange, onSettle, bounds } = {}) {
    this.el = el;
    this.onChange = onChange || (() => {});
    this.onSettle = onSettle || (() => {});
    this.bounds = bounds || null; // () => {x0, y0, x1, y1, zMin, zMax}
    this.v = { x: 0, y: 0, z: 1, r: 0 };
    this.W = innerWidth; this.H = innerHeight;
    this.flight = null; this.coast = null; this.zoomGoal = null;
    this.raf = 0; this.last = 0; this.motionT = 0;
    this.tick = this.tick.bind(this);
  }

  get view() { return { ...this.v }; }
  get busy() { return !!(this.flight || this.coast || this.zoomGoal); }
  get flying() { return !!this.flight; }
  // how far along the current flight is, eased like the camera (1 when not flying)
  get progress() { const F = this.flight; return F ? ease(Math.min(1, (clock() - F.t0) / F.dur)) : 1; }

  resize(W, H) { this.W = W; this.H = H; this.apply(); }

  matrix(v = this.v) {
    const c = Math.cos(v.r) * v.z, s = Math.sin(v.r) * v.z;
    const a = c, b = -s, cc = s, d = c;
    const e = this.W / 2 - (a * v.x + cc * v.y), f = this.H / 2 - (b * v.x + d * v.y);
    return [a, b, cc, d, e, f];
  }
  toScreen(wx, wy, v = this.v) { const [a, b, c, d, e, f] = this.matrix(v); return [a * wx + c * wy + e, b * wx + d * wy + f]; }
  toWorld(sx, sy, v = this.v) {
    const dx = (sx - this.W / 2) / v.z, dy = (sy - this.H / 2) / v.z, c = Math.cos(v.r), s = Math.sin(v.r);
    return [v.x + c * dx - s * dy, v.y + s * dx + c * dy];
  }

  apply() {
    const m = this.matrix();
    this.el.style.transform = `matrix(${m.map((n, i) => (i < 4 ? n.toPrecision(7) : n.toFixed(2))).join(",")})`;
    this.onChange(this.v, this.busy);
  }

  clamp() {
    if (!this.bounds) return;
    const B = this.bounds();
    this.v.z = Math.max(B.zMin, Math.min(B.zMax, this.v.z));
    this.v.x = Math.max(B.x0, Math.min(B.x1, this.v.x));
    this.v.y = Math.max(B.y0, Math.min(B.y1, this.v.y));
  }

  stop() { this.flight = null; this.coast = null; this.zoomGoal = null; }

  cut(view) {
    this.stop();
    Object.assign(this.v, view);
    this.apply();
    this.settled();
  }

  // Fly to a view. Duration grows with the length of the path, 0.6 to 1.6 s.
  fly(view, { min = 750, max = 1600 } = {}) {
    this.coast = null; this.zoomGoal = null;
    const from = { ...this.v }, to = { x: view.x, y: view.y, z: view.z, r: view.r == null ? from.r : view.r };
    const s = Math.min(this.W, this.H);
    const p = zoomPath([from.x, from.y, s / from.z], [to.x, to.y, s / to.z]);
    const dr = angleTo(from.r, to.r);
    const len = Math.max(Math.abs(p.S), Math.abs(dr) * 0.8);
    // calibrated on the map: neighbours come out at S ≈ 1.7–2.2, the 1943 → 2026 jump at ≈ 5.5
    const dur = Math.max(min, Math.min(max, 750 + ((len - 1.6) / 3.9) * 850));
    this.flight = { from, to, p, dr, dur, t0: clock(), s };
    this.lastDur = dur; this.lastS = len;
    this.kick();
    return dur;
  }

  // A drag in screen pixels moves the world with the finger.
  panBy(dx, dy) {
    this.flight = null;
    const c = Math.cos(this.v.r), s = Math.sin(this.v.r);
    this.v.x -= (c * dx - s * dy) / this.v.z;
    this.v.y -= (s * dx + c * dy) / this.v.z;
    this.clamp();
    this.apply();
  }

  // Zoom by `k` keeping the world point under (sx, sy) where it is.
  zoomAt(k, sx, sy) {
    this.flight = null;
    const [wx, wy] = this.toWorld(sx, sy);
    this.v.z *= k;
    this.clamp();
    const [nx, ny] = this.toWorld(sx, sy);
    this.v.x += wx - nx; this.v.y += wy - ny;
    this.clamp();
    this.apply();
  }

  // Mouse-wheel notches ease toward their goal instead of jumping.
  zoomSmooth(k, sx, sy) {
    this.flight = null;
    const g = this.zoomGoal;
    const logz = Math.log((g ? g.z : this.v.z) * k);
    const B = this.bounds && this.bounds();
    const z = B ? Math.max(B.zMin, Math.min(B.zMax, Math.exp(logz))) : Math.exp(logz);
    this.zoomGoal = { z, sx, sy };
    this.kick();
  }

  // Let go of a drag: carry on at (vx, vy) screen px/ms and slow down like a puck on paper.
  fling(vx, vy) {
    const sp = Math.hypot(vx, vy);
    if (sp < 0.05) { this.settled(); return; }
    const cap = 4.5 / Math.max(1, sp / 4.5);
    this.coast = { vx: vx * Math.min(1, cap), vy: vy * Math.min(1, cap) };
    this.kick();
  }

  kick() {
    if (!this.raf) { this.last = clock(); this.raf = requestAnimationFrame(this.tick); }
  }

  tick() {
    const now = clock();
    this.raf = 0;
    const dt = Math.min(64, now - this.last);
    this.last = now;
    const F = this.flight;
    if (F) {
      const k = Math.min(1, (now - F.t0) / F.dur), e = ease(k);
      const [x, y, w] = F.p.at(e);
      this.v.x = x; this.v.y = y; this.v.z = F.s / w;
      this.v.r = F.from.r + F.dr * e; // roll spread over the whole flight, with the pan
      if (k >= 1) { Object.assign(this.v, F.to); this.flight = null; }
    }
    if (this.coast) {
      const C = this.coast, decay = Math.exp(-dt / 330);
      const c = Math.cos(this.v.r), s = Math.sin(this.v.r);
      const dx = C.vx * dt, dy = C.vy * dt;
      this.v.x -= (c * dx - s * dy) / this.v.z;
      this.v.y -= (s * dx + c * dy) / this.v.z;
      C.vx *= decay; C.vy *= decay;
      this.clamp();
      if (Math.hypot(C.vx, C.vy) < 0.02) this.coast = null;
    }
    const G = this.zoomGoal;
    if (G) {
      const a = 1 - Math.exp(-dt / 70);
      const z1 = Math.exp(Math.log(this.v.z) + (Math.log(G.z) - Math.log(this.v.z)) * a);
      const [wx, wy] = this.toWorld(G.sx, G.sy);
      this.v.z = z1;
      const [nx, ny] = this.toWorld(G.sx, G.sy);
      this.v.x += wx - nx; this.v.y += wy - ny;
      this.clamp();
      if (Math.abs(Math.log(G.z / this.v.z)) < 0.002) this.zoomGoal = null;
    }
    this.apply();
    if (this.busy) this.raf = requestAnimationFrame(this.tick);
    else this.settled();
  }

  settled() { this.onSettle(this.v); }
}
