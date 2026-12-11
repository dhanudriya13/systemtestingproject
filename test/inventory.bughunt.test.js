// BUG HUNT — the kiosk ships with ONE planted bug in src/inventory.js.
//
// These tests encode the CORRECT expected behavior. Run:
//
//     npm test -- test/inventory.bughunt.test.js
//
// Rows will fail. That failure IS the bug report. Without looking at the
// implementation first:
//   1. Read the failing table rows — what input pattern is red?
//   2. Predict the bug in one sentence.
//   3. Open src/inventory.js and find the operator that proves you right.
//   4. Fix it. `npm test` should go fully green.

import { describe, expect, it } from "vitest";

import { InsufficientStockError, InventoryError } from "../src/errors.js";
import { StockLedger } from "../src/inventory.js";
import { COFFEE, MILK, SANDWICH, makeLedger } from "./fixtures.js";

describe("reserve boundaries", () => {
  // reserve() should succeed for ANY qty UP TO AND INCLUDING stock.
  it.each([
    [5, 1, true],   // well under
    [5, 4, true],   // one under
    [5, 5, true],   // EXACTLY the stock — "buy the last one" edge
    [5, 6, false],  // one over -> insufficient
    [1, 1, true],   // minimal stock, minimal order
    [0, 1, false],  // nothing on shelf
  ])("stock %i, reserve %i, succeeds=%s", (stock, qty, shouldSucceed) => {
    const ledger = makeLedger();
    ledger.setStock(COFFEE, stock);
    if (shouldSucceed) {
      expect(ledger.reserve(COFFEE, qty)).toBe(stock - qty);
      expect(ledger.stockOf(COFFEE)).toBe(stock - qty);
    } else {
      expect(() => ledger.reserve(COFFEE, qty)).toThrow(InsufficientStockError);
      expect(ledger.stockOf(COFFEE)).toBe(stock); // failed reserve changes nothing
    }
  });

  it("qty validation rejects junk", () => {
    const ledger = makeLedger();
    for (const bad of [0, -1, true, 1.5, "2", NaN]) {
      expect(() => ledger.reserve(SANDWICH, bad)).toThrow(InventoryError);
    }
  });

  it("unknown sku has zero stock", () => {
    const ledger = makeLedger();
    expect(() => ledger.reserve("9999999999999", 1)).toThrow(InsufficientStockError);
  });
});

describe("release and restock", () => {
  it("release returns units", () => {
    const ledger = makeLedger();
    const before = ledger.stockOf(MILK);
    ledger.reserve(MILK, 2);
    ledger.release(MILK, 2);
    expect(ledger.stockOf(MILK)).toBe(before);
  });

  it("restock accumulates", () => {
    const ledger = makeLedger();
    const before = ledger.stockOf(COFFEE);
    ledger.restock(COFFEE, 10);
    ledger.restock(COFFEE, 5);
    expect(ledger.stockOf(COFFEE)).toBe(before + 15);
  });

  it("restock rejects non-positive", () => {
    const ledger = makeLedger();
    expect(() => ledger.restock(COFFEE, 0)).toThrow(InventoryError);
    expect(() => ledger.restock(COFFEE, -3)).toThrow(InventoryError);
  });
});

describe("low stock", () => {
  // is_low is STRICTLY below the threshold.
  it.each([
    [10, 5, false],
    [5, 5, false],  // at threshold -> not low
    [4, 5, true],
    [0, 0, false],  // zero below zero? no
    [0, 1, true],
  ])("stock %i threshold %i -> low=%s", (stock, threshold, low) => {
    const ledger = makeLedger();
    ledger.setStock(SANDWICH, stock);
    expect(ledger.isLow(SANDWICH, threshold)).toBe(low);
  });
});
