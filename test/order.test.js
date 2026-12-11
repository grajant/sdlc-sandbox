import assert from "node:assert/strict";
import test from "node:test";
import { orderTotal } from "../src/order.js";

const lines = [{ sku: "A", unitPriceCents: 1000, quantity: 2 }, { sku: "B", unitPriceCents: 550, quantity: 1 }];

test("orderTotal applies the discount before tax", () => {
  assert.deepEqual(orderTotal(lines, { discount: { type: "fixed", valueCents: 550 } }), { subtotalCents: 2550, discountedCents: 2000, taxCents: 160, totalCents: 2160 });
});

test("orderTotal taxes the rounded percent-discounted cents", () => {
  assert.deepEqual(orderTotal([{ sku: "A", unitPriceCents: 333, quantity: 1 }], { discount: { type: "percent", value: 15 } }), {
    subtotalCents: 333,
    discountedCents: 283,
    taxCents: 23,
    totalCents: 306,
  });
});
