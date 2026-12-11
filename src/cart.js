// A cart line is { sku, unitPriceCents, quantity }.

export function lineTotal(line) {
  if (!Number.isInteger(line.quantity) || line.quantity < 1) throw new RangeError(`invalid quantity for ${line.sku}`);
  if (!Number.isInteger(line.unitPriceCents) || line.unitPriceCents < 0) throw new RangeError(`invalid unit price for ${line.sku}`);
  return line.unitPriceCents * line.quantity;
}

export function subtotal(lines) {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
