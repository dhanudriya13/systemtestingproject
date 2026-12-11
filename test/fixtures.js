// Shared test helpers — the JS analogue of pytest's conftest.py fixtures.
// Instead of injected fixtures, we export factory functions and call them.

import { Cart } from "../src/cart.js";
import { StockLedger } from "../src/inventory.js";

// Stable SKUs (== barcodes). Comments carry the prices.
export const COFFEE = "5901234123457";   // 350
export const SANDWICH = "4006381333931"; // 875
export const MILK = "6291041500213";     // 425, tax exempt
export const CIDER = "8806094431100";    // 1499, age restricted
export const CHIPS = "0123456789050";    // 199
export const SHOT = "1234567890128";     // 299, max 4 per txn
export const NOTEBOOK = "9789251234563"; // 500

// Stable "today" so date-dependent tests never rot (ISO strings compare).
export const TODAY = "2026-08-15";

export const makeCart = () => new Cart();

export const makeStockedCart = () => {
  const cart = new Cart();
  cart.add(COFFEE, 2);
  cart.add(SANDWICH);
  cart.add(CHIPS, 3);
  return cart;
};

export const makeLedger = () =>
  new StockLedger({ [COFFEE]: 40, [SANDWICH]: 10, [MILK]: 6, [CIDER]: 12 });
