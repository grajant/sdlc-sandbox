// A discount is { type: "percent", value } or { type: "fixed", valueCents }.
// Discounts never take a total below zero.

import { percentDiscountedCents } from "./money.js";

export function applyDiscount(totalCents, discount) {
  if (!discount) return totalCents;
  if (discount.type === "percent") {
    if (discount.value < 0 || discount.value > 100) throw new RangeError("percent discount must be between 0 and 100");
    return Math.max(0, percentDiscountedCents(totalCents, discount.value));
  }
  if (discount.type === "fixed") {
    if (!Number.isInteger(discount.valueCents) || discount.valueCents < 0) {
      throw new RangeError("fixed discount must be a non-negative integer number of cents");
    }
    return Math.max(0, totalCents - discount.valueCents);
  }
  throw new TypeError(`unknown discount type ${discount.type}`);
}
