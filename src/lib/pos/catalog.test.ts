import { describe, expect, it } from "vitest";

import { PRODUCT_CATEGORIES, PRODUCTS, type Product } from "../loyalty/seed";
import type { Invoice } from "../loyalty/types";
import { CATALOG_PAGE_SIZE, clampCartQty, findProductByBarcode, getCatalogPage, isProductSortOption, sortCatalogProducts, stockOnHand, summarizeDailySales } from "./catalog";

const products: Product[] = [
  { id: "p1", name: "Sản phẩm A", price: 300, emoji: "A", category: "Chăm Sóc Da Mặt", barcode: "8930000000011", stock: 5 },
  { id: "p2", name: "Sản phẩm B", price: 100, emoji: "B", category: "Trang Điểm", barcode: "8930000000028", stock: 3 },
  { id: "p3", name: "Sản phẩm C", price: 200, emoji: "C", category: "Chăm Sóc Cơ Thể", barcode: "8930000000035", stock: 10 },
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

  it("keeps every category within the requested 20 to 45 products", () => {
    for (const category of PRODUCT_CATEGORIES) {
      const count = PRODUCTS.filter((product) => product.category === category).length;
      expect(count).toBeGreaterThanOrEqual(20);
      expect(count).toBeLessThanOrEqual(45);
    }
  });

  it("shows at most 20 products on each catalog page", () => {
    const firstPage = getCatalogPage(PRODUCTS, 1);
    expect(firstPage.items).toHaveLength(CATALOG_PAGE_SIZE);
    expect(firstPage.items.length).toBeLessThanOrEqual(20);
    expect(firstPage.start).toBe(1);
    expect(firstPage.end).toBe(20);
  });

  it("shows the remaining products on the last page and clamps invalid pages", () => {
    const lastPage = getCatalogPage(PRODUCTS, 999);
    expect(lastPage.page).toBe(lastPage.pageCount);
    expect(lastPage.items).toHaveLength(PRODUCTS.length % CATALOG_PAGE_SIZE);
    expect(getCatalogPage(PRODUCTS, 0).page).toBe(1);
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
describe("POS stock and barcode", () => {
  it("takes net units sold off the opening stock and never goes below zero", () => {
    // A: 5 − (8 − 6) = 3 · B: 3 − 3 = 0 (hết hàng) · C: 10 − (1 − 1) = 10
    const stock = stockOnHand(products, invoices);
    expect(stock.get("p1")).toBe(3);
    expect(stock.get("p2")).toBe(0);
    expect(stock.get("p3")).toBe(10);
  });

  it("does not let an out-of-stock product onto the invoice, or more units than are on hand", () => {
    expect(clampCartQty(1, 0)).toBe(0);
    expect(clampCartQty(4, 3)).toBe(3);
    expect(clampCartQty(2, 3)).toBe(2);
    expect(clampCartQty(-1, 3)).toBe(0);
  });

  it("finds a product by its scanned barcode and rejects unknown codes", () => {
    expect(findProductByBarcode(products, " 8930000000028 ")?.id).toBe("p2");
    expect(findProductByBarcode(products, "0000000000000")).toBeUndefined();
    expect(findProductByBarcode(products, "")).toBeUndefined();
  });

  it("gives every seeded product a unique 13-digit barcode", () => {
    const codes = PRODUCTS.map((product) => product.barcode);
    expect(new Set(codes).size).toBe(PRODUCTS.length);
    expect(codes.every((code) => /^\d{13}$/.test(code))).toBe(true);
  });
});

describe("POS daily sales summary", () => {
  const day: Invoice[] = [
    {
      id: "T1",
      customerId: "c1",
      lines: [{ productId: "p1", name: "Sản phẩm A", price: 300, qty: 2, returnedQty: 0 }],
      subtotal: 600,
      discount: 100,
      paid: 500,
      // 08:00 Vietnam time on 15/12
      createdAt: "2026-12-15T01:00:00.000Z",
      returns: [],
    },
    {
      id: "T2",
      lines: [
        { productId: "p2", name: "Sản phẩm B", price: 100, qty: 3, returnedQty: 0 },
        { productId: "p1", name: "Sản phẩm A", price: 300, qty: 1, returnedQty: 0 },
      ],
      subtotal: 600,
      discount: 0,
      paid: 600,
      // 23:30 Vietnam time on 15/12
      createdAt: "2026-12-15T16:30:00.000Z",
      returns: [],
    },
    {
      id: "Y1",
      lines: [{ productId: "p3", name: "Sản phẩm C", price: 200, qty: 1, returnedQty: 1 }],
      subtotal: 200,
      discount: 0,
      paid: 200,
      // 23:00 Vietnam time on 14/12 — yesterday's sale, returned today
      createdAt: "2026-12-14T16:00:00.000Z",
      returns: [
        { id: "R1", createdAt: "2026-12-15T03:00:00.000Z", lines: [{ productId: "p3", qty: 1, condition: "sealed" }], value: 200, refund: 200, pointStatus: "no_points", points: 0 },
      ],
    },
  ];

  it("counts only today's invoices in Vietnam time and takes today's refunds off revenue", () => {
    const summary = summarizeDailySales(day, new Date("2026-12-15T10:00:00.000Z"));
    expect(summary.invoiceCount).toBe(2);
    expect(summary.memberInvoices).toBe(1);
    expect(summary.guestInvoices).toBe(1);
    expect(summary.revenue).toBe(1100);
    expect(summary.couponDiscount).toBe(100);
    expect(summary.unitsSold).toBe(6);
    expect(summary.averageInvoice).toBe(550);
    expect(summary.returnCount).toBe(1);
    expect(summary.refundTotal).toBe(200);
    expect(summary.netRevenue).toBe(900);
    expect(summary.topProducts.map((row) => [row.productId, row.qty])).toEqual([["p1", 3], ["p2", 3]]);
  });

  it("is empty on a day with no sales", () => {
    const summary = summarizeDailySales(day, new Date("2026-12-20T10:00:00.000Z"));
    expect(summary.invoiceCount).toBe(0);
    expect(summary.revenue).toBe(0);
    expect(summary.averageInvoice).toBe(0);
    expect(summary.topProducts).toEqual([]);
  });
});
