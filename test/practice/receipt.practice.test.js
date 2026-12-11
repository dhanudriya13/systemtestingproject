// PRACTICE — receipt formatting: golden output and string edges.
//
// Fill in the TODOs, then run: npm test -- test/practice/receipt

import { describe, expect, it } from "vitest";

import { formatMoney, paginate, transactionId } from "../../src/receipt.js";

describe("formatMoney", () => {
  // Starter row — keep it, then add at least 7 more rows yourself:
  //   0 cents, negative cents, thousands separators, 100 cents,
  //   big numbers (99999999 -> $999,999.99), non-integer input throws...
  it.each([
    [100, "$1.00"],
    // TODO: [0, "..."], [-101, "..."], [123456, "..."], ...
  ])("formatMoney(%i) === %s", (cents, expected) => {
    expect(formatMoney(cents)).toBe(expected);
  });

  it.todo("formatMoney throws TypeError on floats and non-numbers");
  // TODO: 1.5 and "100" are NOT integer cents — expect(() => ...).toThrow(TypeError)
});

describe("paginate", () => {
  it.todo("empty input returns a single empty page");
  // TODO: what should paginate([], 3) return? Pin the behavior you expect.

  it.todo("exact multiple -> no trailing empty page");
  // TODO: 6 lines, size 3 -> two full pages, length 2.

  it.todo("partial last page");
  // TODO: 7 lines, size 3 -> 3 pages; last has 1 line.

  // WORKED EXAMPLE — this table already runs; extend the rows yourself.
  it.each([0, -1, 1.5, "2", NaN])("invalid per_page %s throws", (bad) => {
    expect(() => paginate(["a"], bad)).toThrow(RangeError);
  });

  it.todo("page size larger than input -> one page with everything");

  it.todo("pages concatenate back to the input");
  // TODO: invariant: pages.flat() deep-equals the original array, for sizes 1..5.
});

describe("transactionId", () => {
  it("deterministic from an explicit Date (worked example)", () => {
    const d = new Date(2026, 11, 25, 9, 30, 5); // local-time constructor!
    expect(transactionId(d)).toBe("TXN-20261225-093005");
  });

  it.todo("month and day are zero-padded");
  // TODO: new Date(2026, 0, 1) -> "TXN-20260101-000000" — check the 0s!
});

describe("renderReceipt", () => {
  it.todo("golden output for a fixed order");
  // TODO: build a small order, capture renderReceipt(...) as an array,
  //   and assert it matches an expected array of EXACT strings.
  //   This is the JS flavor of pytest's snapshot/golden testing.

  it.todo("discount line omitted when zero, present when positive");

  it.todo("loyalty line omitted when zero points");
});
