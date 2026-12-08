// Tiny static server for the tests: serves the website's static/ folder as the site root
// (so /assets/fonts/Virgil.woff2 resolves like it does on Vercel), gzips text like Vercel does,
// and listens on a free port. Run on its own: `node serve.mjs [port]`.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(here, "../../../static");

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};
const TEXT = /^(text\/|application\/(json|xml)|image\/svg)/;

export function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      p = normalize(p).replace(/^(\.\.[/\\])+/, "");
      let file = join(ROOT, p);
      if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      let st = await stat(file).catch(() => null);
      if (st && st.isDirectory()) {
        if (!p.endsWith("/")) { res.writeHead(301, { Location: p + "/" }); return res.end(); }
        file = join(file, "index.html");
        st = await stat(file).catch(() => null);
      }
      if (!st) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("not found"); }
      let body = await readFile(file);
      const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
      const headers = { "Content-Type": type, "Cache-Control": "no-cache" };
      if (TEXT.test(type) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
        body = gzipSync(body);
        headers["Content-Encoding"] = "gzip";
        headers["Vary"] = "Accept-Encoding";
      }
      headers["Content-Length"] = body.length;
      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? undefined : body);
    } catch (e) {
      res.writeHead(500); res.end(String(e));
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => {
    const { port: p } = server.address();
    ok({ server, port: p, base: `http://127.0.0.1:${p}/llmemorylane/`, close: () => new Promise((r) => server.close(r)) });
  }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const s = await serve(+process.argv[2] || 0);
  console.log(`serving ${ROOT} at ${s.base}`);
}
