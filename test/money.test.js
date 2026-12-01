import assert from "node:assert/strict";
import test from "node:test";
import { formatCents, toCents } from "../src/money.js";

test("toCents rounds to whole cents", () => {
  assert.equal(toCents(19.99), 1999);
  assert.equal(toCents(0.1 + 0.2), 30);
  assert.throws(() => toCents(Number.NaN), TypeError);
});

test("formatCents formats US dollars", () => {
  assert.equal(formatCents(123456), "$1,234.56");
  assert.throws(() => formatCents(1.5), TypeError);
});
