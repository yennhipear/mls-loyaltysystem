import type {
  AppNotification,
  Customer,
  CustomerVoucher,
  LoyaltyState,
  PointTransaction,
  SystemLogEntry,
  Tier,
  TierId,
  Voucher,
} from "./types";

/** Tier thresholds (A3). VIP = 4.000 matches wireframe 9.1: 2.450 điểm + 1.550 còn thiếu. */
export const TIERS: Tier[] = [
  { id: "member", name: "Thành viên", minPoints: 0 },
  { id: "silver", name: "Bạc", minPoints: 1000 },
  { id: "gold", name: "Vàng", minPoints: 2000 },
  { id: "vip", name: "VIP", minPoints: 4000 },
];

export const DEFAULT_VOUCHER_VALID_DAYS = 30; // BR-05
export const LOYALTY_TIMEOUT_MS = 3000; // UC-01 EF-01

let counter = 0;
export function uid(prefix = "id"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function tierName(id: TierId): string {
  return TIERS.find((t) => t.id === id)?.name ?? id;
}

export function tierForPoints(earned12m: number): TierId {
  let current: TierId = "member";
  for (const t of TIERS) if (earned12m >= t.minPoints) current = t.id;
  return current;
}

export function tierProgress(earned12m: number) {
  const currentId = tierForPoints(earned12m);
  const idx = TIERS.findIndex((t) => t.id === currentId);
  const current = TIERS[idx]!;
  const next = TIERS[idx + 1];
  if (!next) return { current, next: null, remaining: 0, percent: 100 };
  const span = next.minPoints - current.minPoints;
  const percent = Math.min(100, Math.max(0, ((earned12m - current.minPoints) / span) * 100));
  return { current, next, remaining: next.minPoints - earned12m, percent };
}

/** BR-01 (floor), FR-02 (configurable rate), BR-02 / FR-07 (VIP x2 during active promo). */
export function calcEarnedPoints(
  amount: number,
  rate: number,
  isVip: boolean,
  vipPromoActive: boolean,
) {
  const base = Math.floor(amount / rate);
  const multiplier = isVip && vipPromoActive ? 2 : 1;
  return { base, multiplier, total: base * multiplier };
}

export function generateVoucherCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `MLS-${s}`;
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function isValidPhone(phone: string): boolean {
  return /^0\d{9}$/.test(normalizePhone(phone));
}

/** FR-09 / UC-01 AF-02 — look up by phone or member code. */
export function findCustomer(state: LoyaltyState, query: string): Customer | undefined {
  const q = query.trim().toUpperCase();
  if (!q) return undefined;
  const phone = normalizePhone(q);
  return state.customers.find(
    (c) => c.memberCode.toUpperCase() === q || (phone.length >= 9 && c.phone === phone),
  );
}

function log(state: LoyaltyState, ref: string, message: string, level: SystemLogEntry["level"] = "info", now = new Date()): LoyaltyState {
  const entry: SystemLogEntry = { id: uid("log"), at: now.toISOString(), ref, message, level };
  return { ...state, log: [entry, ...state.log].slice(0, 60) };
}

function notify(state: LoyaltyState, n: Omit<AppNotification, "id" | "read">): LoyaltyState {
  return { ...state, notifications: [{ ...n, id: uid("ntf"), read: false }, ...state.notifications] };
}

export { log as appendLog };

// ---------------------------------------------------------------------------
// UC-03 — Register member
// ---------------------------------------------------------------------------

export type RegisterResult =
  | { ok: true; state: LoyaltyState; customer: Customer }
  | { ok: false; reason: "invalid_phone" | "invalid_name" | "duplicate"; existing?: Customer };

export function registerMember(state: LoyaltyState, rawPhone: string, rawName: string, now = new Date()): RegisterResult {
  const phone = normalizePhone(rawPhone);
  const name = rawName.trim();
  if (!isValidPhone(phone)) return { ok: false, reason: "invalid_phone" };
  if (name.length < 2) return { ok: false, reason: "invalid_name" };
  const existing = state.customers.find((c) => c.phone === phone);
  if (existing) return { ok: false, reason: "duplicate", existing }; // BR-07 / FR-12

  const seq = 400 + state.customers.length;
  const customer: Customer = {
    id: uid("cus"),
    memberCode: `MLS${String(seq).padStart(6, "0")}`,
    phone,
    name,
    tier: "member",
    balance: 0,
    earned12m: 0,
    joinedAt: now.toISOString(),
  };
  let next: LoyaltyState = { ...state, customers: [...state.customers, customer] };
  next = notify(next, {
    customerId: customer.id,
    kind: "welcome",
    title: "Chào mừng đến MLS Loyalty",
    body: `Mã thành viên của bạn: ${customer.memberCode}. Tích điểm ngay từ hoá đơn đầu tiên!`,
    createdAt: now.toISOString(),
  });
  next = log(next, "UC-03", `Tạo tài khoản ${customer.memberCode} (${customer.name}) hạng Thành viên, 0 điểm`, "success", now);
  return { ok: true, state: next, customer };
}

// ---------------------------------------------------------------------------
// UC-01 — Earn points on purchase
// ---------------------------------------------------------------------------

export interface EarnOutcome {
  customer: Customer;
  base: number;
  multiplier: number;
  points: number;
  tierUpgradedTo?: TierId;
}

export function applyPurchase(
  state: LoyaltyState,
  input: { customerId: string; invoiceId: string; amount: number; delayed?: boolean },
  now = new Date(),
): { state: LoyaltyState; outcome: EarnOutcome } {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) throw new Error("Customer not found");
  const { earnRate, vipPromoActive } = state.settings;
  const calc = calcEarnedPoints(input.amount, earnRate, customer.tier === "vip", vipPromoActive);

  const earned12m = customer.earned12m + calc.total;
  const newTier = tierForPoints(earned12m);
  const upgraded = TIERS.findIndex((t) => t.id === newTier) > TIERS.findIndex((t) => t.id === customer.tier);
  const updated: Customer = {
    ...customer,
    balance: customer.balance + calc.total,
    earned12m,
    tier: upgraded ? newTier : customer.tier,
  };

  const tx: PointTransaction = {
    id: uid("tx"),
    customerId: customer.id,
    type: "earn",
    points: calc.total,
    title: `Mua hàng - Hoá đơn #${input.invoiceId}`,
    invoiceId: input.invoiceId,
    amount: input.amount,
    rate: earnRate,
    multiplier: calc.multiplier,
    ...(input.delayed ? { delayed: true } : {}),
    createdAt: now.toISOString(),
  };

  let next: LoyaltyState = {
    ...state,
    customers: state.customers.map((c) => (c.id === customer.id ? updated : c)),
    transactions: [tx, ...state.transactions],
  };

  next = notify(next, {
    customerId: customer.id,
    kind: input.delayed ? "delayed" : "earn",
    title: input.delayed ? "Điểm đã được cộng bù" : "Tích điểm thành công",
    body: input.delayed
      ? `Xin lỗi vì sự chậm trễ! +${calc.total} điểm từ hoá đơn #${input.invoiceId} đã được cộng vào tài khoản.`
      : `Bạn vừa nhận +${calc.total} điểm${calc.multiplier > 1 ? " (x2 ưu đãi VIP)" : ""} từ hoá đơn #${input.invoiceId}.`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    input.delayed ? "UC-01 EF-01" : "UC-01 B5-6",
    `${customer.memberCode}: ${input.amount.toLocaleString("vi-VN")}đ ÷ ${earnRate.toLocaleString("vi-VN")} = ${calc.base} điểm${calc.multiplier > 1 ? " × 2 (VIP)" : ""} → +${calc.total}`,
    "success",
    now,
  );

  if (upgraded) {
    next = notify(next, {
      customerId: customer.id,
      kind: "tier",
      title: `Chúc mừng! Bạn đã lên hạng ${tierName(newTier)}`,
      body: `Tổng điểm tích luỹ 12 tháng đạt ${earned12m.toLocaleString("vi-VN")} điểm.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "FR-06", `${customer.memberCode} nâng hạng ${tierName(customer.tier)} → ${tierName(newTier)}`, "success", now);
  }

  return {
    state: next,
    outcome: { customer: updated, base: calc.base, multiplier: calc.multiplier, points: calc.total, ...(upgraded ? { tierUpgradedTo: newTier } : {}) },
  };
}

/** UC-01 EF-01 — store purchase in retry queue when Loyalty is unreachable. */
export function queuePurchase(state: LoyaltyState, input: { customerId: string; invoiceId: string; amount: number }, now = new Date()): LoyaltyState {
  const next: LoyaltyState = {
    ...state,
    queue: [...state.queue, { id: uid("q"), ...input, createdAt: now.toISOString() }],
  };
  return log(next, "UC-01 EF-01", `Loyalty không phản hồi sau 3s — hoá đơn #${input.invoiceId} vào hàng đợi đồng bộ`, "warn", now);
}

export function syncQueue(state: LoyaltyState, now = new Date()): { state: LoyaltyState; synced: number } {
  let next: LoyaltyState = { ...state, queue: [] };
  for (const q of state.queue) {
    next = applyPurchase(next, { customerId: q.customerId, invoiceId: q.invoiceId, amount: q.amount, delayed: true }, now).state;
  }
  return { state: next, synced: state.queue.length };
}

// ---------------------------------------------------------------------------
// UC-02 — Redeem points for voucher
// ---------------------------------------------------------------------------

export type VoucherAvailability = "available" | "insufficient" | "vip_locked" | "out_of_stock";

export function voucherAvailability(customer: Customer, voucher: Voucher): VoucherAvailability {
  if (voucher.vipOnly && customer.tier !== "vip") return "vip_locked"; // AF-02
  if (voucher.stock <= 0) return "out_of_stock";
  if (customer.balance < voucher.cost) return "insufficient"; // AF-01, BR-04
  return "available";
}

/** US-06 — vouchers the customer can redeem right now, best value first. */
export function suggestVouchers(state: LoyaltyState, customer: Customer, excludeId?: string): Voucher[] {
  return state.vouchers
    .filter((v) => v.id !== excludeId && voucherAvailability(customer, v) === "available")
    .sort((a, b) => b.cost - a.cost);
}

export type RedeemResult =
  | { ok: true; state: LoyaltyState; voucher: CustomerVoucher }
  | {
      ok: false;
      state: LoyaltyState;
      reason: "insufficient" | "vip_locked" | "out_of_stock" | "system_error";
      suggestions: Voucher[];
    };

export function redeemVoucher(
  state: LoyaltyState,
  customerId: string,
  voucherId: string,
  now = new Date(),
  code = generateVoucherCode(),
): RedeemResult {
  const customer = state.customers.find((c) => c.id === customerId);
  const voucher = state.vouchers.find((v) => v.id === voucherId);
  if (!customer || !voucher) throw new Error("Not found");

  // EF-01 simulation: voucher sold out just before confirmation
  let working = state;
  if (state.settings.simulateOutOfStock) {
    working = {
      ...state,
      vouchers: state.vouchers.map((v) => (v.id === voucherId ? { ...v, stock: 0 } : v)),
      settings: { ...state.settings, simulateOutOfStock: false },
    };
  }
  const liveVoucher = working.vouchers.find((v) => v.id === voucherId)!;
  const availability = voucherAvailability(customer, liveVoucher);
  if (availability !== "available") {
    const ref = availability === "out_of_stock" ? "UC-02 EF-01" : availability === "vip_locked" ? "UC-02 AF-02" : "UC-02 AF-01";
    const msg =
      availability === "out_of_stock"
        ? `"${voucher.name}" đã hết số lượng — huỷ giao dịch, không trừ điểm`
        : availability === "vip_locked"
          ? `"${voucher.name}" chỉ dành cho VIP — từ chối`
          : `Không đủ điểm (${customer.balance}/${voucher.cost}) — gợi ý voucher khác`;
    const next = log(working, ref, msg, "warn", now);
    return { ok: false, state: next, reason: availability, suggestions: suggestVouchers(next, customer, voucherId) };
  }

  // EF-02 simulation: system error → full rollback (state untouched apart from log)
  if (working.settings.simulateSystemError) {
    let next: LoyaltyState = { ...working, settings: { ...working.settings, simulateSystemError: false } };
    next = log(next, "UC-02 EF-02", "Lỗi hệ thống khi đổi điểm — rollback: không trừ điểm, không sinh mã", "error", now);
    return { ok: false, state: next, reason: "system_error", suggestions: [] };
  }

  const expires = new Date(now.getTime() + liveVoucher.validDays * 86400000);
  const cv: CustomerVoucher = {
    id: uid("cv"),
    customerId,
    voucherId,
    name: liveVoucher.name,
    code,
    cost: liveVoucher.cost,
    redeemedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
  const tx: PointTransaction = {
    id: uid("tx"),
    customerId,
    type: "redeem",
    points: -liveVoucher.cost,
    title: `Đổi voucher - ${liveVoucher.name}`,
    createdAt: now.toISOString(),
  };
  let next: LoyaltyState = {
    ...working,
    customers: working.customers.map((c) => (c.id === customerId ? { ...c, balance: c.balance - liveVoucher.cost } : c)),
    vouchers: working.vouchers.map((v) => (v.id === voucherId ? { ...v, stock: v.stock - 1 } : v)),
    customerVouchers: [cv, ...working.customerVouchers],
    transactions: [tx, ...working.transactions],
  };
  next = notify(next, {
    customerId,
    kind: "redeem",
    title: "Đổi voucher thành công",
    body: `${liveVoucher.name} — mã ${code}. Hạn dùng ${liveVoucher.validDays} ngày.`,
    createdAt: now.toISOString(),
  });
  next = log(next, "UC-02 B6-7", `${customer.memberCode} đổi "${liveVoucher.name}" −${liveVoucher.cost} điểm → mã ${code}`, "success", now);
  return { ok: true, state: next, voucher: cv };
}
