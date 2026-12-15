import { describe, expect, it } from "vitest";

import type { Customer, Offer, PointBucket } from "@/lib/loyalty/types";
import { bucketStatus, inPeriod, matchesMemberStatus, offerStatus, paginate } from "./views";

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

  it("derives an offer's displayed status", () => {
    expect(offerStatus(offer({}), now)).toBe("active");
    expect(offerStatus(offer({ status: "stopped", stock: 0 }), now)).toBe("stopped");
    expect(offerStatus(offer({ endAt: "2026-12-10T23:59:59+07:00" }), now)).toBe("expired");
    expect(offerStatus(offer({ stock: 0 }), now)).toBe("empty");
    expect(offerStatus(offer({ startAt: "2026-12-20T00:00:00+07:00" }), now)).toBe("upcoming");
    expect(offerStatus(offer({ stock: null }), now)).toBe("active");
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
});
