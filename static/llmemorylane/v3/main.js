// LLMemoryLane v3: one long horizontal track through time.
//
// window.scrollY is the camera's position on the track. On desktop the page's own scroll drives
// it (wheel, trackpad, scrollbar, PageDown), and sideways trackpad swipes and mouse drags feed the
// same scroll. On touch screens, swipes in either direction are handled here and behave alike:
// a slow drag scrubs, a flick moves exactly one picture. Whenever motion stops near a picture,
// the track eases gently onto it; ←/→ and Space step picture to picture.
// Per frame we write one transform (the track), the year, and a class on the centred stop.
//
// Data: data/events.json and data/markers.json beside this page (events fall back to the shared
// data/ if missing), photos from the shared data/photos-*.json, and an optional include.json.

import { flopHTML, compare } from "./format.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const touchFirst = matchMedia("(hover: none) and (pointer: coarse)");
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
// Where the shared files (illus/, photos/, data/photos-*.json) live, seen from this page, and
// where to send a deep link to a stop this page doesn't have. release.sh rewrites both lines
// when v3 moves up to /llmemorylane/ (SHARED becomes "", OLDER becomes "v2/").
export const SHARED = "../";
export const OLDER = null;
const START = 1943;
const MAT = 2 * (5 + 1.5); // the frame: 5 px white mat + 1.5 px ink border, each side // the title says "1943 to now"; the lead-in and the ending count from here

// "1997-11-15" -> 1997.87 (a year as a number, for spacing and the readout)
function when(d) {
  const [y, m, day] = String(d).split("-").map(Number);
  return y + ((m || 7) - 1) / 12 + ((day || 15) - 1) / 365;
}
const yearOf = (d) => Number(String(d).slice(0, 4));
const dateText = (d) => {
  const [y, m] = String(d).split("-");
  return m ? `${MONTHS[+m - 1]} ${y}` : y;
};
// One short line: an explicit `line` if the data has one, else the first sentence of `text`.
const lineOf = (e) => e.line || (e.text.match(/^.+?[.!?](?=\s|$)/) || [e.text])[0];
const illusURL = (e) => { const f = e.illus || e.id; return /[/.]/.test(f) ? f : `${SHARED}illus/${f}.svg`; };
const photoURL = (f) => (f.includes("/") ? f : SHARED + "photos/" + f);
// Under the photo: caption_short if the data has one, else the caption up to its first clause
// break ("Lee Sedol in May 2016, two months after..." -> "Lee Sedol in May 2016"). The full
// caption is in the "more" sheet.
function shortCaption(p) {
  if (p.caption_short) return p.caption_short;
  const c = p.caption || "";
  const cut = c.split(/;\s|,\s|\s[–—]\s/)[0];
  return cut.length >= 10 ? cut : c;
}
const bare = (s) => (s || "").replace(/\s*\(.*\)$/, "");

async function getJSON(f) {
  const r = await fetch(f);
  if (!r.ok) throw new Error(f + " " + r.status);
  return r.json();
}
const fromData = (name) => getJSON("data/" + name).catch(() => (SHARED ? getJSON(SHARED + "data/" + name) : Promise.reject(new Error(name))));
const [events, markerData, pa, pb, include, illusV3] = await Promise.all([
  fromData("events.json"),
  // markers.json: [{date|year, label, label_short?}], drawn as flags on the ground line
  getJSON("data/markers.json").catch(() => []),
  getJSON(SHARED + "data/photos-a.json").catch(() => []),
  getJSON(SHARED + "data/photos-b.json").catch(() => []),
  // include.json: an optional array of ids to show. Empty or missing means every entry.
  getJSON("include.json").catch(() => null),
  // ../illus/v3/index.json: the redrawn, self-framed drawings (ids, or {id, w, h}; default 480×360)
  getJSON(SHARED + "illus/v3/index.json").catch(() => []),
]);
const framed = {};
for (const d of Array.isArray(illusV3) ? illusV3 : []) {
  const o = typeof d === "string" ? { id: d } : d;
  if (o && o.id) framed[o.id] = { w: o.w || 480, h: o.h || 360 };
}

const photos = {};
for (const p of [...pa, ...pb]) {
  const k = p.milestone || p.id;
  if (!photos[k] && p.file) photos[k] = p;
}
const byId = Object.fromEntries(events.map((e) => [e.id, e]));
const wanted = Array.isArray(include) && include.length ? include.filter((id) => byId[id]) : events.map((e) => e.id);
const stops = wanted.map((id) => byId[id]).map((e) => ({ e, t: when(e.date), photo: photos[e.id] || null }));
stops.sort((a, b) => a.t - b.t);

// compute lives only in the "more" sheet now
function flopNote(e) {
  if (e.compute_flop) {
    const l = Math.log10(e.compute_flop);
    const est = e.estimate ? "≈ " : "";
    return `Training compute: ${est}${flopHTML(l)}. ${esc(compare(l))}.`;
  }
  if (e.compute_note === "undisclosed" || e.kind === "model") return "Training compute: not disclosed.";
  if (e.record && e.record.flop) return `No training run here. The biggest run so far: ${flopHTML(Math.log10(e.record.flop))}${e.record.model ? ` (${esc(e.record.model)})` : ""}.`;
  return "";
}

// ---------- build the track ----------
const track = $(".track");
const srList = $(".sr-list");
const frag = document.createDocumentFragment();
stops.forEach((s, i) => {
  const { e, photo } = s;
  const a = document.createElement("article");
  // a photo gets a paper mat and a slight tilt; a v3 drawing brings its own mat; an old square drawing stands bare
  const fr = !photo && framed[e.id];
  a.className = "stop" + (photo ? " has-photo" : fr ? " has-framed" : " has-drawing");
  a.dataset.i = i;
  a.style.setProperty("--tilt", `${((i * 37) % 7 - 3) * 0.25}deg`);
  const pic = photo
    ? `<img alt="" draggable="false" decoding="async" data-src="${esc(photoURL(photo.file))}" data-srcset="${esc(photoURL(photo.file))} ${photo.w || 640}w${photo.file_1280 ? `, ${esc(photoURL(photo.file_1280))} ${photo.w_1280 || 1280}w` : ""}" width="${photo.w || 640}" height="${photo.h || 480}">`
    : fr ? `<img alt="" draggable="false" decoding="async" data-src="${SHARED}illus/v3/${esc(e.id)}.svg" width="${fr.w}" height="${fr.h}">`
    : `<img alt="" draggable="false" decoding="async" data-src="${esc(illusURL(e))}" width="400" height="400">`;
  // under a photo: what it actually shows, then who took it, so a stand-in never reads as the event
  const capText = photo ? shortCaption(photo) : "";
  const who = photo ? [bare(photo.author), bare(photo.licence)].filter(Boolean).join(", ") : "";
  const cap = photo ? `<p class="caption"><span class="what">${esc(capText)}</span>${capText && who ? '<span class="dot"> · </span>' : ""}<span class="who">${esc(who)}</span></p>` : `<p class="caption"></p>`;
  // one frame for every picture: white mat, thin ink border, slight tilt (see .frame in style.css)
  a.innerHTML = `<button class="pic" type="button" tabindex="-1" aria-hidden="true"><span class="frame"><span class="crop">${pic}</span></span></button>${cap}
    <h2 class="name">${esc(e.title)}</h2>
    <p class="line">${esc(lineOf(e))} <button class="more" type="button" tabindex="-1">more</button></p>`;
  s.el = a;
  s.img = a.querySelector("img");
  if (i === 0) s.img.setAttribute("fetchpriority", "high"); // the first picture you meet
  s.ratio = photo ? (photo.w || 640) / (photo.h || 480) : fr ? fr.w / fr.h : 1;
  s.mat = photo || fr ? MAT : 0; // px the frame adds (old square drawings stand bare)
  frag.appendChild(a);

  const li = document.createElement("li");
  li.innerHTML = `<a href="#${esc(e.id)}">${esc(e.title)}, ${esc(dateText(e.date))}. ${esc(lineOf(e))}</a>`;
  li.firstChild.dataset.i = i;
  srList.appendChild(li);
});

// markers: a small flag on the ground at each marker's date, a label and nothing to read
const markers = [];
for (const r of markerData) {
  const d = r.date ?? r.year ?? r.t;
  const label = r.label ?? r.title ?? r.name ?? r.text;
  if (d == null || !label) continue;
  const m = document.createElement("div");
  m.className = "era-mark";
  m.innerHTML = `<span>${esc(label)}</span>`;
  // a bare year marks the start of that year; a full date marks the day
  markers.push({ el: m, id: r.id, label, short: r.label_short, t: /^\d{4}$/.test(String(d)) ? Number(d) + 0.001 : when(d) });
  frag.appendChild(m);
}

// the ending: the title's span, and one plain compute line from the first and last known runs
const lastYear = yearOf(stops[stops.length - 1].e.date);
const known = stops.filter((s) => s.e.compute_flop);
let closing = "";
if (known.length > 1) {
  const a = known[0].e, b = known[known.length - 1].e;
  const ratio = Math.log10(b.compute_flop / a.compute_flop), r3 = Math.round(ratio / 3) * 3;
  const times = { 12: "a trillion", 15: "a thousand trillion", 18: "a million trillion", 21: "a billion trillion", 24: "a trillion trillion" }[r3];
  const sums = Number(a.compute_flop.toPrecision(1)).toLocaleString("en-US");
  const name = (a.short || a.title).replace(/^./, (c) => c.toUpperCase());
  if (times && Math.abs(ratio - r3) < 0.8)
    closing = `${esc(name)} learned from about ${sums} sums. The biggest known run of ${yearOf(b.date)} used about ${times} times as many.`;
}
const outro = document.createElement("section");
outro.className = "outro";
outro.innerHTML = `<p class="big">${START} to ${lastYear}. ${lastYear - START} years.</p>
  ${closing ? `<p>${closing}</p>` : ""}
  <p><button class="again" type="button" tabindex="-1">back to the start</button></p>`;
frag.appendChild(outro);
track.appendChild(frag);
const ground = document.createElement("div");
ground.className = "ground";
track.prepend(ground);

// ---------- layout: x position of every stop, from its date ----------
let W = 0, H = 0, L = 0, xs = [], rest = [], boxW = 600, boxH = 440, leadA = 0, leadB = 0;
function layout() {
  W = innerWidth; H = innerHeight;
  const phone = W < 640;
  boxH = Math.round(Math.min(H * (phone ? 0.5 : 0.56), 600));
  boxW = Math.round(Math.min(W * (phone ? 0.84 : 0.52), 760));
  document.documentElement.style.setProperty("--box-h", boxH + "px");
  document.documentElement.style.setProperty("--box-w", boxW + "px");
  // each picture's drawn width at full box height (photos carry a 6 px mat each side)
  for (const s of stops) {
    // On phones a landscape picture may use nearly the full width, so a 4:3 drawing carries about
    // the same weight as a tall portrait photo; elsewhere the box is the limit.
    const maxW = phone && s.ratio > 1 ? W * 0.94 : boxW;
    const pw = Math.min(maxW - s.mat, (boxH - s.mat) * s.ratio);
    s.pw = pw; s.ph = pw / s.ratio;
    s.w = Math.round(pw + s.mat);
    s.el.style.setProperty("--pw", pw.toFixed(1) + "px");
    s.el.style.setProperty("--ph", s.ph.toFixed(1) + "px");
    s.el.style.setProperty("--w", Math.max(s.w, phone ? W * 0.84 : 300) + "px");
  }
  // Spacing follows the square root of the time between two pictures: a quarter of a year
  // crowds them together, twenty quiet years leave a few screens of bare paper. Pictures
  // never overlap, and a phone always gets about a screen per picture.
  const base = phone ? W : Math.max(boxW + 180, W * 0.56);
  const lo = phone ? W * 1.02 : base * 0.55, hi = base * 3;
  // the lead-in: the title, then the early flags spread by date, then the first picture
  const early = markers.filter((m) => m.t < stops[0].t).length;
  let x = early ? (phone ? W * 2.6 : W * 1.3) : (phone ? W * 1.0 : W * 0.85);
  xs = [];
  stops.forEach((s, i) => {
    if (i) {
      const dt = Math.max(0, s.t - stops[i - 1].t);
      x += Math.max((s.w + stops[i - 1].w) / 2 + 48, Math.min(hi, Math.max(lo, Math.sqrt(dt) * base)));
    }
    xs.push(x);
    s.x = x;
    s.el.style.transform = `translate3d(${x}px,0,0)`;
  });
  leadA = phone ? W * 0.6 : W * 0.4;
  leadB = xs[0] - stops[0].w / 2 - 40;
  const outroX = x + (phone ? W * 1.05 : W * 0.8);
  outro.style.transform = `translate3d(${outroX}px,0,0)`;
  L = outroX;
  rest = [0, ...xs, L];

  // flags: never in a picture, label (right of the pole) ends before the next picture,
  // kept in date order, and stacked a row up when two labels would touch
  const flags = [];
  for (const m of markers) {
    let mx = xAt(m.t);
    const k = xs.findIndex((x) => x > mx);
    const lo = k > 0 ? xs[k - 1] + stops[k - 1].w / 2 + 16 : W * 0.35;
    const room = k >= 0 ? xs[k] - stops[k].w / 2 - 16 - lo : Infinity;
    // a label too long for its stretch of paper uses label_short, then loses words from the end
    const span = m.el.firstChild, tries = [m.label, m.short, ...m.label.split(" ").map((_, n, a) => a.slice(0, a.length - n).join(" "))].filter(Boolean);
    let w = 0;
    for (const t of tries) {
      span.textContent = t;
      w = span.getBoundingClientRect().width || t.length * 9;
      if (w <= room) break;
    }
    const hi = k >= 0 ? xs[k] - stops[k].w / 2 - 16 - w : Infinity;
    mx = Math.max(lo, Math.min(mx, hi));
    flags.push({ el: m.el, m, t: m.t, lo, a: mx, w });
  }
  flags.sort((p, q) => p.t - q.t);
  for (let i = flags.length - 2; i >= 0; i--) flags[i].a = Math.max(flags[i].lo, Math.min(flags[i].a, flags[i + 1].a - 10));
  for (const f of flags) { f.b = f.a + f.w + 12; f.el.style.transform = `translate3d(${f.a}px,0,0)`; f.m.x = f.a; }
  flags.sort((p, q) => q.a - p.a);
  const rows = [];
  for (const f of flags) {
    let r = rows.findIndex((start) => f.b < start);
    if (r < 0) { r = rows.length; rows.push(Infinity); }
    rows[r] = f.a;
    f.el.style.setProperty("--row", r);
  }
  ground.style.width = `${Math.ceil(L + W)}px`;
  ground.style.transform = `translate3d(${-W / 2}px,0,0)`;
  document.body.style.height = `${Math.ceil(L + H)}px`;
  frame(true);
}
// date -> x and x -> date. While a picture is near the centre the year holds at that stop's
// year; time runs only in the paper between pictures, so the year always agrees with the picture.
const hold = (i) => Math.min(0.4, (Math.max(stops[i].w, stops[i - 1].w) / 2 + 40) / (xs[i] - xs[i - 1] || 1));
function xAt(t) {
  const n = stops.length;
  if (t <= stops[0].t) {
    const t0 = Math.min(START, t);
    return leadA + ((t - t0) / (stops[0].t - t0 || 1)) * (leadB - leadA);
  }
  for (let i = 1; i < n; i++) if (t <= stops[i].t) {
    const a = stops[i - 1], b = stops[i], p = hold(i);
    const u = (t - a.t) / (b.t - a.t || 1);
    return xs[i - 1] + (p + u * (1 - 2 * p)) * (xs[i] - xs[i - 1]);
  }
  return xs[n - 1];
}
function tAt(x) {
  const n = stops.length;
  if (x <= xs[0]) {
    const t0 = Math.min(START, stops[0].t);
    return t0 + Math.max(0, Math.min(1, (x - leadA) / (leadB - leadA))) * (stops[0].t - t0);
  }
  for (let i = 1; i < n; i++) if (x <= xs[i]) {
    const p = hold(i), u = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1);
    const k = Math.max(0, Math.min(1, (u - p) / (1 - 2 * p)));
    return stops[i - 1].t + k * (stops[i].t - stops[i - 1].t);
  }
  return stops[n - 1].t;
}

// ---------- per frame ----------
const yearEl = $(".readout .year"), readout = $(".readout");
let near = -1, shownYear = "", queued = false, era = "";
function nearest(x) {
  let best = 0, d = Infinity;
  for (let i = 0; i < xs.length; i++) { const k = Math.abs(xs[i] - x); if (k < d) { d = k; best = i; } }
  return [best, d];
}
function frame(force) {
  queued = false;
  const x = scrollY;
  track.style.transform = `translate3d(${(W / 2 - x).toFixed(1)}px,0,0)`;
  const ys = String(Math.floor(tAt(x) + 0.01));
  if (ys !== shownYear) { yearEl.textContent = ys; shownYear = ys; }
  readout.classList.toggle("quiet", x < W * 0.2);
  const [i, d] = nearest(x);
  const centred = d < Math.min(stops[i].w * 0.4, 260) ? i : -1;
  if (centred !== near || force) {
    if (near >= 0 && stops[near]) stops[near].el.classList.remove("on");
    near = centred;
    if (near >= 0) stops[near].el.classList.add("on");
  }
  const k = stops[i].e.era;
  if (k !== era) { era = k; document.body.dataset.era = k || ""; }
  // load pictures within two screens either side
  for (let j = Math.max(0, i - 4); j < Math.min(stops.length, i + 5); j++) {
    const s = stops[j];
    if (!s.loaded && (Math.abs(s.x - x) < W * 2.2 || j === 0)) { // the first picture always loads at once
      s.loaded = true;
      if (s.img.dataset.srcset) {
        // the 640 file is fine up to ~10% upscaling; past that, srcset picks the 1280 one
        const need = s.w * devicePixelRatio;
        s.img.sizes = (need <= 704 ? Math.min(s.w, 640 / devicePixelRatio) : s.w) + "px";
        s.img.srcset = s.img.dataset.srcset;
      }
      s.img.src = s.img.dataset.src;
    }
  }
}
const kick = () => { if (!queued) { queued = true; requestAnimationFrame(() => frame()); } };
addEventListener("scroll", kick, { passive: true });
// Phones resize the viewport as the address bar slides; only a width change or a big height change re-lays the track.
addEventListener("resize", () => {
  if (innerWidth === W && Math.abs(innerHeight - H) < 160) return;
  const f = scrollY / (L || 1); layout(); scrollTo(0, f * L);
});

// ---------- gliding and resting ----------
// One tween at a time; any new input cancels it. Reduced motion jumps instead of gliding.
let glideId = 0, gliding = false, glideTo = null;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
function glide(to, ms = 380) {
  stopGlide();
  to = Math.max(0, Math.min(L, to));
  const from = scrollY;
  if (Math.abs(to - from) < 1) return;
  if (still.matches) { scrollTo(0, to); return; }
  const t0 = performance.now();
  gliding = true;
  glideTo = to;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    scrollTo(0, from + (to - from) * easeOut(k));
    if (k < 1) glideId = requestAnimationFrame(step); else { gliding = false; glideTo = null; }
  };
  glideId = requestAnimationFrame(step);
}
function stopGlide() { cancelAnimationFrame(glideId); gliding = false; glideTo = null; }
// the rest point after (dir > 0) or before (dir < 0) position x
function neighbour(x, dir) {
  if (dir > 0) return rest.find((r) => r > x + 2) ?? L;
  for (let i = rest.length - 1; i >= 0; i--) if (rest[i] < x - 2) return rest[i];
  return 0;
}
// Settle: once nothing has moved for a moment, ease onto the nearest picture if it is close
// enough (see `reach`). Further out, the paper stays where you left it.
let settleT = 0, holding = false, pinned = false; // pinned: opened on a flag by a deep link; stays put until you move
function settleSoon(ms = 160) {
  clearTimeout(settleT);
  settleT = setTimeout(() => {
    if (pinned || holding || gliding || document.body.classList.contains("sheet-open") || still.matches) return;
    const x = scrollY;
    let j = 0;
    for (let i = 1; i < rest.length; i++) if (Math.abs(rest[i] - x) < Math.abs(rest[j] - x)) j = i;
    const r = rest[j], other = x > r ? rest[j + 1] : rest[j - 1];
    const gap = other == null ? Infinity : Math.abs(other - r);
    // Phones: always come to rest on the nearest picture, unless you're out in a quiet stretch
    // wider than 1.5 screens. Desktop: within half a gap when the gap is under a screen wide,
    // otherwise within 35%, so the long silences can still be looked at.
    const reach = W < 640 ? (gap > W * 1.5 ? 0.35 : 0.5) : gap < W ? 0.5 : 0.35;
    if (Math.abs(x - r) > 1 && Math.abs(x - r) <= reach * gap + 1) glide(r, 260);
  }, ms);
}
addEventListener("scroll", () => { if (!gliding) settleSoon(); }, { passive: true });

// ---------- input ----------
addEventListener("wheel", (ev) => {
  pinned = false;
  stopGlide();
  if (ev.ctrlKey || document.body.classList.contains("sheet-open")) return;
  if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { ev.preventDefault(); scrollBy(0, ev.deltaX * (ev.deltaMode ? 30 : 1)); }
}, { passive: false });

addEventListener("keydown", (ev) => {
  if (ev.target.closest && ev.target.closest("dialog, input, textarea")) return;
  if (ev.altKey || ev.metaKey || ev.ctrlKey) return;
  pinned = false;
  const fwd = ev.key === "ArrowRight" || (ev.key === " " && !ev.shiftKey);
  const back = ev.key === "ArrowLeft" || (ev.key === " " && ev.shiftKey);
  if (fwd || back) {
    if (ev.key === " " && ev.target !== document.body && ev.target.closest("a, button")) return;
    ev.preventDefault();
    // step on from wherever a glide is heading, so quick presses walk on without skipping
    glide(neighbour(glideTo ?? scrollY, fwd ? 1 : -1));
  } else if (ev.key === "Enter" && near >= 0 && ev.target === document.body) open(near);
  else stopGlide();
});

// Drags. A mouse drags sideways. On touch, a swipe in either direction moves the track the
// same way (left or up = forward); a slow drag scrubs freely and settles, a flick moves one picture.
const stage = $(".stage");
stage.classList.toggle("touch", touchFirst.matches);
let drag = null, moved = false;
// a dragged picture would start the browser's own image drag and swallow the pointer
stage.addEventListener("dragstart", (ev) => ev.preventDefault());
stage.addEventListener("pointerdown", (ev) => {
  if (ev.button) return;
  pinned = false;
  stopGlide();
  holding = true;
  drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, last: 0, axis: ev.pointerType === "mouse" ? "x" : null, touch: ev.pointerType !== "mouse", samples: [] };
  moved = false;
});
addEventListener("pointermove", (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.axis) { if (Math.hypot(dx, dy) < 8) return; drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; }
  if (drag.axis === "y" && !drag.touch) return;
  const along = drag.axis === "x" ? dx : dy; // finger travel along the chosen axis
  const step = along - drag.last;
  drag.last = along;
  if (Math.abs(along) > 6) { moved = true; stage.classList.add("dragging"); }
  drag.samples.push([ev.timeStamp, along]);
  if (drag.samples.length > 8) drag.samples.shift();
  scrollTo(0, scrollY - step);
});
const release = (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  stage.classList.remove("dragging");
  holding = false;
  const d = drag;
  drag = null;
  // velocity over the last ~100 ms, in px/ms of track (positive = forward)
  const s = d.samples.filter((p) => p[0] > ev.timeStamp - 100);
  const v = s.length > 1 ? -(s[s.length - 1][1] - s[0][1]) / Math.max(16, s[s.length - 1][0] - s[0][0]) : 0;
  if (moved && Math.abs(v) > 0.35) glide(neighbour(scrollY, Math.sign(v)), 340);
  else settleSoon(60);
};
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
stage.addEventListener("click", (ev) => {
  if (moved) { ev.preventDefault(); ev.stopPropagation(); moved = false; return; }
  if (ev.target.closest(".again")) return glide(0, 900);
  const a = ev.target.closest(".stop");
  if (!a) return;
  const i = +a.dataset.i;
  if (i === near) open(i); else glide(stops[i].x);
}, true);

// ---------- moving to a stop, and the details sheet ----------
function goTo(i, instant) {
  stopGlide();
  const y = i < 0 ? 0 : stops[i].x;
  if (instant) scrollTo(0, y); else glide(y);
}
const sheet = $(".sheet"), body = $(".sheet-body");
let opener = null;
function open(i) {
  const { e, photo } = stops[i];
  const note = flopNote(e);
  const sources = (e.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join("");
  const credit = photo ? `<p class="small">Photo: ${esc(photo.caption || "")}. ${esc(photo.author || "")}${photo.licence ? `, ${photo.licence_url ? `<a href="${esc(photo.licence_url)}" target="_blank" rel="noopener">${esc(photo.licence)}</a>` : esc(photo.licence)}` : ""}${photo.source_url ? ` · <a href="${esc(photo.source_url)}" target="_blank" rel="noopener">source</a>` : ""}</p>` : "";
  body.innerHTML = `<p class="kdate">${esc(dateText(e.date))}</p>
    <h2 id="sheet-title">${esc(e.title)}</h2>
    <p class="kicker">${esc(e.kicker)}</p>
    <p>${esc(e.text)}</p>
    ${e.more ? `<p>${esc(e.more)}</p>` : ""}
    ${note ? `<p class="small flopline">${note}</p>` : ""}
    ${credit}
    ${sources ? `<h3>Sources</h3><ul class="src">${sources}</ul>` : ""}`;
  opener = document.activeElement;
  sheet.showModal();
  document.body.classList.add("sheet-open");
  history.replaceState(null, "", "#" + e.id);
}
sheet.addEventListener("close", () => {
  document.body.classList.remove("sheet-open");
  if (opener && opener.focus) opener.focus({ preventScroll: true });
});
$(".close").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (ev) => { if (ev.target === sheet) sheet.close(); });

// the screen-reader list doubles as keyboard navigation: focusing an entry moves the track there
srList.addEventListener("focusin", (ev) => {
  const a = ev.target.closest("a"); if (!a) return;
  const i = +a.dataset.i;
  stops.forEach((s, j) => s.el.classList.toggle("focus", j === i));
  goTo(i, true);
});
srList.addEventListener("focusout", () => stops.forEach((s) => s.el.classList.remove("focus")));
srList.addEventListener("click", (ev) => {
  const a = ev.target.closest("a"); if (!a) return;
  ev.preventDefault();
  const i = +a.dataset.i;
  goTo(i, true);
  open(i);
});

// keep the hash in step when the track comes to rest on a stop
let hashT = 0;
addEventListener("scroll", () => {
  clearTimeout(hashT);
  hashT = setTimeout(() => {
    if (pinned) return;
    const id = near >= 0 ? stops[near].e.id : "";
    if ((location.hash || "") !== (id ? "#" + id : "")) history.replaceState(null, "", id ? "#" + id : location.pathname + location.search);
  }, 500);
}, { passive: true });

layout();
// flag widths depend on Virgil; lay the flags out again once it has loaded
document.fonts.ready.then(() => layout());
// Deep links: #<stop id> opens on that picture, #<marker id> on that flag. Any other id belonged
// to an older version's longer list, so it goes there (once v3 is the main page; see OLDER).
const startId = decodeURIComponent(location.hash.slice(1));
const si = stops.findIndex((s) => s.e.id === startId);
const mk = markers.find((m) => m.id && m.id === startId);
if (si >= 0) goTo(si, true);
else if (mk) { pinned = true; scrollTo(0, mk.x); }
else if (startId && OLDER) location.replace(OLDER + "#" + encodeURIComponent(startId));
else frame(true);
document.documentElement.classList.add("ready");
window.__v3 = { stops, xs: () => xs, rest: () => rest, L: () => L, goTo, gliding: () => gliding };
