import test from "node:test";
import assert from "node:assert/strict";
import { redactPrices } from "../src/lib/price-gate.server";

test("redactPrices strips wholesale prices, compareAtPrice, discountPercent, and variant prices", () => {
  const sample = {
    id: "prod-1",
    name: "Basmati Rice 20lb",
    price: 24.99,
    compareAtPrice: 29.99,
    discountPercent: 17,
    variants: [
      { id: "var-1", price: 24.99, compareAtPrice: 29.99, sku: "RICE-20" },
      { id: "var-2", price: 45.0, compareAtPrice: null, sku: "RICE-40" },
    ],
  };

  const redacted = redactPrices(sample);
  assert.equal(redacted.price, 0);
  assert.equal(redacted.compareAtPrice, null);
  assert.equal(redacted.discountPercent, null);
  assert.equal(redacted.priceHidden, true);
  assert.equal(redacted.variants[0].price, 0);
  assert.equal(redacted.variants[0].compareAtPrice, null);
  assert.equal(redacted.variants[1].price, 0);
  assert.equal(redacted.variants[1].compareAtPrice, null);
  assert.equal(redacted.variants[0].sku, "RICE-20");
});

test("redactPrices handles nested arrays and objects containing products", () => {
  const payload = {
    products: [
      { id: "p1", name: "Item 1", price: 12.5, compareAtPrice: 15.0 },
      { id: "p2", name: "Item 2", price: 8.0, compareAtPrice: null },
    ],
    total: 2,
  };

  const redacted = redactPrices(payload);
  assert.equal(redacted.total, 2);
  assert.equal(redacted.products[0].price, 0);
  assert.equal(redacted.products[0].compareAtPrice, null);
  assert.equal(redacted.products[0].priceHidden, true);
  assert.equal(redacted.products[1].price, 0);
  assert.equal(redacted.products[1].priceHidden, true);
});
