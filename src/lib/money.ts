export const CURRENCY = "NPR";

export function formatPaisa(paisa: number | bigint): string {
  const value = Number(paisa) / 100;
  return `NPR ${value.toLocaleString("en-NP", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function paisaToRupees(paisa: number | bigint): number {
  return Number(paisa) / 100;
}

export function rupeesToPaisa(rupees: number | string): number {
  const value = typeof rupees === "string" ? Number(rupees) : rupees;
  if (!Number.isFinite(value)) {
    throw new Error("Invalid money amount");
  }
  return Math.round(value * 100);
}

export type Money = { amountPaisa: number; currency: string; formatted: string };

export function money(paisa: number | bigint, currency = CURRENCY): Money {
  return {
    amountPaisa: Number(paisa),
    currency,
    formatted: formatPaisa(paisa)
  };
}

export type PricedLine = {
  unitPricePaisa: number;
  quantity: number;
  discountPaisa?: number;
};

export type Totals = {
  subtotalPaisa: number;
  discountPaisa: number;
  deliveryFeePaisa: number;
  taxPaisa: number;
  grandTotalPaisa: number;
};

/**
 * Customer-facing prices are tax-inclusive (see SRS 4.8). Tax is therefore
 * already contained in the item prices and taxPaisa stays zero unless a
 * future accountant-approved model changes the pricing policy.
 */
export function calculateTotals(
  lines: PricedLine[],
  options: { deliveryFeePaisa?: number; discountPaisa?: number } = {}
): Totals {
  const subtotalPaisa = lines.reduce(
    (sum, line) => sum + line.unitPricePaisa * line.quantity,
    0
  );
  const requestedDiscount = Math.max(0, Math.round(options.discountPaisa ?? 0));
  const discountPaisa = Math.min(requestedDiscount, subtotalPaisa);
  const deliveryFeePaisa = Math.max(0, Math.round(options.deliveryFeePaisa ?? 0));
  const taxPaisa = 0;
  return {
    subtotalPaisa,
    discountPaisa,
    deliveryFeePaisa,
    taxPaisa,
    grandTotalPaisa: subtotalPaisa - discountPaisa + deliveryFeePaisa + taxPaisa
  };
}

export function calculateCouponDiscount(
  coupon: {
    discountType: string;
    discountValue: bigint | number;
    maxDiscountPaisa: bigint | number | null;
    minimumOrderPaisa: bigint | number;
  },
  subtotalPaisa: number
): number {
  if (subtotalPaisa < Number(coupon.minimumOrderPaisa)) return 0;
  const raw =
    coupon.discountType === "percentage"
      ? Math.floor((subtotalPaisa * Number(coupon.discountValue)) / 100)
      : Number(coupon.discountValue);
  const cap = coupon.maxDiscountPaisa === null ? raw : Number(coupon.maxDiscountPaisa);
  return Math.max(0, Math.min(raw, cap, subtotalPaisa));
}
