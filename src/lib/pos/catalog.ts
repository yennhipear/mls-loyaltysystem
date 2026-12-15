import type { Product } from "../loyalty/seed";
import type { Invoice } from "../loyalty/types";

export const PRODUCT_SORT_OPTIONS = [
  { value: "newest", label: "Mới nhất" },
  { value: "best_selling", label: "Bán chạy" },
  { value: "price_asc", label: "Giá thấp đến cao" },
  { value: "price_desc", label: "Giá cao đến thấp" },
] as const;

export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number]["value"];

export const CATALOG_PAGE_SIZE = 20;

/** Returns a valid one-based page and the visible slice, including an empty-catalog state. */
export function getCatalogPage(products: readonly Product[], requestedPage: number, pageSize = CATALOG_PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(products.length / pageSize));
  const normalizedPage = Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1;
  const page = Math.min(pageCount, Math.max(1, normalizedPage));
  const offset = (page - 1) * pageSize;

  return {
    items: products.slice(offset, offset + pageSize),
    page,
    pageCount,
    total: products.length,
    start: products.length === 0 ? 0 : offset + 1,
    end: Math.min(offset + pageSize, products.length),
  };
}

export function isProductSortOption(value: string): value is ProductSortOption {
  return PRODUCT_SORT_OPTIONS.some((option) => option.value === value);
}

/** Catalog source order is oldest to newest; sales popularity excludes returned units. */
export function sortCatalogProducts(products: readonly Product[], invoices: readonly Invoice[], sort: ProductSortOption): Product[] {
  const sourceOrder = new Map(products.map((product, index) => [product.id, index]));
  const soldUnits = new Map<string, number>();

  for (const invoice of invoices) {
    for (const line of invoice.lines) {
      const netUnits = Math.max(0, line.qty - line.returnedQty);
      soldUnits.set(line.productId, (soldUnits.get(line.productId) ?? 0) + netUnits);
    }
  }

  return [...products].sort((a, b) => {
    const sourceOrderA = sourceOrder.get(a.id) ?? 0;
    const sourceOrderB = sourceOrder.get(b.id) ?? 0;

    switch (sort) {
      case "newest":
        return sourceOrderB - sourceOrderA;
      case "best_selling":
        return (soldUnits.get(b.id) ?? 0) - (soldUnits.get(a.id) ?? 0) || sourceOrderA - sourceOrderB;
      case "price_asc":
        return a.price - b.price || sourceOrderA - sourceOrderB;
      case "price_desc":
        return b.price - a.price || sourceOrderA - sourceOrderB;
    }
  });
}