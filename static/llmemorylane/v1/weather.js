// Era weather: the page tint follows the era (CSS does the fade), and the two AI winters snow.

import { ERAS } from "./data.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");

export class Weather {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext("2d");
    this.flakes = [];
    this.on = false;
    this.raf = 0;
    this.fade = 0; // 0..1, eased in and out so snow starts and stops gently
    this.tick = this.tick.bind(this);
    addEventListener("resize", () => this.size());
    document.addEventListener("visibilitychange", () => this.kick());
    still.addEventListener("change", () => this.kick());
    this.size();
  }

  set(era) {
    document.body.dataset.era = era;
    this.on = !!(ERAS[era] && ERAS[era].cold);
    this.kick();
  }

  size() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = innerWidth, h = innerHeight;
    this.dpr = dpr; this.w = w; this.h = h;
    this.c.width = Math.round(w * dpr);
    this.c.height = Math.round(h * dpr);
    const want = Math.round(Math.min(140, (w * h) / 11000));
    while (this.flakes.length < want) this.flakes.push(this.flake(true));
    this.flakes.length = want;
  }

  flake(anywhere) {
    const z = Math.random(); // depth: far flakes are small, faint and slow
    return {
      x: Math.random() * this.w,
      y: anywhere ? Math.random() * this.h : -10,
      r: 1.6 + z * 3.4,
      vy: 14 + z * 30,
      sway: 6 + Math.random() * 14,
      ph: Math.random() * 6.28,
      rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 0.8,
      a: 0.35 + z * 0.5,
      star: z > 0.55,
    };
  }

  kick() {
    const run = (this.on || this.fade > 0) && !still.matches && !document.hidden;
    if (run && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
    if (still.matches) { this.fade = 0; this.ctx.clearRect(0, 0, this.c.width, this.c.height); }
  }

  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.fade = Math.max(0, Math.min(1, this.fade + (this.on ? dt / 1.6 : -dt / 1.2)));
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.strokeStyle = "#7f9bb8";
    ctx.fillStyle = "#7f9bb8";
    ctx.lineCap = "round";
    const t = now / 1000;
    for (const f of this.flakes) {
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.y > this.h + 10) Object.assign(f, this.flake(false));
      const x = f.x + Math.sin(t * 0.7 + f.ph) * f.sway;
      ctx.globalAlpha = f.a * this.fade;
      if (f.star) {
        // a little pen asterisk
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = f.rot + (k * Math.PI) / 3, dx = Math.cos(a) * f.r, dy = Math.sin(a) * f.r;
          ctx.moveTo(x - dx, f.y - dy);
          ctx.lineTo(x + dx, f.y + dy);
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x, f.y, f.r * 0.45, 0, 6.283);
        ctx.fill();
      }
    }
    const run = (this.on || this.fade > 0) && !still.matches && !document.hidden;
    this.raf = run ? requestAnimationFrame(this.tick) : 0;
    if (!run) ctx.clearRect(0, 0, this.w, this.h);
  }
}
