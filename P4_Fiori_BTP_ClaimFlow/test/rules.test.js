// Unit tests for the expense policy (plain Node, no npm needed): node test/rules.test.js
const assert = require("node:assert");
const { validateClaim, canSubmit } = require("../srv/rules");
const today = "2026-11-08";
const ok = { title: "Customer workshop Vienna", costCenter: "cc-1010", items: [{ category: "Travel", expenseDate: "2026-11-01", description: "Train", amount: "120.5" }, { category: "Meals", expenseDate: "2026-11-02", description: "Lunch", amount: 30 }] };
const t = (n, f) => { f(); console.log("PASS", n); };
t("R01 valid claim, server total and normalised cost center", () => { const r = validateClaim(ok, today); assert.deepEqual(r.errors, []); assert.equal(r.data.total, 150.5); assert.equal(r.data.costCenter, "CC-1010"); });
t("R02 short title / bad cost center rejected", () => assert.equal(validateClaim({ ...ok, title: "abc", costCenter: "1010" }, today).errors.length, 2));
t("R03 negative, zero and too large amounts rejected", () => { for (const a of [-5, 0, 6000]) assert.ok(validateClaim({ ...ok, items: [{ ...ok.items[0], amount: a }] }, today).errors.length); });
t("R04 meals above 60 EUR rejected", () => assert.ok(validateClaim({ ...ok, items: [{ ...ok.items[1], amount: 75 }] }, today).errors.some(e => /meals/.test(e))));
t("R05 future and older than 90 days rejected", () => { assert.ok(validateClaim({ ...ok, items: [{ ...ok.items[0], expenseDate: "2026-12-01" }] }, today).errors.length); assert.ok(validateClaim({ ...ok, items: [{ ...ok.items[0], expenseDate: "2026-07-01" }] }, today).errors.length); });
t("R06 blank description rejected", () => assert.ok(validateClaim({ ...ok, items: [{ ...ok.items[0], description: "  " }] }, today).errors.length));
t("R07 submit needs items", () => assert.ok(canSubmit({ items: [], total: 0 }).length));
t("R08 above 1000 EUR needs justification", () => { assert.ok(canSubmit({ items: [1], total: 1200, justification: "" }).length); assert.equal(canSubmit({ items: [1], total: 1200, justification: "Needed for project X" }).length, 0); });
console.log("All rule tests passed");
