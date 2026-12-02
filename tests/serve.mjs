// Tiny static server for tests: node tests/serve.mjs [port]
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), port = +(process.argv[2] || 8765);
const types = {".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".json":"application/json", ".css":"text/css", ".png":"image/png", ".svg":"image/svg+xml", ".webmanifest":"application/manifest+json"};
export function serve(p = port) {
  return new Promise(res => { const s = http.createServer((req, out) => {
    let f = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!f.startsWith(root)) { out.writeHead(403); return out.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    fs.readFile(f, (e, b) => { if (e) { out.writeHead(404); return out.end(); } out.writeHead(200, {"content-type":types[path.extname(f)] || "application/octet-stream"}); out.end(b); });
  }).listen(p, () => res(s)); });
}
if (process.argv[1] && process.argv[1].endsWith("serve.mjs")) serve().then(() => console.log("http://localhost:" + port));
