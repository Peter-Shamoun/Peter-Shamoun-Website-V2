// The stage: one <article> per stop, laid side by side and slid into place by a fractional index.

import { path, rect, line, ellipse, hachure, poly, el, NS } from "./sketch.js";
import { flopHTML, params as paramsText, bigNumberHTML } from "./format.js";
import { sourceSummary } from "./data.js";

const h = (tag, cls, text, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
};

export class Stage {
  constructor(root, stops, events) {
    this.root = root;
    this.stops = stops;
    this.events = events;
    this.els = [];
    this.shown = new Set();
    const intro = root.querySelector(".stop.intro");
    drawSign(intro.querySelector(".sign"), { main: "Memory Ln", sub: "est. 1943", seed: 3 });
    stops.forEach((s, i) => {
      const a = s.type === "intro" ? intro : s.type === "outro" ? this.outro(s) : this.article(s, i);
      a.dataset.i = i;
      a.style.visibility = "hidden";
      if (a !== intro) root.appendChild(a);
      this.els.push(a);
    });
  }

  article(s, i) {
    const e = s.raw;
    const a = h("article", "stop event");
    a.id = "stop-" + s.id;
    a.setAttribute("aria-labelledby", "t-" + s.id);
    a.style.setProperty("--k", s.k.toFixed(3));

    const fig = h("div", "fig", null, a);
    const frame = h("div", "frame", null, fig);
    if (e.illus) {
      const img = h("img", null, null, frame);
      img.width = 400; img.height = 400;
      img.alt = typeof e.alt === "string" ? e.alt : "";
      img.decoding = "async";
      img.dataset.src = `illus/${e.illus}.svg`;
    } else frame.classList.add("missing");

    const text = h("div", "text", null, a);
    const date = h("p", "date", s.dateLabel, text);
    if (e.kind) h("span", "kind", e.kind, date);
    const t = h("h2", "title", e.title, text);
    t.id = "t-" + s.id;
    t.tabIndex = -1;
    if (e.kicker) h("p", "kicker", e.kicker, text);
    if (e.blurb) h("p", "blurb", e.blurb, text);

    const facts = [];
    if (s.log != null) facts.push(`${flopHTML(s.log)} to train`);
    if (s.params) facts.push(paramsText(s.params));
    if (facts.length) h("p", "facts", null, text).innerHTML = facts.join(" <span aria-hidden=\"true\">·</span> ");
    if (s.jump) {
      const j = h("p", "jump", null, text);
      j.append(arrowUp(i));
      const sp = h("span", null, null, j);
      sp.innerHTML = `${bigNumberHTML(s.jump.factor)} times the compute of `;
      sp.append(s.jump.than);
    }
    if (e.more) {
      const d = h("details", "more", null, text);
      h("summary", null, "read more", d);
      h("p", null, e.more, d);
    }
    if (Array.isArray(e.sources) && e.sources.length) {
      const src = h("div", "sources", null, text);
      h("span", "label", "sources", src);
      const ul = h("ul", null, null, src);
      for (const so of e.sources) {
        if (!so || !so.url) continue;
        const li = h("li", null, null, ul);
        const ln = h("a", null, so.label || new URL(so.url, location.href).hostname, li);
        ln.href = so.url;
        ln.rel = "noopener";
        ln.target = "_blank";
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
    fig.appendChild(h("div", "frame drawn")).appendChild(sign);
    drawSign(sign, { main: "you are here", sub: "1943", seed: 9, flat: true });

    const text = h("div", "text", null, a);
    const n = this.stops.filter((x) => x.type === "event");
    const t = h("h2", "title", "That's the walk, for now", text);
    t.id = "t-end";
    t.tabIndex = -1;
    if (n.length) {
      const first = n[0], last = n[n.length - 1];
      h("p", "blurb", `${n.length} stops, from ${first.raw.title} in ${first.year} to ${last.raw.title} in ${last.year}. More are on the way, and this page grows as they land.`, text);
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
    for (const i of this.shown) if (i < lo || i > hi) { this.els[i].style.visibility = "hidden"; this.shown.delete(i); }
    for (let i = Math.max(0, lo); i <= Math.min(this.els.length - 1, hi); i++) {
      const d = i - pos;
      const a = this.els[i];
      if (Math.abs(d) >= 1.15) {
        if (this.shown.has(i)) { a.style.visibility = "hidden"; this.shown.delete(i); }
        continue;
      }
      if (!this.shown.has(i)) { a.style.visibility = ""; this.shown.add(i); }
      a.style.setProperty("--d", d.toFixed(4));
      a.style.setProperty("--o", Math.max(0, 1 - Math.abs(d) * 1.25).toFixed(3));
    }
  }

  // Load illustrations for stops around i (lazy: only the neighbours ever get a src).
  load(i, span = 2) {
    for (let j = Math.max(0, i - span); j <= Math.min(this.els.length - 1, i + span); j++) {
      const img = this.els[j].querySelector("img[data-src]");
      if (!img) continue;
      const frame = img.parentNode;
      img.addEventListener("load", () => frame.classList.add("drawn"), { once: true });
      img.addEventListener("error", () => { img.remove(); frame.classList.add("missing"); placeholder(frame, j); }, { once: true });
      img.src = img.dataset.src;
      img.removeAttribute("data-src");
    }
    const f = this.els[i] && this.els[i].querySelector(".frame.missing:not(.ph-done)");
    if (f) placeholder(f, i);
  }

  current(i) {
    this.els.forEach((a, j) => {
      const on = j === i;
      a.inert = !on;
      if (on) a.removeAttribute("aria-hidden"); else a.setAttribute("aria-hidden", "true");
      a.classList.toggle("current", on);
    });
  }
}

function arrowUp(seed) {
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 20 24");
  s.setAttribute("aria-hidden", "true");
  path(line(10, 22, 10, 3, seed, { rough: 0.6 }) + poly([[4, 9], [10, 2], [16, 9]], seed + 1, { rough: 0.5, once: true }), { "stroke-width": 1.6 }, s);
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
function drawSign(s, { main, sub, seed, flat }) {
  const g = el("g", {}, s);
  const P = (d, cls, w) => path(d, { class: cls, "stroke-width": w || 2.2 }, g);
  P(line(150, 372, 300, 370, seed, { rough: 1 }), "pencil", 1.6);
  P(poly([[192, 130], [190, 370]], seed + 1) + poly([[208, 130], [209, 370]], seed + 2), "ink");
  // main board
  const board = flat ? [[64, 92], [336, 92], [336, 168], [64, 168], [64, 92]] : [[64, 92], [300, 92], [344, 130], [300, 168], [64, 168], [64, 92]];
  const solid = (pts) => path("M" + pts.map((p) => p.join(" ")).join("L") + "Z", { class: "board" }, g);
  solid(board);
  solid([[110, 206], [252, 206], [252, 252], [110, 252], [84, 229]]);
  P(hachure(70, 98, flat ? 262 : 234, 66, seed + 3, { gap: 7 }), "hl", 2);
  P(poly(board, seed + 4, { rough: 0.9 }), "ink");
  const t1 = el("text", { x: flat ? 200 : 186, y: 142, "text-anchor": "middle", class: "sign-text" }, g);
  t1.textContent = main;
  // small board pointing back
  P(poly([[110, 206], [252, 206], [252, 252], [110, 252], [84, 229], [110, 206]], seed + 5, { rough: 0.8 }), "ink", 1.8);
  const t2 = el("text", { x: 176, y: 238, "text-anchor": "middle", class: "sign-text small" }, g);
  t2.textContent = sub;
  P(ellipse(200, 86, 14, 10, seed + 6, { rough: 0.6 }), "ink", 1.6);
  // a tuft of grass
  P(poly([[166, 371], [160, 356]], seed + 8, { once: true }) + poly([[172, 371], [174, 352]], seed + 9, { once: true }) + poly([[238, 370], [244, 358]], seed + 10, { once: true }), "pencil", 1.4);
}
