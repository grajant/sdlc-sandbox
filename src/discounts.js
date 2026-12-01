// A discount is { type: "percent", value } or { type: "fixed", valueCents }.
// Discounts never take a total below zero.

export function applyDiscount(totalCents, discount) {
  if (!discount) return totalCents;
  if (discount.type === "percent") {
    if (discount.value < 0 || discount.value > 100) throw new RangeError("percent discount must be between 0 and 100");
    return Math.max(0, Math.round(totalCents * (1 - discount.value / 100)));
  }
  if (discount.type === "fixed") return Math.max(0, totalCents - discount.valueCents);
  throw new TypeError(`unknown discount type ${discount.type}`);
}
