// Product catalog and barcode handling.
//
// Money in this app is ALWAYS integer cents (350 == $3.50). JavaScript
// floats cannot represent 0.1 + 0.2 exactly, so never store money in dollars.
//
// Testing surface:
// - EAN-13 checksum validation (perfect for it.each tables)
// - catalog lookups (happy path + unknown SKU)

import { InvalidBarcodeError, UnknownProductError } from "./errors.js";

export class Product {
  constructor({ sku, name, priceCents, category = "general",
                taxExempt = false, ageRestricted = false, maxPerTxn = null }) {
    this.sku = sku;
    this.name = name;
    this.priceCents = priceCents;
    this.category = category;
    this.taxExempt = taxExempt;
    this.ageRestricted = ageRestricted;
    this.maxPerTxn = maxPerTxn;
    Object.freeze(this);
  }
}

/** Check digit for a 12-digit EAN-13 prefix. */
export function ean13CheckDigit(twelve) {
  if (typeof twelve !== "string" || twelve.length !== 12 || !/^\d{12}$/.test(twelve)) {
    throw new InvalidBarcodeError(`not a 12-digit prefix: ${JSON.stringify(twelve)}`);
  }
  let total = 0;
  for (let i = 0; i < 12; i++) {
    total += Number(twelve[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (total % 10)) % 10;
}

/** True if `code` is a 13-char digit string passing the EAN-13 checksum. */
export function isValidBarcode(code) {
  if (typeof code !== "string" || code.length !== 13 || !/^\d{13}$/.test(code)) {
    return false;
  }
  return ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

/** Validate a scan and return the SKU. Throws InvalidBarcodeError. */
export function parseBarcode(code) {
  if (!isValidBarcode(code)) {
    throw new InvalidBarcodeError(`invalid barcode: ${JSON.stringify(code)}`);
  }
  return code;
}

// sku == barcode for this catalog.
export const CATALOG = new Map(Object.entries({
  "5901234123457": new Product({ sku: "5901234123457", name: "House Coffee 12oz", priceCents: 350 }),
  "4006381333931": new Product({ sku: "4006381333931", name: "Turkey Sandwich", priceCents: 875 }),
  "6291041500213": new Product({ sku: "6291041500213", name: "Whole Milk 1gal", priceCents: 425, taxExempt: true }),
  "8806094431100": new Product({ sku: "8806094431100", name: "Hard Cider 6-pack", priceCents: 1499, ageRestricted: true }),
  "0123456789050": new Product({ sku: "0123456789050", name: "Sea Salt Chips", priceCents: 199 }),
  "1234567890128": new Product({ sku: "1234567890128", name: "Energy Shot", priceCents: 299, maxPerTxn: 4 }),
  "9789251234563": new Product({ sku: "9789251234563", name: "A5 Notebook", priceCents: 500 }),
  "4901234567894": new Product({ sku: "4901234567894", name: "AA Batteries 8pk", priceCents: 999 }),
}));

/** Look up a product by SKU. Throws UnknownProductError if absent. */
export function getProduct(sku) {
  const product = CATALOG.get(sku);
  if (!product) {
    throw new UnknownProductError(`unknown sku: ${JSON.stringify(sku)}`);
  }
  return product;
}
