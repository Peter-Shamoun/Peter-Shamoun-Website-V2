// LLMemoryLane v3: one long horizontal track through time, driven by the page's own scroll.
//
// The document is made tall; window.scrollY is the camera's position on the track, so wheel,
// trackpad, the scrollbar, Space/PageDown and phone momentum all work natively. Sideways input
// (trackpad swipes, mouse or finger drags, ←/→) is turned into the same vertical scroll.
// Per frame we write one transform (the track), the year, and a class on the stop nearest
// the centre. Nothing else moves.
//
// Which stops appear, and in what order, is include.json: an array of ids from data/events.json.
// The track sorts them by date whatever order the list is in.

import { flopHTML, flopWords, compare, power } from "../format.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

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

const illusURL = (e) => { const f = e.illus || e.id; return /[/.]/.test(f) ? f : `../illus/${f}.svg`; };
const photoURL = (f) => (f.includes("/") ? f : "../photos/" + f);
async function getJSON(f) {
  const r = await fetch(f);
  if (!r.ok) throw new Error(f + " " + r.status);
  return r.json();
}

// Data lives in v3/data/ (the v3 list, with `line` fields and markers.json). Each file falls
// back to the shared ../data/ copy only if v3 doesn't have its own. Photos are always shared.
const fromData = (name) => getJSON("data/" + name).catch(() => getJSON("../data/" + name));
const [events, markerData, pa, pb, include] = await Promise.all([
  fromData("events.json"),
  // markers.json: [{date|year, label|title|name}], drawn as flags on the ground line.
  // Without one, the era starts from eras.json stand in.
  getJSON("data/markers.json").catch(() => fromData("eras.json").then((eras) =>
    eras.map((r) => ({ year: String(r.years).slice(0, 4), label: r.title.replace(/^The /, "") })))),
  // photos are shared with the main build and only live in ../data/ (no probe, no 404)
  getJSON("../data/photos-a.json").catch(() => []),
  getJSON("../data/photos-b.json").catch(() => []),
  // include.json: an optional array of ids to show. Empty or missing means every entry.
  getJSON("include.json").catch(() => null),
]);

const photos = {};
for (const p of [...pa, ...pb]) {
  const k = p.milestone || p.id;
  if (!photos[k] && p.file) photos[k] = p;
}
const byId = Object.fromEntries(events.map((e) => [e.id, e]));
const wanted = Array.isArray(include) && include.length ? include.filter((id) => byId[id]) : events.map((e) => e.id);
const stops = wanted.map((id) => byId[id]).map((e) => ({ e, t: when(e.date), photo: photos[e.id] || null }));
stops.sort((a, b) => a.t - b.t);

// ---------- the compute note beside the year ----------
function flopNote(e) {
  if (e.compute_flop) {
    const l = Math.log10(e.compute_flop);
    const est = e.estimate ? "≈ " : "";
    return { html: `${est}${flopHTML(l)} <span class="cmp">· ${esc(compare(l).replace(/^About/, "about").replace(/^Your/, "your").replace(/^Every/, "every"))}</span>`, words: `${est ? "about " : ""}${flopWords(l)}` };
  }
  if (e.compute_note === "undisclosed" || e.kind === "model") return { html: "compute not disclosed", words: "compute not disclosed" };
  if (e.record && e.record.flop) {
    const l = Math.log10(e.record.flop);
    return { html: `no training run · biggest so far ${flopHTML(l)}`, words: `no training run; biggest so far ${flopWords(l)}` };
  }
  return { html: "before computers: one person with a pencil, about one sum a second", words: "before computers: one person with a pencil" };
}

// ---------- build the track ----------
const track = $(".track");
const srList = $(".sr-list");
const frag = document.createDocumentFragment();
stops.forEach((s, i) => {
  const { e, photo } = s;
  const a = document.createElement("article");
  a.className = "stop" + (photo ? " has-photo" : " has-drawing");
  a.dataset.i = i;
  a.style.setProperty("--tilt", `${((i * 37) % 7 - 3) * 0.25}deg`);
  const pic = photo
    ? `<img alt="" decoding="async" data-src="${esc(photoURL(photo.file))}" data-srcset="${esc(photoURL(photo.file))} ${photo.w || 640}w${photo.file_1280 ? `, ${esc(photoURL(photo.file_1280))} ${photo.w_1280 || 1280}w` : ""}" width="${photo.w || 640}" height="${photo.h || 480}">`
    : `<img alt="" decoding="async" data-src="${esc(illusURL(e))}" width="400" height="400">`;
  const credit = photo ? `<p class="credit">Photo: ${esc([photo.author && photo.author.replace(/\s*\(.*\)$/, ""), photo.licence && photo.licence.replace(/\s*\(.*\)$/, "")].filter(Boolean).join(", "))}</p>` : "";
  a.innerHTML = `<button class="pic" type="button" tabindex="-1" aria-hidden="true">${pic}</button>${credit}
    <h2 class="name">${esc(e.title)}</h2>
    <p class="date">${esc(yearOf(e.date))}</p>
    <p class="line">${esc(lineOf(e))} <button class="more" type="button" tabindex="-1">more</button></p>`;
  s.el = a;
  s.img = a.querySelector("img");
  s.note = flopNote(e);
  frag.appendChild(a);

  const li = document.createElement("li");
  li.innerHTML = `<a href="#${esc(e.id)}">${esc(e.title)}, ${esc(dateText(e.date))}. ${esc(s.note.words)}.</a>`;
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
  markers.push({ el: m, t: /^\d{4}$/.test(String(d)) ? Number(d) + 0.001 : when(d) });
  frag.appendChild(m);
}
// a ruler along the bottom: a tick for every year, a number every decade. Where the ticks
// bunch up, the track has squeezed a quiet stretch.
const last = stops[stops.length - 1].t;
for (let y = Math.ceil(stops[0].t); y <= last; y++) {
  const m = document.createElement("div");
  m.className = y % 10 ? "tick" : "tick decade";
  if (!(y % 10)) m.dataset.y = y;
  markers.push({ el: m, t: y });
  frag.appendChild(m);
}
const rule = document.createElement("div");
rule.className = "rule";
frag.appendChild(rule);
const outro = document.createElement("section");
outro.className = "outro";
outro.innerHTML = `<p class="big">That's ${Math.round(last - stops[0].t)} years.</p>
  <p>Pictures are spaced by date, with long quiet stretches squeezed so you don't scroll through empty paper.</p>
  <p><button class="again" type="button" tabindex="-1">back to ${yearOf(stops[0].e.date)}</button></p>`;
frag.appendChild(outro);
track.appendChild(frag);

// ---------- layout: x position of every stop, from its date ----------
let W = 0, H = 0, L = 0, xs = [], introX = 0, boxW = 600;
const ground = document.createElement("div");
ground.className = "ground";
track.prepend(ground);
function layout() {
  W = innerWidth; H = innerHeight;
  const phone = W < 640;
  // the picture box: big, one at a time
  const boxH = Math.round(Math.min(H * (phone ? 0.5 : 0.56), 600));
  boxW = Math.round(Math.min(W * (phone ? 0.84 : 0.52), 760));
  document.documentElement.style.setProperty("--box-h", boxH + "px");
  document.documentElement.style.setProperty("--box-w", boxW + "px");
  const minGap = phone ? W * 1.02 : Math.max(boxW + 180, W * 0.56);
  const perYear = minGap * 0.6, maxGap = minGap * (phone ? 1.5 : 1.6);
  xs = [];
  // the lead-in from the title to the first picture; longer when markers stand in it
  const early = markers.some((m) => m.el.classList.contains("era-mark") && m.t < stops[0].t);
  let x = early ? (phone ? W * 1.6 : W * 1.15) : (phone ? W * 1.0 : W * 0.85);
  stops.forEach((s, i) => {
    if (i) x += Math.max(minGap, Math.min(maxGap, (s.t - stops[i - 1].t) * perYear));
    xs.push(x);
    s.x = x;
    s.el.style.transform = `translate3d(${x}px,0,0)`;
  });
  introX = 0;
  const outroX = x + (phone ? W : W * 0.75);
  outro.style.transform = `translate3d(${outroX}px,0,0)`;
  const flags = [];
  for (const m of markers) {
    let mx = xAt(m.t);
    if (m.el.classList.contains("era-mark")) {
      // a flag never stands in a picture, and its label (always right of the pole) must end
      // before the next picture: slide the flag back along the gap until it fits
      const half = boxW / 2;
      const k = xs.findIndex((x) => x > mx);
      const w = m.el.firstChild.getBoundingClientRect().width || m.el.textContent.length * 9;
      const lo = k > 0 ? xs[k - 1] + half + 16 : -Infinity;
      const hi = k >= 0 ? xs[k] - half - 16 - w : Infinity;
      mx = Math.max(lo, Math.min(mx, hi));
      flags.push({ el: m.el, t: m.t, lo, a: mx, w });
      continue;
    }
    m.el.style.transform = `translate3d(${mx}px,0,0)`;
  }
  // keep the flags in date order: walking back from the last, each stays left of the next
  flags.sort((p, q) => p.t - q.t);
  for (let i = flags.length - 2; i >= 0; i--) flags[i].a = Math.max(flags[i].lo, Math.min(flags[i].a, flags[i + 1].a - 10));
  for (const f of flags) { f.b = f.a + f.w + 12; f.el.style.transform = `translate3d(${f.a}px,0,0)`; }
  // Labels that would touch stack up a row. Rows are given right to left, so an earlier flag
  // climbs over a later one and no pole ever crosses another flag's label.
  flags.sort((p, q) => q.a - p.a);
  const rows = [];
  for (const f of flags) {
    let r = rows.findIndex((start) => f.b < start);
    if (r < 0) { r = rows.length; rows.push(Infinity); }
    rows[r] = f.a;
    f.el.style.setProperty("--row", r);
  }
  L = outroX;
  for (const g of [ground, rule]) { g.style.width = `${Math.ceil(L + W)}px`; g.style.transform = `translate3d(${-W / 2}px,0,0)`; }
  document.body.style.height = `${Math.ceil(L + H)}px`;
  frame(true);
}
// date -> x and x -> date. While a picture is anywhere near the centre the year holds at that
// stop's year; time only runs in the paper between pictures. So the year on top always agrees
// with the picture under it.
const hold = (i) => Math.min(0.4, (boxW / 2 + 40) / (xs[i] - xs[i - 1] || 1));
function xAt(t) {
  const n = stops.length;
  if (t <= stops[0].t) {
    // before the first picture: 1943 sits just right of the title, the first stop's date at its picture's edge
    const a = W * 0.25, b = xs[0] - boxW / 2 - 40, t0 = Math.min(1943, t);
    return a + ((t - t0) / (stops[0].t - t0 || 1)) * (b - a);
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
    const a = W * 0.25, b = xs[0] - boxW / 2 - 40, t0 = Math.min(1943, stops[0].t);
    return t0 + Math.max(0, Math.min(1, (x - a) / (b - a))) * (stops[0].t - t0);
  }
  for (let i = 1; i < n; i++) if (x <= xs[i]) {
    const p = hold(i), u = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1);
    const k = Math.max(0, Math.min(1, (u - p) / (1 - 2 * p)));
    return stops[i - 1].t + k * (stops[i].t - stops[i - 1].t);
  }
  return stops[n - 1].t;
}

// ---------- per frame ----------
const yearEl = $(".readout .year"), flopEl = $(".readout .flop"), readout = $(".readout");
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
  const t = tAt(x);
  const ys = String(Math.floor(t + 0.01));
  if (ys !== shownYear) { yearEl.textContent = ys; shownYear = ys; }
  readout.classList.toggle("quiet", x < W * 0.2);
  const [i, d] = nearest(x);
  const centred = d < Math.min(W * 0.22, 260) ? i : -1;
  if (centred !== near || force) {
    if (near >= 0 && stops[near]) stops[near].el.classList.remove("on");
    near = centred;
    if (near >= 0) {
      stops[near].el.classList.add("on");
      flopEl.innerHTML = stops[near].note.html;
    }
    flopEl.classList.toggle("off", near < 0);
  }
  const k = stops[i].e.era;
  if (k !== era) { era = k; document.body.dataset.era = k || ""; }
  // load pictures within two screens either side
  for (let j = Math.max(0, i - 3); j < Math.min(stops.length, i + 4); j++) {
    const s = stops[j];
    if (!s.loaded && Math.abs(s.x - x) < W * 2.2) {
      s.loaded = true;
      if (s.img.dataset.srcset) { s.img.sizes = boxW + "px"; s.img.srcset = s.img.dataset.srcset; }
      s.img.src = s.img.dataset.src;
    }
  }
}
const kick = () => { if (!queued) { queued = true; requestAnimationFrame(() => frame()); } };
addEventListener("scroll", kick, { passive: true });
// Phones resize the viewport as the address bar slides in and out while you scroll; re-laying
// the track then would make it jump, so only a width change or a big height change counts.
addEventListener("resize", () => {
  if (innerWidth === W && Math.abs(innerHeight - H) < 160) return;
  const f = scrollY / (L || 1); layout(); scrollTo(0, f * L);
});

// ---------- sideways input -> scroll ----------
const go = (dy, smooth) => scrollBy({ top: dy, behavior: smooth && !still.matches ? "smooth" : "instant" });
addEventListener("wheel", (ev) => {
  cancelAnimationFrame(coast);
  if (ev.ctrlKey || document.body.classList.contains("sheet-open")) return;
  if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { ev.preventDefault(); go(ev.deltaX * (ev.deltaMode ? 30 : 1)); }
}, { passive: false });

addEventListener("keydown", (ev) => {
  cancelAnimationFrame(coast);
  if (ev.target.closest && ev.target.closest("dialog, input, textarea")) return;
  if (ev.altKey || ev.metaKey || ev.ctrlKey) return;
  if (ev.key === "ArrowRight") { ev.preventDefault(); go(W * 0.4, true); }
  else if (ev.key === "ArrowLeft") { ev.preventDefault(); go(-W * 0.4, true); }
  else if (ev.key === "Enter" && near >= 0 && ev.target === document.body) open(near);
});

// drag with a mouse or a finger (sideways; vertical finger moves are native scroll)
const stage = $(".stage");
let drag = null, coast = 0, moved = false;
stage.addEventListener("pointerdown", (ev) => {
  if (ev.button) return;
  cancelAnimationFrame(coast);
  drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lx: ev.clientX, lt: ev.timeStamp, v: 0, axis: ev.pointerType === "mouse" ? "x" : null };
  moved = false;
});
addEventListener("pointermove", (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.axis) { if (Math.hypot(dx, dy) < 8) return; drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; }
  if (drag.axis !== "x") return;
  const step = ev.clientX - drag.lx, dt = Math.max(1, ev.timeStamp - drag.lt);
  if (Math.abs(dx) > 6) { moved = true; stage.classList.add("dragging"); }
  drag.v = 0.8 * (-step / dt) + 0.2 * drag.v;
  drag.lx = ev.clientX; drag.lt = ev.timeStamp;
  scrollTo(0, scrollY - step);
});
const release = (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  stage.classList.remove("dragging");
  let v = drag.axis === "x" ? Math.max(-70, Math.min(70, drag.v * 16)) : 0; // px per frame, capped
  drag = null;
  if (still.matches || Math.abs(v) < 1) return;
  const step = () => { scrollTo(0, scrollY + v); v *= 0.94; if (Math.abs(v) > 0.5) coast = requestAnimationFrame(step); };
  coast = requestAnimationFrame(step);
};
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
stage.addEventListener("click", (ev) => {
  if (moved) { ev.preventDefault(); ev.stopPropagation(); moved = false; return; }
  if (ev.target.closest(".again")) return goTo(-1);
  const a = ev.target.closest(".stop");
  if (!a) return;
  const i = +a.dataset.i;
  if (i === near) open(i); else goTo(i);
}, true);

// ---------- moving to a stop, and the details sheet ----------
function goTo(i, instant) {
  cancelAnimationFrame(coast);
  const y = i < 0 ? 0 : stops[i].x;
  scrollTo({ top: y, behavior: instant || still.matches ? "instant" : "smooth" });
}
const sheet = $(".sheet"), body = $(".sheet-body"), status = $(".status");
let opener = null;
function open(i) {
  const { e, photo } = stops[i];
  const n = stops[i].note;
  const sources = (e.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join("");
  const credit = photo ? `<p class="small">Photo: ${esc(photo.caption || "")}. ${esc(photo.author || "")}${photo.licence ? `, ${photo.licence_url ? `<a href="${esc(photo.licence_url)}" target="_blank" rel="noopener">${esc(photo.licence)}</a>` : esc(photo.licence)}` : ""}${photo.source_url ? ` · <a href="${esc(photo.source_url)}" target="_blank" rel="noopener">source</a>` : ""}</p>` : "";
  body.innerHTML = `<p class="kdate">${esc(dateText(e.date))}</p>
    <h2 id="sheet-title">${esc(e.title)}</h2>
    <p class="kicker">${esc(e.kicker)}</p>
    <p>${esc(e.text)}</p>
    ${e.more ? `<p>${esc(e.more)}</p>` : ""}
    <p class="small flopline"><span aria-hidden="true">${n.html}</span><span class="sr-only">${esc(n.words)}</span></p>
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
  document.body.classList.add("kbd");
  stops.forEach((s, j) => s.el.classList.toggle("focus", j === i));
  goTo(i, true);
  status.textContent = "";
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
let restT = 0;
addEventListener("scroll", () => {
  clearTimeout(restT);
  restT = setTimeout(() => {
    const id = near >= 0 ? stops[near].e.id : "";
    const want = id ? "#" + id : location.pathname + location.search;
    if ((location.hash || "") !== (id ? "#" + id : "")) history.replaceState(null, "", want);
  }, 400);
}, { passive: true });

layout();
// flag widths depend on Virgil; lay the flags out again once it has loaded
document.fonts.ready.then(() => layout());
const startId = decodeURIComponent(location.hash.slice(1));
const si = stops.findIndex((s) => s.e.id === startId);
if (si >= 0) goTo(si, true); else frame(true);
document.documentElement.classList.add("ready");
window.__v3 = { stops, xs: () => xs, L: () => L, goTo };
