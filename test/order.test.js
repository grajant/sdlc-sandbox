import assert from "node:assert/strict";
import test from "node:test";
import { TAX_RATE, orderTotal } from "../src/order.js";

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

test("orderTotal rejects an invalid taxRate with RangeError naming taxRate", () => {
  for (const taxRate of [-0.01, -1, Number.NaN, Number.POSITIVE_INFINITY, "0.08", null, 1.01, 2]) {
    assert.throws(
      () => orderTotal(lines, { taxRate }),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /taxRate/);
        return true;
      },
    );
  }
});

test("orderTotal defaults an omitted or undefined taxRate to the exported TAX_RATE", () => {
  const results = [
    orderTotal(lines, { discount: { type: "fixed", valueCents: 550 } }),
    orderTotal(lines, { discount: { type: "fixed", valueCents: 550 }, taxRate: undefined }),
    orderTotal(lines, { discount: { type: "fixed", valueCents: 550 }, taxRate: TAX_RATE }),
  ];
  for (const result of results) {
    assert.deepEqual(result, { subtotalCents: 2550, discountedCents: 2000, taxCents: 160, totalCents: 2160 });
  }
  assert.equal(TAX_RATE, 0.08);
});

test("orderTotal accepts the inclusive boundary rates 0 and 1", () => {
  const zero = orderTotal(lines, { taxRate: 0 });
  assert.deepEqual(zero, { subtotalCents: 2550, discountedCents: 2550, taxCents: 0, totalCents: 2550 });
  assert.equal(zero.totalCents, zero.discountedCents);

  const one = orderTotal(lines, { taxRate: 1 });
  assert.deepEqual(one, { subtotalCents: 2550, discountedCents: 2550, taxCents: 2550, totalCents: 5100 });
  assert.equal(one.taxCents, one.discountedCents);
});

test("orderTotal surfaces cart and discount errors before the taxRate check", () => {
  assert.throws(
    () => orderTotal([{ sku: "BAD", unitPriceCents: -1, quantity: 1 }]),
    (error) => error instanceof RangeError && /BAD/.test(error.message),
  );
  assert.throws(
    () => orderTotal(lines, { discount: { type: "bogus" } }),
    TypeError,
  );
  assert.throws(
    () => orderTotal(lines, { discount: { type: "fixed", valueCents: -1 } }),
    (error) => error instanceof RangeError && /fixed discount/.test(error.message),
  );
});
