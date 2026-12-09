// The map is a picture, so screen readers and keyboards get the same walk as an ordered list,
// visually hidden. Tabbing into a milestone flies the camera to it and rings its card.

import { esc } from "./world.js";
import { creditHTML } from "./photo.js";

// Built just after the first paint (it is ~700 elements that nobody sees), unless a keyboard user
// gets there first: the list's `current` remembers the stop until then.
export function buildList(ol, stops, photos, handlers) {
  let api = null, want = -1;
  const make = () => { if (!api) { api = build(ol, stops, photos, handlers); if (want >= 0) api.current(want); } };
  (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(make, { timeout: 1500 });
  ol.closest("section").addEventListener("focusin", make, { once: true });
  return { current(i) { want = i; if (api) api.current(i); }, build: make };
}

function build(ol, stops, photos, { focus, blur }) {
  const html = stops.map((s, i) => {
    const e = s.raw, p = photos.get(e.id);
    const text = e.text ?? (e.line && e.size === "small" ? e.line : e.blurb);
    const src = (e.sources || []).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a></li>`).join("");
    const stop = (t) => esc(String(t || "").trim().replace(/[.\s]+$/, ""));
    const pic = p ? `<p>Photo: ${stop(p.alt || p.caption)}.${p.alt && p.caption ? ` ${stop(p.caption)}.` : ""} ${creditHTML(p, esc, "", stop(p.caption || e.title))}</p>` : e.alt ? `<p>Drawing: ${esc(e.alt)}</p>` : "";
    return `<li data-i="${i}"><h2><a class="go" href="#${encodeURIComponent(e.id)}">${esc(s.dateLabel || s.year)}: ${esc(e.title)}</a></h2>` +
      `${e.kicker ? `<p>${esc(e.kicker)}</p>` : ""}<p>${esc(text || "")}</p>${e.why ? `<p>Why it's here: ${esc(e.why)}</p>` : ""}${e.more ? `<p>${esc(e.more)}</p>` : ""}${pic}${src ? `<ul aria-label="Sources">${src}</ul>` : ""}</li>`;
  }).join("");
  ol.innerHTML = html;
  const lis = [...ol.children];
  ol.addEventListener("focusin", (e) => {
    const li = e.target.closest("li[data-i]");
    if (li) focus(+li.dataset.i);
  });
  ol.addEventListener("focusout", (e) => { if (!ol.contains(e.relatedTarget)) blur(); });
  let cur = -1;
  return {
    current(i) {
      if (lis[cur]) lis[cur].querySelector(".go").removeAttribute("aria-current");
      if (lis[i]) lis[i].querySelector(".go").setAttribute("aria-current", "step");
      cur = i;
    },
  };
}

