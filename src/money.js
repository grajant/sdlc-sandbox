// Money is handled in integer cents to avoid floating-point rounding.

export function toCents(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) throw new TypeError("amount must be a finite number");
  return Math.round(amount * 100);
}

export function formatCents(cents, currency = "USD") {
  if (!Number.isInteger(cents)) throw new TypeError("cents must be an integer");
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
