import assert from "node:assert/strict";
import test from "node:test";
import { subtotal } from "../src/cart.js";

const lines = [{ sku: "A", unitPriceCents: 1000, quantity: 2 }, { sku: "B", unitPriceCents: 550, quantity: 1 }];

test("subtotal sums line totals and rejects invalid quantities", () => {
  assert.equal(subtotal(lines), 2550);
  assert.throws(() => subtotal([{ sku: "C", unitPriceCents: 100, quantity: 0 }]), RangeError);
});
