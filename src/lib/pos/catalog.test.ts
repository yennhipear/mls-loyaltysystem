import { describe, expect, it } from "vitest";

import { PRODUCT_CATEGORIES, PRODUCTS, type Product } from "../loyalty/seed";
import type { Invoice } from "../loyalty/types";
import { isProductSortOption, sortCatalogProducts } from "./catalog";

const products: Product[] = [
  { id: "p1", name: "Sản phẩm A", price: 300, emoji: "A", category: "Chăm Sóc Da Mặt" },
  { id: "p2", name: "Sản phẩm B", price: 100, emoji: "B", category: "Trang Điểm" },
  { id: "p3", name: "Sản phẩm C", price: 200, emoji: "C", category: "Chăm Sóc Cơ Thể" },
];

const invoices: Invoice[] = [
  {
    id: "A1",
    lines: [
      { productId: "p1", name: "Sản phẩm A", price: 300, qty: 8, returnedQty: 6 },
      { productId: "p2", name: "Sản phẩm B", price: 100, qty: 3, returnedQty: 0 },
      { productId: "p3", name: "Sản phẩm C", price: 200, qty: 1, returnedQty: 1 },
    ],
    subtotal: 3200,
    discount: 0,
    paid: 3200,
    createdAt: "2026-12-01T10:00:00.000Z",
    returns: [],
  },
];

describe("POS product catalog", () => {
  it("uses all six selected categories and no other categories", () => {
    const categoriesInUse = [...new Set(PRODUCTS.map((product) => product.category))].sort();
    expect(categoriesInUse).toEqual([...PRODUCT_CATEGORIES].sort());
  });

  it("shows later-added catalog entries first in newest order", () => {
    expect(sortCatalogProducts(products, [], "newest").map((product) => product.id)).toEqual(["p3", "p2", "p1"]);
  });

  it("ranks products by net units sold after returned quantities", () => {
    expect(sortCatalogProducts(products, invoices, "best_selling").map((product) => product.id)).toEqual(["p2", "p1", "p3"]);
  });

  it("sorts prices in both requested directions", () => {
    expect(sortCatalogProducts(products, [], "price_asc").map((product) => product.id)).toEqual(["p2", "p3", "p1"]);
    expect(sortCatalogProducts(products, [], "price_desc").map((product) => product.id)).toEqual(["p1", "p3", "p2"]);
  });

  it("accepts only known sort options from the dropdown", () => {
    expect(isProductSortOption("best_selling")).toBe(true);
    expect(isProductSortOption("unknown")).toBe(false);
  });
});