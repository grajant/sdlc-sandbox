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

// Merge lines that share a SKU. Returns new line objects, preserving the
// first-seen SKU order. Input lines are not mutated.
export function mergeLines(lines) {
  const merged = [];
  const bySku = new Map();
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError(`invalid quantity for ${line.sku}`);
    }
    const existing = bySku.get(line.sku);
    if (existing === undefined) {
      if (line.quantity > MAX_LINE_QUANTITY) {
        throw new RangeError(`quantity above ${MAX_LINE_QUANTITY} for ${line.sku}`);
      }
      const copy = { sku: line.sku, unitPriceCents: line.unitPriceCents, quantity: line.quantity };
      bySku.set(line.sku, copy);
      merged.push(copy);
      continue;
    }
    if (line.unitPriceCents !== existing.unitPriceCents) {
      throw new RangeError(`conflicting unit price for ${line.sku}`);
    }
    const quantity = existing.quantity + line.quantity;
    if (quantity > MAX_LINE_QUANTITY) {
      throw new RangeError(`quantity above ${MAX_LINE_QUANTITY} for ${line.sku}`);
    }
    existing.quantity = quantity;
  }
  return merged;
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
