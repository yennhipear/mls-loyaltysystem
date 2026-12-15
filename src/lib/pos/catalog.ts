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

/** Stock on hand per product: opening stock minus net units sold (returned units go back on the shelf). */
export function stockOnHand(products: readonly Product[], invoices: readonly Invoice[]): Map<string, number> {
  const sold = new Map<string, number>();
  for (const invoice of invoices) {
    for (const line of invoice.lines) {
      sold.set(line.productId, (sold.get(line.productId) ?? 0) + Math.max(0, line.qty - line.returnedQty));
    }
  }
  return new Map(products.map((product) => [product.id, Math.max(0, product.stock - (sold.get(product.id) ?? 0))]));
}

/** The quantity an invoice may hold after a change: never below zero, never above stock on hand. */
export function clampCartQty(requested: number, onHand: number): number {
  return Math.max(0, Math.min(Math.trunc(requested), Math.max(0, onHand)));
}

/** Barcode lookup for the scanner field; spaces a scanner or cashier may add are ignored. */
export function findProductByBarcode(products: readonly Product[], scanned: string): Product | undefined {
  const code = scanned.replace(/\s+/g, "");
  if (!code) return undefined;
  return products.find((product) => product.barcode === code);
}

/** Calendar day in Vietnam time (UTC+7), e.g. "2026-12-15". */
export function vietnamDayKey(at: Date | string): string {
  const time = typeof at === "string" ? new Date(at).getTime() : at.getTime();
  return new Date(time + 7 * 3600_000).toISOString().slice(0, 10);
}

export interface DailySalesSummary {
  invoiceCount: number;
  memberInvoices: number;
  guestInvoices: number;
  /** Money collected today, after coupons */
  revenue: number;
  couponDiscount: number;
  unitsSold: number;
  averageInvoice: number;
  returnCount: number;
  refundTotal: number;
  /** revenue − refunds paid out today */
  netRevenue: number;
  topProducts: { productId: string; name: string; qty: number; amount: number }[];
}

/** Sales of the Vietnam calendar day that contains `now`; refunds count on the day the return was accepted. */
export function summarizeDailySales(invoices: readonly Invoice[], now: Date): DailySalesSummary {
  const day = vietnamDayKey(now);
  const todays = invoices.filter((invoice) => vietnamDayKey(invoice.createdAt) === day);
  const revenue = todays.reduce((sum, invoice) => sum + invoice.paid, 0);
  const byProduct = new Map<string, { productId: string; name: string; qty: number; amount: number }>();
  let unitsSold = 0;
  for (const invoice of todays) {
    for (const line of invoice.lines) {
      unitsSold += line.qty;
      const row = byProduct.get(line.productId) ?? { productId: line.productId, name: line.name, qty: 0, amount: 0 };
      row.qty += line.qty;
      row.amount += line.qty * line.price;
      byProduct.set(line.productId, row);
    }
  }
  const returns = invoices.flatMap((invoice) => invoice.returns).filter((ret) => vietnamDayKey(ret.createdAt) === day);
  const refundTotal = returns.reduce((sum, ret) => sum + ret.refund, 0);

  return {
    invoiceCount: todays.length,
    memberInvoices: todays.filter((invoice) => invoice.customerId).length,
    guestInvoices: todays.filter((invoice) => !invoice.customerId).length,
    revenue,
    couponDiscount: todays.reduce((sum, invoice) => sum + invoice.discount, 0),
    unitsSold,
    averageInvoice: todays.length > 0 ? Math.floor(revenue / todays.length) : 0,
    returnCount: returns.length,
    refundTotal,
    netRevenue: revenue - refundTotal,
    topProducts: [...byProduct.values()].sort((a, b) => b.qty - a.qty || b.amount - a.amount).slice(0, 5),
  };
}
