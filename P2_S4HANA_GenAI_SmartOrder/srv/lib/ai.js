// Generative AI layer (no CAP dependency, unit-testable with plain Node).
// - extractOrder(): LLM turns a free-text e-mail into structured order JSON.
// - insights():     LLM writes a short management summary of the sales KPIs.
// Provider: any OpenAI-compatible chat API (default Groq / llama-3.3-70b-versatile).
// Without an API key a transparent rule-based fallback is used so the process never stops.
"use strict";

const LLM_URL = process.env.LLM_URL || "https://api.groq.com/openai/v1/chat/completions";
const LLM_MODEL = process.env.LLM_MODEL || "llama-3.3-70b-versatile";
const key = () => process.env.GROQ_API_KEY || process.env.LLM_API_KEY;

async function chat(messages, json) {
  const res = await fetch(LLM_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key()}` },
    body: JSON.stringify({ model: LLM_MODEL, messages, temperature: 0, ...(json ? { response_format: { type: "json_object" } } : {}) })
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  return (await res.json()).choices[0].message.content;
}

const EXTRACTION_PROMPT = (customers, products) => `You convert customer purchase e-mails into SAP S/4HANA sales order data.
Return ONLY JSON: {"customerID": string|null, "requestedDate": "YYYY-MM-DD"|null,
"items": [{"product": string, "quantity": integer}], "confidence": integer 0-100, "notes": string}.
Use only these customers (ID: name): ${customers.map(c => `${c.CustomerID}: ${c.Name}`).join("; ")}.
Use only these products (ID: description): ${products.map(p => `${p.Product}: ${p.Description}`).join("; ")}.
If something is unclear, lower the confidence and explain it in notes. Never invent products. Today is ${new Date().toISOString().slice(0, 10)}.`;

async function extractOrder(text, customers, products) {
  if (key()) {
    try {
      const raw = await chat([{ role: "system", content: EXTRACTION_PROMPT(customers, products) }, { role: "user", content: text }], true);
      const parsed = JSON.parse(raw);
      return { ...parsed, mode: `GenAI (${LLM_MODEL})` };
    } catch (e) {
      const fb = ruleBasedExtract(text, customers, products);
      return { ...fb, mode: `Fallback parser (LLM failed: ${e.message})` };
    }
  }
  return { ...ruleBasedExtract(text, customers, products), mode: "Fallback parser (no API key)" };
}

// Transparent fallback: keyword matching on master data.
function ruleBasedExtract(text, customers, products) {
  const t = " " + text.toLowerCase().replace(/\s+/g, " ") + " ";
  const words = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(" ").filter(w => w.length > 3);
  let best = null, bestScore = 0;
  for (const c of customers) {
    const score = (t.includes(c.CustomerID) ? 5 : 0) + words(c.Name).filter(w => !["gmbh", "spa", "ltd", "sas"].includes(w) && t.includes(w)).length;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  const items = [];
  for (const p of products) {
    const descWords = words(p.Description);
    const id = p.Product.toLowerCase();
    const full = p.Description.toLowerCase();
    const idx = t.indexOf(full) >= 0 ? t.indexOf(full) : t.indexOf(id) >= 0 ? t.indexOf(id) : (() => {
      const hits = descWords.filter(w => t.includes(w));
      if (hits.length < Math.min(2, descWords.length)) return -1;
      // anchor on the most specific (longest) matching word, not on a generic one like "bike"
      const anchor = hits.sort((a, b) => b.length - a.length)[0];
      return Math.max(0, t.indexOf(anchor) - (full.indexOf(anchor) >= 0 ? full.indexOf(anchor) : 0));
    })();
    if (idx < 0) continue;
    const before = t.slice(Math.max(0, idx - 40), idx);
    const nums = before.match(/(\d+)\s*(x|pcs|pieces|units|stück|of|×)?\s*[a-z\- ]*$/);
    const qty = nums ? parseInt(nums[1], 10) : 1;
    items.push({ product: p.Product, quantity: qty });
  }
  let requestedDate = null;
  const iso = text.match(/(20\d\d-\d\d-\d\d)/), de = text.match(/(\d{1,2})\.(\d{1,2})\.(20\d\d)/);
  if (iso) requestedDate = iso[1];
  else if (de) requestedDate = `${de[3]}-${de[2].padStart(2, "0")}-${de[1].padStart(2, "0")}`;
  const confidence = Math.min(95, (best ? 40 : 0) + (items.length ? 40 : 0) + (requestedDate ? 15 : 0));
  return { customerID: best ? best.CustomerID : null, requestedDate, items, confidence, notes: "Extracted by keyword rules" };
}

async function insights(kpis) {
  const facts = JSON.stringify(kpis);
  if (key()) {
    try {
      return await chat([
        { role: "system", content: "You are a sales controller. Write 4 short bullet points (max 20 words each) with insights and one recommended action, based only on the JSON facts. Plain text, start bullets with '- '." },
        { role: "user", content: facts }
      ], false);
    } catch (_) { /* fall back below */ }
  }
  const top = kpis.topCustomers[0], prod = kpis.topProducts[0];
  return [
    `- Net revenue is ${kpis.revenue.toLocaleString("de-DE")} EUR from ${kpis.orders} sales orders (average ${Math.round(kpis.revenue / kpis.orders)} EUR).`,
    `- ${top.name} is the largest customer with ${top.value.toLocaleString("de-DE")} EUR (${Math.round(top.value / kpis.revenue * 100)}% of revenue).`,
    `- ${prod.name} generates the most revenue; ${kpis.lowStock.length} product(s) have stock below 40 units.`,
    `- ${kpis.aiShare}% of recent orders were captured by the AI e-mail intake. Action: replenish ${kpis.lowStock.join(", ") || "no products"} first.`
  ].join("\n");
}

module.exports = { extractOrder, ruleBasedExtract, insights, EXTRACTION_PROMPT };
