// Plain Node tests for the business rules and the fallback AI parser (no npm needed): node test/rules.test.js
const assert = require("node:assert");
const rules = require("../srv/lib/rules");
const ai = require("../srv/lib/ai");
const customers = [{ CustomerID: "1000101", Name: "Hansa Bikes GmbH", CreditLimit: 60000 }, { CustomerID: "1000103", Name: "Pedal Pro Ltd", CreditLimit: 30000 }];
const products = [{ Product: "BK-1001", Description: "City bike Classic", Price: 420, Stock: 120 }, { Product: "BK-1002", Description: "E-bike Urban 500", Price: 1890, Stock: 35 }];
let n = 0; const t = (name, fn) => { fn(); n++; console.log("PASS", name); };
t("T01 parser finds customer, products and quantities", () => {
  const x = ai.ruleBasedExtract("Hansa Bikes GmbH orders 10 x City bike Classic by 2026-11-28", customers, products);
  assert.equal(x.customerID, "1000101"); assert.deepEqual(x.items, [{ product: "BK-1001", quantity: 10 }]); assert.equal(x.requestedDate, "2026-11-28");
});
t("T02 valid draft has no errors and correct total", () => {
  const d = rules.enrichDraft({ customerID: "1000101", items: [{ product: "BK-1001", quantity: 10 }], confidence: 90, requestedDate: "2026-11-28" }, customers, products);
  assert.deepEqual(d.errors, []); assert.equal(d.netAmount, 4200);
});
t("T03 unknown customer and zero quantity are rejected", () => {
  const d = rules.enrichDraft({ customerID: "999", items: [{ product: "BK-1001", quantity: 0 }] }, customers, products);
  assert.ok(d.errors.some(e => /Customer/.test(e))); assert.ok(d.errors.some(e => /positive/.test(e)));
});
t("T04 stock shortage gives a backorder warning, not an error", () => {
  const d = rules.enrichDraft({ customerID: "1000101", items: [{ product: "BK-1002", quantity: 50 }], confidence: 90 }, customers, products);
  assert.equal(d.items[0].status, "Backorder"); assert.ok(d.warnings.some(w => /backorder/.test(w)));
});
t("T05 credit limit is enforced including open orders", () => {
  const d = rules.enrichDraft({ customerID: "1000103", items: [{ product: "BK-1002", quantity: 10 }], confidence: 90 }, customers, products, { "1000103": 15000 });
  assert.ok(d.errors.some(e => /Credit limit/.test(e)));
});
t("T06 next sales order number is 8 digits and increments", () => {
  assert.equal(rules.nextSalesOrderNumber(["10000001", "10000064"]), "10000065");
});
t("T08 two products with shared words get their own quantities", () => {
  const x = ai.ruleBasedExtract("Pedal Pro Ltd: we need 20 Mountain bike Trail and 10 E-bike Urban 500", customers, [...products, { Product: "BK-1003", Description: "Mountain bike Trail", Price: 960, Stock: 48 }]);
  assert.equal(x.items.find(i => i.product === "BK-1002").quantity, 10); assert.equal(x.items.find(i => i.product === "BK-1003").quantity, 20);
});
t("T07 empty e-mail content yields no items and an error", () => {
  const x = ai.ruleBasedExtract("hey send the usual stuff again", customers, products);
  const d = rules.enrichDraft(x, customers, products);
  assert.ok(d.errors.length >= 1); assert.ok(d.confidence < 70);
});
console.log(`${n} tests passed`);
