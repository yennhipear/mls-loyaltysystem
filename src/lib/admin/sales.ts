import type { Product, ProductCategory } from "../loyalty/seed";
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
  /** Distinct members who bought in the period; guests cannot be told apart, so they are not counted here */
  memberBuyers: number;
  /** Invoices of the period that used a coupon */
  discountedInvoices: number;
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
  /** `qty` is net of returns; `sold` and `returned` are the gross counts the product table shows */
  byCategory: {
    category: ProductCategory;
    qty: number;
    sold: number;
    returned: number;
    amount: number;
  }[];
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
  const categories = new Map<
    ProductCategory,
    { category: ProductCategory; qty: number; sold: number; returned: number; amount: number }
  >();
  for (const row of rows) {
    const c = categories.get(row.product.category) ?? {
      category: row.product.category,
      qty: 0,
      sold: 0,
      returned: 0,
      amount: 0,
    };
    c.sold += row.sold;
    c.returned += row.returned;
    c.qty += row.netQty;
    c.amount += row.amount;
    categories.set(row.product.category, c);
  }

  return {
    invoices,
    invoiceCount: invoices.length,
    memberInvoices: invoices.filter((invoice) => invoice.customerId).length,
    guestInvoices: invoices.filter((invoice) => !invoice.customerId).length,
    memberBuyers: new Set(invoices.flatMap((invoice) => invoice.customerId ?? [])).size,
    discountedInvoices: invoices.filter((invoice) => invoice.discount > 0).length,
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

export type BuyerGroup = TierId | "guest";
/** Highest rank first; guests (invoices with no known member) last. */
export const BUYER_GROUPS: readonly BuyerGroup[] = ["vip", "gold", "silver", "member", "guest"];

export interface BuyerSpend {
  customer: Customer;
  /** The member's invoices dated in the period, newest first */
  invoices: Invoice[];
  orders: number;
  units: number;
  /** Money paid on those invoices */
  spend: number;
  /** Refunds the member received in the period, whenever the invoice was issued */
  refund: number;
  /** spend − refund */
  net: number;
}

/**
 * What each member bought in the period, biggest net spender first. Same convention as `salesReport`:
 * purchases count on the invoice date, refunds on the return date. Members with no purchase are left out.
 */
export function buyerSpending(
  allInvoices: readonly Invoice[],
  customers: readonly Customer[],
  inRange: (iso: string) => boolean,
): BuyerSpend[] {
  const rows = new Map<string, BuyerSpend>();
  for (const customer of customers) {
    rows.set(customer.id, {
      customer,
      invoices: [],
      orders: 0,
      units: 0,
      spend: 0,
      refund: 0,
      net: 0,
    });
  }
  for (const invoice of allInvoices) {
    const row = invoice.customerId ? rows.get(invoice.customerId) : undefined;
    if (!row) continue;
    if (inRange(invoice.createdAt)) {
      row.invoices.push(invoice);
      row.orders += 1;
      row.units += invoiceUnits(invoice);
      row.spend += invoice.paid;
    }
    for (const ret of invoice.returns) if (inRange(ret.createdAt)) row.refund += ret.refund;
  }
  return [...rows.values()]
    .filter((row) => row.orders > 0)
    .map((row) => ({
      ...row,
      net: row.spend - row.refund,
      invoices: row.invoices.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    }))
    .sort(
      (a, b) =>
        b.net - a.net || b.spend - a.spend || a.customer.name.localeCompare(b.customer.name, "vi"),
    );
}

export interface MemberGrowth {
  /** All members, whenever they joined */
  members: number;
  /** Members who joined in the period */
  newMembers: number;
  /** Members with at least one order dated in the period */
  buyers: number;
  /** Members with two or more orders dated in the period */
  repeatBuyers: number;
}

/**
 * Member growth and repeat buying in a period. Orders are counted like `buyerSpending` (every invoice
 * dated in the period), so the figures agree with the Doanh thu tab rather than with rank progress.
 */
export function memberGrowth(
  invoices: readonly Invoice[],
  customers: readonly Customer[],
  inRange: (iso: string) => boolean,
): MemberGrowth {
  const spending = buyerSpending(invoices, customers, inRange);
  return {
    members: customers.length,
    newMembers: customers.filter((customer) => inRange(customer.joinedAt)).length,
    buyers: spending.length,
    repeatBuyers: spending.filter((row) => row.orders >= 2).length,
  };
}

/** Top spenders of one current rank, or of all members. */
export const topBuyers = (spending: readonly BuyerSpend[], tier: "all" | TierId, limit = 20) =>
  spending.filter((row) => tier === "all" || row.customer.tier === tier).slice(0, limit);

export interface TierSalesRow {
  group: BuyerGroup;
  /** Distinct members who bought in the period (0 for guests) */
  buyers: number;
  invoiceCount: number;
  revenue: number;
  averageInvoice: number;
  unitsSold: number;
  refundTotal: number;
  netRevenue: number;
  /** Biggest net spender of the rank in the period */
  top?: BuyerSpend;
}

/**
 * The `salesReport` totals split by the buyer's current rank; the rows add up to the overall figures.
 * An invoice whose member is unknown counts as a guest sale.
 */
export function tierSalesReport(
  allInvoices: readonly Invoice[],
  customers: readonly Customer[],
  inRange: (iso: string) => boolean,
): TierSalesRow[] {
  const tierOf = new Map(customers.map((c) => [c.id, c.tier] as const));
  const spending = buyerSpending(allInvoices, customers, inRange);
  return BUYER_GROUPS.map((group) => {
    const own = allInvoices.filter(
      (invoice) => ((invoice.customerId && tierOf.get(invoice.customerId)) || "guest") === group,
    );
    const sold = own.filter((invoice) => inRange(invoice.createdAt));
    const revenue = sold.reduce((sum, invoice) => sum + invoice.paid, 0);
    const refundTotal = own
      .flatMap((invoice) => invoice.returns)
      .filter((ret) => inRange(ret.createdAt))
      .reduce((sum, ret) => sum + ret.refund, 0);
    const members = group === "guest" ? [] : topBuyers(spending, group, Infinity);
    const top = members[0];
    return {
      group,
      buyers: members.length,
      invoiceCount: sold.length,
      revenue,
      averageInvoice: sold.length > 0 ? Math.floor(revenue / sold.length) : 0,
      unitsSold: sold.reduce((sum, invoice) => sum + invoiceUnits(invoice), 0),
      refundTotal,
      netRevenue: revenue - refundTotal,
      ...(top ? { top } : {}),
    };
  });
}
