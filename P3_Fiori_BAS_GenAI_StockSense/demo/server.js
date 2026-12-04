// Read-only preview server for the analytics dashboard (no npm needed): node demo/server.js
// The Fiori elements app itself needs the real CAP service: run `cds watch`.
"use strict";
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..");
function csv(n) {
  const [h, ...l] = fs.readFileSync(path.join(ROOT, "db/data", `stocksense-${n}.csv`), "utf8").trim().split(/\r?\n/);
  const c = h.split(";");
  return l.map(x => Object.fromEntries(x.split(";").map((v, i) => [c[i], v !== "" && !isNaN(v) && !/^\d{4}$/.test(v) ? Number(v) : v])));
}
const db = { Materials: csv("Materials"), StockLevels: csv("StockLevels"), Plants: csv("Plants"), ReplenishmentRequests: [] };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"), m = u.pathname.match(/^\/odata\/v4\/stock\/(\w+)$/);
  if (m && db[m[1]]) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ value: db[m[1]] })); }
  const f = path.normalize(path.join(ROOT, "app", u.pathname === "/" ? "dashboard/index.html" : u.pathname));
  if (!f.startsWith(path.join(ROOT, "app")) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("Not found"); }
  res.writeHead(200, { "Content-Type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[path.extname(f)] || "text/plain" });
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 4004, () => console.log("Dashboard preview: http://localhost:" + (process.env.PORT || 4004) + "/dashboard/index.html"));
