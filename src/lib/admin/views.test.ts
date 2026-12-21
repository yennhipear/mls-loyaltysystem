import { describe, expect, it } from "vitest";

import type { Customer, Offer, PointBucket } from "@/lib/loyalty/types";
import {
  bucketStatus,
  bucketSummary,
  inAdminDateFilter,
  inDateRange,
  inPeriod,
  matchesMemberStatus,
  memberSummary,
  offerStatus,
  offerSummary,
  paginate,
  vietnamDateKey,
  sortByNumber,
  transactionSummary,
} from "./views";

const now = new Date("2026-12-15T09:00:00+07:00");
const offer = (patch: Partial<Offer>): Offer => ({
  id: "o",
  kind: "coupon",
  name: "x",
  description: "",
  emoji: "🏷️",
  tiers: ["member"],
  stock: 10,
  status: "active",
  version: 1,
  startAt: "2026-12-01T00:00:00+07:00",
  endAt: "2026-12-31T23:59:59+07:00",
  ...patch,
});

describe("admin views", () => {
  it("totals each transaction type across all filtered pages, using positive deduction amounts", () => {
    const rows = [
      ...Array.from({ length: 16 }, () => ({ type: "earn" as const, points: 100 })),
      { type: "redeem" as const, points: -200 },
      { type: "reversal" as const, points: -50 },
      { type: "expire" as const, points: -30 },
    ];
    expect(paginate(rows, 1, 15).items).toHaveLength(15);
    expect(transactionSummary(rows)).toEqual({ total: 19, earned: 1600, redeemed: 200, reversed: 50, expired: 30 });
    expect(transactionSummary(rows.filter((tx) => tx.type === "reversal"))).toEqual({ total: 1, earned: 0, redeemed: 0, reversed: 50, expired: 0 });
    expect(transactionSummary([])).toEqual({ total: 0, earned: 0, redeemed: 0, reversed: 0, expired: 0 });
  });

  it("totals bucket points by expiry state and distinct members before paging", () => {
    const base: PointBucket = { id: "b", customerId: "c", month: "2025-12", earned: 100, remaining: 80, expiresAt: "2026-12-31T23:59:59+07:00" };
    const rows = [
      ...Array.from({ length: 16 }, (_, i) => ({ ...base, id: `b${i}` })),
      { ...base, id: "soon", expiresAt: "2026-12-22T23:59:59+07:00", remaining: 20 },
      { ...base, id: "overdue", expiresAt: "2026-11-30T23:59:59+07:00", remaining: 40 },
      { ...base, id: "swept", customerId: "c2", sweptAt: "2026-12-01T00:00:00+07:00", remaining: 0, expiredPoints: 70 },
      { ...base, id: "zero", customerId: "c2", sweptAt: "2026-12-01T00:00:00+07:00", remaining: 0 },
    ];
    expect(paginate(rows, 1, 15).items).toHaveLength(15);
    expect(bucketSummary(rows, now)).toEqual({ total: 20, members: 2, remaining: 1340, soon: 20, overdue: 40, expired: 70 });
    expect(bucketSummary(rows.filter((b) => bucketStatus(b, now) === "overdue"), now)).toEqual({ total: 1, members: 1, remaining: 40, soon: 0, overdue: 40, expired: 0 });
    expect(bucketSummary([], now)).toEqual({ total: 0, members: 0, remaining: 0, soon: 0, overdue: 0, expired: 0 });
  });

  it("pages rows and clamps an out-of-range page", () => {
    const rows = Array.from({ length: 23 }, (_, i) => i);
    expect(paginate(rows, 1, 10)).toMatchObject({
      page: 1,
      pageCount: 3,
      start: 1,
      end: 10,
      total: 23,
    });
    expect(paginate(rows, 9, 10)).toMatchObject({ page: 3, start: 21, end: 23 });
    expect(paginate([], 2, 10)).toMatchObject({ page: 1, pageCount: 1, start: 0, end: 0 });
  });

  it("filters by Vietnamese calendar day", () => {
    expect(inPeriod("2026-12-15T00:05:00+07:00", "today", now)).toBe(true);
    expect(inPeriod("2026-12-14T23:55:00+07:00", "today", now)).toBe(false);
    expect(inPeriod("2026-12-09T08:00:00+07:00", "7d", now)).toBe(true);
    expect(inPeriod("2026-12-08T23:00:00+07:00", "7d", now)).toBe(false);
    expect(inPeriod("2026-11-16T08:00:00+07:00", "30d", now)).toBe(true);
    expect(inPeriod("2026-11-15T08:00:00+07:00", "30d", now)).toBe(false);
    expect(inPeriod("2020-01-01T00:00:00+07:00", "all", now)).toBe(true);
  });

  it("filters an inclusive calendar range on Vietnamese days", () => {
    expect(vietnamDateKey("2026-12-31T17:30:00Z")).toBe("2027-01-01");
    expect(inDateRange("2026-12-10T00:00:00+07:00", "2026-12-10", "2026-12-12")).toBe(true);
    expect(inDateRange("2026-12-12T23:59:59+07:00", "2026-12-10", "2026-12-12")).toBe(true);
    expect(inDateRange("2026-12-13T00:00:00+07:00", "2026-12-10", "2026-12-12")).toBe(false);
    expect(inDateRange("2026-12-11T12:00:00+07:00", "2026-12-11")).toBe(true);
    expect(inDateRange("2026-12-12T12:00:00+07:00", "2026-12-11")).toBe(false);
  });

  it("applies year, month and custom range filters to the same report predicate", () => {
    expect(
      inAdminDateFilter("2026-11-20T10:00:00+07:00", { mode: "month", year: 2026, month: 11 }, now),
    ).toBe(true);
    expect(
      inAdminDateFilter("2026-11-20T10:00:00+07:00", { mode: "month", year: 2026, month: null }, now),
    ).toBe(true);
    expect(
      inAdminDateFilter("2026-11-20T10:00:00+07:00", { mode: "month", year: 2026, month: 12 }, now),
    ).toBe(false);
    expect(
      inAdminDateFilter(
        "2026-12-10T10:00:00+07:00",
        { mode: "range", from: "2026-12-01", to: "2026-12-15" },
        now,
      ),
    ).toBe(true);
    expect(
      inAdminDateFilter("2026-12-15T09:00:00+07:00", { mode: "period", period: "today" }, now),
    ).toBe(true);
  });

  it("derives an offer's displayed status", () => {
    expect(offerStatus(offer({}), now)).toBe("active");
    expect(offerStatus(offer({ status: "stopped", stock: 0 }), now)).toBe("stopped");
    expect(offerStatus(offer({ endAt: "2026-12-10T23:59:59+07:00" }), now)).toBe("expired");
    expect(offerStatus(offer({ stock: 0 }), now)).toBe("empty");
    expect(offerStatus(offer({ startAt: "2026-12-20T00:00:00+07:00" }), now)).toBe("upcoming");
    expect(offerStatus(offer({ stock: null }), now)).toBe("active");
  });

  it("totals all filtered offers and only their claims, independently of paging", () => {
    const rows = Array.from({ length: 11 }, (_, i) => offer({ id: `o${i}`, stock: 2 }));
    const claims = [
      { offerId: "o0", status: "unused" as const },
      { offerId: "o10", status: "used" as const },
      { offerId: "outside", status: "used" as const },
    ];
    expect(offerSummary(rows, claims, now)).toEqual({
      total: 11, active: 11, remaining: 22, unlimited: 0, issued: 2, used: 1, empty: 0,
    });
    expect(paginate(rows, 1, 10).items).toHaveLength(10);
    expect(offerSummary(rows.filter((o) => o.id === "o10"), claims, now)).toMatchObject({
      total: 1, remaining: 2, issued: 1, used: 1,
    });
  });

  it("separates unlimited allocations from finite stock and counts depleted offers", () => {
    expect(offerSummary([
      offer({ stock: null }),
      offer({ id: "empty", stock: 0 }),
      offer({ id: "stopped", status: "stopped", stock: 5 }),
    ], [], now)).toEqual({
      total: 3, active: 1, remaining: 5, unlimited: 1, issued: 0, used: 0, empty: 1,
    });
    expect(offerSummary([], [], now)).toEqual({
      total: 0, active: 0, remaining: 0, unlimited: 0, issued: 0, used: 0, empty: 0,
    });
  });

  it("groups point buckets by expiry state", () => {
    const b = (patch: Partial<PointBucket>): PointBucket => ({
      id: "b",
      customerId: "c",
      month: "2025-12",
      earned: 100,
      remaining: 100,
      expiresAt: "2026-12-31T23:59:59+07:00",
      ...patch,
    });
    expect(bucketStatus(b({}), now)).toBe("valid");
    expect(bucketStatus(b({ expiresAt: "2026-12-22T23:59:59+07:00" }), now)).toBe("soon");
    expect(bucketStatus(b({ expiresAt: "2026-11-30T23:59:59+07:00" }), now)).toBe("overdue");
    expect(
      bucketStatus(
        b({ expiresAt: "2026-11-30T23:59:59+07:00", sweptAt: "2026-12-01T00:00:00+07:00" }),
        now,
      ),
    ).toBe("swept");
  });

  it("matches members by account status", () => {
    const c = { balance: 10 } as Customer;
    expect(matchesMemberStatus(c, "normal")).toBe(true);
    expect(matchesMemberStatus({ ...c, balance: -5 }, "negative")).toBe(true);
    expect(matchesMemberStatus({ ...c, balance: -5 }, "normal")).toBe(false);
    expect(matchesMemberStatus({ ...c, restrictions: { blockRedeem: true } }, "restricted")).toBe(
      true,
    );
  });

  it("totals member columns across pages and averages over every filtered member", () => {
    const rows = Array.from({ length: 14 }, (_, i) => ({
      cycleOrders: i === 0 ? 0 : 3,
      cycleSpend: i === 0 ? 0 : 1_864_384,
      balance: i === 0 ? -100 : 1000,
    }));
    expect(paginate(rows, 1, 10).items).toHaveLength(10);
    expect(memberSummary(rows)).toEqual({
      total: 14, orders: 39, spend: 24_236_992, points: 12_900,
      averageOrders: 39 / 14, averageSpend: 24_236_992 / 14,
    });
    expect(memberSummary(rows.filter((c) => c.cycleOrders === 0))).toEqual({
      total: 1, orders: 0, spend: 0, points: -100, averageOrders: 0, averageSpend: 0,
    });
  });

  it("returns zero totals and averages for an empty member filter", () => {
    expect(memberSummary([])).toEqual({
      total: 0, orders: 0, spend: 0, points: 0, averageOrders: 0, averageSpend: 0,
    });
  });
});

describe("number columns", () => {
  it("sorts high to low and low to high, rows without a value last", () => {
    const rows = [{ n: 5 }, { n: null }, { n: -2 }, { n: 40 }];
    expect(sortByNumber(rows, (r) => r.n, "desc").map((r) => r.n)).toEqual([40, 5, -2, null]);
    expect(sortByNumber(rows, (r) => r.n, "asc").map((r) => r.n)).toEqual([-2, 5, 40, null]);
  });
});
