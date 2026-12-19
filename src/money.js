// Money is handled in integer cents to avoid floating-point rounding.
//
// Half-cent ties follow exact-decimal round-half-up: the canonical decimal text
// of a finite number is read as an exact rational and rounded to the nearest
// cent, with an exact half going to the value farther from zero. Reading the
// decimal text makes the result independent of whether an intermediate binary64
// product lands just below, exactly on, or just above a half-cent boundary, and
// gives toCents and percent discounts a single tie-break.

const DECIMAL_TEXT = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/;
const TEN = 10n;
const HUNDRED = 100n;

// Reads value's canonical decimal text, or null when it has no finite reading.
function readDecimal(value) {
  const match = DECIMAL_TEXT.exec(String(value));
  if (!match) return null;
  const [, sign, whole, fraction = "", exponent = "0"] = match;
  return {
    negative: sign === "-",
    coefficient: BigInt(whole + fraction),
    scale: Number(exponent) - fraction.length,
  };
}

// Rewrites coefficient * 10 ** scale as an exact numerator / denominator pair.
function asFraction({ coefficient, scale }) {
  if (scale >= 0) return { numerator: coefficient * TEN ** BigInt(scale), denominator: 1n };
  return { numerator: coefficient, denominator: TEN ** BigInt(-scale) };
}

// Rounds numerator / denominator to a whole number, an exact half away from zero.
function roundHalfAwayFromZero(negative, numerator, denominator) {
  const magnitude = numerator < 0n ? -numerator : numerator;
  const quotient = magnitude / denominator;
  const remainder = magnitude % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  if (rounded === 0n) return 0;
  return negative ? -Number(rounded) : Number(rounded);
}

export function toCents(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) throw new TypeError("amount must be a finite number");
  const { negative, coefficient, scale } = readDecimal(amount);
  const cents = asFraction({ coefficient, scale: scale + 2 });
  return roundHalfAwayFromZero(negative, cents.numerator, cents.denominator);
}

// Discounted cents for a percent discount on integer cents, rounded with the
// same exact-decimal tie-break as toCents.
// With { rounding: "down" } the discount amount is instead rounded down to
// whole cents before it is subtracted from the total.
export function percentDiscountedCents(totalCents, percent, { rounding = "half-away-from-zero" } = {}) {
  const total = readDecimal(totalCents);
  const rate = readDecimal(percent);
  if (!total || !rate) return Math.round(totalCents * (1 - percent / 100));
  const amount = asFraction(total);
  const share = asFraction(rate);
  if (rounding === "down") {
    const discountNumerator = amount.numerator * share.numerator;
    const discountDenominator = amount.denominator * share.denominator * HUNDRED;
    const discountMagnitude = discountNumerator < 0n ? -discountNumerator : discountNumerator;
    let flooredDiscount = discountMagnitude / discountDenominator;
    const totalMagnitude = amount.numerator < 0n ? -amount.numerator : amount.numerator;
    const wholeTotal = totalMagnitude / amount.denominator;
    if (flooredDiscount > wholeTotal) flooredDiscount = wholeTotal;
    const discounted = wholeTotal - flooredDiscount;
    if (discounted === 0n) return 0;
    return total.negative ? -Number(discounted) : Number(discounted);
  }
  const numerator = amount.numerator * (HUNDRED * share.denominator - share.numerator);
  const denominator = amount.denominator * HUNDRED * share.denominator;
  return roundHalfAwayFromZero(total.negative, numerator, denominator);
}

export function formatCents(cents, currency = "USD") {
  if (!Number.isInteger(cents)) throw new TypeError("cents must be an integer");
  let formatter;
  try {
    formatter = new Intl.NumberFormat("en-US", { style: "currency", currency });
  } catch (error) {
    // Intl rejects codes that are not well-formed three-letter currency codes.
    // Surface that as an error owned by formatCents instead of Intl's raw message.
    if (!(error instanceof RangeError)) throw error;
    throw new RangeError(`formatCents: invalid currency code ${String(currency)}`);
  }
  return formatter.format(cents / 100);
}
