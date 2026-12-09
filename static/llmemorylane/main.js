// LLMemoryLane v2: the map. Wires data, layout, the world layer, the camera, input and the HUD.
//
// Two ways to move: the guided walk (→ ← space, the buttons, swipes) flies the camera from one
// milestone to the next; or you take over (drag, wheel, pinch) and wander. Click any milestone to
// fly to it, O for the whole map, R or "back to the walk" to return to where the walk left off.

import { loadAll, buildStops, ERAS, UNIT, ROOT } from "./data.js";
import { layoutMap, frameFor, pairFor, overviewFor, walkPos } from "./layout.js";
import { World } from "./world.js";
import { Camera } from "./camera.js";
import { bindInput } from "./input.js";
import { Readout } from "./readout.js";
import { Weather } from "./weather.js";
import { Minimap } from "./minimap.js";
import { buildList } from "./list.js";
import { Magnifier } from "./magnifier.js";
import { Reader } from "./reader.js";
import { line, poly, path, svg } from "./sketch.js";
import { power, bigNumber } from "./format.js";
import { esc } from "./world.js";
import { creditHTML } from "./photo.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s) => document.querySelector(s);

async function boot() {
  performance.mark("llml:fetch");
  const { events, eras, extent, photos } = await loadAll();
  performance.mark("llml:data");
  const stops = buildStops(events);
  const n = stops.length;
  if (!n) { $("#walk-label").textContent = "The map didn't load. Try reloading the page."; return; }
  const map = layoutMap(stops);
  const items = map.items;
  performance.mark("llml:layout");

  const mapEl = $("#map"), worldEl = $("#world");
  let W = innerWidth, H = innerHeight;
  const portrait = () => W / H < 0.82;
  const boxFor = () => (portrait() ? { w: 440, h: 960, pic: 400, portrait: true } : { w: 1060, h: 680, pic: 500, portrait: false });
  let box = boxFor();
  document.body.classList.toggle("portrait", box.portrait);

  const world = new World(worldEl, map, stops, { extent, photos, box });
  performance.mark("llml:world");
  const readout = new Readout($(".readout"), stops);
  const reader = new Reader($(".reader"), stops, photos, { more: () => openMore(), less: () => closeMore() });
  {
    let t0 = null;
    $(".reader").addEventListener("touchstart", (e) => { const t = e.touches[0]; t0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, t: e.timeStamp } : null; }, { passive: true });
    $(".reader").addEventListener("touchend", (e) => {
      if (!t0) return;
      const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
      if (e.timeStamp - t0.t < 350 && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
      t0 = null;
    }, { passive: true });
  }
  function read(i) {
    reader.place(areas().sheet);
    const note = oldNote && oldNote.i === i ? oldNote.text : "";
    oldNote = null;
    reader.show(i, note && stops[i].raw.more ? "more" : "card", note);
    world.reading(i);
  }
  function unread() { reader.hide(); world.reading(-1); }
  const weather = new Weather($(".snow"));
  const live = $("#live");
  const label = $("#walk-label");
  const prevB = $("#prev"), nextB = $("#next"), overB = $("#overview"), backB = $("#resume");
  drawArrow(prevB, -1); drawArrow(nextB, 1);

  // the part of the screen a framed card may use: below the readout, above the walk buttons
  function safeArea() {
    const top = $(".hud").getBoundingClientRect().bottom;
    document.body.style.setProperty("--hud-h", top.toFixed(0) + "px");
    const bot = $(".walk").getBoundingClientRect().top;
    const side = portrait() ? 14 : Math.max(28, W * 0.05);
    const y0 = top + (portrait() ? 8 : 18), y1 = bot - (portrait() ? 8 : 18);
    const w = W - side * 2, h = Math.max(120, y1 - y0);
    return { w, h, cx: 0, cy: (y0 + y1) / 2 - H / 2 };
  }
  // How much of the screen a stop's card gets: early, small cards a modest share, the giants
  // nearly all of it, so the walk itself shows things growing (#20). Phones have less to give.
  const kMax = Math.max(...items.map((it) => it.k));
  const fillFor = (k) => { const t = (Math.max(1, k) - 1) / Math.max(0.01, kMax - 1); return box.portrait ? 0.62 + 0.38 * t : 0.5 + 0.5 * t; };
  // The screen splits into the picture's area and the reading sheet's (#50): the sheet takes a
  // fixed column on the right (the lower part on phones); the picture is framed in the rest, at
  // a share that grows with its footprint, so the picture carries the size and the words don't.
  function areas() {
    const s = safeArea(), top = H / 2 + s.cy - s.h / 2, left = W / 2 + s.cx - s.w / 2;
    if (box.portrait) {
      const ph = Math.round(s.h * 0.4);
      return { pic: { w: s.w, h: ph, cx: s.cx, cy: top + ph / 2 - H / 2 }, sheet: { x0: 8, y0: top + ph + 6, x1: W - 8, y1: top + s.h + 4, below: true } };
    }
    const P = Math.round(Math.max(360, Math.min(500, W * 0.33))), gap = 36;
    return { pic: { w: s.w - P - gap, h: s.h, cx: s.cx - (P + gap) / 2, cy: s.cy }, sheet: { x0: left + s.w - P, y0: top, x1: left + s.w, y1: top + s.h } };
  }
  // the picture's centre on the card, in card px (see .card / .pic in style.css)
  // the 1943-to-scale stamp under big landscape cards is framed with the picture (#63)
  const stampH = (it) => (!box.portrait && it.k >= 6 ? 18 + 680 / it.k + 26 : 0);
  const picSpot = (i) => {
    const it = items[i], lx = box.portrait ? 0 : -530 + 250, ly = box.portrait ? -480 + 200 : stampH(it) / 2;
    const c = Math.cos(it.rot), sn = Math.sin(it.rot);
    return { x: it.x + it.k * (c * lx - sn * ly), y: it.y + it.k * (sn * lx + c * ly), k: it.k, rot: it.rot, R: it.R };
  };
  const frame = (i, zoom = 1) => {
    const f = frameFor(picSpot(i), { w: box.pic, h: box.pic + stampH(items[i]) }, areas().pic, fillFor(items[i].k) * zoom);
    return f;
  };
  const overview = () => {
    const s = safeArea();
    return overviewFor(map, { ...s, w: s.w * 0.96, h: s.h * 0.96 }, portrait());
  };

  let cur = -1;          // the walk's current stop, -1 before it starts
  let free = false;      // has the reader taken the camera?
  let pending = -1;      // stop the camera is flying to
  let settleTimer = 0;
  let lastNear = -1, hudRaf = 0, ready = false;
  let reveal = -1, revealT = 0, ended = false, flightFrom = -1, flightTo = -1;

  const camera = new Camera(worldEl, {
    bounds: () => {
      const o = overview();
      const m = UNIT * 6;
      // zoom in to 2.5x the framing of the card nearest the camera, no further (#35)
      let zMax = Math.max(...items.map((it) => frameFor(it, box, safeArea()).z)) * 3;
      if (typeof camera !== "undefined" && camera) {
        const v = camera.v, p = Math.round(walkPos(items, v.x, v.y));
        zMax = frame(p).z * 2.5;
      }
      return { x0: map.bbox.x0 - m, y0: map.bbox.y0 - m, x1: map.bbox.x1 + m, y1: map.bbox.y1 + m, zMin: o.z * 0.55, zMax };
    },
    onChange: (v, moving) => render(v, moving),
    onSettle: () => settle(),
  });
  const minimap = new Minimap($(".minimap"), map, { pick: (i) => go(i, { from: "minimap" }) });
  performance.mark("llml:hud");
  const magnifier = new Magnifier(map, stops, world, photos, { pick: (i) => go(i) });
  performance.mark("llml:magnifier");
  const listEl = buildList($("#stops"), stops, photos, {
    focus: (i) => { if (i !== cur || free) go(i, { from: "list" }); world.focus(i); },
    blur: () => world.focus(-1),
  });

  const logs = stops.filter((s) => s.log != null).map((s) => s.log);
  const span = logs.length > 1 ? `From ${power(Math.min(...logs))} to ${power(Math.max(...logs))} FLOP: ${bigNumber(Math.pow(10, Math.max(...logs) - Math.min(...logs)))} times more arithmetic` : "";
  // ?layer=1 promotes the world to its own compositor layer while it moves. Off by default:
  // measured in Chromium it costs frames (re-raster on promote) and blurs text mid-zoom.
  const layerHint = /[?&]layer=1/.test(location.search);
  let wasMoving = false, restT = 0;
  function render(v, moving) {
    if (!ready) return;
    if (layerHint && moving !== wasMoving) {
      wasMoving = moving;
      clearTimeout(restT);
      // promote the world to its own layer while it moves; drop it at rest so text re-rasters sharp
      if (moving) worldEl.classList.add("moving");
      else restT = setTimeout(() => worldEl.classList.remove("moving"), 120);
    }
    world.update(v, W, H, moving);
    const s = safeArea();
    const [wx, wy] = camera.toWorld(W / 2 + s.cx, H / 2 + s.cy);
    const far = v.z < overview().z * 1.7 && !camera.flying;
    const pos = walkPos(items, wx, wy);
    // the readout prints only real stops' figures (#27): mid-flight it holds where it came from,
    // snaps to the destination near the end, and the year runs from one to the other
    if (camera.flying && flightTo >= 0) {
      const p = camera.progress, from = flightFrom >= 0 ? flightFrom : flightTo;
      readout.fix = { i: p < 0.9 ? from : flightTo, year: stops[from].year + (stops[flightTo].year - stops[from].year) * p };
    } else readout.fix = !free && cur >= 0 && !ended ? { i: cur, year: stops[cur].year } : null; // at rest: the stop's own year (#60)
    readout.pin = far ? { year: `${stops[0].year}–${stops[n - 1].year}`, era: box.portrait ? "LLMemoryLane, the whole map" : "the whole map", cmp: span } : null;
    readout.render(far ? n - 1 : pos, cur < 0 ? 0 : cur, !camera.busy);
    document.body.classList.toggle("far", far);
    if (far && !moving && !ended) {
      const rect = (el) => { const r = el.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
      const tb = world.titleBox, avoid = [rect($(".hud")), rect($(".walk")), rect($(".minimap"))];
      if (tb && !box.portrait) {
        const c = [[tb.x0, tb.y0], [tb.x1, tb.y0], [tb.x0, tb.y1], [tb.x1, tb.y1]].map(([x, y]) => camera.toScreen(x, y));
        avoid.push({ x0: Math.min(...c.map((q) => q[0])), y0: Math.min(...c.map((q) => q[1])), x1: Math.max(...c.map((q) => q[0])), y1: Math.max(...c.map((q) => q[1])) });
      }
      magnifier.update(true, camera, H / 2 + s.cy - s.h / 2, H / 2 + s.cy + s.h / 2, W, avoid);
    } else magnifier.update(false);
    if (ended) magnifier.update(false); // the ending's arrow starts in that corner
    const near = Math.round(pos);
    const era = far ? "overview" : stops[near].era;
    if (era !== lastNear) { lastNear = era; weather.set(era); }
    minimap.view(camera, W, H);
    if (readout.busy() && !hudRaf) hudRaf = requestAnimationFrame(() => { hudRaf = 0; render(camera.view, camera.busy); });
  }

  function controls() {
    prevB.disabled = cur <= 0 && !free && !ended;
    nextB.disabled = false;
    document.body.classList.toggle("ended", ended);
    document.body.classList.toggle("free", free && cur >= 0);
    document.body.classList.toggle("started", cur >= 0);
    nextB.querySelector(".lab").textContent = cur < 0 ? "start the walk" : ended ? "walk it again ↺" : "next";
    if (cur < 0 || ended) nextB.removeAttribute("aria-label");
    else nextB.setAttribute("aria-label", cur === n - 1 ? "The whole road" : "Next stop");
    const short = (st) => st.raw.short && st.raw.short.length < st.raw.title.length && !/^[a-z]/.test(st.raw.short) ? st.raw.short : st.raw.title;
    label.innerHTML = cur < 0 ? `${n} stops, 1943 to now` : ended ? "the whole road" :
      `<span class="n">${cur + 1} / ${n}</span> <span class="tt">${esc(short(stops[cur]))}</span>`;
  }

  // The ending, written on the map (#53): an arrow in the pen from 1943 to now and the payoff line.
  // Only after the walk, never on the landing view.
  const lo = stops.reduce((a, s) => (s.log != null && (a == null || s.log < a.log) ? s : a), null);
  const hi = stops.reduce((a, s) => (s.log != null && (a == null || s.log > a.log) ? s : a), null);
  const NAMES = [[24, "trillion trillion"], [21, "billion trillion"], [18, "billion billion"], [15, "million billion"], [12, "trillion"], [9, "billion"], [6, "million"]];
  function timesWords(x) {
    const e = Math.log10(x);
    for (const [k, name] of NAMES) if (e >= k) { const m = x / Math.pow(10, k); return `${m < 9.95 ? m.toFixed(1).replace(/\.0$/, "") : Math.round(m)} ${name}`; }
    return Math.round(x).toLocaleString("en-US");
  }
  const finaleEl = document.createElement("div");
  finaleEl.className = "finale";
  finaleEl.setAttribute("aria-hidden", "true");
  document.body.appendChild(finaleEl);
  function drawFinale(on) {
    finaleEl.classList.toggle("on", on);
    if (!on || !lo || !hi) return;
    const a = camera.toScreen(map.road[0].x, map.road[0].y), bIt = items[n - 1], b = camera.toScreen(bIt.x, bIt.y + bIt.R * 0.2);
    finaleEl.textContent = "";
    const sv = svg(W, H, "finale-svg", finaleEl);
    const mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) + (Math.abs(a[1] - b[1])) * 0.85 + 40;
    const d = `M${a[0].toFixed(1)} ${(a[1] - 10).toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${(b[0] - 14).toFixed(1)} ${(b[1] + 8).toFixed(1)}`;
    path(d, { "stroke-width": 3, class: "finale-arrow" }, sv);
    const ang = Math.atan2(b[1] + 8 - my, b[0] - 14 - mx);
    const hx = b[0] - 14, hy = b[1] + 8, L = 16;
    path(`M${(hx - L * Math.cos(ang - 0.45)).toFixed(1)} ${(hy - L * Math.sin(ang - 0.45)).toFixed(1)}L${hx.toFixed(1)} ${hy.toFixed(1)}L${(hx - L * Math.cos(ang + 0.45)).toFixed(1)} ${(hy - L * Math.sin(ang + 0.45)).toFixed(1)}`, { "stroke-width": 3, class: "finale-arrow" }, sv);
    const p = document.createElement("p");
    p.className = "finale-line";
    p.innerHTML = `1943 → now: about ${timesWords(Math.pow(10, hi.log - lo.log))} times<br>the arithmetic of ${esc(lo.raw.short && !/^the /i.test(lo.raw.short) ? lo.raw.short : lo.raw.title.replace(/^The /, "the "))}`;
    // the line goes at the top of the map area, where the road doesn't reach (top right on wide screens)
    const s2 = safeArea(), wLine = box.portrait ? 240 : 340;
    p.style.left = (box.portrait ? (W - wLine) / 2 : Math.min(W - wLine - 24, W * 0.5)).toFixed(0) + "px";
    p.style.top = (H / 2 + s2.cy - s2.h / 2 + 4).toFixed(0) + "px";
    finaleEl.appendChild(p);
  }

  function settle() {
    if (ended && !camera.busy) { drawFinale(true); return; }
    if (reveal >= 0) {
      // the pull-back is done: hold both cards in shot for a beat, then go in
      const i = reveal;
      reveal = -1;
      clearTimeout(revealT);
      flightFrom = i;
      revealT = setTimeout(() => { if (cur === i && !free) camera.fly(frame(i), { min: 900 }); }, 420);
      return;
    }
    if (pending < 0) return;
    const i = pending;
    pending = -1;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      const url = "#" + encodeURIComponent(stops[i].id);
      if (location.hash !== url) history.replaceState(null, "", url);
      const s = stops[i];
      live.textContent = `${s.dateLabel || s.year}. ${s.raw.title}. Stop ${i + 1} of ${n}.`;
      if (cur === i && !free) { world.animate(i); read(i); }
    }, 60);
  }

  // fly (or cut) to stop i, which becomes the walk's current stop
  function go(i, { cut = false } = {}) {
    i = Math.max(0, Math.min(n - 1, i));
    const prev = cur, wasFree = free;
    const fromI = ended ? -1 : prev;
    unread();
    drawFinale(false);
    cur = i; free = false; pending = i; ended = false; reveal = -1;
    clearTimeout(revealT);
    world.animate(-1);
    world.lightRoad(false);
    flightFrom = fromI; flightTo = i;
    readout.arrive(i, prev);
    listEl.current(i);
    world.current(i);
    controls();
    if (cut || still.matches) { camera.cut(frame(i)); return; }
    // a step onto a card that sets a new size record (1.3x the biggest so far): pull back to show
    // the old card beside the new one, true to size, then go in (#20, #51). About once an era.
    const record = Math.max(...items.slice(0, Math.max(1, i)).map((it) => it.k));
    if (prev >= 0 && i === prev + 1 && !wasFree && items[i].k >= record * 1.3) {
      reveal = i;
      camera.fly(pairFor(items[prev], items[i], safeArea(), frame(i).r), { min: 800 });
    } else camera.fly(frame(i));
  }

  // → on the last stop: the whole road again, slowly, with the closing line (#28)
  function finale() {
    world.animate(-1);
    unread();
    ended = true; free = false; flightTo = -1;
    controls();
    live.textContent = `The whole road, 1943 to now. ${span}.`;
    if (still.matches) camera.cut(overview());
    else camera.fly(overview(), { min: 2200, max: 2200 });
    world.lightRoad(!still.matches);
  }
  function showOverview() {
    world.animate(-1);
    drawFinale(false);
    unread();
    flightTo = -1;
    free = cur >= 0;
    controls();
    if (still.matches) camera.cut(overview()); else camera.fly(overview(), { max: 1600 });
  }
  function step(dir) {
    if (free) {
      // from wherever you wandered to, the walk carries on from the nearest stop in that direction
      const s = safeArea();
      const [wx, wy] = camera.toWorld(W / 2 + s.cx, H / 2 + s.cy);
      const p = walkPos(items, wx, wy);
      const far = camera.view.z < overview().z * 1.7;
      if (far) return go(dir > 0 ? Math.max(0, cur + 1) : cur - 1);
      return go(dir > 0 ? Math.floor(p + 0.15) + 1 : Math.ceil(p - 0.15) - 1);
    }
    if (cur < 0 && dir < 0) return;
    if (ended) return dir > 0 ? go(0) : go(n - 1);
    if (dir > 0 && cur === n - 1) return finale();
    go(cur + dir);
  }
  function takeOver() {
    camera.stop();
    drawFinale(false);
    world.animate(-1);
    unread();
    pending = -1;
    if (!free) { free = true; controls(); }
  }

  bindInput(mapEl, {
    grab: takeOver,
    pan: (dx, dy) => camera.panBy(dx, dy),
    zoomAt: (k, x, y) => camera.zoomAt(k, x, y),
    zoomSmooth: (k, x, y) => (still.matches ? camera.zoomAt(k, x, y) : camera.zoomSmooth(k, x, y)),
    fling: (vx, vy) => (still.matches ? camera.settled() : camera.fling(vx, vy)),
    tap: (target) => {
      const i = world.cardAt(target);
      if (i >= 0 && (i !== cur || free)) go(i);
    },
    swipe: (dir) => { if (free && cur < 0) return false; step(dir); return true; },
    key: (act) => {
      if (act === "next") step(1);
      else if (act === "prev") step(-1);
      else if (act === "first") go(0);
      else if (act === "last") go(n - 1);
      else if (act === "overview") showOverview();
      else if (act === "down" || act === "more") { return cur >= 0 && !free ? openMore(cur) : false; }
      else if (act === "up" || act === "less") return closeMore();
      else if (act === "resume") { if (cur >= 0) go(cur); else go(0); }
      else if (act === "zoomin" || act === "zoomout") { takeOver(); camera.zoomSmooth(act === "zoomin" ? 1.5 : 1 / 1.5, W / 2, H / 2); }
      else return false;
      return true;
    },
  });
  prevB.addEventListener("click", () => step(-1));
  nextB.addEventListener("click", () => step(1));
  overB.addEventListener("click", showOverview);
  backB.addEventListener("click", () => go(Math.max(0, cur)));
  // read more: the sheet turns to the longer story and the camera leans in on the picture (#21)
  function openMore(i = cur) {
    if (i < 0 || !stops[i].raw.more || free || reader.i !== i || reader.mode === "more") return false;
    reader.show(i, "more");
    if (still.matches) camera.cut(frame(i, 1.18)); else camera.fly(frame(i, 1.18), { min: 700 });
    live.textContent = `More on ${stops[i].raw.title}.`;
    return true;
  }
  function closeMore() {
    if (reader.mode !== "more") return false;
    reader.show(cur, "card");
    if (cur >= 0 && !free) { if (still.matches) camera.cut(frame(cur)); else camera.fly(frame(cur), { min: 700 }); }
    return true;
  }
  const dlg = $("#credits");
  $("#photo-credits").innerHTML = stops.filter((s) => photos.get(s.id)).map((s) => {
    const p = photos.get(s.id);
    return `<li><b>${esc(s.raw.title)}</b>: ${esc(p.caption || "")}. ${creditHTML(p, esc)}</li>`;
  }).join("") || "<li>None yet: every stop shows a drawing.</li>";
  $("#credits-b").addEventListener("click", () => (dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "")));
  mapEl.addEventListener("dblclick", (e) => { if (world.cardAt(e.target) < 0) { takeOver(); camera.zoomSmooth(2, e.clientX, e.clientY); } });

  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    return id ? stops.findIndex((s) => s.id === id) : -1;
  };
  // Old v1 links (#61): an id that was folded into a stop opens that stop's longer story with a
  // note; an id that was cut goes to the longer v1 walk, after a short note. Unknown ids: the map.
  let aliases = null;
  const toast = document.createElement("p");
  toast.className = "toast"; toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  async function oldLink(id, { cut = false } = {}) {
    if (!id) return false;
    if (!aliases) aliases = await fetch("aliases.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    const to = aliases[id];
    if (!to) return false;
    const name = id.replace(/-/g, " ");
    if (to === "v1") {
      toast.innerHTML = `“${esc(name)}” is in the longer v1 walk. <a href="v1/#${encodeURIComponent(id)}">Taking you there</a>…`;
      toast.classList.add("on");
      setTimeout(() => location.replace("v1/#" + encodeURIComponent(id)), still.matches ? 2500 : 1800);
      return true;
    }
    const i = stops.findIndex((s) => s.id === to);
    if (i < 0) return false;
    oldNote = { i, text: `You followed an old link to “${name}”. It's part of this stop's story now.` };
    go(i, { cut });
    return true;
  }
  let oldNote = null;
  addEventListener("hashchange", () => {
    const i = fromHash();
    if (i >= 0) { if (i !== cur || free) go(i); }
    else oldLink(decodeURIComponent(location.hash.slice(1)));
  });

  let rt = 0;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      W = innerWidth; H = innerHeight;
      const nb = boxFor();
      if (nb.portrait !== box.portrait) { box = nb; world.setBox(box); document.body.classList.toggle("portrait", box.portrait); }
      camera.resize(W, H);
      readout.draw();
      minimap.draw();
      if (!free && cur >= 0) { camera.cut(frame(cur)); if (reader.i >= 0) reader.place(areas().sheet); }
      else if ((cur < 0 || ended) && !free) { camera.cut(overview()); if (ended) drawFinale(true); }
      else render(camera.view, false);
    }, 80);
  });

  // a handle for tests and QA scripts
  window.LLMemoryLane = {
    ids: stops.map((s) => s.id),
    years: stops.map((s) => s.year),
    items: items.map((it) => ({ id: it.id, x: it.x, y: it.y, k: it.k, rot: it.rot })),
    go, step, overview: showOverview,
    get index() { return cur; },
    get free() { return free; },
    get camera() { return camera.view; },
    get busy() { return camera.busy; },
    get lastDur() { return camera.lastDur; },
    get lastS() { return camera.lastS; },
    cards: () => world.cards.size,
    props: () => ({ placed: world.props.length, shown: world.props.filter((p) => p.el).length, landmarks: world.props.filter((p) => p.landmark).map((p) => p.name) }),
    hasPhoto: (id) => photos.has(id) && !world.badPhoto.has(id),
  };

  // roadside props arrive after the first paint; the map works without them
  fetch(ROOT + "illus/props/props.json").then((r) => (r.ok ? r.json() : null)).catch(() => null).then((m) => { if (m) { world.setProps(m); render(camera.view, false); } });
  ready = true;
  camera.resize(W, H);
  controls();
  const h0 = fromHash();
  camera.cut(overview());
  performance.mark("llml:painted");
  if (h0 >= 0) go(h0, { cut: true });
  else oldLink(decodeURIComponent(location.hash.slice(1)), { cut: true });
  document.body.classList.add("ready");
  if (document.fonts) document.fonts.ready.then(() => { readout.draw(); render(camera.view, false); });
}

function drawArrow(btn, dir) {
  const s = svg(40, 24, "arrow", btn.querySelector(".ico"));
  const a = dir > 0 ? [[4, 12], [35, 12]] : [[36, 12], [5, 12]];
  const head = dir > 0 ? [[26, 4], [36, 12], [26, 20]] : [[14, 4], [4, 12], [14, 20]];
  path(line(a[0][0], a[0][1], a[1][0], a[1][1], dir > 0 ? 3 : 4, { rough: 0.8 }) + poly(head, dir > 0 ? 5 : 6, { rough: 0.6, once: true }), { "stroke-width": 1.8 }, s);
}

boot();
