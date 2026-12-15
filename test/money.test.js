import assert from "node:assert/strict";
import test from "node:test";
import { formatCents, toCents } from "../src/money.js";

test("toCents rounds to whole cents", () => {
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents(0.1 + 0.2), 30);
  assert.throws(() => toCents(Number.NaN), TypeError);
});

test("toCents rejects non-numbers and non-finite amounts", () => {
  for (const amount of [Infinity, -Infinity, "10", null, undefined, {}]) {
    assert.throws(() => toCents(amount), TypeError);
  }
});

test("toCents rounds half-cent ties away from zero", () => {
  assert.equal(toCents(1.005), 101);
  assert.equal(toCents(2.675), 268);
  assert.equal(toCents(0.005), 1);
  assert.equal(toCents(0.025), 3);
  assert.equal(toCents(-1.005), -101);
});

test("toCents leaves amounts next to a half-cent tie unchanged", () => {
  assert.equal(toCents(1.0049), 100);
  assert.equal(toCents(1.0051), 101);
  assert.equal(toCents(2.6749), 267);
  assert.equal(toCents(2.6751), 268);
});

test("formatCents formats US dollars", () => {
  assert.equal(formatCents(123456), "$1,234.56");
  assert.throws(() => formatCents(1.5), TypeError);
});

test("formatCents rejects currency codes Intl.NumberFormat rejects", () => {
  let error;
  try {
    formatCents(123456, "US");
  } catch (caught) {
    error = caught;
  }
  assert.ok(error instanceof RangeError, "expected a RangeError for an invalid currency code");
  assert.match(error.message, /US/);
  assert.match(error.message, /formatCents/);
});

test("formatCents formats other currencies Intl.NumberFormat accepts", () => {
  const euros = formatCents(123456, "EUR");
  assert.equal(euros, "€1,234.56");
  assert.notEqual(euros, "$1,234.56");
});

test("formatCents accepts lowercase three-letter currency codes", () => {
  assert.equal(formatCents(123456, "eur"), formatCents(123456, "EUR"));
});

test("formatCents keeps three-letter codes Intl accepts outside any catalog", () => {
  const formatted = formatCents(123456, "XYZ");
  assert.ok(formatted.includes("1,234.56"));
  assert.notEqual(formatted, "$1,234.56");
});
