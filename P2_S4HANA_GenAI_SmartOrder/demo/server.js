// Zero-dependency demo server (Node 18+): same URLs and the SAME rules/AI modules as the CAP service,
// with in-memory data loaded from db/data/*.csv. Use it when `cds watch` is not available
// (e.g. on a laptop without npm access). Start:  node demo/server.js   → http://localhost:4004
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const ai = require("../srv/lib/ai");
const rules = require("../srv/lib/rules");
const s4 = require("../srv/lib/s4client");

const ROOT = path.join(__dirname, "..");
const BASE = "/odata/v4/smartorder";
function csv(name) {
  const [head, ...lines] = fs.readFileSync(path.join(ROOT, "db/data", `smartorder-${name}.csv`), "utf8").trim().split(/\r?\n/);
  const cols = head.split(";");
  return lines.map(l => Object.fromEntries(l.split(";").map((v, i) => [cols[i], v === "" ? null : (isNaN(v) || /^\d{7,}$/.test(v) ? v : Number(v))])));
}
const db = { Customers: csv("Customers"), Products: csv("Products"), SalesOrders: csv("SalesOrders"), SalesOrderItems: csv("SalesOrderItems"), IntakeLogs: [] };
db.Customers.forEach(c => c.CustomerID = String(c.CustomerID));
db.SalesOrders.forEach(o => { o.SalesOrder = String(o.SalesOrder); o.customer_CustomerID = String(o.customer_CustomerID); });
db.SalesOrderItems.forEach(i => i.parent_SalesOrder = String(i.parent_SalesOrder));

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const openExposure = () => {
  const sum = {};
  db.SalesOrders.filter(o => ["Open", "In Process"].includes(o.Status)).forEach(o => sum[o.customer_CustomerID] = (sum[o.customer_CustomerID] || 0) + Number(o.NetAmount));
  return sum;
};
const withItems = o => ({ ...o, items: db.SalesOrderItems.filter(i => i.parent_SalesOrder === o.SalesOrder) });

const actions = {
  async analyzeEmail({ text }) {
    text = String(text || "").trim();
    if (text.length < 15) throw new HttpError(400, "Paste the customer e-mail (at least 15 characters).");
    const extracted = await ai.extractOrder(text, db.Customers, db.Products);
    const draft = rules.enrichDraft(extracted, db.Customers, db.Products, openExposure());
    const logID = crypto.randomUUID();
    db.IntakeLogs.unshift({ ID: logID, createdAt: new Date().toISOString(), EmailText: text, ExtractedJSON: JSON.stringify(extracted), Confidence: draft.confidence, Mode: extracted.mode, Result: "Draft", Message: draft.errors.join(" ") || "Draft ready for review" });
    return { logID, mode: extracted.mode, ...draft };
  },
  async createSalesOrder({ logID, draft }) {
    let input; try { input = JSON.parse(draft); } catch { throw new HttpError(400, "Draft must be valid JSON."); }
    const d = rules.enrichDraft({ ...input, confidence: input.confidence ?? 100 }, db.Customers, db.Products, openExposure());
    const log = db.IntakeLogs.find(l => l.ID === logID);
    if (d.errors.length) { if (log) Object.assign(log, { Result: "Rejected", Message: d.errors.join(" ") }); throw new HttpError(400, d.errors.join(" ")); }
    const SalesOrder = rules.nextSalesOrderNumber(db.SalesOrders.map(o => o.SalesOrder));
    const order = { SalesOrder, customer_CustomerID: d.customerID, OrderDate: new Date().toISOString().slice(0, 10), RequestedDeliveryDate: d.requestedDate || rules.addDays(14), NetAmount: d.netAmount, Currency: "EUR", Status: "Open", Source: "AI Email", AIConfidence: d.confidence };
    db.SalesOrders.push(order);
    d.items.forEach((i, n) => {
      db.SalesOrderItems.push({ parent_SalesOrder: SalesOrder, ItemNo: (n + 1) * 10, product_Product: i.product, Quantity: i.quantity, NetPrice: i.unitPrice, Amount: i.amount });
      const p = db.Products.find(x => x.Product === i.product); p.Stock = Math.max(0, p.Stock - i.quantity);
    });
    if (log) Object.assign(log, { Result: "Created", SalesOrder, Message: "Sales order created after human review" });
    return order;
  },
  async salesInsights() { return { value: await ai.insights(rules.kpis(db.SalesOrders.map(withItems), db.Customers, db.Products)) }; },
  async syncFromS4() {
    try { const rows = await s4.readSalesOrders(30); return { value: `${rows.length} sales orders read from SAP S/4HANA (demo server does not store them).` }; }
    catch (e) { throw new HttpError(502, "S/4HANA not reachable: " + e.message); }
  }
};

function json(res, status, body) { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  console.log("[demo]", req.method, url.pathname);
  try {
    if (url.pathname.startsWith(BASE + "/")) {
      const name = url.pathname.slice(BASE.length + 1);
      if (req.method === "POST" && actions[name]) {
        let raw = ""; for await (const c of req) raw += c;
        return json(res, 200, await actions[name](raw ? JSON.parse(raw) : {}));
      }
      if (req.method === "GET" && db[name]) {
        let rows = name === "SalesOrders" && url.searchParams.get("$expand") === "items" ? db.SalesOrders.map(withItems) : db[name];
        return json(res, 200, { value: rows });
      }
      return json(res, 404, { error: { message: "Unknown resource " + name } });
    }
    if (url.pathname === "/") { res.writeHead(302, { Location: "/smartorder/index.html" }); return res.end(); }
    const file = path.normalize(path.join(ROOT, "app", url.pathname));
    if (!file.startsWith(path.join(ROOT, "app")) || !fs.existsSync(file)) return json(res, 404, { error: { message: "Not found" } });
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    json(res, e.status || 500, { error: { message: e.message } });
  }
}).listen(process.env.PORT || 4004, () => console.log(`SmartOrder demo on http://localhost:${process.env.PORT || 4004}/smartorder/index.html`));
