import { describe, expect, it } from "vitest";

import {
  acceptReturn,
  applyPurchase,
  applyReturnPoints,
  bucketExpiry,
  calcEarnedPoints,
  claimOffer,
  couponDiscountAmount,
  customerBuckets,
  cycleOf,
  deleteOffer,
  effectiveCycleEnd,
  finalizeInvoiceOffers,
  initializeProgram,
  listOffers,
  myOfferState,
  nextExpiringBucket,
  offerAvailability,
  pointHistory,
  queuePurchase,
  recordSale,
  redeemOfferAtPos,
  redeemVoucherGift,
  refundFor,
  registerMember,
  releaseExpiredHolds,
  resolveRiskFlag,
  returnPointsFor,
  runCycleClose,
  runExpirySweep,
  runReminders,
  saveEarnRate,
  saveOffer,
  saveTierRules,
  searchCustomersByIdentifier,
  setNotificationPrefs,
  spendableBalance,
  syncQueue,
  tierForProgress,
  tierProgress,
  unapplyOfferAtPos,
  validateOffer,
  validateTierRules,
  verifyOtp,
  DEFAULT_NOTIF_PREFS,
  DEFAULT_TIER_RULES,
  type OfferDraft,
} from "./engine";
import { createSeedState } from "./seed";
import type { LoyaltyState } from "./types";

// Seed is built relative to NOW (cycle 01/07–31/12/2026) so offers are live and Vy's birthday is this month.
const NOW = new Date("2026-11-05T10:00:00+07:00");
const at = (s: string) => new Date(`${s}+07:00`);
const seed = () => createSeedState(NOW);
const cus = (s: LoyaltyState, id: string) => s.customers.find((c) => c.id === id)!;
const offer = (s: LoyaltyState, id: string) => s.offers.find((o) => o.id === id)!;
const mine = (s: LoyaltyState, code: string) => s.customerOffers.find((o) => o.code === code)!;
const patch = (s: LoyaltyState, id: string, p: Partial<LoyaltyState["customers"][number]>): LoyaltyState => ({ ...s, customers: s.customers.map((c) => (c.id === id ? { ...c, ...p } : c)) });
/** POS sale of one product line, then the earn */
function sell(s: LoyaltyState, invoiceId: string, customerId: string, lines: [string, number, number][], discount = 0, when = NOW) {
  const sold = recordSale(s, { invoiceId, customerId, lines: lines.map(([productId, price, qty]) => ({ productId, name: productId, price, qty })), discount }, when);
  const paid = sold.invoices.find((i) => i.id === invoiceId)!.paid;
  return applyPurchase(sold, { customerId, invoiceId, amount: paid, ...(discount ? { discount } : {}) }, when);
}
function giveBack(s: LoyaltyState, invoiceId: string, lines: [string, number][], when = NOW) {
  const r = acceptReturn(s, { invoiceId, lines: lines.map(([productId, qty]) => ({ productId, qty, condition: "sealed" as const })) }, when);
  if (!r.ok) throw new Error(r.reason);
  return { ret: r.ret, ...applyReturnPoints(r.state, { invoiceId, returnId: r.ret.id }, when) };
}

describe("Earning points", () => {
  it("BR-01: 1.000đ = 1 point, rounded down (45.000đ → 45, 45.999đ → 45)", () => {
    expect(calcEarnedPoints(45000, 1000)).toBe(45);
    expect(calcEarnedPoints(45999, 1000)).toBe(45);
    expect(seed().settings.earnRate).toBe(1000);
  });

  it("BR-31: points are earned on what is paid after the coupon (489.000đ − 30.000đ → 459)", () => {
    const { outcome } = sell(seed(), "T1", "c3", [["p3", 489000, 1]], 30000);
    expect(outcome.points).toBe(459);
  });

  it("VIP x2 stays removed: a Kim cương member earns the same as everyone", () => {
    expect(sell(seed(), "T1", "c2", [["p1", 300000, 1]]).outcome.points).toBe(300);
  });

  it("BR-32: an invoice sent twice adds points and a notification only once", () => {
    const first = sell(seed(), "T1", "c3", [["p1", 300000, 1]]);
    const again = applyPurchase(first.state, { customerId: "c3", invoiceId: "T1", amount: 300000 }, NOW);
    expect(again.outcome.duplicate).toBe(true);
    expect(cus(again.state, "c3").balance).toBe(cus(first.state, "c3").balance);
    expect(again.state.notifications.length).toBe(first.state.notifications.length);
  });

  it("BR-15: a queued sale keeps the rate POS recorded, even if Admin changes the rate before sync", () => {
    let s = queuePurchase({ ...seed(), settings: { ...seed().settings, loyaltyOffline: true } }, { customerId: "c3", invoiceId: "T1", amount: 300000 }, NOW);
    const saved = saveEarnRate(s, { rate: 2000, baseVersion: s.settings.configVersion, actor: "admin.01" }, NOW);
    expect(saved.ok).toBe(true);
    s = syncQueue(saved.state, NOW).state;
    expect(s.transactions.find((t) => t.invoiceId === "T1")?.points).toBe(300);
    // a sale recorded after the change uses the new rate
    expect(sell(s, "T2", "c3", [["p1", 300000, 1]]).outcome.points).toBe(150);
  });

  it("BR-12: new points fill a negative balance first (Hà −791, earns 1.000 → 209)", () => {
    const { state, outcome } = sell(seed(), "T1", "c4", [["p1", 1000000, 1]]);
    expect(outcome.coveredNegative).toBe(791);
    expect(cus(state, "c4").balance).toBe(209);
    expect(cus(state, "c4").debt).toBe(0);
  });
});

describe("Monthly point buckets", () => {
  it("BR-34: points earned in 01/2026 expire at the end of 31/01/2027", () => {
    expect(bucketExpiry("2026-01").toISOString()).toBe(at("2027-01-31T23:59:59.999").toISOString());
  });

  it("exchanging a voucher takes points from the oldest bucket first", () => {
    const s = seed();
    const before = customerBuckets(s, "c1").map((b) => b.remaining);
    expect(before).toEqual([900, 489, 3650, 1021]);
    const r = claimOffer(s, "c1", "o3", NOW); // 5.000 points
    expect(r.ok).toBe(true);
    expect(customerBuckets(r.state, "c1").map((b) => b.remaining)).toEqual([0, 0, 39, 1021]);
    expect(cus(r.state, "c1").balance).toBe(1060);
  });

  it("points past their expiry can't be exchanged even before the expiry job runs", () => {
    const s = seed();
    const dec1 = at("2026-12-01T08:00:00");
    expect(spendableBalance(s, "c1", NOW)).toBe(6060);
    expect(spendableBalance(s, "c1", dec1)).toBe(5160);
  });

  it("nextExpiringBucket returns only the soonest expiry group and merges legacy points with the same expiry month", () => {
    const s = seed();
    const legacy = s.buckets.find((b) => b.customerId === "c2" && b.month === "legacy")!;
    const sameMonth = { id: "bk_c2_same", customerId: "c2", month: "2026-06", earned: 500, remaining: 500, expiresAt: legacy.expiresAt };
    const merged = { ...s, buckets: [...s.buckets, sameMonth] };
    expect(nextExpiringBucket(merged, "c2", NOW)).toEqual({ points: 12500, expiresAt: legacy.expiresAt });
    // A bucket expiring earlier than legacy wins
    const earlierExp = bucketExpiry("2025-12").toISOString();
    const withEarlier = { ...merged, buckets: [...merged.buckets, { id: "bk_c2_early", customerId: "c2", month: "2025-12", earned: 899, remaining: 899, expiresAt: earlierExp }] };
    expect(nextExpiringBucket(withEarlier, "c2", NOW)).toEqual({ points: 899, expiresAt: earlierExp });
  });

  it("UC-12: the expiry job removes only what is left, keeps the rank, and does nothing when run again", () => {
    const dec1 = at("2026-12-01T00:00:05");
    const swept = runExpirySweep(seed(), dec1);
    expect(swept.points).toBe(900);
    expect(cus(swept.state, "c1").balance).toBe(5160);
    expect(cus(swept.state, "c1").tier).toBe("gold");
    expect(pointHistory(swept.state, "c1", "deduct")[0]).toMatchObject({ type: "expire", points: -900 });
    expect(cus(swept.state, "c4").balance).toBe(-791); // a negative balance is never pushed further down
    const again = runExpirySweep(swept.state, dec1);
    expect(again.buckets).toBe(0);
    expect(cus(again.state, "c1").balance).toBe(5160);
  });

  it("expiry reminders go out exactly 7 days and 1 day before, once each", () => {
    const seven = runReminders(seed(), at("2026-11-23T09:00:00"));
    expect(seven.state.notifications.filter((n) => n.kind === "expiry_reminder" && n.customerId === "c1").length).toBe(1);
    expect(runReminders(seven.state, at("2026-11-23T18:00:00")).sent).toBe(0);
    expect(runReminders(seven.state, at("2026-11-25T09:00:00")).sent).toBe(0);
    const one = runReminders(seven.state, at("2026-11-29T09:00:00"));
    expect(one.state.notifications.filter((n) => n.kind === "expiry_reminder" && n.customerId === "c1").length).toBe(2);
  });
});

describe("Ranks: orders AND spend in a six-month cycle", () => {
  it("BR-40 defaults: Bạc 3 & 1.000.000đ, Vàng 10 & 4.000.000đ, Kim cương 15 & 7.000.000đ — both are required", () => {
    expect(DEFAULT_TIER_RULES).toEqual({ silver: { orders: 3, spend: 1000000 }, gold: { orders: 10, spend: 4000000 }, vip: { orders: 15, spend: 7000000 } });
    expect(tierForProgress(3, 1000000)).toBe("silver");
    expect(tierForProgress(3, 999999)).toBe("member");
    expect(tierForProgress(2, 9000000)).toBe("member");
    expect(tierForProgress(10, 4000000)).toBe("gold");
    expect(tierForProgress(15, 6999999)).toBe("gold");
    expect(tierForProgress(15, 7000000)).toBe("vip");
  });

  it("cycles are fixed: 01/01–30/06 and 01/07–31/12", () => {
    expect(cycleOf(at("2026-06-30T23:59:59")).id).toBe("2026-H1");
    expect(cycleOf(at("2026-07-01T00:00:00")).id).toBe("2026-H2");
    expect(cycleOf(NOW).end.toISOString()).toBe(at("2026-12-31T23:59:59.999").toISOString());
  });

  it("BR-41: an invoice under 50.000đ adds spend and points but is not counted as an order", () => {
    const { state, outcome } = sell(seed(), "T1", "c3", [["p39", 40000, 1]]);
    expect(outcome.countedOrder).toBe(false);
    expect(outcome.points).toBe(40);
    expect(cus(state, "c3").cycleOrders).toBe(2);
    expect(cus(state, "c3").cycleSpend).toBe(1694000);
    expect(sell(seed(), "T2", "c3", [["p1", 50000, 1]]).outcome.countedOrder).toBe(true);
  });

  it("BR-42: the third valid order moves Nam up to Bạc immediately", () => {
    expect(cus(seed(), "c3").tier).toBe("member");
    const { state, outcome } = sell(seed(), "T1", "c3", [["p1", 100000, 1]]);
    expect(outcome.tierUpgradedTo).toBe("silver");
    expect(cus(state, "c3").tier).toBe("silver");
    expect(cus(state, "c3").retainedTier).toBe("member");
  });

  it("BR-42: a member can jump straight to the highest rank reached", () => {
    const s = patch(seed(), "c3", { cycleOrders: 14, cycleSpend: 6900000 });
    expect(sell(s, "T1", "c3", [["p1", 200000, 1]]).outcome.tierUpgradedTo).toBe("vip");
  });

  it("the app shows what is missing to move up and to keep the rank", () => {
    const vy = tierProgress(cus(seed(), "c1")); // Vàng (retained), 4 orders, 5.160.000đ
    expect(vy.next?.id).toBe("vip");
    expect(vy.up).toMatchObject({ ordersRemaining: 11, spendRemaining: 1840000 });
    expect(vy.keep).toMatchObject({ ordersRemaining: 6, spendRemaining: 0, met: false });
    expect(tierProgress(cus(seed(), "c3")).up).toMatchObject({ ordersRemaining: 1, spendRemaining: 0 });
  });

  it("BR-19: rank rules must be positive and strictly increasing in both orders and spend", () => {
    expect(validateTierRules(DEFAULT_TIER_RULES, 50000)).toBeNull();
    expect(validateTierRules({ ...DEFAULT_TIER_RULES, silver: { orders: 0, spend: 1000000 } }, 50000)).toBe("invalid");
    expect(validateTierRules(DEFAULT_TIER_RULES, 0)).toBe("invalid");
    expect(validateTierRules({ ...DEFAULT_TIER_RULES, gold: { orders: 3, spend: 4000000 } }, 50000)).toBe("not_increasing");
    expect(validateTierRules({ ...DEFAULT_TIER_RULES, vip: { orders: 15, spend: 4000000 } }, 50000)).toBe("not_increasing");
  });

  it("BR-18: new rank rules wait for the next cycle; a second Admin on stale data must reload", () => {
    const s = seed();
    const easier = { silver: { orders: 2, spend: 500000 }, gold: { orders: 10, spend: 4000000 }, vip: { orders: 15, spend: 7000000 } };
    const saved = saveTierRules(s, { rules: easier, minOrderValue: 60000, baseVersion: 1, actor: "admin.01" }, NOW);
    expect(saved.ok).toBe(true);
    expect(saved.state.settings.tierRules).toEqual(DEFAULT_TIER_RULES);
    expect(cus(saved.state, "c3").tier).toBe("member"); // Nam has 2 orders but the new rule is not in force yet
    expect(saveTierRules(saved.state, { rules: easier, minOrderValue: 60000, baseVersion: 1, actor: "admin.02" }, NOW)).toMatchObject({ ok: false, reason: "conflict" });
    const closed = runCycleClose(saved.state, at("2027-01-01T00:00:05")).state;
    expect(closed.settings.tierRules).toEqual(easier);
    expect(closed.settings.minOrderValue).toBe(60000);
    expect(closed.settings.pendingTierRules).toBeNull();
  });

  it("config changes are logged with who made them and the values before and after", () => {
    const r = saveEarnRate(seed(), { rate: 2000, baseVersion: 1, actor: "admin.02" }, NOW);
    expect(r.state.log[0]).toMatchObject({ actor: "admin.02", before: "1.000đ = 1 điểm", after: "2.000đ = 1 điểm" });
  });
});

describe("UC-11 cycle close", () => {
  const JAN1 = at("2027-01-01T00:00:05");

  it("sets the retained rank from the cycle's progress, resets progress and leaves the wallet alone", () => {
    const r = runCycleClose(seed(), JAN1);
    expect(r.closed).toBe(1);
    expect(r.state.settings.currentCycleId).toBe("2027-H1");
    // Vy: 4 orders & 5.160.000đ → Bạc; Khoa: 1 order → Thành viên
    expect(cus(r.state, "c1")).toMatchObject({ tier: "silver", retainedTier: "silver", cycleOrders: 0, cycleSpend: 0, balance: 6060 });
    expect(cus(r.state, "c2")).toMatchObject({ tier: "member", retainedTier: "member", balance: 12899 });
    expect(runCycleClose(r.state, JAN1).closed).toBe(0);
  });

  it("does nothing before the cycle has ended", () => {
    expect(runCycleClose(seed(), at("2026-12-31T23:59:00")).closed).toBe(0);
  });

  it("BR-46: an account created less than 60 days before the cycle ends skips its first close", () => {
    const late = registerMember(seed(), { phone: "0977000111", name: "Khách Mới", channel: "app", consent: true }, at("2026-11-20T10:00:00"));
    if (!late.ok) throw new Error("register failed");
    expect(late.customer.skipCloseCycleId).toBe("2026-H2");
    expect(effectiveCycleEnd(late.customer, at("2026-11-21T10:00:00")).toISOString()).toBe(at("2027-06-30T23:59:59.999").toISOString());
    const bought = sell(late.state, "T1", late.customer.id, [["p1", 300000, 1]], 0, at("2026-11-21T10:00:00")).state;
    const closed = runCycleClose(bought, JAN1).state;
    expect(cus(closed, late.customer.id)).toMatchObject({ cycleOrders: 1, cycleSpend: 300000 });
    expect(cus(closed, late.customer.id).skipCloseCycleId).toBeUndefined();

    const early = registerMember(seed(), { phone: "0977000222", name: "Khách Sớm", channel: "pos", consent: true }, at("2026-10-01T10:00:00"));
    expect(early.ok && early.customer.skipCloseCycleId).toBeUndefined();
  });

  it("a close that stops half-way continues on the next run without closing anyone twice", () => {
    const broken = runCycleClose({ ...seed(), settings: { ...seed().settings, simulateJobError: true } }, JAN1);
    expect(broken.failed).toBe(true);
    expect(broken.state.settings.currentCycleId).toBe("2026-H2");
    expect(broken.state.customers.filter((c) => c.lastClosedCycleId === "2026-H2").length).toBe(7); // half of the 14 seeded members
    const done = runCycleClose(broken.state, JAN1);
    expect(done.failed).toBe(false);
    expect(done.state.settings.currentCycleId).toBe("2027-H1");
    expect(done.state.notifications.filter((n) => n.customerId === "c1" && n.kind === "tier").length).toBe(1);
    expect(cus(done.state, "c1").tier).toBe("silver");
  });

  it("a sale recorded before the close but received after it adds wallet points only", () => {
    const closed = runCycleClose(seed(), JAN1).state;
    const late = applyPurchase(closed, { customerId: "c3", invoiceId: "T1", amount: 300000, occurredAt: at("2026-12-30T10:00:00").toISOString(), delayed: true }, JAN1);
    expect(late.outcome.lateForCycle).toBe(true);
    expect(late.outcome.points).toBe(300);
    expect(cus(late.state, "c3")).toMatchObject({ cycleOrders: 0, cycleSpend: 0 });
  });

  it("rank-retention reminders go out 14 and 3 days before the cycle ends to those who would lose their rank", () => {
    const r = runReminders(seed(), at("2026-12-17T09:00:00"));
    const got = r.state.notifications.filter((n) => n.kind === "retention").map((n) => n.customerId).sort();
    // Thành viên have nothing to keep; Gia Bảo (c8) and Mai Phương (c9) already meet Bạc for the next cycle
    expect(got).toEqual(["c1", "c10", "c2", "c4", "c5", "c6", "c7"]);
    expect(runReminders(r.state, at("2026-12-17T20:00:00")).sent).toBe(0);
    expect(runReminders(r.state, at("2026-12-20T09:00:00")).sent).toBe(0);
    expect(runReminders(r.state, at("2026-12-28T09:00:00")).state.notifications.filter((n) => n.kind === "retention").length).toBe(14);
  });

  it("BR-46: existing customers start with a rank from the last six months, zero progress and converted old points", () => {
    const raw: LoyaltyState = {
      ...seed(),
      buckets: [],
      customers: seed().customers.map((c) => ({ ...c, tier: "member" as const, retainedTier: "member" as const, balance: 0, debt: 0, cycleOrders: 9, cycleSpend: 9 })),
      settings: { ...seed().settings, initializedAt: null },
    };
    const launch = at("2026-11-06T00:00:00");
    const s = initializeProgram(raw, { launchAt: launch, oldRate: 10000, legacy: [{ customerId: "c1", oldBalance: 120 }] });
    // Vy: 4 invoices ≥ 50.000đ, 5.160.000đ paid → Bạc. Hà: A1310 was fully returned → 1 order, 709.000đ → Thành viên
    expect(cus(s, "c1")).toMatchObject({ retainedTier: "silver", tier: "silver", cycleOrders: 0, cycleSpend: 0, balance: 1200, skipCloseCycleId: "2026-H2" });
    expect(cus(s, "c4")).toMatchObject({ retainedTier: "member", balance: 0 });
    expect(s.buckets).toEqual([expect.objectContaining({ customerId: "c1", month: "legacy", remaining: 1200, expiresAt: at("2027-11-30T23:59:59.999").toISOString() })]);
    expect(initializeProgram(s, { launchAt: launch, oldRate: 10000, legacy: [{ customerId: "c1", oldBalance: 999 }] })).toBe(s);
  });
});

describe("UC-07 returns", () => {
  it("BR-30 example: paid 837.000đ (837 points), refund 153.498đ → 683.502đ left = 683 points → take back 154", () => {
    expect(returnPointsFor(837, 837000, 153498, 1000, 0)).toBe(154);
  });

  it("BR-30: the refund is the paid share of the returned goods, rounded down to the đồng", () => {
    // 489.000 of a 1.051.000 invoice paid 1.021.000 → 475.041,86… → 475.041
    expect(refundFor(489000, 1021000, 1051000)).toBe(475041);
  });

  it("partial return on Vy's coupon invoice: −476 points from the oldest bucket, spend −475.041đ, order still counted", () => {
    const { state, outcome, ret } = giveBack(seed(), "A1388", [["p3", 1]]);
    expect(ret.refund).toBe(475041);
    expect(outcome.points).toBe(476); // 1.021 − floor(545.959 / 1.000)
    expect(customerBuckets(state, "c1").map((b) => b.remaining)).toEqual([424, 489, 3650, 1021]); // FIFO — user decision
    expect(cus(state, "c1")).toMatchObject({ balance: 5584, cycleOrders: 4, cycleSpend: 4684959, tier: "gold" });
  });

  it("several partial returns never take back more than was earned; a full return takes back everything", () => {
    let s = seed();
    const a = giveBack(s, "A1395", [["p8", 1]]);
    expect(a.outcome.points).toBe(410);
    const b = giveBack(a.state, "A1395", [["p3", 1]]);
    expect(b.outcome.points).toBe(489);
    const c = giveBack(b.state, "A1395", [["p8", 1]]);
    expect(c.outcome.points).toBe(410);
    s = c.state;
    expect(cus(s, "c3")).toMatchObject({ balance: 345, cycleOrders: 1, cycleSpend: 345000 });
  });

  it("BR-12: a return can push the wallet below zero, and the next earnings fill it first", () => {
    const spent = claimOffer(seed(), "c3", "o1", NOW); // Nam 1.654 − 1.500 = 154
    const { state, outcome } = giveBack(spent.state, "A1395", [["p8", 2], ["p3", 1]]);
    expect(outcome.points).toBe(1309);
    expect(cus(state, "c3")).toMatchObject({ balance: -1155, debt: 1155 });
    expect(offerAvailability(state, cus(state, "c3"), offer(state, "o1"), NOW)).toBe("negative_balance");
  });

  it("BR-43: the order count drops at most once per invoice, only when what is left falls under 50.000đ", () => {
    // 2 × 79.000 − 80.000 coupon = 78.000 paid → counted as an order
    const sold = sell(seed(), "T1", "c3", [["p33", 79000, 2]], 80000);
    expect(cus(sold.state, "c3").cycleOrders).toBe(3);
    const first = giveBack(sold.state, "T1", [["p33", 1]]); // refund 39.000 → 39.000 left
    expect(cus(first.state, "c3").cycleOrders).toBe(2);
    const second = giveBack(first.state, "T1", [["p33", 1]]);
    expect(cus(second.state, "c3").cycleOrders).toBe(2);
    expect(cus(second.state, "c3").cycleSpend).toBe(1654000);
  });

  it("BR-42: a rank reached this cycle is taken back at once by a return, but never below the retained rank", () => {
    const up = sell(seed(), "T1", "c3", [["p1", 100000, 1]]);
    expect(cus(up.state, "c3").tier).toBe("silver");
    const back = giveBack(up.state, "T1", [["p1", 1]]);
    expect(back.outcome.tierRevokedTo).toBe("member");
    expect(cus(back.state, "c3")).toMatchObject({ tier: "member", retainedTier: "member" });
    // Vy keeps Vàng (retained) even though her progress only reaches Bạc
    expect(cus(giveBack(seed(), "A1234", [["p3", 1]], at("2026-10-20T10:00:00")).state, "c1").tier).toBe("gold");
  });

  it("BR-43: returning an invoice from the previous cycle reduces the current cycle's progress, even below zero", () => {
    const sold = sell(seed(), "T1", "c3", [["p1", 300000, 1]], 0, at("2026-12-30T10:00:00")).state;
    const closed = runCycleClose(sold, at("2027-01-01T00:00:05")).state;
    expect(cus(closed, "c3")).toMatchObject({ cycleOrders: 0, cycleSpend: 0 });
    const { state, outcome } = giveBack(closed, "T1", [["p1", 1]], at("2027-01-02T09:00:00"));
    expect(outcome.points).toBe(300);
    expect(cus(state, "c3")).toMatchObject({ cycleOrders: -1, cycleSpend: -300000, tier: "silver", retainedTier: "silver" });
  });

  it("a return that arrives before the queued sale waits for it instead of deducting nothing", () => {
    let s: LoyaltyState = { ...seed(), settings: { ...seed().settings, loyaltyOffline: true } };
    s = recordSale(s, { invoiceId: "T1", customerId: "c3", lines: [{ productId: "p1", name: "p1", price: 200000, qty: 2 }], discount: 0 }, NOW);
    s = queuePurchase(s, { customerId: "c3", invoiceId: "T1", amount: 400000 }, NOW);
    const r = acceptReturn(s, { invoiceId: "T1", lines: [{ productId: "p1", qty: 1, condition: "sealed" }] }, NOW);
    if (!r.ok) throw new Error(r.reason);
    const held = applyReturnPoints(r.state, { invoiceId: "T1", returnId: r.ret.id }, NOW);
    expect(held.outcome.held).toBe(true);
    expect(cus(held.state, "c3").balance).toBe(1654);
    const synced = syncQueue(held.state, NOW).state;
    expect(cus(synced, "c3").balance).toBe(1654 + 400 - 200);
    expect(synced.queue).toEqual([]);
  });

  it("returns after 7 days, opened non-defective goods and clearance items are refused; points don't change", () => {
    expect(acceptReturn(seed(), { invoiceId: "A1198", lines: [{ productId: "p1", qty: 1, condition: "sealed" }] }, NOW)).toMatchObject({ ok: false, reason: "expired" });
    expect(acceptReturn(seed(), { invoiceId: "A1388", lines: [{ productId: "p3", qty: 1, condition: "opened" }] }, NOW)).toMatchObject({ ok: false, reason: "opened" });
    expect(acceptReturn(seed(), { invoiceId: "A1388", lines: [{ productId: "p9", qty: 1, condition: "sealed" }] }, NOW)).toMatchObject({ ok: false, reason: "clearance" });
    expect(acceptReturn(seed(), { invoiceId: "A1388", lines: [{ productId: "p3", qty: 1, condition: "defective" }] }, NOW).ok).toBe(true);
  });

  it("a walk-in guest's invoice deducts nothing", () => {
    const { outcome, state } = giveBack(seed(), "A1391", [["p1", 1]]);
    expect(outcome).toMatchObject({ points: 0, noEarn: true });
    expect(state.customers.map((c) => c.balance)).toEqual(seed().customers.map((c) => c.balance));
  });
});

describe("Offers: claim", () => {
  it("exchanging a voucher deducts exactly its cost and one unit of stock", () => {
    const r = claimOffer(seed(), "c1", "o2", NOW);
    expect(r.ok).toBe(true);
    expect(cus(r.state, "c1").balance).toBe(6060 - 3000);
    expect(offer(r.state, "o2").stock).toBe(offer(seed(), "o2").stock! - 1);
  });

  it("not enough points, out of rank, sold out and already saved are refused without changes", () => {
    const s = seed();
    expect(claimOffer(s, "c3", "o1", NOW).ok).toBe(true);
    expect(offerAvailability(s, cus(s, "c3"), offer(s, "o2"), NOW)).toBe("out_of_tier");
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o5"), NOW)).toBe("sold_out");
    expect(offerAvailability(s, cus(s, "c1"), offer(s, "o6"), NOW)).toBe("insufficient");
    expect(claimOffer(s, "c1", "o10", NOW)).toMatchObject({ ok: false, reason: "already_saved" });
    expect(listOffers(s, cus(s, "c3"), "discount", NOW).some((x) => x.offer.id === "o9")).toBe(false); // out-of-rank coupon is hidden
  });

  it("BR-29: the claim keeps the ranks and conditions of that moment, even if Admin edits the offer later", () => {
    const s = seed();
    const claimed = claimOffer(s, "c1", "o8", NOW, "MLS-NGAYDOI1");
    if (!claimed.ok) throw new Error(claimed.reason);
    const { version, status: _s, ...rest } = offer(claimed.state, "o8");
    const edited = saveOffer(claimed.state, { ...rest, baseVersion: version, tiers: ["vip"], minOrder: 900000, discount: { type: "amount", value: 10000 } }, NOW);
    expect(edited.ok).toBe(true);
    expect(mine(edited.state, "MLS-NGAYDOI1")).toMatchObject({ tiers: ["member", "silver", "gold", "vip"], minOrder: 300000, discount: { type: "amount", value: 50000 } });
  });

  it("the birthday coupon only shows in the customer's birth month", () => {
    const s = seed();
    expect(listOffers(s, cus(s, "c1"), "discount", NOW).some((x) => x.offer.id === "o7")).toBe(true);
    expect(listOffers(s, cus(s, "c2"), "discount", NOW).some((x) => x.offer.id === "o7")).toBe(false);
  });
});

describe("Offers at the counter", () => {
  const scan = (s: LoyaltyState, code: string, invoiceId = "A1500", appliedIds: string[] = [], subtotal = 500000, when = NOW, customerId: string | null = "c1") =>
    redeemOfferAtPos(s, { code, invoiceId, customerId, appliedIds, subtotal }, when);

  it("BR-24: scanning only holds the offer — the app still shows Chưa dùng; payment makes it Đã dùng", () => {
    const held = scan(seed(), "MLS-CPN30KVY");
    if (!held.ok) throw new Error(held.reason);
    expect(mine(held.state, "MLS-CPN30KVY").status).toBe("unused");
    expect(myOfferState(mine(held.state, "MLS-CPN30KVY"), cus(held.state, "c1"), NOW)).toBe("unused");
    const paid = finalizeInvoiceOffers(held.state, { invoiceId: "A1500", offerIds: [held.offer.id] }, NOW);
    expect(mine(paid.state, "MLS-CPN30KVY")).toMatchObject({ status: "used", usedInvoiceId: "A1500" });
    expect(scan(paid.state, "MLS-CPN30KVY", "A1501")).toMatchObject({ ok: false, reason: "used" });
  });

  it("removing the offer before payment releases it so it can be scanned again", () => {
    const held = scan(seed(), "MLS-CPN30KVY");
    if (!held.ok) throw new Error(held.reason);
    const released = unapplyOfferAtPos(held.state, { offerId: held.offer.id, invoiceId: "A1500" }, NOW);
    expect(mine(released, "MLS-CPN30KVY").hold).toBeUndefined();
    expect(scan(released, "MLS-CPN30KVY", "A1501").ok).toBe(true);
    // a paid invoice's offer stays used
    const paid = finalizeInvoiceOffers(held.state, { invoiceId: "A1500", offerIds: [held.offer.id] }, NOW).state;
    expect(mine(unapplyOfferAtPos(paid, { offerId: held.offer.id, invoiceId: "A1500" }, NOW), "MLS-CPN30KVY").status).toBe("used");
  });

  it("a held offer is refused on another invoice, accepted again on the same one, and released after 15 minutes", () => {
    const held = scan(seed(), "MLS-CPN30KVY");
    expect(scan(held.state, "MLS-CPN30KVY", "A1501")).toMatchObject({ ok: false, reason: "held_other" });
    expect(scan(held.state, "MLS-CPN30KVY", "A1500").ok).toBe(true);
    const in14 = new Date(NOW.getTime() + 14 * 60_000);
    const in16 = new Date(NOW.getTime() + 16 * 60_000);
    expect(releaseExpiredHolds(held.state, in14).released).toBe(0);
    const freed = releaseExpiredHolds(held.state, in16);
    expect(freed.released).toBe(1);
    expect(scan(freed.state, "MLS-CPN30KVY", "A1501", [], 500000, in16).ok).toBe(true);
  });

  it("a payment result that arrives after the release still counts, unless the offer was used elsewhere", () => {
    const held = scan(seed(), "MLS-CPN30KVY");
    if (!held.ok) throw new Error(held.reason);
    const in20 = new Date(NOW.getTime() + 20 * 60_000);
    const freed = releaseExpiredHolds(held.state, in20).state;
    const late = finalizeInvoiceOffers(freed, { invoiceId: "A1500", offerIds: [held.offer.id] }, in20);
    expect(late.conflicts).toEqual([]);
    expect(mine(late.state, "MLS-CPN30KVY")).toMatchObject({ status: "used", usedInvoiceId: "A1500" });

    const other = scan(freed, "MLS-CPN30KVY", "A1501", [], 500000, in20);
    const usedElsewhere = finalizeInvoiceOffers(other.state, { invoiceId: "A1501", offerIds: [held.offer.id] }, in20).state;
    const conflict = finalizeInvoiceOffers(usedElsewhere, { invoiceId: "A1500", offerIds: [held.offer.id] }, in20);
    expect(conflict.conflicts.length).toBe(1);
    expect(mine(conflict.state, "MLS-CPN30KVY").usedInvoiceId).toBe("A1501");
  });

  it("user decision: at most 1 coupon per invoice, and coupon and voucher never share an invoice", () => {
    const withCoupon = scan(seed(), "MLS-CPN30KVY");
    if (!withCoupon.ok) throw new Error(withCoupon.reason);
    const second = claimOffer(withCoupon.state, "c1", "o8", NOW, "MLS-NGAYDOI1");
    expect(scan(second.state, "MLS-NGAYDOI1", "A1500", [withCoupon.offer.id])).toMatchObject({ ok: false, reason: "second_coupon" });
    expect(scan(second.state, "MLS-7KQ2X9PA", "A1500", [withCoupon.offer.id])).toMatchObject({ ok: false, reason: "mixed_offer" });
    const withVoucher = scan(seed(), "MLS-7KQ2X9PA");
    if (!withVoucher.ok) throw new Error(withVoucher.reason);
    expect(scan(withVoucher.state, "MLS-CPN30KVY", "A1500", [withVoucher.offer.id])).toMatchObject({ ok: false, reason: "mixed_offer" });
  });

  it("BR-44: the rank is checked again when the offer is used; out of rank it stays unused with no QR", () => {
    const dropped = patch(seed(), "c1", { tier: "member", retainedTier: "member" });
    expect(scan(dropped, "MLS-CPN30KVY")).toMatchObject({ ok: false, reason: "out_of_tier" });
    expect(mine(dropped, "MLS-CPN30KVY").status).toBe("unused");
    expect(myOfferState(mine(dropped, "MLS-CPN30KVY"), cus(dropped, "c1"), NOW)).toBe("needs_tier");
    expect(myOfferState(mine(dropped, "MLS-HETHAN01"), cus(dropped, "c1"), NOW)).toBe("expired");
  });

  it("expired, unknown, someone else's and offline scans are refused and nothing is held", () => {
    expect(scan(seed(), "MLS-HETHAN01")).toMatchObject({ ok: false, reason: "expired" });
    expect(scan(seed(), "MLS-KHONGCO")).toMatchObject({ ok: false, reason: "not_found" });
    expect(scan(seed(), "MLS-CPN30KVY", "A1500", [], 500000, NOW, "c2")).toMatchObject({ ok: false, reason: "wrong_customer" });
    expect(scan(seed(), "MLS-CPN30KVY", "A1500", [], 500000, NOW, null)).toMatchObject({ ok: false, reason: "no_customer" });
    const off = scan({ ...seed(), settings: { ...seed().settings, loyaltyOffline: true } }, "MLS-CPN30KVY");
    expect(off).toMatchObject({ ok: false, reason: "offline" });
    expect(mine(off.state, "MLS-CPN30KVY").hold).toBeUndefined();
  });

  it("FR-10: a percent coupon is capped and needs the minimum invoice value", () => {
    const d = { type: "percent" as const, value: 20, maxDiscount: 100000 };
    expect(couponDiscountAmount(d, 300000, 200000)).toBe(60000);
    expect(couponDiscountAmount(d, 800000, 200000)).toBe(100000);
    expect(couponDiscountAmount(d, 150000, 200000)).toBe(0);
    expect(couponDiscountAmount({ type: "amount", value: 50000 }, 30000)).toBe(30000);
    const s = claimOffer(seed(), "c1", "o8", NOW, "MLS-NGAYDOI1").state; // needs 300.000đ
    expect(scan(s, "MLS-NGAYDOI1", "A1500", [], 250000)).toMatchObject({ ok: false, reason: "below_min" });
    expect(scan(s, "MLS-NGAYDOI1", "A1500", [], 300000).ok).toBe(true);
  });
});

describe("Đổi quà bằng voucher (no purchase)", () => {
  it("a voucher scanned without a purchase becomes Đã dùng — no invoice, no points, no rank progress", () => {
    const s = seed();
    const r = redeemVoucherGift(s, { code: "MLS-7KQ2X9PA" }, NOW);
    if (!r.ok) throw new Error(r.reason);
    expect(r.customer.id).toBe("c1"); // the customer comes from the QR
    expect(mine(r.state, "MLS-7KQ2X9PA")).toMatchObject({ status: "used", usedVia: "gift" });
    expect(mine(r.state, "MLS-7KQ2X9PA").usedInvoiceId).toBeUndefined();
    expect(myOfferState(mine(r.state, "MLS-7KQ2X9PA"), cus(r.state, "c1"), NOW)).toBe("used");
    expect(r.state.invoices.length).toBe(s.invoices.length);
    expect(r.state.transactions.length).toBe(s.transactions.length);
    expect(cus(r.state, "c1")).toMatchObject({ balance: 6060, cycleOrders: 4, cycleSpend: 5160000 });
    expect(redeemVoucherGift(r.state, { code: "MLS-7KQ2X9PA" }, NOW)).toMatchObject({ ok: false, reason: "used" });
  });

  it("refuses coupons, unknown codes, out-of-rank vouchers, vouchers held for an invoice, and offline", () => {
    const s = seed();
    expect(redeemVoucherGift(s, { code: "MLS-CPN30KVY" }, NOW)).toMatchObject({ ok: false, reason: "not_voucher" });
    expect(redeemVoucherGift(s, { code: "MLS-KHONGCO" }, NOW)).toMatchObject({ ok: false, reason: "not_found" });
    expect(redeemVoucherGift(patch(s, "c2", { tier: "member", retainedTier: "member" }), { code: "MLS-KHOAMINI" }, NOW)).toMatchObject({ ok: false, reason: "out_of_tier" });
    const held = redeemOfferAtPos(s, { code: "MLS-7KQ2X9PA", invoiceId: "A1500", customerId: "c1", appliedIds: [] }, NOW);
    expect(redeemVoucherGift(held.state, { code: "MLS-7KQ2X9PA" }, NOW)).toMatchObject({ ok: false, reason: "held" });
    const off = redeemVoucherGift({ ...s, settings: { ...s.settings, loyaltyOffline: true } }, { code: "MLS-7KQ2X9PA" }, NOW);
    expect(off).toMatchObject({ ok: false, reason: "offline" });
    expect(mine(off.state, "MLS-7KQ2X9PA").status).toBe("unused");
  });
});

describe("BR-45 risk review", () => {
  /** Nam reaches Bạc, uses a Bạc/Vàng-only coupon, then returns the invoice that got him there */
  function abuse() {
    const up = sell(seed(), "T1", "c3", [["p1", 100000, 1]]);
    const saved = claimOffer(up.state, "c3", "o10", NOW, "MLS-NAMBAC01");
    const held = redeemOfferAtPos(saved.state, { code: "MLS-NAMBAC01", invoiceId: "T2", customerId: "c3", appliedIds: [], subtotal: 200000 }, NOW);
    if (!held.ok) throw new Error(held.reason);
    const paid = finalizeInvoiceOffers(held.state, { invoiceId: "T2", offerIds: [held.offer.id] }, NOW).state;
    return giveBack(paid, "T1", [["p1", 1]]);
  }

  it("flags the account with the evidence, without locking it", () => {
    const { state, outcome } = abuse();
    expect(outcome.flagged).toBe(true);
    expect(state.riskFlags[0]).toMatchObject({ customerId: "c3", invoiceId: "T1", lostTier: "silver", newTier: "member", status: "open" });
    expect(state.riskFlags[0]!.offers[0]).toMatchObject({ code: "MLS-NAMBAC01", requiredTier: "silver" });
    expect(cus(state, "c3").restrictions).toBeUndefined();
    expect(claimOffer(state, "c3", "o1", NOW).ok).toBe(true);
  });

  it("a return that loses a rank without any higher-rank offer used raises no flag", () => {
    const up = sell(seed(), "T1", "c3", [["p1", 100000, 1]]);
    expect(giveBack(up.state, "T1", [["p1", 1]]).outcome).toMatchObject({ tierRevokedTo: "member", flagged: false });
  });

  it("Admin must give a reason; blocking exchanges stops voucher exchange; clearing lifts it — all logged", () => {
    const { state } = abuse();
    const id = state.riskFlags[0]!.id;
    expect(resolveRiskFlag(state, { flagId: id, action: "block_redeem", reason: " ", actor: "admin.01" }, NOW).ok).toBe(false);
    const blocked = resolveRiskFlag(state, { flagId: id, action: "block_redeem", reason: "Lặp lại nhiều lần", actor: "admin.01" }, NOW);
    expect(blocked.state.riskFlags[0]).toMatchObject({ status: "restricted", reason: "Lặp lại nhiều lần", resolvedBy: "admin.01" });
    expect(blocked.state.log[0]).toMatchObject({ actor: "admin.01", before: "Đang chờ xử lý" });
    expect(claimOffer(blocked.state, "c3", "o1", NOW)).toMatchObject({ ok: false, reason: "blocked" });
    const cleared = resolveRiskFlag(blocked.state, { flagId: id, action: "clear", reason: "Khách giải trình hợp lý", actor: "admin.02" }, NOW);
    expect(cleared.state.riskFlags[0]!.status).toBe("cleared");
    expect(claimOffer(cleared.state, "c3", "o1", NOW).ok).toBe(true);
  });

  it("blocking privileged offers applies to rank-restricted offers in the next cycle only", () => {
    const { state } = abuse();
    const r = resolveRiskFlag(state, { flagId: state.riskFlags[0]!.id, action: "block_privileged", reason: "Theo dõi thêm", actor: "admin.01" }, NOW);
    expect(cus(r.state, "c3").restrictions).toEqual({ blockPrivilegedCycleId: "2027-H1" });
    const silver = patch(r.state, "c3", { tier: "silver", retainedTier: "silver" });
    const nextCycle = at("2027-02-01T10:00:00");
    const o: OfferDraft = { kind: "coupon", name: "Riêng Bạc", description: "", emoji: "🌿", tiers: ["silver"], discount: { type: "amount", value: 10000 }, occasion: "other", startAt: at("2027-01-15T00:00:00").toISOString(), endAt: at("2027-03-01T00:00:00").toISOString(), stock: null };
    const made = saveOffer(silver, o, NOW);
    if (!made.ok) throw new Error(made.error);
    expect(offerAvailability(made.state, cus(made.state, "c3"), made.offer, nextCycle)).toBe("blocked");
  });
});

describe("Registration, OTP and notifications", () => {
  it("BR-07 / BR-36: one account per phone; consent to the data policy is required and its time is kept", () => {
    expect(registerMember(seed(), { phone: "0901234567", name: "Ai Đó", channel: "pos", consent: true }, NOW)).toMatchObject({ ok: false, reason: "duplicate" });
    expect(registerMember(seed(), { phone: "0977000111", name: "Khách Mới", channel: "pos", consent: false }, NOW)).toMatchObject({ ok: false, reason: "no_consent" });
    const r = registerMember(seed(), { phone: "0977000111", name: "Khách Mới", channel: "app", consent: true }, NOW);
    if (!r.ok) throw new Error(r.reason);
    expect(r.customer).toMatchObject({ tier: "member", balance: 0, cycleOrders: 0, consentAt: NOW.toISOString() });
    expect(pointHistory(r.state, r.customer.id)).toEqual([]);
    expect(registerMember(seed(), { phone: "12345", name: "Khách Mới", channel: "app", consent: true }, NOW)).toMatchObject({ ok: false, reason: "invalid_phone" });
    const err = registerMember({ ...seed(), settings: { ...seed().settings, simulateRegisterError: true } }, { phone: "0977000111", name: "Khách Mới", channel: "pos", consent: true }, NOW);
    expect(err).toMatchObject({ ok: false, reason: "system_error" });
    expect(err.state.customers.length).toBe(seed().customers.length);
  });

  it("OTP: valid for 5 minutes; the 5th wrong try locks verification for 15 minutes", () => {
    const session = { code: "123456", sentAt: NOW.toISOString(), attempts: 0 };
    const plus = (min: number) => new Date(NOW.getTime() + min * 60_000);
    expect(verifyOtp(session, "123456", plus(4))).toEqual({ ok: true });
    expect(verifyOtp(session, "123456", plus(5.1))).toMatchObject({ ok: false, reason: "expired" });
    let s = session;
    for (let i = 1; i <= 4; i++) {
      const r = verifyOtp(s, "000000", plus(1));
      if (r.ok) throw new Error("should fail");
      expect(r).toMatchObject({ reason: "wrong", attemptsLeft: 5 - i });
      s = r.session;
    }
    const fifth = verifyOtp(s, "000000", plus(1));
    if (fifth.ok) throw new Error("should lock");
    expect(fifth.reason).toBe("locked");
    expect(verifyOtp(fifth.session, "123456", plus(10))).toMatchObject({ ok: false, reason: "locked" });
    expect(new Date(fifth.session.lockedUntil!).getTime()).toBe(plus(16).getTime());
  });

  it("each notification type can be turned off on its own", () => {
    const off = setNotificationPrefs(seed(), "c3", { ...DEFAULT_NOTIF_PREFS, points: false });
    const earned = sell(off, "T1", "c3", [["p1", 100000, 1]]).state; // also moves Nam up to Bạc
    const kinds = earned.notifications.filter((n) => n.customerId === "c3").map((n) => n.kind);
    expect(kinds).toEqual(["tier"]);
  });

  it("a notification that fails to send does not undo the transaction", () => {
    const { state, outcome } = sell({ ...seed(), settings: { ...seed().settings, simulateNotifyError: true } }, "T1", "c3", [["p1", 40000, 1]]);
    expect(outcome.points).toBe(40);
    expect(cus(state, "c3").balance).toBe(1694);
    expect(state.notifications[0]).toMatchObject({ delivery: "failed", attempts: 3 });
  });
});

describe("POS member lookup", () => {
  it("finds members by a partial phone number or member-code prefix, but not short inputs", () => {
    const s = seed();
    expect(searchCustomersByIdentifier(s, "09012").map((c) => c.id)).toEqual(["c1"]);
    expect(searchCustomersByIdentifier(s, "MLS00012").map((c) => c.id)).toEqual(["c1"]);
    expect(searchCustomersByIdentifier(s, "09")).toEqual([]);
  });
});

describe("Admin offers", () => {
  const base: OfferDraft = { kind: "coupon", name: "Thử", description: "", emoji: "🏷️", tiers: ["member"], discount: { type: "percent", value: 10 }, occasion: "other", startAt: "2026-11-01T00:00:00.000Z", endAt: "2026-12-01T00:00:00.000Z", stock: null };

  it("validates discount, cap, minimum invoice and dates", () => {
    expect(validateOffer(base)).toBeNull();
    expect(validateOffer({ ...base, discount: { type: "percent", value: 120 } })).toMatch(/100%/);
    expect(validateOffer({ ...base, discount: { type: "percent", value: 10, maxDiscount: 0 } })).toMatch(/tối đa/);
    expect(validateOffer({ ...base, discount: { type: "amount", value: 10000, maxDiscount: 5000 } })).toMatch(/tối đa/);
    expect(validateOffer({ ...base, minOrder: -1 })).toMatch(/tối thiểu/);
    expect(validateOffer({ ...base, endAt: "2026-10-01T00:00:00.000Z" })).toMatch(/kết thúc/);
  });

  it("a voucher needs positive whole points and a finite quantity above 0", () => {
    const v: OfferDraft = { kind: "voucher", name: "Quà", description: "", emoji: "🎁", tiers: ["member"], cost: 500, giftProduct: "Ly", startAt: base.startAt!, endAt: base.endAt!, stock: 10 };
    expect(validateOffer(v)).toBeNull();
    expect(validateOffer({ ...v, cost: 0 })).toMatch(/điểm/);
    expect(validateOffer({ ...v, stock: null })).toMatch(/số lượng/);
    expect(validateOffer({ ...v, stock: 0 })).toMatch(/số lượng/);
  });

  it("two Admins editing the same offer: the second save on a stale version is refused", () => {
    const s = seed();
    const { version, status: _s, ...rest } = offer(s, "o8");
    const first = saveOffer(s, { ...rest, baseVersion: version, name: "Ngày đôi 12.12" }, NOW);
    expect(first.ok).toBe(true);
    const second = saveOffer(first.state, { ...rest, baseVersion: version, name: "Tên khác" }, NOW);
    expect(second).toMatchObject({ ok: false, conflict: true });
    expect(offer(second.state, "o8").name).toBe("Ngày đôi 12.12");
  });

  it("BR-16: only an offer nobody has claimed can be deleted", () => {
    const s = seed();
    expect(deleteOffer(s, "o10", NOW)).toMatchObject({ ok: false, error: "Đã có khách lưu, chỉ có thể Dừng" });
    const r = deleteOffer(s, "o9", NOW);
    expect(r.ok).toBe(true);
    expect(r.state.offers.some((o) => o.id === "o9")).toBe(false);
  });
});
