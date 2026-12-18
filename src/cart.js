// A cart line is { sku, unitPriceCents, quantity }.

// Largest accepted line quantity. Beyond this cap, default-tax rounding can
// drift a cent from the exact 8% result, so larger quantities are rejected.
export const MAX_LINE_QUANTITY = 2627099;

export function lineTotal(line) {
  if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`invalid quantity for ${line.sku}`);
  if (!Number.isInteger(line.unitPriceCents) || line.unitPriceCents < 0) throw new RangeError(`invalid unit price for ${line.sku}`);
  if (line.quantity > MAX_LINE_QUANTITY) throw new RangeError(`quantity above ${MAX_LINE_QUANTITY} for ${line.sku}`);
  return line.unitPriceCents * line.quantity;
}

export function subtotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

// Total number of items in a cart: the sum of every line's quantity.
export function itemCount(lines) {
  return lines.reduce((count, line) => {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`invalid quantity for ${line.sku}`);
    if (line.quantity > MAX_LINE_QUANTITY) throw new RangeError(`quantity above ${MAX_LINE_QUANTITY} for ${line.sku}`);
    return count + line.quantity;
  }, 0);
}
