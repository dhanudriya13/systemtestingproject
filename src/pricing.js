// Money math: coupons, BOGO, tax, loyalty, final totals.
// All amounts are INTEGER CENTS. Rounding happens through roundDiv, which
// does half-up rounding with exact integer arithmetic (no float surprises).
//
// Testing surface:
// - rounding boundaries (the .5 case in every table)
// - coupon conditions: expiry date (inclusive!), min spend, cap at subtotal
// - buy-N-get-M across qty boundaries (groups - 1, groups, groups + 1)
// - loyalty: earn floors down, redeem 100 pts = $1.00

import { CouponError } from "./errors.js";

export const DEFAULT_TAX_BPS = 825; // basis points: 8.25%
export const POINTS_PER_DOLLAR = 10; // earn 10 points per $1 spent
export const REDEEM_POINTS_PER_DOLLAR = 100; // redeem 100 points for $1.00

/**
 * Integer division rounded HALF UP (away from zero on .5).
 * Uses only integer arithmetic + one exact float division, safe for
 * money-sized numbers (< 2^53). roundDiv(5, 2) === 3, roundDiv(-5, 2) === -3.
 */
export function roundDiv(n, d) {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) {
    throw new TypeError(`roundDiv needs integers, d != 0; got ${n}, ${d}`);
  }
  const sign = Math.sign(n * d) || 1;
  const a = Math.abs(n);
  const b = Math.abs(d);
  return sign * Math.floor(a / b + 0.5);
  // exact alternative: Math.floor((2 * a + b) / (2 * b)) — try both in tests!
}

// ------------------------------------------------------------------ coupons
export const COUPONS = new Map([
  ["WELCOME10", { code: "WELCOME10", kind: "percent", value: 10, minSubtotalCents: 0, validUntil: null }],
  ["SAVE5", { code: "SAVE5", kind: "fixed", value: 500, minSubtotalCents: 2500, validUntil: null }],
  ["HALFOFF", { code: "HALFOFF", kind: "percent", value: 50, minSubtotalCents: 0, validUntil: null }],
  ["SUMMER", { code: "SUMMER", kind: "fixed", value: 300, minSubtotalCents: 0, validUntil: "2026-08-31" }],
  ["EXPIRED1", { code: "EXPIRED1", kind: "percent", value: 20, minSubtotalCents: 0, validUntil: "2025-01-01" }],
]);

/**
 * Discount in cents (never negative, never more than the subtotal).
 * `today` is an ISO date string "YYYY-MM-DD"; expiry is INCLUSIVE.
 */
export function applyCoupon(cart, code, today) {
  const coupon = COUPONS.get(code);
  if (!coupon) {
    throw new CouponError(`unknown coupon: ${JSON.stringify(code)}`);
  }
  const subtotal = cart.subtotalCents;
  if (coupon.validUntil !== null && today > coupon.validUntil) {
    throw new CouponError(`coupon ${code} expired ${coupon.validUntil}`);
  }
  if (subtotal < coupon.minSubtotalCents) {
    throw new CouponError(`${code} requires subtotal >= ${coupon.minSubtotalCents} cents`);
  }
  let discount;
  if (coupon.kind === "percent") {
    discount = roundDiv(subtotal * coupon.value, 100);
  } else if (coupon.kind === "fixed") {
    discount = coupon.value;
  } else {
    throw new CouponError(`unsupported coupon kind ${coupon.kind}`);
  }
  return Math.min(discount, subtotal); // discount can never exceed subtotal
}

// --------------------------------------------------------------------- BOGO
/** Buy `buy`, get `get` free: every group of (buy + get) units has `get` free.
 *  Default 2+1: qty 0-2 -> 0 free, 3-5 -> one free, 6-8 -> two... */
export function bogoDiscount(unitCents, qty, buy = 2, get = 1) {
  if (!Number.isInteger(qty) || qty < 0) {
    throw new RangeError("qty cannot be negative");
  }
  if (!Number.isInteger(buy) || buy <= 0 || !Number.isInteger(get) || get < 0) {
    throw new RangeError("buy must be >= 1, get must be >= 0");
  }
  const freeUnits = Math.floor(qty / (buy + get)) * get;
  return unitCents * freeUnits;
}

// ---------------------------------------------------------------------- tax
/** Tax applies only to non tax-exempt lines. rateBps: basis points (825 = 8.25%). */
export function computeTax(cart, rateBps = DEFAULT_TAX_BPS) {
  let taxable = 0;
  for (const line of cart.lines) {
    if (!line.product.taxExempt) taxable += line.lineTotalCents;
  }
  return roundDiv(taxable * rateBps, 10000);
}

// ------------------------------------------------------------------ loyalty
/** 10 points per dollar, rounded DOWN (floor). Input: total in cents. */
export function pointsEarned(totalCents) {
  if (!Number.isInteger(totalCents) || totalCents < 0) {
    throw new RangeError("total cannot be negative");
  }
  return Math.floor((totalCents * POINTS_PER_DOLLAR) / 100);
}

/** Cash value of loyalty points, in cents (100 points = $1.00 = 100 cents). */
export function redeem(points) {
  if (!Number.isInteger(points) || points < 0) {
    throw new RangeError("points cannot be negative");
  }
  return roundDiv(points * 100, REDEEM_POINTS_PER_DOLLAR);
}

// ------------------------------------------------------------------- totals
/**
 * Full checkout math. Coupons stack; total never goes below zero.
 * Returns { subtotal, discount, taxable, tax, total } — all integer cents.
 */
export function calculateTotals(cart, {
  coupons = [],
  today = new Date().toISOString().slice(0, 10),
  taxBps = DEFAULT_TAX_BPS,
  loyaltyPoints = 0,
} = {}) {
  const subtotal = cart.subtotalCents;

  let discount = 0;
  for (const code of coupons) {
    discount += applyCoupon(cart, code, today);
  }
  if (loyaltyPoints > 0) discount += redeem(loyaltyPoints);
  discount = Math.min(discount, subtotal);

  // Prorate the discount across lines so tax-exempt lines don't get taxed
  // on money the customer never paid.
  let taxable = 0;
  if (subtotal > 0) {
    for (const line of cart.lines) {
      if (line.product.taxExempt) continue;
      taxable += line.lineTotalCents - roundDiv(discount * line.lineTotalCents, subtotal);
    }
  }

  const tax = roundDiv(taxable * taxBps, 10000);
  return { subtotal, discount, taxable, tax, total: subtotal - discount + tax };
}
