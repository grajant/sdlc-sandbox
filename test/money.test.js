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
