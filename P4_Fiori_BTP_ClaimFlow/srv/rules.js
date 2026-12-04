// Expense policy rules (pure functions – shared by the CAP handlers and unit tests).
"use strict";
const CATEGORIES = ["Travel", "Hotel", "Meals", "Equipment", "Training", "Other"];
const MAX_ITEM = 5000, MEALS_LIMIT = 60, MAX_AGE_DAYS = 90, JUSTIFY_ABOVE = 1000;

const text = v => (typeof v === "string" ? v.trim() : "");
const round2 = v => Math.round(Number(v) * 100) / 100;

function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

// Validates header + items of a draft. Returns { errors, data } with normalised values and server total.
function validateClaim(input, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  const data = { title: text(input.title), costCenter: text(input.costCenter).toUpperCase(), justification: text(input.justification) };
  if (data.title.length < 5 || data.title.length > 100) errors.push("Title must contain 5 to 100 characters.");
  if (!/^CC-\d{4}$/.test(data.costCenter)) errors.push("Cost center must look like CC-1234.");
  if (data.justification.length > 500) errors.push("Justification must be at most 500 characters.");
  const items = Array.isArray(input.items) ? input.items : [];
  if (items.length > 30) errors.push("A claim can have at most 30 items.");
  data.items = items.map((it, i) => {
    const n = `Item ${i + 1}: `;
    const out = { category: text(it.category), expenseDate: text(it.expenseDate), description: text(it.description), amount: round2(it.amount) };
    if (it.ID) out.ID = it.ID;
    if (!CATEGORIES.includes(out.category)) errors.push(n + "choose a valid category.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(out.expenseDate) || isNaN(Date.parse(out.expenseDate))) errors.push(n + "enter a valid date.");
    else {
      const age = daysBetween(out.expenseDate, today);
      if (age < 0) errors.push(n + "the expense date cannot be in the future.");
      else if (age > MAX_AGE_DAYS) errors.push(n + `expenses older than ${MAX_AGE_DAYS} days cannot be claimed.`);
    }
    if (out.description.length < 3) errors.push(n + "description is required (min. 3 characters).");
    if (!(out.amount > 0)) errors.push(n + "amount must be positive.");
    else if (out.amount > MAX_ITEM) errors.push(n + `amount above ${MAX_ITEM} EUR needs a purchase order, not a claim.`);
    if (out.category === "Meals" && out.amount > MEALS_LIMIT) errors.push(n + `meals are limited to ${MEALS_LIMIT} EUR per receipt.`);
    return out;
  });
  data.total = round2(data.items.reduce((a, i) => a + (i.amount > 0 ? i.amount : 0), 0));
  return { errors, data };
}

// Extra checks for submission.
function canSubmit(claim) {
  const errors = [];
  if (!claim.items || claim.items.length === 0) errors.push("Add at least one item before submitting.");
  if (Number(claim.total) > JUSTIFY_ABOVE && text(claim.justification).length < 10)
    errors.push(`Claims above ${JUSTIFY_ABOVE} EUR need a justification of at least 10 characters.`);
  return errors;
}

module.exports = { validateClaim, canSubmit, CATEGORIES, JUSTIFY_ABOVE, MEALS_LIMIT };
