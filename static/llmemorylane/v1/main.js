// LLMemoryLane: wires the data, the stage, the readout, the scrubber and the weather together.
// One number drives everything: `pos`, a fractional stop index that springs toward `target`.

import { loadEvents, buildStops } from "./data.js";
import { Stage, paintIntro } from "./stage.js";
import { Readout } from "./readout.js";
import { Scrubber } from "./scrubber.js";
import { Weather } from "./weather.js";
import { bindInput } from "./input.js";
import { createAnim } from "./anim.js";
import { line, poly, path, svg } from "./sketch.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s) => document.querySelector(s);

async function boot() {
  // First paint needs no data: the intro is in the HTML, the signpost and an empty gauge are drawn
  // here, and events.json is fetched only after that frame is on screen. Deep links wait for it.
  paintIntro();
  new Readout($(".readout"), [{ type: "intro", id: "", era: "intro", year: 1943, gaugeLog: null, recLog: null, range: 15 }]).render(0, 0, true);
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const { events, from, eras, extent } = await loadEvents();
  if (from && from.includes("fixture")) console.info("LLMemoryLane: data/events.json not found, showing the fixture");
  const stops = buildStops(events, eras);
  const n = stops.length;
  const stageEl = $(".stage");

  const stage = new Stage(stageEl, stops, events, extent);
  const label = (i) => {
    const s = stops[i];
    if (s.type === "intro") return "Start: LLMemoryLane";
    if (s.type === "outro") return "The end, for now";
    if (s.type === "era") return `${s.year || ""}, ${s.info.title}`;
    return `${s.year || ""}, ${s.raw.title}`;
  };
  const scrub = new Scrubber($(".scrub"), stops, { seek: (i) => go(i), label });
  const readout = new Readout($(".readout"), stops);
  const weather = new Weather($(".snow"));
  const live = $("#live");
  // a few drawings have an animated twin (illus/anim.json); it plays only on the stop at rest
  const anim = createAnim({ base: "../illus/" });
  const settle = (i) => {
    stage.settle(i, still.matches);
    anim.onActive(stage.els[i]);
    if (stage.els[i + 1]) anim.preload(stage.els[i + 1]);
  };
  const prev = $(".nav.prev"), next = $(".nav.next");
  drawArrow(prev, -1);
  drawArrow(next, 1);

  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const i = id ? stops.findIndex((s) => s.id === id) : 0;
    return i < 0 ? 0 : i;
  };

  let target = fromHash(), pos = target, vel = 0, raf = 0, last = 0, near = -1, dragging = false, dragBase = 0;
  let settleTimer = 0;

  function render() {
    stage.frame(pos);
    readout.render(pos, target, pos === target);
    scrub.render(pos, target);
    const k = Math.round(Math.max(0, Math.min(n - 1, pos)));
    if (k !== near) {
      near = k;
      weather.set(stops[k].era);
      // don't fetch every drawing we fly past on a long jump
      if (dragging || Math.abs(vel) < 3) stage.load(k, 0);
    }
  }

  function onTarget(fromUser, prevTarget) {
    const hadFocus = document.activeElement && document.activeElement.closest(".stop");
    if (prevTarget !== target && stage.els[prevTarget]) anim.onInactive(stage.els[prevTarget]);
    stage.current(target);
    readout.arrive(target, prevTarget);
    stage.load(target, 0);
    prev.disabled = target === 0;
    next.disabled = target === n - 1;
    document.body.classList.toggle("at-intro", target === 0);
    if (hadFocus && fromUser) {
      const h = stage.get(target).querySelector("h1, h2");
      if (h) h.focus({ preventScroll: true });
    }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      const s = stops[target];
      const url = s.id ? "#" + encodeURIComponent(s.id) : location.pathname + location.search;
      if (url !== location.hash) history.replaceState(null, "", url);
      live.textContent = label(target).replace(", ", ". ");
      stage.load(target, 2);
    }, 280);
  }

  // Long jumps don't fly past every stop in between: the stage cuts to just short of the
  // destination and fades in while the readout whooshes over the gap.
  const FAR = 2.5;
  function go(i) {
    i = Math.max(0, Math.min(n - 1, i));
    if (i !== target) {
      const prev = target;
      target = i;
      onTarget(true, prev);
      if (!still.matches && !dragging && Math.abs(i - pos) > FAR) {
        const dir = Math.sign(i - pos);
        readout.whoosh(dir);
        pos = i - dir * 0.45;
        vel = dir * 1.2;
        stageEl.classList.remove("cut");
        void stageEl.offsetWidth;
        stageEl.classList.add("cut");
      }
    }
    if (still.matches && !dragging) { pos = target; vel = 0; render(); settle(target); return; }
    kick();
  }
  const step = (dir) => go(target + dir);

  function kick() {
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  function tick(now) {
    raf = 0;
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    if (!dragging) {
      // critically damped spring: eases in and out, and keeps its speed when retargeted mid-flight
      const w = 10.5;
      const steps = Math.ceil(dt / 0.008);
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        vel += (w * w * (target - pos) - 2 * w * vel) * h;
        pos += vel * h;
      }
      if (Math.abs(target - pos) < 0.0006 && Math.abs(vel) < 0.02) { pos = target; vel = 0; settle(target); }
    }
    render();
    if (dragging || pos !== target || readout.busy()) raf = requestAnimationFrame(tick);
  }

  const width = () => stageEl.clientWidth || innerWidth;
  const drag = {
    start() { dragging = true; dragBase = pos; vel = 0; },
    move(dx) {
      let p = dragBase - dx / width();
      if (p < 0) p *= 0.3;
      if (p > n - 1) p = n - 1 + (p - n + 1) * 0.3;
      pos = p;
      kick();
    },
    end(dx, vx) {
      dragging = false;
      const base = Math.round(dragBase), w = width();
      let t = Math.round(pos);
      if (dx < -w * 0.12 || vx < -0.3) t = base + 1;
      else if (dx > w * 0.12 || vx > 0.3) t = base - 1;
      vel = (-vx * 1000) / w;
      go(t);
    },
  };

  bindInput({ stage: stageEl, step, go, count: () => n, drag });
  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  $(".hint").addEventListener("click", () => step(1));
  stageEl.addEventListener("click", (e) => {
    if (e.target.closest(".back")) { go(0); $(".stop.intro h1").focus({ preventScroll: true }); }
  });
  addEventListener("hashchange", () => go(fromHash()));

  let rt = 0;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => { readout.draw(); render(); }, 90);
  });
  if (document.fonts) document.fonts.ready.then(() => { scrub.draw(); render(); });

  // a small handle for tests and QA scripts
  window.LLMemoryLane = {
    ids: stops.map((s) => s.id),
    stops: stops.map((s) => ({ id: s.id, type: s.type, era: s.era, rezoom: !!s.rezoom, reveal: !!s.reveal, claimed: !!s.claimed })),
    go,
    get index() { return target; },
  };

  onTarget(false, target);
  render();
  settle(target);
  document.body.classList.add("ready");
}

function drawArrow(btn, dir) {
  const s = svg(40, 24, "arrow", btn);
  const a = dir > 0 ? [[4, 12], [35, 12]] : [[36, 12], [5, 12]];
  const head = dir > 0 ? [[26, 4], [36, 12], [26, 20]] : [[14, 4], [4, 12], [14, 20]];
  path(line(a[0][0], a[0][1], a[1][0], a[1][1], dir > 0 ? 3 : 4, { rough: 0.8 }) + poly(head, dir > 0 ? 5 : 6, { rough: 0.6, once: true }), { "stroke-width": 1.8 }, s);
}

boot();
