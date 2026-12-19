// A discount is { type: "percent", value } or { type: "fixed", valueCents }.
// Discounts never take a total below zero.

import { percentDiscountedCents } from "./money.js";

const DISCOUNT_CODES = new Map([
  ["SAVE10", { type: "percent", value: 10, rounding: "down" }],
  ["FLAT500", { type: "fixed", valueCents: 500 }],
]);

// Resolves a supported discount code to its discount description.
export function discountForCode(code) {
  if (typeof code !== "string" || !DISCOUNT_CODES.has(code)) {
    throw new RangeError(`unknown discount code ${typeof code === "string" ? code : String(code)}`);
  }
  return { ...DISCOUNT_CODES.get(code) };
}

export function applyDiscount(totalCents, discount) {
  if (!discount) return totalCents;
  if (discount.type === "percent") {
    if (discount.value < 0 || discount.value > 100) throw new RangeError("percent discount must be between 0 and 100");
    const rounding = discount.rounding === "down" ? "down" : "half-away-from-zero";
    return Math.max(0, percentDiscountedCents(totalCents, discount.value, { rounding }));
  }
  if (discount.type === "fixed") {
    if (!Number.isInteger(discount.valueCents) || discount.valueCents < 0) {
      throw new RangeError("fixed discount must be a non-negative integer number of cents");
    }
    return Math.max(0, totalCents - discount.valueCents);
  }
  throw new TypeError(`unknown discount type ${discount.type}`);
}
