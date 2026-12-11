// PRACTICE — products & barcodes. Write these tests yourself.
//
// Every stub below is marked TODO. For each one:
//   1. Replace it.todo / it.skip with a real test.
//   2. Think FIRST: which inputs are interesting? Write the table before code.
//   3. `npm test -- test/practice` and make it green.
//
// The demo files in test/ show the patterns to copy.

import { describe, expect, it } from "vitest";

import { InvalidBarcodeError, UnknownProductError } from "../../src/errors.js";
import { CATALOG, getProduct, isValidBarcode, parseBarcode } from "../../src/products.js";

describe("catalog invariants", () => {
  // WORKED EXAMPLE — an invariant test that needs no hard-coded expectations:
  // every SKU in the catalog must pass its own checksum.
  it("every catalog barcode is valid", () => {
    for (const sku of CATALOG.keys()) {
      expect(isValidBarcode(sku), `${sku} failed its own checksum`).toBe(true);
    }
  });

  it.todo("corrupt one digit of each barcode and expect rejection");
  // TODO hint: for each catalog sku, flip the last digit with
  //   String((Number(sku.at(-1)) + 5) % 10), replace the final char,
  //   and assert isValidBarcode(corrupted) === false.
  //   Why +5 and not +1? What could +1 do to an odd check digit?

  it.todo("getProduct returns the right fields for the coffee SKU");
  // TODO: name "House Coffee 12oz", priceCents 350, taxExempt false.

  it.todo("getProduct throws UnknownProductError for a missing SKU");
  // TODO: expect(() => ...).toThrow(UnknownProductError)

  // WORKED EXAMPLE — this table already runs; copy its shape for the todos.
  it.each([...CATALOG.keys()])("price of %s is a positive integer", (sku) => {
    expect(Number.isInteger(getProduct(sku).priceCents)).toBe(true);
    expect(getProduct(sku).priceCents).toBeGreaterThan(0);
  });

  it.todo("parseBarcode echoes valid scans and throws InvalidBarcodeError");
  // TODO: one happy path + a few malformed scans ("" , "abc", wrong checksum).
});

describe("barcode edge cases", () => {
  it.todo("a non-string never validates (numbers, null, arrays, NaN)");
  // TODO: "5901234123457" is valid, but the NUMBER 5901234123457 is not.
  //   That typeof check is a whole test row by itself.

  it.todo("ean13CheckDigit rejects malformed prefixes");
  // TODO: 11 digits, 13 digits, letters, null -> InvalidBarcodeError
});
