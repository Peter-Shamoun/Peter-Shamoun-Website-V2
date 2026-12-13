// Draw Excalidraw-style rough strokes around marked elements. Seeds are fixed so the drawing is stable.
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const base = { stroke: "#1e1e1e", strokeWidth: 1.4, roughness: 1.2, bowing: 1.2 };
  function svgIn(host, cls, x, y, w, h) {
    host.querySelectorAll(":scope > svg.rs." + cls).forEach(s => s.remove());
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("class", "rs " + cls);
    s.setAttribute("width", w); s.setAttribute("height", h);
    s.style.left = x + "px"; s.style.top = y + "px";
    host.appendChild(s); return s;
  }
  function draw() {
    let seed = 7;
    // boxes: [data-rough] elements get a rough rectangle on their own edge
    document.querySelectorAll("[data-rough]").forEach(el => {
      el.classList.add("rough");
      const w = el.offsetWidth, h = el.offsetHeight, pad = 4;
      const kind = el.dataset.rough;
      const s = svgIn(el, kind === "hl" ? "under" : "box", -pad, -pad, w + pad * 2, h + pad * 2);
      const rc = rough.svg(s);
      const o = Object.assign({}, base, { seed: seed++ });
      if (kind === "circle") s.appendChild(rc.ellipse(w / 2 + pad, h / 2 + pad, w, h, o));
      else if (kind === "hl") s.appendChild(rc.rectangle(pad, pad + h * .18, w, h * .72, Object.assign(o, { stroke: "none", fill: "#ffec99", fillStyle: "hachure", hachureGap: 3.2, fillWeight: 2.2, hachureAngle: -41 })));
      else s.appendChild(rc.rectangle(pad, pad, w, h, Object.assign(o, el.dataset.fill ? { fill: el.dataset.fill, fillStyle: "solid" } : {})));
    });
    // post figures: a rough frame around each photo or video
    document.querySelectorAll(".sheet figure").forEach(fig => {
      const m = fig.querySelector("img, video"); if (!m || !m.offsetWidth) return;
      const pad = 7, x = m.offsetLeft - pad, y = m.offsetTop - pad, w = m.offsetWidth + pad * 2, h = m.offsetHeight + pad * 2;
      const s = svgIn(fig, "box", x - 3, y - 3, w + 6, h + 6);
      s.appendChild(rough.svg(s).rectangle(3, 3, w, h, Object.assign({}, base, { seed: seed++ })));
    });
    // the arrow from the section heading to the first card
    const a = document.querySelector("svg.arrow");
    if (a) {
      a.innerHTML = "";
      const rc = rough.svg(a), o = Object.assign({}, base, { seed: 99, roughness: 1 });
      a.appendChild(rc.path("M6 14 C 50 0, 96 10, 118 48", o));
      a.appendChild(rc.linearPath([[104, 40], [118, 48], [120, 32]], o));
    }
  }
  let t; const later = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  addEventListener("load", draw);
  addEventListener("resize", later);
  document.fonts && document.fonts.ready.then(draw);
  document.querySelectorAll("img").forEach(i => i.addEventListener("load", later));
})();
