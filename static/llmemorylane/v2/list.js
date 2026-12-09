// The map is a picture, so screen readers and keyboards get the same walk as an ordered list,
// visually hidden. Tabbing into a milestone flies the camera to it and rings its card.

import { esc } from "./world.js";
import { photoURL } from "./photo.js";

export function buildList(ol, stops, photos, { focus, blur }) {
  const html = stops.map((s, i) => {
    const e = s.raw, p = photos.get(e.id);
    const text = e.line && e.size === "small" ? e.line : e.blurb;
    const src = (e.sources || []).map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a></li>`).join("");
    const pic = p ? `<p>Photo: ${esc(p.caption || "")} ${esc(credit(p))}</p>` : e.alt ? `<p>Drawing: ${esc(e.alt)}</p>` : "";
    return `<li data-i="${i}"><h3><a class="go" href="#${encodeURIComponent(e.id)}">${esc(s.dateLabel || s.year)}: ${esc(e.title)}</a></h3>` +
      `${e.kicker ? `<p>${esc(e.kicker)}</p>` : ""}<p>${esc(text || "")}</p>${pic}${src ? `<ul aria-label="Sources">${src}</ul>` : ""}</li>`;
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

export function credit(p) {
  const by = p.author ? `${p.author}, ` : "";
  return `(${by}${p.licence || "licence unknown"})`;
}
export { photoURL };
