import assert from "node:assert/strict";
import test from "node:test";
import { applyDiscount, discountForCode } from "../src/discounts.js";
import { toCents } from "../src/money.js";

test("discounts never go below zero", () => {
  assert.equal(applyDiscount(1000, { type: "percent", value: 10 }), 900);
  assert.equal(applyDiscount(1000, { type: "fixed", valueCents: 1500 }), 0);
  assert.throws(() => applyDiscount(1000, { type: "percent", value: 120 }), RangeError);
});

test("a percent discount rounds half-cent ties with the toCents tie-break", () => {
  assert.equal(applyDiscount(333, { type: "percent", value: 15 }), 283);
  assert.equal(applyDiscount(150, { type: "percent", value: 1 }), 149);
  assert.equal(applyDiscount(50, { type: "percent", value: 1 }), 50);
  // 150 cents less 1% is exactly 148.5 cents; toCents reads the same exact tie.
  assert.equal(toCents(1.485), 149);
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

test("discountForCode resolves SAVE10 to a percent discount rounded down", () => {
  assert.deepEqual(discountForCode("SAVE10"), { type: "percent", value: 10, rounding: "down" });
  assert.equal(applyDiscount(2550, discountForCode("SAVE10")), 2295);
  assert.equal(applyDiscount(999, discountForCode("SAVE10")), 900);
  assert.equal(applyDiscount(1001, discountForCode("SAVE10")), 901);
  assert.equal(applyDiscount(5, discountForCode("SAVE10")), 5);
});

test("discountForCode resolves FLAT500 to a fixed 500-cent discount that floors at zero", () => {
  assert.deepEqual(discountForCode("FLAT500"), { type: "fixed", valueCents: 500 });
  assert.equal(applyDiscount(2550, discountForCode("FLAT500")), 2050);
  assert.equal(applyDiscount(300, discountForCode("FLAT500")), 0);
});

test("discountForCode rejects any other code", () => {
  for (const code of ["BOGUS", "save10", "FLAT100", "", null, undefined, 10]) {
    assert.throws(() => discountForCode(code), RangeError);
  }
});
