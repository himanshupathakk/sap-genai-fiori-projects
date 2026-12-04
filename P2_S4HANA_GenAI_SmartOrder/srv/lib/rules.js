// Business rules for a sales order draft. Pure functions: used by the CAP service AND the demo server.
// The backend always re-checks the draft, so a manipulated browser request cannot bypass the rules.
"use strict";

const MAX_QTY = 500;

function enrichDraft(extracted, customers, products, openAmountByCustomer = {}) {
  const errors = [], warnings = [];
  const customer = customers.find(c => c.CustomerID === extracted.customerID);
  if (!customer) errors.push("Customer could not be identified. Select a valid S/4HANA customer.");
  const items = (Array.isArray(extracted.items) ? extracted.items : []).map(i => {
    const p = products.find(x => x.Product === i.product);
    const quantity = Number.parseInt(i.quantity, 10);
    if (!p) { errors.push(`Unknown product ${i.product}.`); return { product: i.product, description: "?", quantity, unitPrice: 0, amount: 0, stock: 0, status: "Unknown" }; }
    if (!Number.isInteger(quantity) || quantity <= 0) errors.push(`Quantity for ${p.Description} must be a positive whole number.`);
    if (quantity > MAX_QTY) errors.push(`Quantity for ${p.Description} exceeds the maximum of ${MAX_QTY}.`);
    let status = "Available";
    if (quantity > p.Stock) { status = "Backorder"; warnings.push(`${p.Description}: only ${p.Stock} in stock, ${quantity - p.Stock} on backorder.`); }
    const unitPrice = Number(p.Price);
    return { product: p.Product, description: p.Description, quantity, unitPrice, amount: round(unitPrice * (quantity || 0)), stock: p.Stock, status };
  });
  if (items.length === 0) errors.push("No products were recognised in the e-mail.");
  const netAmount = round(items.reduce((a, i) => a + i.amount, 0));
  if (customer) {
    const exposure = (openAmountByCustomer[customer.CustomerID] || 0) + netAmount;
    if (exposure > Number(customer.CreditLimit)) errors.push(`Credit limit exceeded: open orders + this order = ${exposure} EUR > limit ${customer.CreditLimit} EUR.`);
  }
  let requestedDate = extracted.requestedDate || null;
  if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) { warnings.push("Requested date not understood; please set it."); requestedDate = null; }
  if (!requestedDate) warnings.push("No delivery date in the e-mail: default is 14 days from today.");
  const confidence = Math.max(0, Math.min(100, Number(extracted.confidence) || 0));
  if (confidence < 70) warnings.push(`Low AI confidence (${confidence}%): check every field before creating the order.`);
  return { customerID: customer ? customer.CustomerID : extracted.customerID, customerName: customer ? customer.Name : null, requestedDate, items, netAmount, confidence, warnings, errors };
}

function round(v) { return Math.round(v * 100) / 100; }

function nextSalesOrderNumber(existingNumbers) {
  const max = existingNumbers.reduce((m, n) => Math.max(m, Number(n) || 0), 10000000);
  return String(max + 1);
}

function addDays(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); }

function kpis(orders, customers, products) {
  const revenue = round(orders.reduce((a, o) => a + Number(o.NetAmount), 0));
  const byCust = {}, byProd = {};
  orders.forEach(o => { byCust[o.customer_CustomerID] = (byCust[o.customer_CustomerID] || 0) + Number(o.NetAmount); (o.items || []).forEach(i => byProd[i.product_Product] = (byProd[i.product_Product] || 0) + Number(i.Amount)); });
  const name = id => (customers.find(c => c.CustomerID === id) || {}).Name || id;
  const pname = id => (products.find(p => p.Product === id) || {}).Description || id;
  const recent = orders.filter(o => o.OrderDate >= "2026-09-15");
  return {
    orders: orders.length, revenue,
    topCustomers: Object.entries(byCust).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, v]) => ({ name: name(id), value: round(v) })),
    topProducts: Object.entries(byProd).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, v]) => ({ name: pname(id), value: round(v) })),
    lowStock: products.filter(p => p.Stock < 40).map(p => p.Description),
    aiShare: recent.length ? Math.round(recent.filter(o => o.Source === "AI Email").length / recent.length * 100) : 0
  };
}

module.exports = { enrichDraft, nextSalesOrderNumber, addDays, kpis, MAX_QTY };
