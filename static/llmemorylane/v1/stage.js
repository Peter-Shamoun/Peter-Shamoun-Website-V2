// The stage: one <article> per stop, slid into place by a fractional index.
// Articles are built on demand and dropped again when far away, so 160+ stops cost
// about as much DOM as ten.

import { path, rect, line, ellipse, hachure, poly, el, NS } from "./sketch.js";
import { flopHTML, flopWords, params as paramsText, bigNumber, power } from "./format.js";
import { sourceSummary, ERAS } from "./data.js";

const KEEP = 4;
export const CLAIM_TAG = "claimed, not yet peer-reviewed"; // articles kept built on each side of the current stop

const h = (tag, cls, text, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};

export class Stage {
  constructor(root, stops, events, extent = {}) {
    this.extent = extent;
    this.root = root;
    this.stops = stops;
    this.events = events;
    this.els = new Array(stops.length).fill(null);
    this.shown = new Set();
    this.cur = -1;
    const intro = root.querySelector(".stop.intro");
    paintIntro();
    intro.dataset.i = 0;
    intro.style.visibility = "hidden";
    this.els[0] = intro;
  }

  // The article for stop i, built if needed.
  get(i) {
    if (i < 0 || i >= this.els.length) return null;
    let a = this.els[i];
    if (a) return a;
    const s = this.stops[i];
    a = s.type === "outro" ? this.outro(s) : s.type === "era" ? this.eraCard(s, i) : this.article(s, i);
    a.dataset.i = i;
    a.style.visibility = "hidden";
    a.inert = true;
    a.setAttribute("aria-hidden", "true");
    this.root.appendChild(a);
    this.els[i] = a;
    if (this.onBuild) this.onBuild(a, s);
    return a;
  }

  eraCard(s, i) {
    const a = h("article", "stop era-card");
    a.id = "stop-" + s.id;
    a.setAttribute("aria-labelledby", "t-" + s.id);
    const fig = h("div", "fig", null, a);
    const sign = document.createElementNS(NS, "svg");
    sign.setAttribute("class", "sign");
    sign.setAttribute("viewBox", "0 0 400 400");
    sign.setAttribute("aria-hidden", "true");
    const frame = fig.appendChild(h("div", "frame drawn"));
    frame.appendChild(sign);
    altArt(frame, `../illus/era-${s.era}.svg`, 400, 240);
    const cold = !!ERAS[s.era].cold;
    drawSign(sign, { main: s.info.sign, sub: s.info.years.replace(/^(\d{4})–(\d{2})(\d{2})$/, "$1–$3"), seed: 40 + i, snow: cold, forward: true });
    const text = h("div", "text", null, a);
    if (s.info.years) h("p", "date", s.info.years, text);
    const t = h("h2", "title", s.info.title, text);
    t.id = "t-" + s.id;
    t.tabIndex = -1;
    if (s.info.caption) h("p", "lede", s.info.caption, text);
    return a;
  }

  article(s, i) {
    const e = s.raw;
    const small = e.size === "small" || !e.blurb;
    const a = h("article", "stop event" + (small ? " small" : ""));
    a.id = "stop-" + s.id;
    a.setAttribute("aria-labelledby", "t-" + s.id);
    a.style.setProperty("--k", (small ? s.k * 0.85 : s.k).toFixed(3));

    const fig = h("div", "fig", null, a);
    const frame = h("div", "frame", null, fig);
    if (e.illus) {
      const img = h("img", null, null, frame);
      img.width = 400; img.height = 400;
      img.alt = typeof e.alt === "string" ? e.alt : "";
      if (typeof e.alt !== "string") img.dataset.alt = "title"; // filled from the SVG's <title> once loaded
      img.decoding = "async";
      img.dataset.src = `../illus/${e.illus}.svg`;
      this.fitInk(img, e.illus);
    } else frame.classList.add("missing");
    if (s.claimed) frame.appendChild(stamp(i));
    if (e.illus) zoomable(frame, s.name);
    if (s.rung) this.rungParts(frame, s);

    const text = h("div", "text", null, a);
    const date = h("p", "date", null, text);
    // what you see (year-only dates are already big in the readout) and one clean phrase for screen readers
    const seen = h("span", null, null, date);
    seen.setAttribute("aria-hidden", "true");
    if (s.dateLabel && /\s/.test(s.dateLabel)) h("span", "when-txt", s.dateLabel, seen);
    if (e.kind) h("span", "kind", e.kind, seen);
    if (s.claimed) h("span", "kind claim", CLAIM_TAG, seen);
    h("span", "sr-only", [s.dateLabel, e.kind, s.claimed ? CLAIM_TAG : ""].filter(Boolean).join(", "), date);
    const t = h("h2", "title", nobreak(e.title), text);
    t.id = "t-" + s.id;
    t.tabIndex = -1;
    if (e.kicker && !small) h("p", "kicker", e.kicker, text);
    // small stops show their one-line `line`; the full blurb waits behind "read more"
    const shortLine = small && typeof e.line === "string" && e.line ? e.line : null;
    if (shortLine) h("p", "blurb line", shortLine, text);
    else if (e.blurb) h("p", "blurb", e.blurb, text);
    const hidden = shortLine && e.blurb ? e.blurb : null;

    // the numbers: estimate is null | epoch-likely | epoch-speculative | leaked (the weaker of the two)
    const est = s.estimate;
    const facts = [], said = [];
    if (s.log != null) {
      const who = e.compute_of && e.compute_of !== e.title ? `${e.compute_of}, ` : "";
      const q = est === "epoch-speculative" ? " (rough guess)" : "";
      facts.push(`${who}${est ? "est. " : ""}${flopHTML(s.log)} to train${q}`);
      said.push(`${who}${est ? "estimated " : ""}${flopWords(s.log)} to train${q}`);
    }
    if (s.params) {
      const p = paramsText(s.params);
      const t2 = est === "leaked" ? `${p} (leaked, unconfirmed)` : est ? `≈ ${p}` : p;
      facts.push(t2);
      said.push(t2.replace("≈", "about"));
    }
    if (facts.length) {
      const f = h("p", "facts" + (est ? " est-num" : ""), null, text);
      h("span", null, null, f).innerHTML = facts.join(' <span aria-hidden="true">·</span> ');
      f.firstChild.setAttribute("aria-hidden", "true");
      h("span", "sr-only", said.join(", "), f);
    }
    if (s.jump) {
      const j = h("p", "jump", null, text);
      j.append(arrowUp(i));
      h("span", null, `about ${roughFactor(s.jump.factor)} times the previous record (${s.jump.than})`, j);
    } else if (s.below) {
      h("p", "below", `about ${fraction(s.below.fraction)} of the record so far (${s.below.of})`, text);
    }
    if (s.rung) {
      const r = s.rung;
      h("p", "rung-note", `Bottom left, to scale: ${r.name} (${r.year}), with area standing for training compute.`, text);
    }
    const srcs = (Array.isArray(e.sources) ? e.sources : []).filter((x) => x && x.url);
    if (e.more || hidden || srcs.length || (small && e.kicker)) {
      const d = h("details", "more", null, text);
      const sum = h("summary", null, null, d);
      const bits = [];
      if (e.more || hidden || (small && e.kicker)) bits.push("read more");
      if (srcs.length) bits.push(`${srcs.length} source${srcs.length > 1 ? "s" : ""}`);
      sum.textContent = bits.join(" · ");
      if (small && e.kicker) h("p", "kicker", e.kicker, d);
      if (hidden) h("p", null, hidden, d);
      if (e.more) h("p", null, e.more, d);
      if (srcs.length) {
        const ul = h("ul", "sources", null, d);
        for (const so of srcs) {
          const ln = h("a", null, so.label || new URL(so.url, location.href).hostname, h("li", null, null, ul));
          ln.href = so.url;
          ln.rel = "noopener";
          ln.target = "_blank";
        }
      }
    }
    return a;
  }

  outro(s) {
    const a = h("article", "stop outro");
    a.id = "stop-end";
    a.setAttribute("aria-labelledby", "t-end");
    const fig = h("div", "fig", null, a);
    const sign = document.createElementNS(NS, "svg");
    sign.setAttribute("class", "sign");
    sign.setAttribute("viewBox", "0 0 400 400");
    sign.setAttribute("aria-hidden", "true");
    const frame = fig.appendChild(h("div", "frame drawn"));
    frame.appendChild(sign);
    altArt(frame, "../illus/outro.svg");
    drawSign(sign, { main: "you are here", sub: "1943", seed: 9, flat: true });

    const text = h("div", "text", null, a);
    const n = this.stops.filter((x) => x.type === "event");
    const t = h("h2", "title", "That's the walk, for now", text);
    t.id = "t-end";
    t.tabIndex = -1;
    if (n.length) {
      const first = n[0], last = n[n.length - 1];
      const end = last.id === "now" ? "this month" : `${last.name} in ${last.year}`;
      h("p", "blurb", `${n.length} stops, from ${first.name} in ${first.year} to ${end}. More are on the way, and this page grows as they land.`, text);
    }
    const sum = sourceSummary(this.events);
    if (sum.total) {
      const p = h("p", "sumline", null, text);
      p.textContent = `Every stop links to where its facts come from: ${sum.total} links to ${sum.sites} sites. The most cited:`;
      const ul = h("ul", "tally", null, text);
      for (const [host, c] of sum.top.slice(0, 6)) {
        const li = h("li", null, null, ul);
        h("span", null, host, li);
        h("b", null, String(c), li);
      }
    }
    h("p", "note", "The meter's comparisons assume you can do one sum a second, a phone about a trillion, a gaming graphics card about a hundred trillion, and that there are about five billion smartphones. Training compute numbers are estimates, taken from each stop's sources.", text);
    const cr = h("p", "credits", "Made by ", text);
    h("a", null, "Peter Shamoun", cr).href = "/";
    cr.append(" with help from Claude. Handwriting font: Virgil, from Excalidraw.");
    const back = h("button", "back", null, text);
    back.type = "button";
    h("span", null, "← back to the start", back);
    return a;
  }

  // Place every stop near pos. d = how many screens away the stop is.
  frame(pos) {
    const lo = Math.floor(pos - 1.2), hi = Math.ceil(pos + 1.2);
    for (const i of this.shown) if (i < lo || i > hi) this.hide(i);
    for (let i = Math.max(0, lo); i <= Math.min(this.els.length - 1, hi); i++) {
      const d = i - pos;
      if (Math.abs(d) >= 1.15) { this.hide(i); continue; }
      const a = this.get(i);
      if (!this.shown.has(i)) { a.style.visibility = ""; this.shown.add(i); }
      a.style.setProperty("--d", d.toFixed(4));
      a.style.setProperty("--o", Math.max(0, 1 - Math.abs(d) * 1.25).toFixed(3));
    }
  }

  hide(i) {
    if (!this.shown.has(i)) return;
    if (this.els[i]) this.els[i].style.visibility = "hidden";
    this.shown.delete(i);
  }

  // Load illustrations for stops around i (lazy: only the neighbours ever get a src).
  load(i, span = 2) {
    for (let j = Math.max(0, i - span); j <= Math.min(this.els.length - 1, i + span); j++) {
      const a = this.get(j);
      for (const img of a.querySelectorAll("img[data-src]")) {
        const frame = img.parentNode;
        if (img.classList.contains("alt-art")) {
          // an illustrator's drawing replaces the built-in signpost once it loads
          img.addEventListener("load", () => frame.classList.add("art"), { once: true });
          img.addEventListener("error", () => img.remove(), { once: true });
        } else if (frame.classList.contains("frame")) {
          img.addEventListener("load", () => { frame.classList.add("drawn"); if (img.dataset.alt === "title") altFromTitle(img); }, { once: true });
          img.addEventListener("error", () => { img.remove(); frame.classList.add("missing"); placeholder(frame, j); }, { once: true });
        }
        img.src = img.dataset.src;
        img.removeAttribute("data-src");
      }
      const f = a.querySelector(".frame.missing:not(.ph-done)");
      if (f) placeholder(f, j);
    }
  }

  current(i) {
    this.cur = i;
    this.get(i);
    this.els.forEach((a, j) => {
      if (!a) return;
      if (j !== 0 && Math.abs(j - i) > KEEP && !this.shown.has(j)) { a.remove(); this.els[j] = null; return; }
      const on = j === i;
      a.inert = !on;
      if (on) a.removeAttribute("aria-hidden"); else a.setAttribute("aria-hidden", "true");
      a.classList.toggle("current", on);
      if (!on) { a.classList.remove("play"); const z = a.querySelector(".frame.zoomed"); if (z) toggleZoom(z); }
    });
  }

  // The stop has come to rest: play its zoom-out rung, if it has one.
  settle(i, still) {
    const a = this.els[i];
    if (!a) return;
    const fr = a.querySelector(".frame.drawn, .frame:not(.missing)");
    if (fr && a.classList.contains("event")) armZoom(fr);
    // text that doesn't fit gets a soft fade at the bottom until it is scrolled to the end
    const tx = a.querySelector(".text");
    if (tx) {
      const fade = () => tx.classList.toggle("overflows", tx.scrollHeight - tx.clientHeight - tx.scrollTop > 4);
      fade();
      if (!tx.dataset.fade) { tx.dataset.fade = 1; tx.addEventListener("scroll", fade, { passive: true }); tx.addEventListener("toggle", fade, true); }
    }
    if (a.classList.contains("play")) return;
    a.classList.add("play");
    const s = this.stops[i];
    const box = a.querySelector(".rung");
    if (!box) return;
    const img = box.querySelector("img[data-src]");
    if (img) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
    const frame = a.querySelector(".frame");
    const W = frame.offsetWidth || 1;
    // area stands for compute, so width goes with the square root
    const r0 = Math.min(0.95, s.rung.k / s.k), r1 = Math.sqrt(s.rung.ratio);
    const dot = r1 * W < 7;
    const end = dot ? 7 / W : r1;
    const ref = box.querySelector(".rung-ref"), label = box.querySelector(".rung-label");
    label.textContent = dot ? `${s.rung.name} (${s.rung.year}) would be smaller than this dot` : `${s.rung.name}, ${s.rung.year}, to scale`;
    box.classList.toggle("dot", dot);
    box.style.setProperty("--end", end.toFixed(5));
    // the label hangs under the ground line from the old drawing's left edge
    const inkLeft = this.inkBox(s.raw.illus).left * W;
    label.style.left = Math.max(0, inkLeft - end * W - 0.01 * W - 4).toFixed(0) + "px";
    a.classList.remove("rung-done");
    if (still || !ref.animate) { a.classList.add("rung-done"); return; }
    // the camera pulls back: the old record shrinks (in log space) while the new drawing settles from close up
    const N = 16, ease = (t) => 1 - Math.pow(1 - t, 3), shrink = [], zoom = [];
    const z0 = Math.min(2.4, 1 + Math.log10(r0 / end) / 3);
    for (let k = 0; k <= N; k++) {
      const t = ease(k / N);
      // the ref lives inside the zooming frame, so divide the camera back out of its own scale
      const z = Math.exp(Math.log(z0) * (1 - t));
      shrink.push({ transform: `scale(${Math.exp(Math.log(r0) + (Math.log(end) - Math.log(r0)) * t) / z})` });
      zoom.push({ transform: `scale(${z})` });
    }
    const opts = { duration: 2600, delay: 350, easing: "linear", fill: "backwards" };
    a.classList.add("rung-play");
    ref.animate(shrink, opts);
    frame.animate(zoom, opts).finished.then(() => { a.classList.remove("rung-play"); a.classList.add("rung-done"); }, () => {});
  }

  // Drawings use their 400 box differently; illus/extent.json has each one's ink box, so scale
  // and centre the ink to a common 320 px long side. Then box size really is compute.
  fitInk(img, id) {
    const b = this.extent[id];
    if (!Array.isArray(b) || b.length !== 4) return;
    const [x0, y0, x1, y1] = b, long = Math.max(x1 - x0, y1 - y0);
    if (!(long > 40)) return;
    const k = Math.min(1.35, Math.max(0.85, 320 / long));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    img.style.transform = `translate(${(-(cx - 200) * k / 4).toFixed(2)}%, ${(-(cy - 200) * k / 4).toFixed(2)}%) scale(${k.toFixed(3)})`;
  }

  // The ink box of a drawing inside its frame, after fitInk (fractions of the frame).
  inkBox(id) {
    const b = this.extent[id];
    if (!Array.isArray(b) || b.length !== 4) return { left: 0.1, right: 0.9, top: 0.1, bottom: 0.9 };
    const [x0, y0, x1, y1] = b, long = Math.max(x1 - x0, y1 - y0);
    const k = long > 40 ? Math.min(1.35, Math.max(0.85, 320 / long)) : 1;
    const w = ((x1 - x0) * k) / 400, h2 = ((y1 - y0) * k) / 400;
    return { left: 0.5 - w / 2, right: 0.5 + w / 2, top: 0.5 - h2 / 2, bottom: 0.5 + h2 / 2 };
  }

  // The old record-holder stands on a ground line just left of this drawing's ink, and its label
  // goes under the ground line, so no label text ever crosses the drawing.
  rungParts(frame, s) {
    const r = s.rung;
    const ink = this.inkBox(s.raw.illus);
    const box = h("div", "rung", null, frame);
    box.style.setProperty("--ink-left", (ink.left * 100).toFixed(1) + "%");
    box.style.setProperty("--ground", (Math.min(0.97, ink.bottom + 0.01) * 100).toFixed(1) + "%");
    box.setAttribute("aria-hidden", "true");
    const ref = h("div", "rung-ref", null, box);
    const img = h("img", null, null, ref);
    img.width = 400; img.height = 400; img.alt = "";
    img.dataset.src = `../illus/${r.illus}.svg`;
    this.fitInk(img, r.illus);
    frame.parentNode.classList.add("has-rung");
    h("span", "rung-dot", null, box);
    h("span", "rung-label", null, box);
    const g = document.createElementNS(NS, "svg");
    g.setAttribute("class", "rung-ground");
    g.setAttribute("viewBox", "0 0 400 10");
    g.setAttribute("preserveAspectRatio", "none");
    path(line(0, 5, 400, 5, 31, { rough: 0.7, once: true }), { "stroke-width": 1.4, "vector-effect": "non-scaling-stroke" }, g);
    box.appendChild(g);
  }
}

// Small drawings are honest about scale but hard to read; a click or Enter enlarges one in place.
function zoomable(frame, title) {
  frame.addEventListener("click", () => toggleZoom(frame));
  frame.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); toggleZoom(frame); }
    if (ev.key === "Escape" && frame.classList.contains("zoomed")) { ev.stopPropagation(); toggleZoom(frame); }
  });
  frame.dataset.title = title;
}

// Called once the drawing has a size: only drawings shown under 220 px become zoomable.
export function armZoom(frame) {
  const w = frame.offsetWidth;
  const on = w > 0 && w < 220;
  frame.classList.toggle("can-zoom", on);
  if (on) {
    frame.tabIndex = 0;
    frame.setAttribute("role", "button");
    frame.setAttribute("aria-label", `Enlarge the drawing: ${frame.dataset.title}`);
    frame.setAttribute("aria-expanded", frame.classList.contains("zoomed") ? "true" : "false");
    frame.style.setProperty("--zoom", Math.min(2.6, 300 / w).toFixed(2));
  } else {
    frame.removeAttribute("tabindex");
    frame.removeAttribute("role");
    frame.removeAttribute("aria-label");
    frame.removeAttribute("aria-expanded");
    frame.classList.remove("zoomed");
  }
}

function toggleZoom(frame) {
  if (!frame.classList.contains("can-zoom")) return;
  const z = frame.classList.toggle("zoomed");
  frame.setAttribute("aria-expanded", z ? "true" : "false");
}

function nobreak(t) {
  // keep "GPT-4" and "Navier–Stokes" on one line
  return String(t).replace(/(\S)([-–])(?=\S)/g, "$1⁠$2⁠");
}

function roughFactor(x) {
  if (x >= 1e15) return power(Math.log10(x));
  const r = +x.toPrecision(2);
  return r >= 1e6 ? bigNumber(r) : r.toLocaleString("en-US");
}

function fraction(f) {
  if (f >= 0.4) return "half";
  if (f >= 0.28) return "a third";
  if (f >= 0.22) return "a quarter";
  if (f >= 0.18) return "a fifth";
  return `1/${roughFactor(1 / f)}`;
}

// The illustrators give every drawing a <title>; an <img> hides it, so copy it into alt.
// The file is already in the HTTP cache, so this costs no extra download.
// The intro's fallback signpost; safe to call twice (it runs before the data arrives).
export function paintIntro() {
  const sign = document.querySelector(".stop.intro .sign");
  if (sign && !sign.firstChild) drawSign(sign, { main: "Memory Ln", sub: "est. 1943", seed: 3 });
}

function altFromTitle(img) {
  fetch(img.currentSrc || img.src)
    .then((r) => (r.ok ? r.text() : ""))
    .then((t) => {
      const m = /<title[^>]*>([\s\S]*?)<\/title>/.exec(t);
      if (!m) return;
      const tmp = document.createElement("textarea");
      tmp.innerHTML = m[1].trim();
      img.alt = tmp.value;
    })
    .catch(() => {});
}

function altArt(frame, src, w = 400, ht = 400) {
  const img = h("img", "alt-art", null, frame);
  img.width = w; img.height = ht; img.alt = "";
  img.dataset.src = src;
}

function arrowUp(seed) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 20 24");
  s.setAttribute("aria-hidden", "true");
  path(line(10, 22, 10, 3, seed, { rough: 0.6 }) + poly([[4, 9], [10, 2], [16, 9]], seed + 1, { rough: 0.5, once: true }), { "stroke-width": 1.6 }, s);
  return s;
}

// A red rubber stamp for results that are claimed but not yet checked by anyone else.
function stamp(seed) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 240 96");
  s.setAttribute("class", "stamp");
  s.setAttribute("aria-hidden", "true");
  path(rect(6, 6, 228, 84, seed + 3, { rough: 1.4 }), { "stroke-width": 3.2 }, s);
  path(rect(14, 14, 212, 68, seed + 4, { rough: 1, once: true }), { "stroke-width": 1.6 }, s);
  el("text", { x: 120, y: 52, "text-anchor": "middle", class: "stamp-big" }, s).textContent = "CLAIMED";
  el("text", { x: 120, y: 74, "text-anchor": "middle", class: "stamp-small" }, s).textContent = "not yet verified";
  return s;
}

// A dashed pencil frame where an illustration will go.
function placeholder(frame, seed) {
  if (frame.classList.contains("ph-done")) return;
  frame.classList.add("ph-done");
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 400 400");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", "ph");
  path(rect(30, 30, 340, 340, seed + 7, { rough: 1.3 }), { class: "ph-line", "stroke-width": 2.4, "stroke-dasharray": "14 11" }, s);
  frame.appendChild(s);
  h("span", "ph-text", "drawing on its way", frame);
}

// A street sign on a post: the intro and outro drawings.
function drawSign(s, { main, sub, seed, flat, snow, forward }) {
  const g = el("g", {}, s);
  const P = (d, cls, w) => path(d, { class: cls, "stroke-width": w || 2.2 }, g);
  P(line(150, 372, 300, 370, seed, { rough: 1 }), "pencil", 1.6);
  P(poly([[192, 130], [190, 370]], seed + 1) + poly([[208, 130], [209, 370]], seed + 2), "ink");
  // main board
  const board = flat ? [[64, 92], [336, 92], [336, 168], [64, 168], [64, 92]] : [[64, 92], [300, 92], [344, 130], [300, 168], [64, 168], [64, 92]];
  const solid = (pts) => path("M" + pts.map((p) => p.join(" ")).join("L") + "Z", { class: "board" }, g);
  solid(board);
  solid(forward ? [[148, 206], [290, 206], [316, 229], [290, 252], [148, 252]] : [[110, 206], [252, 206], [252, 252], [110, 252], [84, 229]]);
  P(hachure(70, 98, flat ? 262 : 234, 66, seed + 3, { gap: 7 }), "hl", 2);
  P(poly(board, seed + 4, { rough: 0.9 }), "ink");
  const t1 = el("text", { x: flat ? 200 : 186, y: 142, "text-anchor": "middle", class: "sign-text" }, g);
  t1.textContent = main;
  t1.style.fontSize = Math.min(40, (flat ? 250 : 222) / (main.length * 0.5)).toFixed(1) + "px";
  // small board pointing back (or onward, on the era cards)
  P(poly(forward ? [[148, 206], [290, 206], [316, 229], [290, 252], [148, 252], [148, 206]] : [[110, 206], [252, 206], [252, 252], [110, 252], [84, 229], [110, 206]], seed + 5, { rough: 0.8 }), "ink", 1.8);
  const t2 = el("text", { x: forward ? 224 : 176, y: 238, "text-anchor": "middle", class: "sign-text small" }, g);
  t2.textContent = sub;
  t2.style.fontSize = Math.min(26, 128 / (Math.max(1, sub.length) * 0.5)).toFixed(1) + "px";
  if (snow) {
    // snow settled on the board and at the foot of the post
    path("M58 97C66 80 84 84 96 89C108 78 128 80 140 88C156 76 178 80 192 87C210 77 232 81 246 88C262 78 284 80 300 89C318 80 336 84 342 97Z", { class: "snowcap", "stroke-width": 1.6 }, g);
    path("M150 371C170 356 196 352 214 360C232 352 262 358 282 371Z", { class: "snowcap", "stroke-width": 1.4 }, g);
  }
  P(ellipse(200, 86, 14, 10, seed + 6, { rough: 0.6 }), "ink", 1.6);
  // a tuft of grass
  P(poly([[166, 371], [160, 356]], seed + 8, { once: true }) + poly([[172, 371], [174, 352]], seed + 9, { once: true }) + poly([[238, 370], [244, 358]], seed + 10, { once: true }), "pencil", 1.4);
}
