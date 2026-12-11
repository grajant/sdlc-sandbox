import assert from "node:assert/strict";
import test from "node:test";
import { lineTotal, subtotal } from "../src/cart.js";

const lines = [{ sku: "A", unitPriceCents: 1000, quantity: 2 }, { sku: "B", unitPriceCents: 550, quantity: 1 }];

test("subtotal sums line totals and rejects invalid quantities", () => {
  assert.equal(subtotal(lines), 2550);
  assert.throws(() => subtotal([{ sku: "C", unitPriceCents: 100, quantity: 0 }]), RangeError);
});

test("lineTotal multiplies a valid unit price by quantity", () => {
  assert.equal(lineTotal({ sku: "A", unitPriceCents: 1000, quantity: 2 }), 2000);
  assert.equal(subtotal(lines), 2550);
});

test("a zero unit price is accepted as a free item", () => {
  assert.equal(lineTotal({ sku: "FREE", unitPriceCents: 0, quantity: 1 }), 0);
  assert.equal(subtotal([{ sku: "FREE", unitPriceCents: 0, quantity: 3 }]), 0);
});

test("a negative unit price is rejected naming the sku", () => {
  assert.throws(() => lineTotal({ sku: "NEG", unitPriceCents: -100, quantity: 1 }), (error) => {
    assert.ok(error instanceof RangeError);
    assert.match(error.message, /NEG/);
    return true;
  });
  assert.throws(
    () => subtotal([{ sku: "NEG", unitPriceCents: -100, quantity: 1 }]),
    (error) => error instanceof RangeError && /NEG/.test(error.message),
  );
});

test("a fractional unit price is rejected naming the sku", () => {
  assert.throws(() => lineTotal({ sku: "FRAC", unitPriceCents: 10.5, quantity: 1 }), (error) => {
    assert.ok(error instanceof RangeError);
    assert.match(error.message, /FRAC/);
    return true;
  });
  assert.throws(
    () => subtotal([{ sku: "FRAC", unitPriceCents: 10.5, quantity: 2 }]),
    (error) => error instanceof RangeError && /FRAC/.test(error.message),
  );
});

test("a non-number unit price is rejected naming the sku", () => {
  for (const unitPriceCents of ["100", NaN, Infinity, -Infinity, undefined, null]) {
    assert.throws(() => lineTotal({ sku: "BAD", unitPriceCents, quantity: 1 }), (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /BAD/);
      return true;
    });
  }
});

test("an invalid quantity still throws the existing quantity error", () => {
  assert.throws(() => lineTotal({ sku: "C", unitPriceCents: 100, quantity: 0 }), (error) => {
    assert.ok(error instanceof RangeError);
    assert.match(error.message, /invalid quantity for C/);
    return true;
  });
  assert.throws(
    () => subtotal([{ sku: "C", unitPriceCents: 100, quantity: 1.5 }]),
    (error) => error instanceof RangeError && /invalid quantity for C/.test(error.message),
  );
});
