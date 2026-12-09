// The reading sheet. When the camera rests on a stop, its words are set on a level sheet in screen
// space at a fixed, readable size (#50), beside the picture on wide screens and below it on phones.
// The picture stays in the world at its true footprint, so it carries the size; the words don't.
// The map's own copy of the card's words hides while the sheet shows. Screen readers use the list.

import { esc } from "./world.js";
import { creditHTML } from "./photo.js";

export class Reader {
  constructor(el, stops, photos, { more, less }) {
    this.el = el; this.stops = stops; this.photos = photos;
    this.i = -1; this.mode = "";
    el.addEventListener("click", (e) => {
      if (e.target.closest(".r-more")) more();
      else if (e.target.closest(".r-less")) less();
    });
  }

  place(r) {
    this.r = r;
    const s = this.el.style;
    s.left = r.x0.toFixed(0) + "px"; s.top = r.y0.toFixed(0) + "px";
    s.width = (r.x1 - r.x0).toFixed(0) + "px"; s.maxHeight = (r.y1 - r.y0).toFixed(0) + "px";
    this.el.classList.toggle("below", !!r.below);
  }

  show(i, mode = "card", note = "") {
    if (i !== this.i || mode !== this.mode || note) {
      this.i = i; this.mode = mode;
      const e = this.stops[i].raw, s = this.stops[i], p = this.photos.get(e.id);
      const all = e.sources || [];
      const link = (x) => `<a href="${esc(x.url)}" tabindex="-1" target="_blank" rel="noopener">${esc(x.label)}</a>`;
      const head = (note ? `<p class="r-note">${esc(note)}</p>` : "") + `<p class="r-date">${esc(s.dateLabel || s.year)}</p><h2 class="r-title">${esc(e.title)}</h2>`;
      if (mode === "more") {
        this.el.innerHTML = head + `<p class="r-kicker">more of the story</p>` +
          String(e.more || "").split(/\n\n+/).map((t) => `<p class="r-text">${esc(t)}</p>`).join("") +
          `<button type="button" class="r-less" tabindex="-1">↖ back</button>`;
      } else {
        this.el.innerHTML = head +
          (e.kicker ? `<p class="r-kicker">${esc(e.kicker)}</p>` : "") +
          (e.status === "claimed" ? `<p class="claimed">claimed, not yet confirmed</p>` : "") +
          `<p class="r-text">${esc(e.text ?? e.blurb ?? "")}</p>` +
          (e.why ? `<p class="r-why"><span>why it's here</span> ${esc(e.why)}</p>` : "") +
          (e.more ? `<button type="button" class="r-more" tabindex="-1">read more ↘</button>` : "") +
          (all.length ? `<div class="r-src"><span>sources</span>${all.map(link).join("")}</div>` : "") +
          (p ? `<p class="r-photo"><span class="cap">${esc(p.caption || "")}</span> <span class="credit">${creditHTML(p, esc, ' tabindex="-1"')}</span></p>` : "");
      }
      this.el.scrollTop = 0;
    }
    this.el.hidden = false;
    // beside the picture the sheet sits level with its middle; below it, it starts at the top
    const r = this.r;
    if (r && !r.below) {
      const h = Math.min(this.el.offsetHeight, r.y1 - r.y0);
      this.el.style.top = (r.y0 + (r.y1 - r.y0 - h) / 2).toFixed(0) + "px";
    }
    requestAnimationFrame(() => this.el.classList.add("on"));
  }

  hide() {
    this.el.classList.remove("on");
    this.el.hidden = true;
    this.i = -1; this.mode = "";
  }
}
