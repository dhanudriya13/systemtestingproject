// Tendering: cash, cards, change, split payments. All amounts INTEGER CENTS.
//
// Testing surface:
// - exact payment vs off-by-one-cent (boundary!)
// - change breakdown into fewest bills/coins (greedy algorithm)
// - split payments leaving a remainder
// - toCents() float precision traps: 0.1 + 0.2, "0.005", "1.10"
// - zero / negative / absurdly large amounts

import { PaymentError } from "./errors.js";

export const CARD_DECLINE_THRESHOLD_CENTS = 1_000_000; // $10,000.00

// denominations in whole cents, largest first
export const DENOMS = [
  ["$20", 2000], ["$10", 1000], ["$5", 500], ["$1", 100],
  ["quarter", 25], ["dime", 10], ["nickel", 5], ["penny", 1],
];

/**
 * Convert a dollar amount (number or string) to integer cents.
 * Throws PaymentError on sub-cent precision.
 *
 * This is the module where float pain lives: toCents(0.1 + 0.2) must still
 * give 30, while toCents("0.005") must refuse. That tolerance-vs-reject
 * line is a gold mine for parametrize tables.
 */
export function toCents(amount) {
  // JS coercion traps: Number("") === 0 and Number(null) === 0, so an
  // unguarded conversion turns "no input" into a $0.00 payment. Reject them.
  if (amount === null || amount === undefined ||
      (typeof amount === "string" && amount.trim() === "")) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid amount`);
  }
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid amount`);
  }
  const cents = n * 100;
  if (Math.abs(cents - Math.round(cents)) > 1e-9) {
    throw new PaymentError(`${JSON.stringify(amount)} is not a valid cent amount`);
  }
  return Math.round(cents);
}

export function payment(kind, amountCents) {
  if (!Number.isInteger(amountCents)) {
    throw new PaymentError(`amount must be integer cents, got ${amountCents}`);
  }
  return Object.freeze({ kind, amountCents });
}

/** Charge a card for exactly the total. Returns a Payment. */
export function payCard(totalCents) {
  if (totalCents <= 0) {
    throw new PaymentError("cannot charge a card zero or negative amounts");
  }
  if (totalCents > CARD_DECLINE_THRESHOLD_CENTS) {
    throw new PaymentError(`card declined over limit (${CARD_DECLINE_THRESHOLD_CENTS})`);
  }
  return payment("card", totalCents);
}

/** Accept cash, return change in cents. Throws if underpaid or invalid. */
export function payCash(totalCents, tenderedCents) {
  if (tenderedCents <= 0) {
    throw new PaymentError("tendered amount must be positive");
  }
  if (totalCents < 0) {
    throw new PaymentError("total cannot be negative");
  }
  const change = tenderedCents - totalCents;
  if (change < 0) {
    throw new PaymentError(`insufficient cash, short by ${-change} cents`);
  }
  return change;
}

/** Split change into fewest bills and coins (greedy works for USD). */
export function changeBreakdown(changeCents) {
  if (!Number.isInteger(changeCents) || changeCents < 0) {
    throw new PaymentError("change must be a non-negative integer of cents");
  }
  let remaining = changeCents;
  const out = {};
  for (const [label, cents] of DENOMS) {
    const count = Math.floor(remaining / cents);
    remaining %= cents;
    if (count > 0) out[label] = count;
  }
  return out;
}

/**
 * Apply payments in order; return cents still owed (>= 0).
 * Throws PaymentError if any single payment is not positive.
 * Overpaying is allowed — returned balance is 0, cash change is the
 * cashier's problem (see payCash).
 */
export function splitPay(totalCents, payments) {
  let owed = totalCents;
  for (const p of payments) {
    if (p.amountCents <= 0) {
      throw new PaymentError(`payment must be positive, got ${p.amountCents}`);
    }
    owed -= p.amountCents;
  }
  return Math.max(owed, 0);
}
