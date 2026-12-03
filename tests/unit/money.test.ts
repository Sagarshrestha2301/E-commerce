import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateCouponDiscount,
  calculateTotals,
  formatPaisa,
  rupeesToPaisa
} from "../../src/lib/money";

test("rupees convert to integer paisa", () => {
  assert.equal(rupeesToPaisa("4500"), 450000);
  assert.equal(rupeesToPaisa(39.99), 3999);
  assert.throws(() => rupeesToPaisa("not-a-number"));
});

test("paisa formats as NPR with two decimals", () => {
  assert.match(formatPaisa(450000), /4,500\.00/);
  assert.match(formatPaisa(0), /0\.00/);
});

test("totals are tax-inclusive and discounts never exceed the subtotal", () => {
  const totals = calculateTotals(
    [
      { unitPricePaisa: 450000, quantity: 2 },
      { unitPricePaisa: 220000, quantity: 1 }
    ],
    { deliveryFeePaisa: 10000, discountPaisa: 2000000 }
  );
  assert.equal(totals.subtotalPaisa, 1120000);
  assert.equal(totals.discountPaisa, 1120000);
  assert.equal(totals.deliveryFeePaisa, 10000);
  assert.equal(totals.taxPaisa, 0);
  assert.equal(totals.grandTotalPaisa, 10000);
});

test("negative discounts and delivery fees are clamped", () => {
  const totals = calculateTotals([{ unitPricePaisa: 10000, quantity: 1 }], {
    deliveryFeePaisa: -500,
    discountPaisa: -100
  });
  assert.equal(totals.discountPaisa, 0);
  assert.equal(totals.deliveryFeePaisa, 0);
  assert.equal(totals.grandTotalPaisa, 10000);
});

test("percentage coupons respect caps and minimum order", () => {
  const coupon = {
    discountType: "percentage",
    discountValue: 10n,
    maxDiscountPaisa: 100000n,
    minimumOrderPaisa: 0n
  };
  assert.equal(calculateCouponDiscount(coupon, 500000), 50000);
  assert.equal(calculateCouponDiscount(coupon, 2000000), 100000);
  assert.equal(calculateCouponDiscount({ ...coupon, minimumOrderPaisa: 600000n }, 500000), 0);
});

test("fixed coupons cannot exceed the subtotal", () => {
  const coupon = {
    discountType: "fixed",
    discountValue: 50000n,
    maxDiscountPaisa: null,
    minimumOrderPaisa: 300000n
  };
  assert.equal(calculateCouponDiscount(coupon, 300000), 50000);
  assert.equal(calculateCouponDiscount(coupon, 20000), 0);
  assert.equal(calculateCouponDiscount({ ...coupon, minimumOrderPaisa: 0n }, 20000), 20000);
});
