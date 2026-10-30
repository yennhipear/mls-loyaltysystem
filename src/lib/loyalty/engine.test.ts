import { describe, expect, it } from "vitest";

import { applyPurchase, calcEarnedPoints, redeemVoucher, registerMember, syncQueue, queuePurchase, tierForPoints } from "./engine";
import { createSeedState } from "./seed";

const NOW = new Date("2026-10-30T10:00:00+07:00");

describe("UC-01 earn rules", () => {
  it("BR-01: 10.000đ = 1 point, rounded down (45.000đ → 4)", () => {
    expect(calcEarnedPoints(45000, 10000, false, false).total).toBe(4);
  });

  it("BR-02: VIP gets double points while the VIP promo is active", () => {
    expect(calcEarnedPoints(450000, 10000, true, true).total).toBe(90);
  });

  it("FR-07: non-VIP does not get double points during the promo", () => {
    expect(calcEarnedPoints(450000, 10000, false, true).total).toBe(45);
  });

  it("FR-02: purchase uses the current configured rate", () => {
    const s = createSeedState();
    s.settings.earnRate = 20000;
    const { outcome } = applyPurchase(s, { customerId: "c3", invoiceId: "X1", amount: 100000 }, NOW);
    expect(outcome.points).toBe(5);
  });

  it("FR-06: crossing 4.000 points in 12 months upgrades Gold → VIP", () => {
    const s = createSeedState(); // c1: Gold, earned12m 2450
    const { outcome } = applyPurchase(s, { customerId: "c1", invoiceId: "X2", amount: 15500000 }, NOW);
    expect(outcome.tierUpgradedTo).toBe("vip");
    expect(tierForPoints(3999)).toBe("gold");
  });

  it("EF-01: queued purchases are credited after sync", () => {
    let s = createSeedState();
    s = queuePurchase(s, { customerId: "c3", invoiceId: "Q1", amount: 300000 }, NOW);
    expect(s.customers.find((c) => c.id === "c3")!.balance).toBe(320);
    const res = syncQueue(s, NOW);
    expect(res.state.customers.find((c) => c.id === "c3")!.balance).toBe(350);
    expect(res.state.queue).toHaveLength(0);
  });
});

describe("UC-03 registration", () => {
  it("BR-07: a phone number can only register once", () => {
    const res = registerMember(createSeedState(), "0901234567", "Người khác", NOW);
    expect(res.ok).toBe(false);
  });

  it("FR-11: new member starts at Thành viên with 0 points", () => {
    const res = registerMember(createSeedState(), "0933111222", "Phạm Thu", NOW);
    expect(res.ok && res.customer.tier).toBe("member");
    expect(res.ok && res.customer.balance).toBe(0);
  });
});

describe("UC-02 redeem rules", () => {
  it("FR-05: balance drops by exactly the voucher cost", () => {
    const res = redeemVoucher(createSeedState(), "c1", "v1", NOW, "MLS-TEST0001");
    expect(res.ok).toBe(true);
    expect(res.state.customers.find((c) => c.id === "c1")!.balance).toBe(1950);
  });

  it("BR-05: voucher expires 30 days after redemption", () => {
    const res = redeemVoucher(createSeedState(), "c1", "v1", NOW);
    if (!res.ok) throw new Error("expected success");
    expect(new Date(res.voucher.expiresAt).getTime() - NOW.getTime()).toBe(30 * 86400000);
  });

  it("AF-01 / BR-04: not enough points is rejected and balance is unchanged", () => {
    const res = redeemVoucher(createSeedState(), "c1", "v9", NOW); // 4.500 > 2.450
    expect(res.ok).toBe(false);
    expect(!res.ok && res.reason).toBe("insufficient");
    expect(res.state.customers.find((c) => c.id === "c1")!.balance).toBe(2450);
  });

  it("AF-01 / US-06: suggestions only include vouchers the customer can afford", () => {
    const res = redeemVoucher(createSeedState(), "c1", "v9", NOW);
    expect(!res.ok && res.suggestions.every((v) => v.cost <= 2450)).toBe(true);
  });

  it("AF-02: non-VIP cannot redeem a VIP-only voucher", () => {
    const res = redeemVoucher(createSeedState(), "c1", "v5", NOW);
    expect(!res.ok && res.reason).toBe("vip_locked");
  });

  it("EF-01: sold out at confirmation → no points deducted", () => {
    const s = createSeedState();
    s.settings.simulateOutOfStock = true;
    const res = redeemVoucher(s, "c1", "v1", NOW);
    expect(!res.ok && res.reason).toBe("out_of_stock");
    expect(res.state.customers.find((c) => c.id === "c1")!.balance).toBe(2450);
  });

  it("EF-02: system error rolls back — no points deducted, no code issued", () => {
    const s = createSeedState();
    s.settings.simulateSystemError = true;
    const res = redeemVoucher(s, "c1", "v1", NOW);
    expect(!res.ok && res.reason).toBe("system_error");
    expect(res.state.customers.find((c) => c.id === "c1")!.balance).toBe(2450);
    expect(res.state.customerVouchers).toHaveLength(1);
  });
});
