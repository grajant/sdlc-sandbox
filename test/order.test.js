import assert from "node:assert/strict";
import test from "node:test";
import { subtotal } from "../src/cart.js";
import { applyDiscount } from "../src/discounts.js";
import { orderTotal } from "../src/order.js";

const lines = [{ sku: "A", unitPriceCents: 1000, quantity: 2 }, { sku: "B", unitPriceCents: 550, quantity: 1 }];

test("subtotal sums line totals and rejects invalid quantities", () => {
  assert.equal(subtotal(lines), 2550);
  assert.throws(() => subtotal([{ sku: "C", unitPriceCents: 100, quantity: 0 }]), RangeError);
});

test("discounts never go below zero", () => {
  assert.equal(applyDiscount(1000, { type: "percent", value: 10 }), 900);
  assert.equal(applyDiscount(1000, { type: "fixed", valueCents: 1500 }), 0);
  assert.throws(() => applyDiscount(1000, { type: "percent", value: 120 }), RangeError);
});

test("a valid fixed discount subtracts integer cents", () => {
  assert.equal(applyDiscount(1000, { type: "fixed", valueCents: 150 }), 850);
  assert.ok(Number.isInteger(applyDiscount(1000, { type: "fixed", valueCents: 150 })));
});

test("a zero fixed discount is allowed and leaves the total unchanged", () => {
  assert.equal(applyDiscount(1000, { type: "fixed", valueCents: 0 }), 1000);
});

test("a negative fixed discount is rejected", () => {
  assert.throws(() => applyDiscount(1000, { type: "fixed", valueCents: -100 }), RangeError);
});

test("a fixed discount that is not an integer number of cents is rejected", () => {
  for (const valueCents of [10.5, 0.25, -0.5]) {
    assert.throws(() => applyDiscount(1000, { type: "fixed", valueCents }), RangeError);
  }
});

test("a fixed discount that is not a finite integer number is rejected", () => {
  for (const valueCents of [NaN, Infinity, -Infinity, undefined, null, "100"]) {
    assert.throws(() => applyDiscount(1000, { type: "fixed", valueCents }), RangeError);
  }
});

test("a percent discount out of range still throws RangeError", () => {
  assert.throws(() => applyDiscount(1000, { type: "percent", value: 120 }), RangeError);
  assert.throws(() => applyDiscount(1000, { type: "percent", value: -1 }), RangeError);
});

test("a falsy discount passes the total through and an unknown type throws TypeError", () => {
  assert.equal(applyDiscount(1000, null), 1000);
  assert.equal(applyDiscount(1000, undefined), 1000);
  assert.throws(() => applyDiscount(1000, { type: "bogus" }), TypeError);
});

test("orderTotal applies the discount before tax", () => {
  assert.deepEqual(orderTotal(lines, { discount: { type: "fixed", valueCents: 550 } }), { subtotalCents: 2550, discountedCents: 2000, taxCents: 160, totalCents: 2160 });
});
