// Replenishment rules (pure functions, unit-tested in test/rules.test.js).
"use strict";

// Suggested order quantity: refill up to 2 x reorder point (simple min/max policy).
function suggestedQuantity(m) { return Math.max(0, 2 * m.ReorderPoint - m.StockQty); }

function status(m) {
  if (m.StockQty < m.SafetyStock) return { StockStatus: "Critical", Criticality: 1 };
  if (m.StockQty < m.ReorderPoint) return { StockStatus: "Low", Criticality: 2 };
  return { StockStatus: "OK", Criticality: 3 };
}

// Returns a list of error messages; empty list = request allowed.
function validateRequest(m, { plant, quantity, reason }, plants, openRequests) {
  const errors = [];
  if (!m) return ["Material not found."];
  if (!plants.some(p => p.Plant === plant)) errors.push("Choose a valid plant.");
  if (!Number.isInteger(quantity) || quantity <= 0) errors.push("Quantity must be a positive whole number.");
  else if (quantity > 3 * m.ReorderPoint) errors.push(`Quantity ${quantity} is above the policy maximum (3 x reorder point = ${3 * m.ReorderPoint}).`);
  if (m.StockStatus === "OK" && !String(reason || "").trim()) errors.push("Stock is above the reorder point: a reason is required.");
  if (openRequests.some(r => r.plant_Plant === plant && r.Status === "Requested")) errors.push("There is already an open request for this material and plant.");
  return errors;
}

function fallbackAdvice(m, levels) {
  const s = suggestedQuantity(m);
  const weakest = [...levels].sort((a, b) => a.Quantity / a.DailyUsage - b.Quantity / b.DailyUsage)[0];
  if (m.StockStatus === "OK")
    return `${m.Description} is healthy: ${m.StockQty} ${m.BaseUnit} cover about ${m.CoverageDays} days (lead time ${m.LeadTimeDays} days). No order needed now; check again when stock falls below ${m.ReorderPoint}.`;
  return `${m.Description} is ${m.StockStatus.toUpperCase()}: ${m.StockQty} ${m.BaseUnit} cover only ${m.CoverageDays} days but the supplier ${m.Supplier} needs ${m.LeadTimeDays} days. ` +
    `Order about ${s} ${m.BaseUnit} (value ≈ ${(s * m.UnitPrice).toFixed(0)} EUR)` + (weakest ? ` and send it first to plant ${weakest.plant_Plant}, which runs out soonest.` : ".");
}

module.exports = { suggestedQuantity, status, validateRequest, fallbackAdvice };
