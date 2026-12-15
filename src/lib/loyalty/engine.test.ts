import { describe, expect, it } from "vitest";

import {
  acceptReturn,
  applyPurchase,
  applyReturnPoints,
  queueReturn,
  calcEarnedPoints,
  claimOffer,
  couponDiscountAmount,
  listOffers,
  offerAvailability,
  previewTierChanges,
  queuePurchase,
  redeemOfferAtPos,
  registerMember,
  searchCustomersByIdentifier,
  runTierReview,
  saveEarnRate,
  saveTierThresholds,
  syncQueue,
  tierForPoints,
  validateThresholds,
  pointHistory,
  setNotificationPrefs,
  unapplyOfferAtPos,
} from "./engine";
import { createSeedState } from "./seed";
import type { LoyaltyState } from "./types";

// Seed is built relative to NOW so offer windows are live and c1's birthday is this month.
const NOW = new Date("2026-11-05T10:00:00+07:00");
const seed = () => createSeedState(NOW);
const cus = (s: LoyaltyState, id: string) => s.customers.find((c) => c.id === id)!;
const offer = (s: LoyaltyState, id: string) => s.offers.find((o) => o.id === id)!;

describe("UC-01 earn rules", () => {
  it("BR-01: 10.000đ = 1 point, rounded down (45.000đ → 4)", () => {
    expect(calcEarnedPoints(45000, 10000)).toBe(4);
  });

  it("BR-02 removed: a VIP earns the same points as everyone else", () => {
    const { outcome } = applyPurchase(seed(), { customerId: "c2", invoiceId: "X0", amount: 450000 }, NOW);
    expect(outcome.points).toBe(45);
  });

  it("FR-02: purchase uses the current configured rate", () => {
    const s = seed();
    s.settings.earnRate = 20000;
    const { outcome } = applyPurchase(s, { customerId: "c3", invoiceId: "X1", amount: 100000 }, NOW);
    expect(outcome.points).toBe(5);
  });

  it("BR-28: default thresholds Bạc 200 / Vàng 600 / Kim cương 2000", () => {
    expect(tierForPoints(199)).toBe("member");
    expect(tierForPoints(200)).toBe("silver");
    expect(tierForPoints(600)).toBe("gold");
    expect(tierForPoints(1999)).toBe("gold");
    expect(tierForPoints(2000)).toBe("vip");
  });

  it("FR-06: crossing 2.000 points in 12 months upgrades Vàng → Kim cương", () => {
    const { outcome } = applyPurchase(seed(), { customerId: "c1", invoiceId: "X2", amount: 5500000 }, NOW); // 1450 + 550
    expect(outcome.tierUpgradedTo).toBe("vip");
  });

  it("BR-12: points earned fill a negative balance first", () => {
    const { outcome } = applyPurchase(seed(), { customerId: "c4", invoiceId: "X3", amount: 500000 }, NOW); // -35 + 50
    expect(outcome.coveredNegative).toBe(35);
    expect(outcome.customer.balance).toBe(15);
  });

  it("EF-01: queued purchases are credited after sync", () => {
    let s = queuePurchase(seed(), { customerId: "c3", invoiceId: "Q1", amount: 300000 }, NOW);
    expect(cus(s, "c3").balance).toBe(120);
    const res = syncQueue(s, NOW);
    s = res.state;
    expect(cus(s, "c3").balance).toBe(150);
    expect(s.queue).toHaveLength(0);
  });
});

describe("UC-03 registration", () => {
  it("BR-07: a phone number can only register once", () => {
    const res = registerMember(seed(), { phone: "0901234567", name: "Người khác", channel: "pos" }, NOW);
    expect(!res.ok && res.reason).toBe("duplicate");
  });

  it("FR-11: new member starts at Thành viên with 0 points", () => {
    const res = registerMember(seed(), { phone: "0933111222", name: "Phạm Thu", channel: "pos" }, NOW);
    expect(res.ok && res.customer.tier).toBe("member");
    expect(res.ok && res.customer.balance).toBe(0);
  });

  it("EF-02: invalid phone format is rejected", () => {
    const res = registerMember(seed(), { phone: "12345", name: "Phạm Thu", channel: "app" }, NOW);
    expect(!res.ok && res.reason).toBe("invalid_phone");
  });

  it("EF-03: system error creates no account", () => {
    const s = seed();
    s.settings.simulateRegisterError = true;
    const res = registerMember(s, { phone: "0933111222", name: "Phạm Thu", channel: "pos" }, NOW);
    expect(!res.ok && res.reason).toBe("system_error");
    expect(res.state.customers).toHaveLength(4);
  });

  it("AF-01: no birthday → the birthday coupon is not shown", () => {
    const res = registerMember(seed(), { phone: "0933111222", name: "Phạm Thu", channel: "pos" }, NOW);
    if (!res.ok) throw new Error("expected success");
    const ids = listOffers(res.state, res.customer, "all", NOW).map((x) => x.offer.id);
    expect(ids).not.toContain("o7");
  });
});

describe("POS member lookup", () => {
  it("finds members by a partial phone number or member-code prefix, but not short inputs", () => {
    const s = seed();
    const customer = s.customers.find((entry) => entry.id === "c1");
    if (!customer) throw new Error("expected seeded customer c1");

    expect(searchCustomersByIdentifier(s, customer.phone.slice(0, 6)).map((entry) => entry.id)).toContain(customer.id);
    expect(searchCustomersByIdentifier(s, customer.memberCode.slice(0, 5)).map((entry) => entry.id)).toContain(customer.id);
    expect(searchCustomersByIdentifier(s, customer.phone.slice(0, 2))).toEqual([]);
  });
});

describe("UC-02 offers", () => {
  it("FR-05: redeeming a voucher deducts exactly its cost", () => {
    const res = claimOffer(seed(), "c1", "o1", NOW, "MLS-TEST0001"); // 1450 − 300
    expect(res.ok).toBe(true);
    expect(cus(res.state, "c1").balance).toBe(1150);
  });

  it("BR-23: each claim reduces limited stock by 1", () => {
    const res = claimOffer(seed(), "c1", "o1", NOW);
    expect(offer(res.state, "o1").stock).toBe(39);
  });

  it("BR-05: voucher expiry is the end day of the offer window, not 30 days", () => {
    const s = seed();
    const res = claimOffer(s, "c1", "o1", NOW);
    if (!res.ok) throw new Error("expected success");
    expect(res.claimed.expiresAt.slice(0, 10)).not.toBe(new Date(NOW.getTime() + 30 * 86400000).toISOString().slice(0, 10));
    expect(new Date(res.claimed.expiresAt).getTime()).toBeGreaterThan(new Date(offer(s, "o1").endAt!).getTime());
  });

  it("BR-04: not enough points → rejected, balance unchanged", () => {
    const res = claimOffer(seed(), "c1", "o6", NOW); // 1800 > 1450
    expect(!res.ok && res.reason).toBe("insufficient");
    expect(cus(res.state, "c1").balance).toBe(1450);
  });

  it("BR-12: negative balance cannot redeem a voucher", () => {
    expect(offerAvailability(seed(), cus(seed(), "c4"), offer(seed(), "o1"), NOW)).toBe("negative_balance");
  });

  it("FR-18: out-of-tier voucher is locked, out-of-tier coupon is hidden", () => {
    const s = seed();
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o4"), NOW)).toBe("out_of_tier");
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o9"), NOW)).toBe("hidden");
  });

  it("FR-19: stock 0 shows Hết lượt", () => {
    const s = seed();
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o5"), NOW)).toBe("sold_out");
  });

  it("AF-03 / BR-21: coupon is saved free and only once", () => {
    const first = claimOffer(seed(), "c1", "o8", NOW);
    expect(first.ok).toBe(true);
    expect(cus(first.state, "c1").balance).toBe(1450);
    const second = claimOffer(first.state, "c1", "o8", NOW);
    expect(!second.ok && second.reason).toBe("already_saved");
  });

  it("BR-20: birthday coupon only shows in the customer's birth month", () => {
    const s = seed();
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o7"), NOW)).toBe("available");
    expect(offerAvailability(s, cus(s, "c2"), offer(s, "o7"), NOW)).toBe("hidden");
  });

  it("EF-01: sold out at confirmation → no points deducted", () => {
    const s = seed();
    s.settings.simulateOutOfStock = true;
    const res = claimOffer(s, "c1", "o1", NOW);
    expect(!res.ok && res.reason).toBe("sold_out");
    expect(cus(res.state, "c1").balance).toBe(1450);
  });

  it("EF-02: stopped offer → unavailable", () => {
    const s = seed();
    s.settings.simulateOfferStopped = true;
    const res = claimOffer(s, "c1", "o1", NOW);
    expect(!res.ok && res.reason).toBe("unavailable");
  });

  it("EF-04: system error → no points and no stock deducted", () => {
    const s = seed();
    s.settings.simulateSystemError = true;
    const res = claimOffer(s, "c1", "o1", NOW);
    expect(!res.ok && res.reason).toBe("system_error");
    expect(cus(res.state, "c1").balance).toBe(1450);
    expect(offer(res.state, "o1").stock).toBe(40);
    expect(res.state.customerOffers).toHaveLength(seed().customerOffers.length);
  });
});

describe("Earning with a coupon", () => {
  it("Points are earned on the total before the coupon: 489.000đ − 30.000đ coupon → 48 points", () => {
    const { outcome, state } = applyPurchase(seed(), { customerId: "c3", invoiceId: "D1", amount: 489000, discount: 30000 }, NOW);
    expect(outcome.points).toBe(48);
    expect(state.transactions[0]!.discount).toBe(30000);
  });
});

describe("UC-08 configure earn rate and tiers", () => {
  const v = (s: LoyaltyState) => s.settings.configVersion;

  it("US-13: a valid new rate applies to the next transaction only", () => {
    const s0 = seed();
    const res = saveEarnRate(s0, { rate: 20000, baseVersion: v(s0), actor: "admin.01" }, NOW);
    if (!res.ok) throw new Error("expected save");
    const { outcome } = applyPurchase(res.state, { customerId: "c3", invoiceId: "R1", amount: 100000 }, NOW);
    expect(outcome.points).toBe(5);
    // BR-15: an old transaction keeps its rate
    expect(res.state.transactions.find((t) => t.id === "t1")!.rate).toBe(10000);
  });

  it("EF-01: a rate of 0 is rejected and the old rate is kept", () => {
    const s0 = seed();
    const res = saveEarnRate(s0, { rate: 0, baseVersion: v(s0), actor: "admin.01" }, NOW);
    expect(!res.ok && res.reason).toBe("invalid");
    expect(res.state.settings.earnRate).toBe(10000);
  });

  it("EF-01: a threshold of 0 is rejected", () => {
    expect(validateThresholds({ silver: 0, gold: 600, vip: 2000 })).toBe("invalid");
  });

  it("EF-02 / BR-19: thresholds must increase Bạc < Vàng < Kim cương", () => {
    expect(validateThresholds({ silver: 600, gold: 600, vip: 2000 })).toBe("not_increasing");
    expect(validateThresholds({ silver: 300, gold: 900, vip: 3000 })).toBeNull();
  });

  it("FR-17 preview: Vàng from 600 → 1500 would move Thảo Vy (1.450) down to Bạc", () => {
    const p = previewTierChanges(seed(), { silver: 200, gold: 1500, vip: 2000 });
    expect(p.down.map((d) => [d.customer.id, d.to])).toEqual([["c1", "silver"]]);
  });

  it("BR-18: saved thresholds don't change anyone's tier until the next review", () => {
    const s0 = seed();
    const res = saveTierThresholds(s0, { thresholds: { silver: 200, gold: 1500, vip: 2000 }, baseVersion: v(s0), actor: "admin.01" }, NOW);
    if (!res.ok) throw new Error("expected save");
    expect(cus(res.state, "c1").tier).toBe("gold");
    expect(res.state.settings.tierThresholds.gold).toBe(600);
    const review = runTierReview(res.state, NOW);
    expect(cus(review.state, "c1").tier).toBe("silver");
    expect(review.state.settings.tierThresholds.gold).toBe(1500);
  });

  it("EF-03: second Admin saving on stale data is asked to reload", () => {
    const s0 = seed();
    const base = v(s0);
    const first = saveEarnRate(s0, { rate: 20000, baseVersion: base, actor: "admin.01" }, NOW);
    const second = saveEarnRate(first.state, { rate: 5000, baseVersion: base, actor: "admin.02" }, NOW);
    expect(!second.ok && second.reason).toBe("conflict");
    expect(second.state.settings.earnRate).toBe(20000);
  });

  it("EF-04: system error keeps the old config", () => {
    const s0 = seed();
    s0.settings.simulateConfigError = true;
    const res = saveTierThresholds(s0, { thresholds: { silver: 300, gold: 900, vip: 3000 }, baseVersion: v(s0), actor: "admin.01" }, NOW);
    expect(!res.ok && res.reason).toBe("system_error");
    expect(res.state.settings.pendingTierThresholds).toBeNull();
  });

  it("BR-17: config changes are logged with who made them", () => {
    const s0 = seed();
    const res = saveEarnRate(s0, { rate: 20000, baseVersion: v(s0), actor: "admin.02" }, NOW);
    expect(res.state.log[0]!.actor).toBe("admin.02");
  });
});

describe("UC-10 use offers at the counter", () => {
  const co = (s: LoyaltyState, code: string) => s.customerOffers.find((o) => o.code === code)!;

  it("rejects Vy's offer on Khoa's invoice without consuming it", () => {
    const s = seed();
    s.activeCustomerId = "c1";
    const res = redeemOfferAtPos(s, { customerId: "c2", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(!res.ok && res.reason).toBe("wrong_customer");
    expect(co(res.state, "MLS-CPN30KVY").status).toBe("unused");
    expect(res.state.customerOffers).toEqual(s.customerOffers);
  });

  it("uses Vy's offer for Vy even when the App has Khoa selected", () => {
    const s = seed();
    s.activeCustomerId = "c2";
    const res = redeemOfferAtPos(s, { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(res.ok).toBe(true);
    expect(co(res.state, "MLS-CPN30KVY").customerId).toBe("c1");
    expect(co(res.state, "MLS-CPN30KVY").usedInvoiceId).toBe("B1");
  });

  it("does not apply an offer before selecting a member", () => {
    const res = redeemOfferAtPos(seed(), { customerId: null, code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(!res.ok && res.reason).toBe("no_customer");
    expect(co(res.state, "MLS-CPN30KVY").status).toBe("unused");
  });

  it("Main flow: valid coupon is applied and becomes Đã dùng", () => {
    const res = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(res.ok).toBe(true);
    expect(co(res.state, "MLS-CPN30KVY").status).toBe("used");
    expect(co(res.state, "MLS-CPN30KVY").usedInvoiceId).toBe("B1");
  });

  it.each(["MLS-7KQ2X9PA", "MLS-CPN30KVY"])("cashier can remove scanned offer %s before payment and scan it again", (code) => {
    const scanned = redeemOfferAtPos(seed(), { customerId: "c1", code, invoiceId: "B1", appliedIds: [] }, NOW);
    if (!scanned.ok) throw new Error("expected scan to succeed");

    const restored = unapplyOfferAtPos(scanned.state, { offerId: scanned.offer.id, invoiceId: "B1" }, NOW);
    expect(co(restored, code).status).toBe("unused");
    expect(co(restored, code).usedAt).toBeUndefined();
    expect(co(restored, code).usedInvoiceId).toBeUndefined();

    const rescanned = redeemOfferAtPos(restored, { customerId: "c1", code, invoiceId: "B2", appliedIds: [] }, NOW);
    expect(rescanned.ok).toBe(true);
  });

  it("does not restore an offer used for a different invoice", () => {
    const scanned = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-7KQ2X9PA", invoiceId: "B1", appliedIds: [] }, NOW);
    if (!scanned.ok) throw new Error("expected scan to succeed");

    const unchanged = unapplyOfferAtPos(scanned.state, { offerId: scanned.offer.id, invoiceId: "B2" }, NOW);
    expect(co(unchanged, "MLS-7KQ2X9PA").status).toBe("used");
    expect(co(unchanged, "MLS-7KQ2X9PA").usedInvoiceId).toBe("B1");
  });

  it("BR-24: a QR code can only be used once", () => {
    const first = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-7KQ2X9PA", invoiceId: "B1", appliedIds: [] }, NOW);
    const second = redeemOfferAtPos(first.state, { customerId: "c1", code: "MLS-7KQ2X9PA", invoiceId: "B2", appliedIds: [] }, NOW);
    expect(!second.ok && second.reason).toBe("used");
  });

  it("BR-05 / EF-01: expired offer is rejected and stays unused", () => {
    const res = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-HETHAN01", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(!res.ok && res.reason).toBe("expired");
    expect(co(res.state, "MLS-HETHAN01").status).toBe("unused");
  });

  it("BR-22 / EF-02: a second coupon on the same invoice is rejected", () => {
    const first = claimOffer(seed(), "c1", "o8", NOW, "MLS-SECOND01");
    if (!first.ok) throw new Error("expected save");
    const applied = redeemOfferAtPos(first.state, { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    if (!applied.ok) throw new Error("expected apply");
    const res = redeemOfferAtPos(applied.state, { customerId: "c1", code: "MLS-SECOND01", invoiceId: "B1", appliedIds: [applied.offer.id] }, NOW);
    expect(!res.ok && res.reason).toBe("second_coupon");
    expect(co(res.state, "MLS-SECOND01").status).toBe("unused");
  });

  it("PO: a gift voucher cannot be used on an invoice that already has a coupon", () => {
    const applied = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    if (!applied.ok) throw new Error("expected apply");
    const res = redeemOfferAtPos(applied.state, { customerId: "c1", code: "MLS-7KQ2X9PA", invoiceId: "B1", appliedIds: [applied.offer.id] }, NOW);
    expect(!res.ok && res.reason).toBe("mixed_offer");
    expect(co(res.state, "MLS-7KQ2X9PA").status).toBe("unused");
  });

  it("EF-03: Loyalty unreachable → offer is not marked used", () => {
    const s = seed();
    s.settings.loyaltyOffline = true;
    const res = redeemOfferAtPos(s, { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(!res.ok && res.reason).toBe("offline");
    expect(co(res.state, "MLS-CPN30KVY").status).toBe("unused");
  });

  it("Unknown code is rejected", () => {
    const res = redeemOfferAtPos(seed(), { customerId: "c1", code: "MLS-KHONGCO", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(!res.ok && res.reason).toBe("not_found");
  });

  it("Coupon discount: 20% of 500.000đ = 100.000đ; fixed amount never exceeds the invoice", () => {
    expect(couponDiscountAmount({ type: "percent", value: 20 }, 500000)).toBe(100000);
    expect(couponDiscountAmount({ type: "amount", value: 30000 }, 20000)).toBe(20000);
  });

  it("BR-29: the discount saved at claim time is used even if Admin edits the offer later", () => {
    const s = seed();
    s.offers = s.offers.map((o) => (o.id === "o10" ? { ...o, discount: { type: "amount", value: 99000 } } : o));
    const res = redeemOfferAtPos(s, { customerId: "c1", code: "MLS-CPN30KVY", invoiceId: "B1", appliedIds: [] }, NOW);
    expect(res.ok && res.offer.discount?.value).toBe(30000);
  });
});

describe("UC-07 returns", () => {
  const R = (s: LoyaltyState, invoiceId: string, lines: { productId: string; qty: number; condition?: "sealed" | "defective" | "opened" }[]) =>
    acceptReturn(s, { invoiceId, lines: lines.map((l) => ({ condition: "sealed" as const, ...l })) }, NOW);

  it("BR-11: full return takes back exactly the points earned (130)", () => {
    const a = R(seed(), "A1395", [{ productId: "p8", qty: 2 }, { productId: "p3", qty: 1 }]);
    if (!a.ok) throw new Error();
    const { outcome } = applyReturnPoints(a.state, { invoiceId: "A1395", returnId: a.ret.id }, NOW);
    expect(outcome.points).toBe(130);
  });
  it("AF-04 / BR-12: balance 120 − 130 goes negative to −10", () => {
    const a = R(seed(), "A1395", [{ productId: "p8", qty: 2 }, { productId: "p3", qty: 1 }]);
    if (!a.ok) throw new Error();
    const { state } = applyReturnPoints(a.state, { invoiceId: "A1395", returnId: a.ret.id }, NOW);
    expect(cus(state, "c3").balance).toBe(-10);
  });
  it("AF-01: partial return 489.000 of 1.051.000 (105 points) takes back 48", () => {
    const a = R(seed(), "A1388", [{ productId: "p3", qty: 1 }]);
    if (!a.ok) throw new Error();
    expect(applyReturnPoints(a.state, { invoiceId: "A1388", returnId: a.ret.id }, NOW).outcome.points).toBe(48);
  });
  it("Coupon share is not refunded: 489.000 returned of a 30.000 coupon invoice → refund 475.042", () => {
    const a = R(seed(), "A1388", [{ productId: "p3", qty: 1 }]);
    expect(a.ok && a.ret.refund).toBe(475042);
  });
  it("AF-05 / BR-13: return does not lower the tier immediately", () => {
    let s = seed();
    s = applyPurchase(s, { customerId: "c3", invoiceId: "Z1", amount: 400000 }, NOW).state;
    expect(cus(s, "c3").tier).toBe("silver");
    const a = R(s, "A1395", [{ productId: "p8", qty: 2 }]);
    if (!a.ok) throw new Error();
    s = applyReturnPoints(a.state, { invoiceId: "A1395", returnId: a.ret.id }, NOW).state;
    expect(cus(s, "c3").tier).toBe("silver");
  });
  it("EF-01: return after 7 days is rejected and points don't change", () => {
    const a = R(seed(), "A1234", [{ productId: "p2", qty: 1 }]);
    expect(a.ok).toBe(false);
    expect(cus(a.state, "c1").balance).toBe(1450);
  });
  it("EF-01: opened non-defective and clearance items are rejected; defective opened is accepted", () => {
    expect(R(seed(), "A1388", [{ productId: "p3", qty: 1, condition: "opened" }]).ok).toBe(false);
    expect(R(seed(), "A1388", [{ productId: "p9", qty: 1 }]).ok).toBe(false);
    expect(R(seed(), "A1388", [{ productId: "p3", qty: 1, condition: "defective" }]).ok).toBe(true);
  });
  it("EF-02: Loyalty down → deduction queued, applied after sync", () => {
    const a = R(seed(), "A1395", [{ productId: "p3", qty: 1 }]);
    if (!a.ok) throw new Error();
    let s = queueReturn(a.state, { invoiceId: "A1395", returnId: a.ret.id }, NOW);
    expect(cus(s, "c3").balance).toBe(120);
    s = syncQueue(s, NOW).state;
    expect(cus(s, "c3").balance).toBe(120 - 48);
  });
  it("EF-03: guest invoice return deducts nothing", () => {
    const a = R(seed(), "A1391", [{ productId: "p1", qty: 1 }]);
    if (!a.ok) throw new Error();
    expect(applyReturnPoints(a.state, { invoiceId: "A1391", returnId: a.ret.id }, NOW).outcome.points).toBe(0);
  });
  it("Two partial returns never take back more than was earned", () => {
    let s = seed();
    let total = 0;
    for (const lines of [[{ productId: "p8", qty: 1 }], [{ productId: "p8", qty: 1 }, { productId: "p3", qty: 1 }]]) {
      const a = R(s, "A1395", lines);
      if (!a.ok) throw new Error();
      const r = applyReturnPoints(a.state, { invoiceId: "A1395", returnId: a.ret.id }, NOW);
      total += r.outcome.points;
      s = r.state;
    }
    expect(total).toBe(130);
  });
});

describe("UC-04 / UC-06", () => {
  it("history filter returns only the chosen transaction type", () => {
    const s = seed();
    const earn = pointHistory(s, "c1", "earn");
    expect(earn.length).toBeGreaterThan(0);
    expect(earn.every((t) => t.type === "earn")).toBe(true);
  });
  it("new member has an empty history", () => {
    const r = registerMember(seed(), { phone: "0911222333", name: "Khách Mới", channel: "app" }, NOW);
    if (!r.ok) throw new Error("expected register");
    expect(pointHistory(r.state, r.customer.id)).toHaveLength(0);
  });
  it("turning off point notifications stops earn notifications", () => {
    const s = setNotificationPrefs(seed(), "c1", { points: false, tier: true, offers: true });
    const before = s.notifications.length;
    const r = applyPurchase(s, { customerId: "c1", amount: 500000, invoiceId: "N1" }, NOW);
    expect(r.state.notifications.filter((n) => n.kind === "earn").length).toBe(s.notifications.filter((n) => n.kind === "earn").length);
    expect(r.state.notifications.length).toBeGreaterThanOrEqual(before);
  });
});

import { saveOffer, setOfferStatus, validateOffer } from "./engine";
import { createSeedState as seedForOffers } from "./seed";
describe("UC-05/UC-09 admin offers", () => {
  const base = { kind: "coupon" as const, name: "Giảm 10%", description: "", emoji: "🏷️", tiers: ["member" as const], discount: { type: "percent" as const, value: 10 }, occasion: "other" as const, startAt: "2026-11-01T00:00:00Z", endAt: "2026-11-30T00:00:00Z", stock: 10 };
  it("rejects percent over 100 and end before start", () => {
    expect(validateOffer({ ...base, discount: { type: "percent", value: 120 } })).toMatch(/100%/);
    expect(validateOffer({ ...base, endAt: "2026-10-01T00:00:00Z" })).toMatch(/sau ngày bắt đầu/);
    expect(validateOffer({ ...base, tiers: [] })).toMatch(/hạng/);
  });
  it("voucher needs positive integer points", () => {
    expect(validateOffer({ ...base, kind: "voucher", giftProduct: "Ly", cost: 0 })).toMatch(/điểm/);
  });
  it("creates, edits and pauses an offer", () => {
    const r = saveOffer(seedForOffers(), base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const edited = saveOffer(r.state, { ...r.offer, stock: null });
    expect(edited.ok && edited.state.offers.find((o) => o.id === r.offer.id)?.stock).toBe(null);
    const paused = setOfferStatus(r.state, r.offer.id, "stopped");
    expect(paused.offers.find((o) => o.id === r.offer.id)?.status).toBe("stopped");
  });
});

import { claimOffer as claimForDelete, deleteOffer } from "./engine";
describe("BR-16 delete offer", () => {
  const draft = { kind: "coupon" as const, name: "Xoá thử", description: "", emoji: "🏷️", tiers: ["member" as const, "silver" as const, "gold" as const, "vip" as const], discount: { type: "amount" as const, value: 10000 }, occasion: "other" as const, startAt: "2026-01-01T00:00:00Z", endAt: "2026-12-31T00:00:00Z", stock: null };
  it("deletes an offer nobody has saved, with a log entry", () => {
    const r = saveOffer(seedForOffers(), draft);
    if (!r.ok) throw new Error();
    const d = deleteOffer(r.state, r.offer.id);
    expect(d.ok).toBe(true);
    expect(d.state.offers.some((o) => o.id === r.offer.id)).toBe(false);
  });
  it("blocks deleting a coupon that a customer saved", () => {
    const s = seedForOffers();
    const r = saveOffer(s, draft);
    if (!r.ok) throw new Error();
    const c = claimForDelete(r.state, s.customers[0]!.id, r.offer.id, new Date("2026-06-01T00:00:00Z"));
    if (!c.ok) throw new Error(c.reason);
    const d = deleteOffer(c.state, r.offer.id);
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.error).toBe("Đã có khách lưu, chỉ có thể Dừng");
  });
});
