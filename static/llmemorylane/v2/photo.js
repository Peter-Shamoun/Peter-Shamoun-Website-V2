// Photo records from data/photos-a.json and photos-b.json: where the files are, and the 2x file.

import { ROOT } from "./data.js";

const resolve = (f) => (/^(https?:)?\/\//.test(f) || f.startsWith("/") ? f : ROOT + (f.startsWith("photos/") ? f : "photos/" + f));

export function photoURL(p) { return resolve(p.file); }

// "alphago.webp" -> "alphago@1280.webp" unless the record names its big file
export function photoSrcset(p) {
  const big = p.file_1280 || p.file1280 || p.file_2x;
  return big ? `${resolve(p.file)} 640w, ${resolve(big)} 1280w` : "";
}
