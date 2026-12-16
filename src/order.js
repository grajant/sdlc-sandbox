import { subtotal } from "./cart.js";
import { applyDiscount } from "./discounts.js";

export const TAX_RATE = 0.08;

// Order total: subtotal, then the discount, then tax on the discounted amount.
export function orderTotal(lines, { discount = null, taxRate = TAX_RATE } = {}) {
  const discounted = applyDiscount(subtotal(lines), discount);
  if (typeof taxRate !== "number" || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
    throw new RangeError("invalid taxRate: must be a finite number between 0 and 1");
  }
  const tax = Math.round(discounted * taxRate);
  return { subtotalCents: subtotal(lines), discountedCents: discounted, taxCents: tax, totalCents: discounted + tax };
}
