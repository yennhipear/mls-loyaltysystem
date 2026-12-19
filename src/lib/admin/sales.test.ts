import { describe, expect, it } from "vitest";

import type { Product } from "@/lib/loyalty/seed";
import type { Customer, Invoice } from "@/lib/loyalty/types";
import {
  buyerSpending,
  invoiceReturnState,
  matchesInvoiceBuyer,
  memberGrowth,
  salesReport,
  tierSalesReport,
  topBuyers,
} from "./sales";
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
    expect(r.subtotal).toBe(350_000);
    expect([r.memberBuyers, r.discountedInvoices]).toEqual([1, 1]);
    expect(r.refundTotal).toBe(80_000);
    expect(r.netRevenue).toBe(220_000);
    expect(r.averageInvoice).toBe(150_000);
    expect(r.unitsSold).toBe(5);
    const a = r.products.find((p) => p.product.id === "a")!;
    expect([a.sold, a.returned, a.netQty, a.amount, a.onHand]).toEqual([2, 1, 1, 100_000, 9]);
    const b = r.products.find((p) => p.product.id === "b")!;
    expect([b.netQty, b.amount, b.onHand]).toEqual([3, 150_000, 2]);
    expect(r.byCategory).toEqual([
      { category: "Trang Điểm", qty: 4, sold: 5, returned: 1, amount: 250_000 },
    ]);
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
    expect(
      matchesInvoiceBuyer(
        linked,
        { id: "c1", tier: tier === "member" ? "silver" : "member" },
        tier,
      ),
    ).toBe(false);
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
    expect(sortByDate(rows, (r) => r.d, "desc").map((r) => r.d)).toEqual([
      "2026-09-01",
      "2026-05-01",
      undefined,
    ]);
    expect(sortByDate(rows, (r) => r.d, "asc").map((r) => r.d)).toEqual([
      "2026-05-01",
      "2026-09-01",
      undefined,
    ]);
  });

  it("matches year and month on the Vietnamese calendar", () => {
    const iso = "2027-11-30T23:59:59+07:00";
    expect(inYearMonth(iso, 2027, 11)).toBe(true);
    expect(inYearMonth(iso, 2027, null)).toBe(true);
    expect(inYearMonth(iso, null, 12)).toBe(false);
    expect(inYearMonth("2026-12-31T18:00:00Z", 2027, 1)).toBe(true);
  });
});

describe("sales by rank and top spenders", () => {
  const customer = (id: string, tier: Customer["tier"]) => ({ id, name: id, tier }) as Customer;
  const customers = [customer("c1", "gold"), customer("c2", "gold"), customer("c3", "silver")];
  const sale = (
    id: string,
    customerId: string | undefined,
    paid: number,
    createdAt: string,
  ): Invoice => ({
    id,
    ...(customerId ? { customerId } : {}),
    lines: [{ productId: "b", name: "b", price: 50_000, qty: 1, returnedQty: 0 }],
    subtotal: paid,
    discount: 0,
    paid,
    createdAt,
    returns: [],
  });
  const all = [
    ...invoices,
    sale("HD3", "c2", 500_000, "2026-12-11T10:00:00+07:00"),
    sale("HD4", "c2", 100_000, "2026-12-13T10:00:00+07:00"),
    sale("HD5", "c3", 900_000, "2026-12-14T10:00:00+07:00"),
  ];
  const december = (iso: string) => iso.startsWith("2026-12");

  it("splits the period's totals by current rank, guests apart", () => {
    const rows = tierSalesReport(all, customers, december);
    expect(rows.map((r) => r.group)).toEqual(["vip", "gold", "silver", "member", "guest"]);
    const gold = rows.find((r) => r.group === "gold")!;
    expect([gold.buyers, gold.invoiceCount, gold.revenue, gold.averageInvoice]).toEqual([
      2, 3, 800_000, 266_666,
    ]);
    expect([gold.unitsSold, gold.refundTotal, gold.netRevenue]).toEqual([5, 80_000, 720_000]);
    expect(gold.top?.customer.id).toBe("c2");
    expect(rows.find((r) => r.group === "vip")).toMatchObject({
      invoiceCount: 0,
      revenue: 0,
      buyers: 0,
    });
    // HD2 (guest) is a November sale
    expect(rows.find((r) => r.group === "guest")!.invoiceCount).toBe(0);
    const overall = salesReport(all, products, december);
    expect(rows.reduce((s, r) => s + r.revenue, 0)).toBe(overall.revenue);
    expect(rows.reduce((s, r) => s + r.netRevenue, 0)).toBe(overall.netRevenue);
    expect(
      tierSalesReport(all, customers, () => true).find((r) => r.group === "guest")!.revenue,
    ).toBe(100_000);
  });

  it("ranks members by what they spent in the period, after refunds", () => {
    const spending = buyerSpending(all, customers, december);
    expect(spending.map((r) => [r.customer.id, r.orders, r.spend, r.refund, r.net])).toEqual([
      ["c3", 1, 900_000, 0, 900_000],
      ["c2", 2, 600_000, 0, 600_000],
      ["c1", 1, 200_000, 80_000, 120_000],
    ]);
    expect(topBuyers(spending, "gold").map((r) => r.customer.id)).toEqual(["c2", "c1"]);
    expect(topBuyers(spending, "all", 2).map((r) => r.customer.id)).toEqual(["c3", "c2"]);
    expect(buyerSpending(all, customers, (iso) => iso.startsWith("2026-11"))).toEqual([]);
  });

  it("counts new members and members who bought twice or more in the period", () => {
    const joined = [
      "2026-12-01T03:00:00.000Z",
      "2025-04-18T03:00:00.000Z",
      "2026-12-13T03:00:00.000Z",
    ];
    const members = customers.map((c, i) => ({ ...c, joinedAt: joined[i] ?? "" }));
    // December: c1 one order, c2 two orders, c3 one order; c1 and c3 joined in December
    expect(memberGrowth(all, members, december)).toEqual({
      members: 3,
      newMembers: 2,
      buyers: 3,
      repeatBuyers: 1,
    });
    expect(memberGrowth(all, members, (iso) => iso.startsWith("2026-11"))).toEqual({
      members: 3,
      newMembers: 0,
      buyers: 0,
      repeatBuyers: 0,
    });
  });
});
