// Photo records from data/photos-a.json and photos-b.json (shared with v1, one folder up for now):
// {id, file, caption, author, licence, licence_url, source_url, retrieved, w?, h?}.
// Files live in photos/: "<id>.webp" is the big one (up to 1280 wide), "<id>-640.webp" the small one.

import { ROOT } from "./data.js";

const resolve = (f) => (/^(https?:)?\/\//.test(f) || f.startsWith("/") ? f : ROOT + (f.startsWith("photos/") ? f : "photos/" + f));

export function photoFiles(p) {
  const f = p.file;
  // with an explicit big file, `file` is the small one; otherwise "<id>-640.webp" sits beside it
  const small = p.file_640 || (p.file_1280 || /-640\.\w+$/.test(f) ? f : f.replace(/(\.\w+)$/, "-640$1"));
  const big = p.file_1280 || (/-640\.\w+$/.test(f) ? f.replace(/-640(\.\w+)$/, "$1") : f);
  return { small: resolve(small), big: resolve(big) };
}
export const photoURL = (p) => photoFiles(p).small;

// "Photo: Name, CC BY 2.0 · source", with the licence and the source as links. In the screen-reader
// list (`about` given) the links get names that say what they're for (#36).
export function creditHTML(p, esc, tab = "", about = "") {
  const al = (what) => (about ? ` aria-label="${esc(what)} for the photo of ${esc(about)}"` : "");
  const lic = p.licence ? (p.licence_url ? `<a href="${esc(p.licence_url)}"${tab}${al("Licence " + p.licence)} target="_blank" rel="noopener">${esc(p.licence)}</a>` : esc(p.licence)) : "";
  const who = p.author ? esc(p.author) : "";
  const src = p.source_url ? ` · <a href="${esc(p.source_url)}"${tab}${al("Source")} target="_blank" rel="noopener">source</a>` : "";
  return `${about ? "Credit" : "Photo"}: ${[who, lic].filter(Boolean).join(", ")}${src}`;
}
