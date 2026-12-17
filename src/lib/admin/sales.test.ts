import { describe, expect, it } from "vitest";

import type { Product } from "@/lib/loyalty/seed";
import type { Invoice } from "@/lib/loyalty/types";
import { invoiceReturnState, matchesInvoiceBuyer, salesReport } from "./sales";
import { inYearMonth, sortByDate, toggleDateSort } from "./views";

const product = (id: string, price: number, stock: number): Product =>
  ({ id, name: id, price, emoji: "🧴", category: "Trang Điểm", barcode: id, stock }) as Product;
const products = [product("a", 100_000, 10), product("b", 50_000, 5)];

const invoices: Invoice[] = [
  {
    id: "HD1",
    customerId: "c1",
    lines: [
      { productId: "a", name: "a", price: 100_000, qty: 2, returnedQty: 1 },
      { productId: "b", name: "b", price: 50_000, qty: 1, returnedQty: 0 },
    ],
    subtotal: 250_000,
    discount: 50_000,
    paid: 200_000,
    createdAt: "2026-12-10T10:00:00+07:00",
    returns: [
      {
        id: "r1",
        createdAt: "2026-12-12T10:00:00+07:00",
        lines: [{ productId: "a", qty: 1, condition: "sealed" }],
        value: 100_000,
        refund: 80_000,
        pointStatus: "deducted",
        points: 80,
      },
    ],
  },
  {
    id: "HD2",
    lines: [{ productId: "b", name: "b", price: 50_000, qty: 2, returnedQty: 0 }],
    subtotal: 100_000,
    discount: 0,
    paid: 100_000,
    createdAt: "2026-11-20T10:00:00+07:00",
    returns: [],
  },
];

describe("salesReport", () => {
  it("totals revenue, orders, refunds and stock over all invoices", () => {
    const r = salesReport(invoices, products, () => true);
    expect(r.invoiceCount).toBe(2);
    expect([r.memberInvoices, r.guestInvoices]).toEqual([1, 1]);
    expect(r.revenue).toBe(300_000);
    expect(r.couponDiscount).toBe(50_000);
    expect(r.refundTotal).toBe(80_000);
    expect(r.netRevenue).toBe(220_000);
    expect(r.averageInvoice).toBe(150_000);
    expect(r.unitsSold).toBe(5);
    const a = r.products.find((p) => p.product.id === "a")!;
    expect([a.sold, a.returned, a.netQty, a.amount, a.onHand]).toEqual([2, 1, 1, 100_000, 9]);
    const b = r.products.find((p) => p.product.id === "b")!;
    expect([b.netQty, b.amount, b.onHand]).toEqual([3, 150_000, 2]);
    expect(r.byCategory).toEqual([{ category: "Trang Điểm", qty: 4, amount: 250_000 }]);
  });

  it("counts only invoices and refunds of the chosen period", () => {
    const r = salesReport(invoices, products, (iso) => iso.startsWith("2026-11"));
    expect(r.invoiceCount).toBe(1);
    expect(r.revenue).toBe(100_000);
    expect(r.refundTotal).toBe(0);
    expect(r.products.find((p) => p.product.id === "a")!.sold).toBe(0);
  });

  it("labels how much of an invoice was returned", () => {
    expect(invoiceReturnState(invoices[0]!)).toBe("partial");
    expect(invoiceReturnState(invoices[1]!)).toBe("none");
  });
});

describe("invoice buyer filter", () => {
  const linked = { customerId: "c1" };
  const guest = {};

  it("includes all customers and guests for Tất cả khách", () => {
    expect(matchesInvoiceBuyer(linked, undefined, "all")).toBe(true);
    expect(matchesInvoiceBuyer(guest, undefined, "all")).toBe(true);
  });

  it.each(["vip", "gold", "silver", "member"] as const)("matches only current rank %s", (tier) => {
    expect(matchesInvoiceBuyer(linked, { id: "c1", tier }, tier)).toBe(true);
    expect(matchesInvoiceBuyer(linked, { id: "c1", tier: tier === "member" ? "silver" : "member" }, tier)).toBe(false);
    expect(matchesInvoiceBuyer(guest, undefined, tier)).toBe(false);
    expect(matchesInvoiceBuyer(linked, undefined, tier)).toBe(false);
    expect(matchesInvoiceBuyer(linked, { id: "c2", tier }, tier)).toBe(false);
  });

  it("includes only invoices with no member for Khách lẻ", () => {
    expect(matchesInvoiceBuyer(guest, undefined, "guest")).toBe(true);
    expect(matchesInvoiceBuyer(linked, { id: "c1", tier: "member" }, "guest")).toBe(false);
    expect(matchesInvoiceBuyer(linked, undefined, "guest")).toBe(false);
  });
});

describe("date columns", () => {
  it("cycles first direction, opposite, then off", () => {
    const first = toggleDateSort(null, "time");
    expect(first).toEqual({ key: "time", dir: "desc" });
    const second = toggleDateSort(first, "time");
    expect(second).toEqual({ key: "time", dir: "asc" });
    expect(toggleDateSort(second, "time")).toBeNull();
    expect(toggleDateSort(second, "end", "asc")).toEqual({ key: "end", dir: "asc" });
  });

  it("sorts both ways and keeps rows without a date last", () => {
    const rows = [{ d: "2026-05-01" }, { d: undefined }, { d: "2026-09-01" }];
    expect(sortByDate(rows, (r) => r.d, "desc").map((r) => r.d)).toEqual(["2026-09-01", "2026-05-01", undefined]);
    expect(sortByDate(rows, (r) => r.d, "asc").map((r) => r.d)).toEqual(["2026-05-01", "2026-09-01", undefined]);
  });

  it("matches year and month on the Vietnamese calendar", () => {
    const iso = "2027-11-30T23:59:59+07:00";
    expect(inYearMonth(iso, 2027, 11)).toBe(true);
    expect(inYearMonth(iso, 2027, null)).toBe(true);
    expect(inYearMonth(iso, null, 12)).toBe(false);
    expect(inYearMonth("2026-12-31T18:00:00Z", 2027, 1)).toBe(true);
  });
});
