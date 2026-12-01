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

test("orderTotal applies the discount before tax", () => {
  assert.deepEqual(orderTotal(lines, { discount: { type: "fixed", valueCents: 550 } }), { subtotalCents: 2550, discountedCents: 2000, taxCents: 160, totalCents: 2160 });
});
