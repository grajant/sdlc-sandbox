import assert from "node:assert/strict";
import test from "node:test";
import { MAX_LINE_QUANTITY, itemCount, lineTotal, mergeLines, subtotal } from "../src/cart.js";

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

test("the inclusive quantity cap is the recommended 2627099", () => {
  assert.equal(MAX_LINE_QUANTITY, 2627099);
});

test("lineTotal accepts a quantity at the cap and returns the exact product", () => {
  for (const unitPriceCents of [0, 1, 1000, 9999999, 10000000]) {
    assert.equal(lineTotal({ sku: "ATCAP", unitPriceCents, quantity: MAX_LINE_QUANTITY }), unitPriceCents * MAX_LINE_QUANTITY);
  }
});

test("subtotal sums accepted lines at the quantity cap", () => {
  const capped = [
    { sku: "A", unitPriceCents: 1000000, quantity: MAX_LINE_QUANTITY },
    { sku: "B", unitPriceCents: 2000000, quantity: MAX_LINE_QUANTITY },
  ];
  assert.equal(subtotal(capped), 3000000 * MAX_LINE_QUANTITY);
});

test("lineTotal rejects a quantity above the cap naming the sku", () => {
  for (const unitPriceCents of [0, 550, 10000000]) {
    assert.throws(
      () => lineTotal({ sku: "OVER", unitPriceCents, quantity: MAX_LINE_QUANTITY + 1 }),
      (error) => {
        assert.ok(error instanceof RangeError);
        assert.match(error.message, /OVER/);
        return true;
      },
    );
  }
});

test("subtotal surfaces the over-cap RangeError instead of a total", () => {
  assert.throws(
    () => subtotal([...lines, { sku: "OVER", unitPriceCents: 1000, quantity: MAX_LINE_QUANTITY + 1 }]),
    (error) => error instanceof RangeError && /OVER/.test(error.message),
  );
});

test("the quantity checks still run before the cap check", () => {
  for (const quantity of [0, -1, 1.5, MAX_LINE_QUANTITY + 0.5, "3", NaN]) {
    assert.throws(
      () => lineTotal({ sku: "PRE", unitPriceCents: 100, quantity }),
      (error) => error instanceof RangeError && /invalid quantity for PRE/.test(error.message),
    );
  }
});

test("mergeLines combines non-contiguous duplicate SKUs in first-seen order without mutating input", () => {
  const input = [
    { sku: "A", unitPriceCents: 1000, quantity: 2 },
    { sku: "B", unitPriceCents: 550, quantity: 1 },
    { sku: "A", unitPriceCents: 1000, quantity: 3 },
  ];
  const snapshot = structuredClone(input);
  assert.deepEqual(mergeLines(input), [
    { sku: "A", unitPriceCents: 1000, quantity: 5 },
    { sku: "B", unitPriceCents: 550, quantity: 1 },
  ]);
  assert.deepEqual(input, snapshot);
  assert.equal(lineTotal({ sku: "A", unitPriceCents: 1000, quantity: 2 }), 2000);
});

test("mergeLines returns a new line for a single accepted input line", () => {
  const input = [{ sku: "SOLO", unitPriceCents: 0, quantity: 1 }];
  const result = mergeLines(input);
  assert.deepEqual(result, [{ sku: "SOLO", unitPriceCents: 0, quantity: 1 }]);
  assert.notEqual(result, input);
  assert.notEqual(result[0], input[0]);
});

test("mergeLines rejects a SKU whose unit prices disagree naming the SKU", () => {
  assert.throws(
    () => mergeLines([
      { sku: "A", unitPriceCents: 1000, quantity: 1 },
      { sku: "B", unitPriceCents: 550, quantity: 1 },
      { sku: "A", unitPriceCents: 1001, quantity: 2 },
    ]),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.match(error.message, /A/);
      return true;
    },
  );
});

test("mergeLines accepts a summed quantity at the cap and rejects one above it like lineTotal", () => {
  assert.deepEqual(
    mergeLines([
      { sku: "CAP", unitPriceCents: 100, quantity: MAX_LINE_QUANTITY - 1 },
      { sku: "CAP", unitPriceCents: 100, quantity: 1 },
    ]),
    [{ sku: "CAP", unitPriceCents: 100, quantity: MAX_LINE_QUANTITY }],
  );
  const overLine = { sku: "CAP", unitPriceCents: 100, quantity: MAX_LINE_QUANTITY + 1 };
  let lineTotalMessage;
  try {
    lineTotal(overLine);
  } catch (error) {
    lineTotalMessage = error.message;
  }
  assert.throws(
    () => mergeLines([
      { sku: "CAP", unitPriceCents: 100, quantity: MAX_LINE_QUANTITY },
      { sku: "CAP", unitPriceCents: 100, quantity: 1 },
    ]),
    (error) => {
      assert.ok(error instanceof RangeError);
      assert.equal(error.message, lineTotalMessage);
      assert.equal(error.message, `quantity above ${MAX_LINE_QUANTITY} for CAP`);
      return true;
    },
  );
});

test("mergeLines rejects invalid quantities per line without adding them to a sibling", () => {
  for (const quantity of [0, -1, 1.5, "2", Number.NaN, undefined]) {
    assert.throws(
      () => mergeLines([
        { sku: "A", unitPriceCents: 1000, quantity: 2 },
        { sku: "A", unitPriceCents: 1000, quantity },
      ]),
      (error) => error instanceof RangeError && error.message === "invalid quantity for A",
    );
  }
  assert.throws(
    () => mergeLines([
      { sku: "A", unitPriceCents: 1000, quantity: 2 },
      { sku: "B", unitPriceCents: 550, quantity: 1 },
      { sku: "A", unitPriceCents: 1000, quantity: 0 },
    ]),
    (error) => error instanceof RangeError && error.message === "invalid quantity for A",
  );
});

test("itemCount returns 0 for an empty cart", () => {
  assert.equal(itemCount([]), 0);
});

test("itemCount sums the quantity of every line", () => {
  assert.equal(
    itemCount([
      { sku: "A", unitPriceCents: 1000, quantity: 2 },
      { sku: "B", unitPriceCents: 550, quantity: 3 },
    ]),
    5,
  );
});

test("itemCount rejects invalid quantities with a RangeError naming the sku", () => {
  for (const quantity of [0, -1, 1.5, MAX_LINE_QUANTITY + 0.5, "3", NaN, undefined]) {
    assert.throws(
      () => itemCount([...lines, { sku: "BADQ", unitPriceCents: 100, quantity }]),
      (error) => error instanceof RangeError && /invalid quantity for BADQ/.test(error.message),
    );
  }
});

test("itemCount rejects a quantity above the cap naming the sku", () => {
  assert.throws(
    () => itemCount([{ sku: "OVER", unitPriceCents: 1000, quantity: MAX_LINE_QUANTITY + 1 }]),
    (error) => error instanceof RangeError && /OVER/.test(error.message),
  );
  assert.equal(itemCount([{ sku: "ATCAP", unitPriceCents: 1000, quantity: MAX_LINE_QUANTITY }]), MAX_LINE_QUANTITY);
});
