#!/usr/bin/env node
// roughen.mjs: turn clean source drawings (illus-src/<id>.svg) into hand-drawn
// rough.js SVGs (static/llmemorylane/illus/<id>.svg). See illus-src/PALETTE.md.
//
//   node tools/llmemorylane/roughen.mjs                 build every source
//   node tools/llmemorylane/roughen.mjs perceptron eliza   build only these ids
//   ... --png <dir>      also render each output to <dir>/<id>.png (needs playwright)
//   ... --sheet <file>   also write a contact-sheet HTML of the outputs built
//
// Animation: a source whose <g> elements carry data-anim (see ANIM below and PALETTE.md) also gets
// illus/<id>.anim.svg. The plain illus/<id>.svg is built exactly as if data-anim were absent, and
// illus/anim.json lists every id that has an .anim.svg. The engine shows .anim.svg only when the
// reader hasn't asked for reduced motion; the file also carries its own reduced-motion off-switch.
//
// Same pen as the site: static/assets/rough.js, loaded into a vm sandbox (its
// generator needs no DOM). Each shape gets a seed derived from a hash of the id
// and its position in the file, so the output is deterministic: rebuilding an
// unchanged source gives byte-identical output.
//
// Text is outlined at build time from static/assets/fonts/Virgil.woff2 (fontkit),
// so every output is self-contained and renders the same inside <img>, where an
// SVG cannot load web fonts, and when inlined.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { DOMParser } from "linkedom";
import * as fontkit from "fontkit";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const SRC = path.join(ROOT, "illus-src");
const OUT = path.join(ROOT, "static/llmemorylane/illus");

const INK = "#1e1e1e";
const PEN = { // defaults for every shape; data-* attributes override per shape
  stroke: INK, strokeWidth: 2.2, roughness: 1.2, bowing: 1.1,
  fillStyle: "hachure", hachureAngle: -41, hachureGap: 6, fillWeight: 1.8,
  fixedDecimalPlaceDigits: 1, preserveVertices: false, disableMultiStrokeFill: true,
};
const ALLOWED = new Set(["g", "path", "line", "polyline", "polygon", "rect", "circle", "ellipse", "text", "title", "desc"]);
const FILL_STYLES = new Set(["hachure", "solid", "cross-hatch", "zigzag", "dots", "dashed", "zigzag-line"]);

// rough.js from the site, unchanged
const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "static/assets/rough.js"), "utf8") + ";this.rough=rough;", sandbox);
const gen = sandbox.rough.generator();

const font = fontkit.openSync(path.join(ROOT, "static/assets/fonts/Virgil.woff2"));

// FNV-1a, 31-bit, never 0
function hash(s) {
  let h = 0x811c9dc5;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 1) || 1;
}

const r1 = n => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? 0 : v; };
const num = (el, a, d = 0) => { const v = el.getAttribute(a); return v == null || v === "" ? d : parseFloat(v); };
const pts = s => (s || "").trim().split(/[\s,]+/).map(Number).reduce((a, v, i, arr) => (i % 2 ? a : a.concat([[v, arr[i + 1]]])), []);
// shorten "M10.0 20.5" style output: drop ".0", leading zeros, spaces before minus
const tidy = d => d.replace(/-?\d*\.?\d+(e-?\d+)?/g, m => String(r1(parseFloat(m)))).replace(/[\s,]+/g, " ").replace(/ ?([MLCQZmlcqz]) ?/g, "$1").replace(/ -/g, "-").trim();
// rough.js emits absolute M/L/C/Q/Z; rewrite as relative (about 35% smaller), rounding
// each absolute point first so errors never accumulate
function relative(d) {
  const tok = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?/gi);
  if (!tok || /[a-z]/.test(d.replace(/e-?\d/g, ""))) return d; // already relative or unexpected
  let out = "", cmd = "", cx = 0, cy = 0, sx = 0, sy = 0, i = 0;
  const n = { M: 2, L: 2, C: 6, Q: 4, Z: 0 };
  while (i < tok.length) {
    if (/[A-Z]/i.test(tok[i])) cmd = tok[i++].toUpperCase();
    if (cmd === "Z") { out += "z"; cx = sx; cy = sy; continue; }
    const a = tok.slice(i, i + n[cmd]).map(v => r1(parseFloat(v))); i += n[cmd];
    const first = !out;
    const rel = [];
    for (let k = 0; k < a.length; k += 2) rel.push(r1(a[k] - cx), r1(a[k + 1] - cy));
    out += first ? `M${a[0]} ${a[1]}` : cmd.toLowerCase() + rel.join(" ");
    cx = a[a.length - 2]; cy = a[a.length - 1];
    if (cmd === "M") { sx = cx; sy = cy; }
    if (cmd === "M") cmd = "L";
  }
  return out.replace(/ -/g, "-");
}

function optionsFor(el, seed) {
  const o = { ...PEN, seed };
  const stroke = el.getAttribute("stroke");
  const fill = el.getAttribute("fill");
  if (stroke) o.stroke = stroke === "none" ? "none" : stroke;
  if (el.hasAttribute("stroke-width")) o.strokeWidth = num(el, "stroke-width");
  if (fill && fill !== "none") {
    o.fill = fill;
    const fs_ = el.getAttribute("data-fill") || "hachure";
    if (!FILL_STYLES.has(fs_)) throw new Error(`data-fill="${fs_}" is not one of ${[...FILL_STYLES]}`);
    o.fillStyle = fs_;
  }
  const map = { "data-rough": "roughness", "data-bowing": "bowing", "data-gap": "hachureGap", "data-angle": "hachureAngle", "data-weight": "fillWeight" };
  for (const [a, k] of Object.entries(map)) if (el.hasAttribute(a)) o[k] = num(el, a);
  if (el.getAttribute("data-strokes") === "1") { o.disableMultiStroke = true; o.disableMultiStrokeFill = true; }
  return o;
}

const small = (o, r) => (r < 16 && !("curveStepCount" in o) ? { ...o, curveStepCount: r < 6 ? 4 : 6 } : o);
function drawShape(el, o) {
  const t = el.tagName.toLowerCase();
  switch (t) {
    case "rect": {
      const x = num(el, "x"), y = num(el, "y"), w = num(el, "width"), h = num(el, "height"), rx = num(el, "rx");
      if (rx > 0) { // rounded rect as a path
        const r = Math.min(rx, w / 2, h / 2);
        return gen.path(`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`, o);
      }
      return gen.rectangle(x, y, w, h, o);
    }
    // small round things need fewer points to look round (and cost a third less)
    case "circle": return gen.circle(num(el, "cx"), num(el, "cy"), num(el, "r") * 2, small(o, num(el, "r")));
    case "ellipse": return gen.ellipse(num(el, "cx"), num(el, "cy"), num(el, "rx") * 2, num(el, "ry") * 2, small(o, Math.max(num(el, "rx"), num(el, "ry"))));
    case "line": return gen.line(num(el, "x1"), num(el, "y1"), num(el, "x2"), num(el, "y2"), o);
    case "polyline": return gen.linearPath(pts(el.getAttribute("points")), o);
    case "polygon": return gen.polygon(pts(el.getAttribute("points")), o);
    case "path": return gen.path(el.getAttribute("d"), o);
  }
}

// Virgil glyph outlines for a <text> element
function textPath(el) {
  const str = el.textContent.replace(/\s+/g, " ").trim();
  if (!str) return "";
  const size = num(el, "font-size", 20);
  const s = size / font.unitsPerEm;
  const spacing = num(el, "letter-spacing", 0);
  for (const ch of str) if (ch !== " " && !font.hasGlyphForCodePoint(ch.codePointAt(0))) throw new Error(`Virgil has no glyph for "${ch}" in "${str}"`);
  const run = font.layout(str);
  const width = run.advanceWidth * s + spacing * (run.glyphs.length - 1);
  const anchor = el.getAttribute("text-anchor") || "start";
  let x = num(el, "x") - (anchor === "middle" ? width / 2 : anchor === "end" ? width : 0);
  const y = num(el, "y");
  // relative commands against rounded absolute points: about half the bytes, no drift
  let d = "", cx = 0, cy = 0, sx = 0, sy = 0;
  const R = (px, py) => [r1(px), r1(py)];
  const rel = ([ax, ay]) => `${r1(ax - cx)} ${r1(ay - cy)}`;
  run.glyphs.forEach((g, i) => {
    const pos = run.positions[i];
    const ox = x + pos.xOffset * s, oy = y - pos.yOffset * s;
    const P = (px, py) => R(ox + px * s, oy - py * s);
    for (const c of g.path.commands) {
      const a = c.args;
      if (c.command === "closePath") { d += "z"; cx = sx; cy = sy; continue; }
      const p = [];
      for (let k = 0; k < a.length; k += 2) p.push(P(a[k], a[k + 1]));
      const letter = { moveTo: "m", lineTo: "l", quadraticCurveTo: "q", bezierCurveTo: "c" }[c.command];
      d += d ? letter + p.map(rel).join(" ") : `M${p[0][0]} ${p[0][1]}`;
      const end = p[p.length - 1];
      cx = end[0]; cy = end[1];
      if (letter === "m") { sx = cx; sy = cy; }
    }
    x += pos.xAdvance * s + spacing;
  });
  return tidy(d);
}

const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---- animation vocabulary. Keep it small: stillness is what makes the few moving drawings land.
// Every motion's resting state is the static drawing; keyframes start elsewhere and end there, so
// with animation off you see exactly illus/<id>.svg. {P} is replaced by a per-id prefix so inlined
// SVGs can't collide.
const ANIM = {
  // play once on arrival
  light: (P, d) => `.${P}light{animation:${P}light ${d || "1.8s"} .8s both}@keyframes ${P}light{0%,30%{opacity:0}34%{opacity:1}38%{opacity:.15}46%{opacity:1}52%{opacity:.4}60%,100%{opacity:1}}`,
  pop: (P, d) => `.${P}pop{transform-box:fill-box;transform-origin:center;animation:${P}pop ${d || ".5s"} .6s both}@keyframes ${P}pop{0%{transform:scale(0);opacity:0}70%{transform:scale(1.15);opacity:1}100%{transform:none}}`,
  drop: (P, d) => `.${P}drop{transform-box:fill-box;transform-origin:center;animation:${P}drop ${d || ".9s"} .6s both cubic-bezier(.5,0,.75,0)}@keyframes ${P}drop{0%{transform:translate(0,-150px);opacity:0}15%{opacity:1}80%{transform:none}88%{transform:translate(0,-6px)}100%{transform:none}}`,
  grow: (P, d) => `.${P}grow{transform-box:fill-box;transform-origin:50% 100%;animation:${P}grow ${d || "3s"} .4s both cubic-bezier(.3,.6,.2,1)}@keyframes ${P}grow{0%{transform:scale(1.6,.08);opacity:0}15%{opacity:1}100%{transform:none}}`,
  // loop, slow and subtle
  pulse: (P, d) => `.${P}pulse{animation:${P}pulse ${d || "2.4s"} infinite ease-in-out both}@keyframes ${P}pulse{0%,100%{opacity:1}50%{opacity:.25}}`,
  boil: null, // N hand-drawn takes shown in turn (data-anim-frames 2|3, default 3)
  move: null, // follow data-anim-path offsets "x,y x,y ... 0,0" (loops; data-anim-once="1" plays once)
};

function build(id, anim = false) {
  const src = fs.readFileSync(path.join(SRC, id + ".svg"), "utf8");
  const doc = new DOMParser().parseFromString(src, "image/svg+xml");
  const root = doc.querySelector("svg");
  if (!root) throw new Error("no <svg> root");
  const vb = root.getAttribute("viewBox") || "0 0 400 400";
  // optional thinner (or heavier) pen for the whole drawing, e.g. roadside props: <svg data-pen-width="1.5">
  const penW = root.hasAttribute("data-pen-width") ? parseFloat(root.getAttribute("data-pen-width")) : PEN.strokeWidth;
  let base = hash(id);
  let n = 0;
  const P = id.replace(/[^a-z0-9]/gi, "") + "-";
  const css = new Map();
  const title = root.querySelector("title")?.textContent.trim() || id;

  // A flat list of output paths, merged when consecutive paths share attributes.
  function walk(parent) {
    const out = [];
    let cur = null;
    const push = (attrs, d) => {
      const key = JSON.stringify(attrs);
      if (cur && cur.key === key) cur.d += d;
      else { cur = { key, attrs, d }; out.push(cur); }
    };
    for (const el of parent.children) {
      const t = el.tagName.toLowerCase();
      if (!ALLOWED.has(t)) throw new Error(`<${t}> is not allowed (see PALETTE.md)`);
      if (t === "title" || t === "desc") continue;
      const tf = el.getAttribute("transform");
      const op = el.getAttribute("opacity");
      if (t === "g") {
        const a = el.getAttribute("data-anim");
        if (a && !(a in ANIM)) throw new Error(`data-anim="${a}" is not one of ${Object.keys(ANIM)}`);
        if (a && anim) {
          const dur = el.getAttribute("data-anim-dur"), delay = el.getAttribute("data-anim-delay");
          const style = (delay ? `animation-delay:${delay};` : "") + (dur && a !== "boil" && a !== "move" ? `animation-duration:${dur};` : "");
          let inner;
          if (a === "boil") {
            const k = Math.min(3, Math.max(2, +(el.getAttribute("data-anim-frames") || 3)));
            const n0 = n, b0 = base, takes = [];
            for (let f = 0; f < k; f++) { n = n0; base = b0 + 104729 * f; takes.push(walk(el)); }
            base = b0;
            const name = `${P}b${k}`;
            if (!css.has(name)) {
              let c = `.${name}{visibility:hidden}.${name}-0{visibility:visible}`;
              for (let f = 0; f < k; f++) c += `.${name}-${f}{animation:${name}-${f} ${dur || ".6s"} infinite steps(1)}@keyframes ${name}-${f}{` +
                [...Array(k).keys()].map(j => `${(100 * j / k).toFixed(1)}%{visibility:${j === f ? "visible" : "hidden"}}`).join("") + "}";
              css.set(name, c);
            }
            inner = takes.map((g, f) => ({ group: g, cls: `${name} ${name}-${f}`, style }));
          } else if (a === "move") {
            const pts = (el.getAttribute("data-anim-path") || "0,0").trim().split(/\s+/).map(q => q.split(",").map(Number));
            const name = `${P}mv${css.size + 1}`, once = el.getAttribute("data-anim-once") === "1";
            const kf = pts.map(([x, y], i) => `${(100 * i / Math.max(1, pts.length - 1)).toFixed(1)}%{transform:translate(${x}px,${y}px)}`).join("");
            css.set(name, `.${name}{animation:${name} ${dur || "3s"} ${once ? "1 both" : "infinite"} linear}@keyframes ${name}{${kf}}`);
            inner = [{ group: walk(el), cls: name, style }];
          } else {
            if (!css.has(a)) css.set(a, ANIM[a](P, null));
            inner = [{ group: walk(el), cls: P + a, style }];
          }
          // outer <g> keeps the SVG transform; the inner one carries the CSS animation
          out.push({ group: inner, transform: tf, opacity: op });
          cur = null; continue;
        }
        out.push({ group: walk(el), transform: tf, opacity: op });
        cur = null; continue;
      }
      if (t === "text") {
        const d = textPath(el);
        const attrs = { fill: el.getAttribute("fill") || INK, stroke: "none" };
        if (tf || op) { out.push({ group: [{ attrs, d, key: "" }], transform: tf, opacity: op }); cur = null; }
        else push(attrs, d);
        continue;
      }
      const seed = (base + (++n) * 7919) % 2147483646 + 1;
      const opts = optionsFor(el, seed);
      if (!el.hasAttribute("stroke-width")) opts.strokeWidth = penW;
      const drawable = drawShape(el, opts);
      const dash = el.getAttribute("stroke-dasharray");
      const parts = gen.toPaths(drawable).map((p, i) => ({
        attrs: {
          fill: p.fill && p.fill !== "none" ? p.fill : "none",
          stroke: p.stroke && p.stroke !== "none" ? p.stroke : "none",
          ...(p.stroke && p.stroke !== "none" ? { sw: r1(p.strokeWidth) } : {}),
          ...(dash && drawable.sets[i]?.type === "path" ? { dash } : {}),
        }, d: relative(tidy(p.d)),
      }));
      if (tf || op) {
        const g = { group: [], transform: tf, opacity: op };
        for (const p of parts) g.group.push({ ...p, key: "" });
        out.push(g); cur = null;
      } else for (const p of parts) push(p.attrs, p.d);
    }
    return out;
  }

  const ser = items => items.map(it => {
    if (it.group) {
      const a = (it.transform ? ` transform="${esc(it.transform)}"` : "") + (it.opacity ? ` opacity="${esc(it.opacity)}"` : "") +
        (it.cls ? ` class="${it.cls}"` : "") + (it.style ? ` style="${it.style}"` : "");
      return `<g${a}>${ser(it.group)}</g>`;
    }
    const { fill, stroke, sw, dash } = it.attrs;
    let a = "";
    if (fill !== "none") a += ` fill="${fill}"`;
    if (stroke !== INK) a += ` stroke="${stroke}"`;
    if (sw != null && sw !== penW) a += ` stroke-width="${sw}"`;
    if (dash) a += ` stroke-dasharray="${esc(dash)}"`;
    return `<path${a} d="${it.d}"/>`;
  }).join("\n");

  const body = ser(walk(root));
  const style = css.size ? `<style>${[...css.values()].join("")}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>\n` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${esc(title)}">` +
    `<title>${esc(title)}</title>\n${style}<g fill="none" stroke="${INK}" stroke-width="${penW}" stroke-linecap="round" stroke-linejoin="round">\n${body}\n</g></svg>\n`;
}

// ---- cli
const args = process.argv.slice(2);
const flag = f => { const i = args.indexOf(f); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const pngDir = flag("--png");
const sheet = flag("--sheet");
// ids are paths under illus-src without .svg; one level of subfolders (e.g. props/road) is included
const listSvgs = (dir, pre = "") => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() && !pre ? listSvgs(path.join(dir, e.name), e.name + "/") : e.name.endsWith(".svg") ? [pre + e.name.slice(0, -4)] : []);
const ids = args.length ? args : listSvgs(SRC).sort();
fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
for (const id of ids) {
  try {
    const svg = build(id);
    fs.mkdirSync(path.dirname(path.join(OUT, id + ".svg")), { recursive: true });
    fs.writeFileSync(path.join(OUT, id + ".svg"), svg);
    const kb = (Buffer.byteLength(svg) / 1024).toFixed(1);
    let note = "";
    const animFile = path.join(OUT, id + ".anim.svg");
    if (/data-anim=/.test(fs.readFileSync(path.join(SRC, id + ".svg"), "utf8"))) {
      const a = build(id, true);
      fs.writeFileSync(animFile, a);
      const akb = (Buffer.byteLength(a) / 1024).toFixed(1);
      note = `  + anim ${akb} KB${akb > 25 ? " <- over 25 KB budget" : ""}`;
    } else if (fs.existsSync(animFile)) fs.unlinkSync(animFile);
    console.log(`${id.padEnd(22)} ${kb.padStart(6)} KB${kb > 25 ? "  <- over 25 KB budget" : ""}${note}`);
  } catch (e) { failed++; console.error(`${id}: ${e.message}`); }
}

// anim.json: every id that currently has an .anim.svg (whatever was built this run)
const animIds = fs.readdirSync(OUT).filter(f => f.endsWith(".anim.svg")).map(f => f.slice(0, -9)).sort();
fs.writeFileSync(path.join(OUT, "anim.json"), JSON.stringify(animIds) + "\n");
if (animIds.length) console.log(`anim.json: ${animIds.length} animated (${animIds.join(", ")})`);

if (sheet) {
  const cells = ids.map(id => `<figure><img src="file://${path.join(OUT, id + ".svg")}" width="300" height="300"><figcaption>${id}</figcaption></figure>`).join("");
  fs.writeFileSync(sheet, `<!doctype html><style>body{margin:16px;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;border:1px solid #ddd}figcaption{text-align:center;padding:4px}</style>${cells}`);
  console.log("sheet:", sheet);
}

if (pngDir) {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  fs.mkdirSync(pngDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  for (const id of ids) {
    const svg = fs.readFileSync(path.join(OUT, id + ".svg"), "utf8");
    await page.setContent(`<body style="margin:0;background:#fff"><img style="display:block;width:600px;height:600px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></body>`);
    await page.waitForLoadState("load");
    await page.screenshot({ path: path.join(pngDir, id + ".png") });
  }
  await browser.close();
  console.log("png:", pngDir);
}
process.exit(failed ? 1 : 0);
