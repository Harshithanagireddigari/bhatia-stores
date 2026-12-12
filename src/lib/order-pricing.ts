export type StoreControls = {
  prepaidEnabled?: boolean;
  codEnabled?: boolean;
  codLimit?: string;
  deliveryFee?: string;
  taxRate?: string;
  taxLabel?: string;
};

export type BillingSettings = {
  deliveryFee: number;
  taxRate: number;
  taxLabel: string;
};

export type OrderPricing = {
  subtotal: number;
  discount: number;
  merchandiseTotal: number;
  deliveryFee: number;
  taxRate: number;
  taxLabel: string;
  tax: number;
  total: number;
};

function asNonNegativeNumber(value: unknown, fallback = 0) {
  const numberValue = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numberValue) && numberValue >= 0 ? numberValue : fallback;
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Converts the admin-managed store settings into safe billing values. */
export function getBillingSettings(value: unknown): BillingSettings {
  const settings = value && typeof value === "object" ? (value as StoreControls) : {};
  const label = typeof settings.taxLabel === "string" ? settings.taxLabel.trim().slice(0, 24) : "GST";

  return {
    deliveryFee: roundMoney(asNonNegativeNumber(settings.deliveryFee)),
    taxRate: Math.min(100, asNonNegativeNumber(settings.taxRate)),
    taxLabel: label || "GST",
  };
}

/**
 * Returns the final amount a customer will be charged. This is shared by the
 * checkout UI and the server so that payment, COD validation, and the order
 * record always use the same calculation.
 */
export function calculateOrderPricing({
  subtotal,
  discount = 0,
  billing,
}: {
  subtotal: number;
  discount?: number;
  billing: BillingSettings;
}): OrderPricing {
  const safeSubtotal = roundMoney(Math.max(0, subtotal));
  const safeDiscount = roundMoney(Math.min(safeSubtotal, Math.max(0, discount)));
  const merchandiseTotal = roundMoney(safeSubtotal - safeDiscount);
  const deliveryFee = roundMoney(billing.deliveryFee);
  const tax = roundMoney((merchandiseTotal + deliveryFee) * (billing.taxRate / 100));

  return {
    subtotal: safeSubtotal,
    discount: safeDiscount,
    merchandiseTotal,
    deliveryFee,
    taxRate: billing.taxRate,
    taxLabel: billing.taxLabel,
    tax,
    total: roundMoney(merchandiseTotal + deliveryFee + tax),
  };
}
