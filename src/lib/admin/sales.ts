import type { Product } from "../loyalty/seed";
import type { Customer, Invoice, TierId } from "../loyalty/types";
import { stockOnHand } from "../pos/catalog";

/** Revenue and product figures for the Admin "Doanh thu" tab, derived from invoices only — nothing is stored. */

export type InvoiceReturnState = "none" | "partial" | "full";

/** Invoice list filter uses the linked customer's current rank; guests have no customer ID. */
export function matchesInvoiceBuyer(
  invoice: Pick<Invoice, "customerId">,
  customer: Pick<Customer, "id" | "tier"> | undefined,
  buyer: "all" | "guest" | TierId,
): boolean {
  if (buyer === "all") return true;
  if (buyer === "guest") return !invoice.customerId;
  return !!invoice.customerId && customer?.id === invoice.customerId && customer.tier === buyer;
}

export function invoiceReturnState(invoice: Invoice): InvoiceReturnState {
  const returned = invoice.lines.reduce((sum, line) => sum + line.returnedQty, 0);
  if (returned === 0) return "none";
  return returned >= invoice.lines.reduce((sum, line) => sum + line.qty, 0) ? "full" : "partial";
}

export const invoiceRefund = (invoice: Invoice) =>
  invoice.returns.reduce((sum, ret) => sum + ret.refund, 0);

export const invoiceUnits = (invoice: Invoice) =>
  invoice.lines.reduce((sum, line) => sum + line.qty, 0);

export interface ProductSalesRow {
  product: Product;
  sold: number;
  returned: number;
  /** sold − returned */
  netQty: number;
  /** netQty at the invoice price, before any coupon on the invoice */
  amount: number;
  /** Stock on hand now, whatever the period */
  onHand: number;
}

export interface SalesReport {
  invoices: Invoice[];
  invoiceCount: number;
  memberInvoices: number;
  guestInvoices: number;
  /** Goods value before coupons */
  subtotal: number;
  couponDiscount: number;
  /** Money collected, after coupons */
  revenue: number;
  returnCount: number;
  refundTotal: number;
  /** revenue − refunds paid out in the period */
  netRevenue: number;
  averageInvoice: number;
  unitsSold: number;
  products: ProductSalesRow[];
  byCategory: { category: string; qty: number; amount: number }[];
}

/**
 * Sales are counted on the invoice date and refunds on the date the return was accepted,
 * the same convention as the POS daily summary. Product rows cover invoices of the period.
 */
export function salesReport(
  allInvoices: readonly Invoice[],
  products: readonly Product[],
  inRange: (iso: string) => boolean,
): SalesReport {
  const invoices = allInvoices.filter((invoice) => inRange(invoice.createdAt));
  const revenue = invoices.reduce((sum, invoice) => sum + invoice.paid, 0);
  const returns = allInvoices
    .flatMap((invoice) => invoice.returns)
    .filter((ret) => inRange(ret.createdAt));
  const refundTotal = returns.reduce((sum, ret) => sum + ret.refund, 0);

  const sales = new Map<string, { sold: number; returned: number; amount: number }>();
  for (const invoice of invoices) {
    for (const line of invoice.lines) {
      const row = sales.get(line.productId) ?? { sold: 0, returned: 0, amount: 0 };
      row.sold += line.qty;
      row.returned += line.returnedQty;
      row.amount += Math.max(0, line.qty - line.returnedQty) * line.price;
      sales.set(line.productId, row);
    }
  }
  const onHand = stockOnHand(products, allInvoices);
  const rows = products.map((product) => {
    const s = sales.get(product.id) ?? { sold: 0, returned: 0, amount: 0 };
    return {
      product,
      ...s,
      netQty: Math.max(0, s.sold - s.returned),
      onHand: onHand.get(product.id) ?? 0,
    };
  });
  const categories = new Map<string, { category: string; qty: number; amount: number }>();
  for (const row of rows) {
    const c = categories.get(row.product.category) ?? {
      category: row.product.category,
      qty: 0,
      amount: 0,
    };
    c.qty += row.netQty;
    c.amount += row.amount;
    categories.set(row.product.category, c);
  }

  return {
    invoices,
    invoiceCount: invoices.length,
    memberInvoices: invoices.filter((invoice) => invoice.customerId).length,
    guestInvoices: invoices.filter((invoice) => !invoice.customerId).length,
    subtotal: invoices.reduce((sum, invoice) => sum + invoice.subtotal, 0),
    couponDiscount: invoices.reduce((sum, invoice) => sum + invoice.discount, 0),
    revenue,
    returnCount: returns.length,
    refundTotal,
    netRevenue: revenue - refundTotal,
    averageInvoice: invoices.length > 0 ? Math.floor(revenue / invoices.length) : 0,
    unitsSold: invoices.reduce((sum, invoice) => sum + invoiceUnits(invoice), 0),
    products: rows,
    byCategory: [...categories.values()].sort((a, b) => b.amount - a.amount),
  };
}
