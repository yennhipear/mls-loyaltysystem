import type {
  AppNotification,
  CouponDiscount,
  Customer,
  CustomerOffer,
  Invoice,
  InvoiceLine,
  InvoiceReturn,
  LoyaltyState,
  ReturnCondition,
  Offer,
  PointTransaction,
  NotificationPrefs,
  SystemLogEntry,
  Tier,
  TierId,
  TierThresholds,
} from "./types";

/** BR-28 — default thresholds (points earned in the last 12 months). Admin can change them (UC-08). */
export const DEFAULT_THRESHOLDS: TierThresholds = { silver: 200, gold: 600, vip: 2000 };

/** BR-27 — tier ladder for the given thresholds */
export function tiersFor(th: TierThresholds = DEFAULT_THRESHOLDS): Tier[] {
  return [
    { id: "member", name: "Thành viên", minPoints: 0 },
    { id: "silver", name: "Bạc", minPoints: th.silver },
    { id: "gold", name: "Vàng", minPoints: th.gold },
    { id: "vip", name: "Kim cương", minPoints: th.vip },
  ];
}

export const TIERS: Tier[] = tiersFor(DEFAULT_THRESHOLDS);
const tierRank = (id: TierId) => TIERS.findIndex((t) => t.id === id);

export const LOYALTY_TIMEOUT_MS = 3000; // UC-01 EF-01
const VN_OFFSET_MS = 7 * 3600_000; // Asia/Ho_Chi_Minh, no DST

let counter = 0;
export function uid(prefix = "id"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function tierName(id: TierId): string {
  return TIERS.find((t) => t.id === id)?.name ?? id;
}

/** "Kim cương (VIP)" style label used in eligibility lines */
export function tierLabel(id: TierId): string {
  return id === "vip" ? "Kim cương (VIP)" : tierName(id);
}

export function tierForPoints(earned12m: number, th: TierThresholds = DEFAULT_THRESHOLDS): TierId {
  let current: TierId = "member";
  for (const t of tiersFor(th)) if (earned12m >= t.minPoints) current = t.id;
  return current;
}

/** Progress from the customer's current tier to the next one (current tier is kept until review — BR-13/BR-18). */
export function tierProgress(tier: TierId, earned12m: number, th: TierThresholds = DEFAULT_THRESHOLDS) {
  const tiers = tiersFor(th);
  const idx = tierRank(tier);
  const current = tiers[idx]!;
  const next = tiers[idx + 1];
  if (!next) return { current, next: null, remaining: 0, percent: 100 };
  const span = next.minPoints - current.minPoints;
  const percent = span > 0 ? Math.min(100, Math.max(0, ((earned12m - current.minPoints) / span) * 100)) : 100;
  return { current, next, remaining: Math.max(0, next.minPoints - earned12m), percent };
}

/**
 * BR-01 (floor), FR-02 (configurable rate). BR-02 (VIP x2) has been removed from the BRD.
 * `amount` is the invoice total BEFORE any coupon discount (decision confirmed by the user).
 */
export function calcEarnedPoints(amount: number, rate: number): number {
  return Math.floor(amount / rate);
}

export function generateCode(prefix = "MLS"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${s}`;
}

export function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function isValidPhone(phone: string): boolean {
  return /^0\d{9}$/.test(normalizePhone(phone));
}

export function maskPhone(phone: string): string {
  return phone.length < 7 ? phone : `${phone.slice(0, 3)}****${phone.slice(-3)}`;
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

/** FR-09 / UC-01 AF-03 — exact lookup by phone or member code. */
export function findCustomer(state: LoyaltyState, query: string): Customer | undefined {
  const q = query.trim().toUpperCase();
  if (!q) return undefined;
  const phone = normalizePhone(q);
  return state.customers.find((c) => c.memberCode.toUpperCase() === q || (phone.length >= 9 && c.phone === phone));
}

/** POS — find up to six members by a partial phone number or member-code prefix. */
export function searchCustomersByIdentifier(state: LoyaltyState, query: string): Customer[] {
  const raw = query.trim();
  if (raw.length < 3) return [];

  if (/^[\d\s()+.-]+$/.test(raw)) {
    const phonePrefix = normalizePhone(raw);
    if (phonePrefix.length < 3) return [];
    return state.customers.filter((customer) => customer.phone.startsWith(phonePrefix)).slice(0, 6);
  }

  const codePrefix = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (codePrefix.length < 3) return [];
  return state.customers
    .filter((customer) => customer.memberCode.toUpperCase().replace(/[^A-Z0-9]/g, "").startsWith(codePrefix))
    .slice(0, 6);
}

/** UC-01 AF-02 — customer forgot the member code: search by name (accent-insensitive). */
export function searchCustomersByName(state: LoyaltyState, query: string): Customer[] {
  const q = fold(query);
  if (q.length < 2 || /\d/.test(q)) return [];
  return state.customers.filter((c) => fold(c.name).includes(q));
}

// ---------------------------------------------------------------------------
// Dates (Asia/Ho_Chi_Minh)
// ---------------------------------------------------------------------------

function vnParts(d: Date) {
  const v = new Date(d.getTime() + VN_OFFSET_MS);
  return { y: v.getUTCFullYear(), m: v.getUTCMonth(), day: v.getUTCDate() };
}

/** Last millisecond of the VN calendar month containing `d`. */
export function endOfMonthVN(d: Date): Date {
  const { y, m } = vnParts(d);
  return new Date(Date.UTC(y, m + 1, 1) - VN_OFFSET_MS - 1);
}

export function startOfMonthVN(d: Date): Date {
  const { y, m } = vnParts(d);
  return new Date(Date.UTC(y, m, 1) - VN_OFFSET_MS);
}

/** Last millisecond of the VN day containing `d`. */
export function endOfDayVN(d: Date): Date {
  const { y, m, day } = vnParts(d);
  return new Date(Date.UTC(y, m, day + 1) - VN_OFFSET_MS - 1);
}

export function isBirthdayMonth(customer: Customer, now: Date): boolean {
  if (!customer.birthday) return false;
  const month = Number(customer.birthday.slice(5, 7)) - 1;
  return vnParts(now).m === month;
}

// ---------------------------------------------------------------------------
// State helpers
// ---------------------------------------------------------------------------

function log(state: LoyaltyState, ref: string, message: string, level: SystemLogEntry["level"] = "info", now = new Date(), actor?: string): LoyaltyState {
  const entry: SystemLogEntry = { id: uid("log"), at: now.toISOString(), ref, message, level, ...(actor ? { actor } : {}) };
  return { ...state, log: [entry, ...state.log].slice(0, 80) };
}

/** UC-06 — notification kind → preference group; null = always sent */
export function notifGroup(kind: AppNotification["kind"]): keyof NotificationPrefs | null {
  if (kind === "tier") return "tier";
  if (kind === "save" || kind === "redeem") return "offers";
  if (kind === "welcome") return null;
  return "points";
}

export const DEFAULT_NOTIF_PREFS: NotificationPrefs = { points: true, tier: true, offers: true };

export function wantsNotification(state: LoyaltyState, customerId: string, kind: AppNotification["kind"]): boolean {
  const g = notifGroup(kind);
  if (!g) return true;
  const prefs = state.customers.find((c) => c.id === customerId)?.notifPrefs ?? DEFAULT_NOTIF_PREFS;
  return prefs[g];
}

export function setNotificationPrefs(state: LoyaltyState, customerId: string, prefs: NotificationPrefs): LoyaltyState {
  return { ...state, customers: state.customers.map((c) => (c.id === customerId ? { ...c, notifPrefs: prefs } : c)) };
}

export type HistoryFilter = "all" | "earn" | "redeem" | "reversal";

/** UC-04 — customer point history, newest first, filtered by transaction type */
export function pointHistory(state: LoyaltyState, customerId: string, filter: HistoryFilter = "all"): PointTransaction[] {
  return state.transactions
    .filter((t) => t.customerId === customerId && (filter === "all" || t.type === filter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function notify(state: LoyaltyState, n: Omit<AppNotification, "id" | "read">): LoyaltyState {
  if (!wantsNotification(state, n.customerId, n.kind)) return state;
  return { ...state, notifications: [{ ...n, id: uid("ntf"), read: false }, ...state.notifications] };
}

export { log as appendLog };

// ---------------------------------------------------------------------------
// UC-03 — Register member
// ---------------------------------------------------------------------------

export type RegisterError = "invalid_phone" | "invalid_name" | "invalid_birthday" | "duplicate" | "system_error";
export type RegisterResult =
  | { ok: true; state: LoyaltyState; customer: Customer }
  | { ok: false; state: LoyaltyState; reason: RegisterError; existing?: Customer };

/** Steps 2–3 / EF-02 — field validation before submitting (no state change). */
export function validateRegistration(
  state: LoyaltyState,
  input: { phone: string; name: string; birthday?: string },
  now = new Date(),
): RegisterError | null {
  if (!isValidPhone(input.phone)) return "invalid_phone";
  if (input.name.trim().length < 2) return "invalid_name";
  if (input.birthday) {
    const b = new Date(`${input.birthday}T00:00:00+07:00`);
    if (Number.isNaN(b.getTime()) || b.getTime() > now.getTime()) return "invalid_birthday";
  }
  return null;
}

export function registerMember(
  state: LoyaltyState,
  input: { phone: string; name: string; birthday?: string; channel: "pos" | "app" },
  now = new Date(),
): RegisterResult {
  const phone = normalizePhone(input.phone);
  const name = input.name.trim();
  const birthday = input.birthday || undefined;
  const invalid = validateRegistration(state, { phone, name, ...(birthday ? { birthday } : {}) }, now);
  if (invalid) return { ok: false, state, reason: invalid };

  // Step 5 / EF-01 / BR-07
  const existing = state.customers.find((c) => c.phone === phone);
  if (existing) {
    const next = log(state, "UC-03 EF-01", `Số ${phone} đã có tài khoản ${existing.memberCode} — từ chối đăng ký, gợi ý tra cứu`, "warn", now);
    return { ok: false, state: next, reason: "duplicate", existing };
  }

  // EF-03 simulation — nothing half-created
  if (state.settings.simulateRegisterError) {
    let next: LoyaltyState = { ...state, settings: { ...state.settings, simulateRegisterError: false } };
    next = log(next, "UC-03 EF-03", "Lỗi hệ thống khi tạo tài khoản — không tạo tài khoản dở dang", "error", now);
    return { ok: false, state: next, reason: "system_error" };
  }

  const seq = 400 + state.customers.length;
  const customer: Customer = {
    id: uid("cus"),
    memberCode: `MLS${String(seq).padStart(6, "0")}`,
    phone,
    name,
    ...(birthday ? { birthday } : {}),
    tier: "member",
    balance: 0,
    earned12m: 0,
    joinedAt: now.toISOString(),
    channel: input.channel,
  };
  let next: LoyaltyState = { ...state, customers: [...state.customers, customer] };
  next = notify(next, {
    customerId: customer.id,
    kind: "welcome",
    title: "Chào mừng đến MLS Loyalty",
    body: `Mã thành viên của bạn: ${customer.memberCode}. Tích điểm ngay từ hoá đơn đầu tiên!`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    input.channel === "app" ? "UC-03 AF-02" : "UC-03 B6",
    `Tạo tài khoản ${customer.memberCode} (${customer.name})${birthday ? "" : ", chưa khai báo ngày sinh"} — hạng Thành viên, 0 điểm`,
    "success",
    now,
  );
  return { ok: true, state: next, customer };
}

/** BR-26 — only store staff can set/change the birthday. */
export function updateBirthday(state: LoyaltyState, customerId: string, birthday: string, now = new Date()): LoyaltyState {
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) return state;
  const next = { ...state, customers: state.customers.map((x) => (x.id === customerId ? { ...x, birthday } : x)) };
  return log(next, "BR-26", `Nhân viên cập nhật ngày sinh cho ${c.memberCode}`, "info", now);
}

// ---------------------------------------------------------------------------
// UC-01 — Earn points on purchase
// ---------------------------------------------------------------------------

export interface EarnOutcome {
  customer: Customer;
  points: number;
  /** Part of the earned points used to fill a negative balance first (BR-12) */
  coveredNegative: number;
  tierUpgradedTo?: TierId;
}

export function applyPurchase(
  state: LoyaltyState,
  input: { customerId: string; invoiceId: string; amount: number; discount?: number; delayed?: boolean },
  now = new Date(),
): { state: LoyaltyState; outcome: EarnOutcome } {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) throw new Error("Customer not found");
  const { earnRate, tierThresholds } = state.settings;
  // Points on the total before the coupon discount
  const points = calcEarnedPoints(input.amount, earnRate);
  const coveredNegative = customer.balance < 0 ? Math.min(points, -customer.balance) : 0;

  const earned12m = customer.earned12m + points;
  const newTier = tierForPoints(earned12m, tierThresholds);
  const upgraded = tierRank(newTier) > tierRank(customer.tier);
  const updated: Customer = {
    ...customer,
    balance: customer.balance + points,
    earned12m,
    tier: upgraded ? newTier : customer.tier,
  };

  const tx: PointTransaction = {
    id: uid("tx"),
    customerId: customer.id,
    type: "earn",
    points,
    title: `Mua hàng - Hoá đơn #${input.invoiceId}`,
    invoiceId: input.invoiceId,
    amount: input.amount,
    rate: earnRate,
    ...(input.discount ? { discount: input.discount } : {}),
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
      ? `Xin lỗi vì sự chậm trễ! +${points} điểm từ hoá đơn #${input.invoiceId} đã được cộng vào tài khoản.`
      : `Bạn vừa nhận +${points} điểm từ hoá đơn #${input.invoiceId}.${coveredNegative ? ` ${coveredNegative} điểm đã bù vào số dư âm.` : ""}`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    input.delayed ? "UC-01 EF-01" : "UC-01 B5-6",
    `${customer.memberCode}: ${input.amount.toLocaleString("vi-VN")}đ${input.discount ? ` (trước coupon −${input.discount.toLocaleString("vi-VN")}đ)` : ""} ÷ ${earnRate.toLocaleString("vi-VN")} = +${points} điểm${coveredNegative ? ` (bù âm ${coveredNegative})` : ""}`,
    "success",
    now,
  );

  if (upgraded) {
    next = notify(next, {
      customerId: customer.id,
      kind: "tier",
      title: `Chúc mừng! Bạn đã lên hạng ${tierLabel(newTier)}`,
      body: `Tổng điểm tích luỹ 12 tháng đạt ${earned12m.toLocaleString("vi-VN")} điểm.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "FR-06", `${customer.memberCode} nâng hạng ${tierName(customer.tier)} → ${tierLabel(newTier)}`, "success", now);
  }

  return {
    state: next,
    outcome: { customer: updated, points, coveredNegative, ...(upgraded ? { tierUpgradedTo: newTier } : {}) },
  };
}

/** UC-01 EF-01 — store purchase in retry queue when Loyalty is unreachable. */
export function queuePurchase(state: LoyaltyState, input: { customerId: string; invoiceId: string; amount: number; discount?: number }, now = new Date()): LoyaltyState {
  const next: LoyaltyState = {
    ...state,
    queue: [...state.queue, { id: uid("q"), ...input, createdAt: now.toISOString() }],
  };
  return log(next, "UC-01 EF-01", `Loyalty không phản hồi sau 3s — hoá đơn #${input.invoiceId} vào hàng đợi đồng bộ`, "warn", now);
}

/** Replays the queue in order — a queued sale is credited before a queued return of that sale is deducted. */
export function syncQueue(state: LoyaltyState, now = new Date()): { state: LoyaltyState; synced: number } {
  let next: LoyaltyState = { ...state, queue: [] };
  for (const q of state.queue) {
    if (q.kind === "return") next = applyReturnPoints(next, { invoiceId: q.invoiceId, returnId: q.returnId, delayed: true }, now).state;
    else next = applyPurchase(next, { customerId: q.customerId, invoiceId: q.invoiceId, amount: q.amount, ...(q.discount ? { discount: q.discount } : {}), delayed: true }, now).state;
  }
  return { state: next, synced: state.queue.length };
}

/** POS keeps a record of every sale (member or guest) so it can later be returned (UC-07). */
export function recordSale(
  state: LoyaltyState,
  input: { invoiceId: string; customerId?: string; lines: Omit<InvoiceLine, "returnedQty">[]; discount: number },
  now = new Date(),
): LoyaltyState {
  const lines = input.lines.map((l) => ({ ...l, returnedQty: 0 }));
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const invoice: Invoice = {
    id: input.invoiceId,
    ...(input.customerId ? { customerId: input.customerId } : {}),
    lines,
    subtotal,
    discount: input.discount,
    paid: subtotal - input.discount,
    createdAt: now.toISOString(),
    returns: [],
  };
  return { ...state, invoices: [invoice, ...state.invoices] };
}

// ---------------------------------------------------------------------------
// UC-07 — Returns and point reversal
// ---------------------------------------------------------------------------

/** A9 — returns accepted within 7 days of purchase */
export const RETURN_WINDOW_DAYS = 7;

export function findInvoice(state: LoyaltyState, query: string): Invoice | undefined {
  const id = query.trim().replace(/^#/, "").toUpperCase();
  return state.invoices.find((i) => i.id.toUpperCase() === id);
}

export function returnDeadline(invoice: Invoice): Date {
  return new Date(new Date(invoice.createdAt).getTime() + RETURN_WINDOW_DAYS * 86400000);
}

export type ReturnError = "not_found" | "expired" | "nothing_selected" | "too_many" | "opened" | "clearance";
export type ReturnLineInput = { productId: string; qty: number; condition: ReturnCondition };

/**
 * UC-07 steps 2–3 / EF-01 — the POS store-policy check (A9). Loyalty is not involved (BR-14).
 * Opened items are only accepted when defective or the wrong item (AF-02); clearance items never.
 */
export function validateReturn(invoice: Invoice | undefined, lines: ReturnLineInput[], now = new Date()): ReturnError | null {
  if (!invoice) return "not_found";
  if (now.getTime() > returnDeadline(invoice).getTime()) return "expired";
  const chosen = lines.filter((l) => l.qty > 0);
  if (chosen.length === 0) return "nothing_selected";
  for (const l of chosen) {
    const line = invoice.lines.find((x) => x.productId === l.productId);
    if (!line || l.qty > line.qty - line.returnedQty) return "too_many";
    if (line.clearance) return "clearance";
    if (l.condition === "opened") return "opened";
  }
  return null;
}

const RETURN_ERROR_LOG: Record<ReturnError, string> = {
  not_found: "không có hoá đơn",
  expired: `quá hạn ${RETURN_WINDOW_DAYS} ngày`,
  nothing_selected: "chưa chọn sản phẩm trả",
  too_many: "số lượng trả vượt số lượng còn lại trên hoá đơn",
  opened: "sản phẩm đã mở/đã dùng, không lỗi",
  clearance: "hàng khuyến mãi xả kho/quà tặng kèm",
};

export type AcceptReturnResult =
  | { ok: true; state: LoyaltyState; invoice: Invoice; ret: InvoiceReturn }
  | { ok: false; state: LoyaltyState; reason: ReturnError };

/**
 * UC-07 step 3 — POS accepts the return and refunds via the original payment method (BR-14).
 * Refund = paid share of the returned goods (coupon discount spread pro rata).
 * Points are handled separately by `applyReturnPoints` / `queueReturn`.
 */
export function acceptReturn(state: LoyaltyState, input: { invoiceId: string; lines: ReturnLineInput[] }, now = new Date()): AcceptReturnResult {
  const invoice = findInvoice(state, input.invoiceId);
  const err = validateReturn(invoice, input.lines, now);
  if (err) {
    // EF-01 — nothing is sent to Loyalty, points unchanged
    return { ok: false, state: log(state, "UC-07 EF-01", `POS từ chối trả hàng #${input.invoiceId.replace(/^#/, "")} — ${RETURN_ERROR_LOG[err]}. Điểm không thay đổi`, "warn", now), reason: err };
  }
  const inv = invoice!;
  const chosen = input.lines.filter((l) => l.qty > 0);
  const value = chosen.reduce((s, l) => s + inv.lines.find((x) => x.productId === l.productId)!.price * l.qty, 0);
  const refund = inv.subtotal > 0 ? Math.round((inv.paid * value) / inv.subtotal) : 0;
  const ret: InvoiceReturn = { id: uid("ret"), createdAt: now.toISOString(), lines: chosen, value, refund, pointStatus: "no_points", points: 0 };
  const updated: Invoice = {
    ...inv,
    lines: inv.lines.map((l) => {
      const r = chosen.find((c) => c.productId === l.productId);
      return r ? { ...l, returnedQty: l.returnedQty + r.qty } : l;
    }),
    returns: [...inv.returns, ret],
  };
  let next: LoyaltyState = { ...state, invoices: state.invoices.map((i) => (i.id === inv.id ? updated : i)) };
  const partial = value < inv.subtotal;
  next = log(
    next,
    chosen.some((l) => l.condition === "defective") ? "UC-07 AF-02" : "UC-07 B3",
    `POS chấp nhận trả${partial ? " một phần" : ""} hoá đơn #${inv.id} — hàng trả ${value.toLocaleString("vi-VN")}đ, hoàn ${refund.toLocaleString("vi-VN")}đ theo hình thức thanh toán ban đầu`,
    "info",
    now,
  );
  return { ok: true, state: next, invoice: updated, ret };
}

/**
 * BR-11 / AF-01 / AF-03 — points to take back = points actually earned on the invoice × returned value ÷ invoice total,
 * rounded down. Computed on the cumulative returned value so that several partial returns never take back
 * more than was earned, and a full return takes back exactly everything.
 */
export function returnPointsFor(earnedPoints: number, earnedOnAmount: number, cumulativeReturnedValue: number, alreadyDeducted: number): number {
  if (earnedOnAmount <= 0) return 0;
  const target = Math.floor((earnedPoints * Math.min(cumulativeReturnedValue, earnedOnAmount)) / earnedOnAmount);
  return Math.max(0, target - alreadyDeducted);
}

export interface ReturnOutcome {
  points: number;
  customer?: Customer;
  /** AF-05 — earned12m dropped below the current tier's minimum, tier kept until review (BR-13) */
  belowTier: boolean;
  /** EF-03 — no matching earn transaction */
  noEarn: boolean;
}

/** UC-07 steps 4–7 — Loyalty deducts the points and notifies the customer. */
export function applyReturnPoints(
  state: LoyaltyState,
  input: { invoiceId: string; returnId: string; delayed?: boolean },
  now = new Date(),
): { state: LoyaltyState; outcome: ReturnOutcome } {
  const inv = state.invoices.find((i) => i.id === input.invoiceId);
  const ret = inv?.returns.find((r) => r.id === input.returnId);
  if (!inv || !ret) return { state, outcome: { points: 0, belowTier: false, noEarn: true } };
  const setRet = (s: LoyaltyState, patch: Partial<InvoiceReturn>): LoyaltyState => ({
    ...s,
    invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, returns: i.returns.map((r) => (r.id === ret.id ? { ...r, ...patch } : r)) } : i)),
  });

  const earnTx = inv.customerId ? state.transactions.find((t) => t.type === "earn" && t.invoiceId === inv.id && t.customerId === inv.customerId) : undefined;
  const customer = earnTx ? state.customers.find((c) => c.id === earnTx.customerId) : undefined;
  if (!earnTx || !customer) {
    // EF-03 — the original sale had no member code: nothing to deduct, log for reconciliation
    const next = log(setRet(state, { pointStatus: "no_points", points: 0 }), "UC-07 EF-03", `Hoá đơn #${inv.id} không có giao dịch tích điểm — không trừ điểm, ghi log đối soát`, "warn", now);
    return { state: next, outcome: { points: 0, belowTier: false, noEarn: true } };
  }

  const cumulative = inv.returns.filter((r) => r.pointStatus !== "queued" || r.id === ret.id).reduce((s, r) => s + r.value, 0);
  const already = -state.transactions.filter((t) => t.type === "reversal" && t.invoiceId === inv.id && t.customerId === customer.id).reduce((s, t) => s + t.points, 0);
  const points = returnPointsFor(earnTx.points, earnTx.amount ?? inv.subtotal, cumulative, already);

  const earned12m = Math.max(0, customer.earned12m - points);
  // BR-13 — tier is NOT lowered here; AF-04 / BR-12 — balance may go negative
  const updated: Customer = { ...customer, balance: customer.balance - points, earned12m };
  const minForTier = tiersFor(state.settings.tierThresholds).find((t) => t.id === customer.tier)?.minPoints ?? 0;
  const belowTier = earned12m < minForTier;
  const partial = ret.value < inv.subtotal;

  const tx: PointTransaction = {
    id: uid("tx"),
    customerId: customer.id,
    type: "reversal",
    points: -points,
    title: `Trả hàng${partial ? " một phần" : ""} - Hoá đơn #${inv.id}`,
    invoiceId: inv.id,
    amount: ret.value,
    ...(earnTx.rate ? { rate: earnTx.rate } : {}),
    ...(input.delayed ? { delayed: true } : {}),
    createdAt: now.toISOString(),
  };
  let next: LoyaltyState = {
    ...setRet(state, { pointStatus: "deducted", points }),
    customers: state.customers.map((c) => (c.id === customer.id ? updated : c)),
    transactions: [tx, ...state.transactions],
  };
  next = notify(next, {
    customerId: customer.id,
    kind: "reversal",
    title: "Điểm đã được trừ do trả hàng",
    body: `−${points} điểm vì bạn đã trả ${partial ? "một phần " : ""}hoá đơn #${inv.id}. Số dư hiện tại: ${updated.balance.toLocaleString("vi-VN")} điểm.${
      updated.balance < 0 ? " Số dư đang âm — chưa đổi được voucher; điểm tích lần sau sẽ bù phần âm trước." : ""
    }`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    input.delayed ? "UC-07 EF-02" : partial ? "UC-07 AF-01" : "UC-07 B5-7",
    `${customer.memberCode}: trả ${ret.value.toLocaleString("vi-VN")}đ / ${(earnTx.amount ?? inv.subtotal).toLocaleString("vi-VN")}đ của hoá đơn (đã tích ${earnTx.points} điểm) → −${points} điểm${
      updated.balance < 0 ? `, số dư âm ${updated.balance.toLocaleString("vi-VN")}` : ""
    }`,
    "success",
    now,
  );
  if (updated.balance < 0 && customer.balance >= 0) next = log(next, "UC-07 AF-04", `${customer.memberCode} số dư âm (BR-12) — chặn đổi voucher, lần tích sau bù phần âm trước`, "warn", now);
  if (belowTier) next = log(next, "UC-07 AF-05", `${customer.memberCode} điểm 12 tháng còn ${earned12m.toLocaleString("vi-VN")}, dưới ngưỡng ${tierLabel(customer.tier)} — giữ hạng đến kỳ xét hạng (BR-13)`, "info", now);
  return { state: next, outcome: { points, customer: updated, belowTier, noEarn: false } };
}

/** UC-07 EF-02 — refund already done at POS; the deduction waits in the sync queue. */
export function queueReturn(state: LoyaltyState, input: { invoiceId: string; returnId: string }, now = new Date()): LoyaltyState {
  const inv = state.invoices.find((i) => i.id === input.invoiceId);
  if (!inv) return state;
  const next: LoyaltyState = {
    ...state,
    invoices: state.invoices.map((i) => (i.id === inv.id ? { ...i, returns: i.returns.map((r) => (r.id === input.returnId ? { ...r, pointStatus: "queued" as const } : r)) } : i)),
    queue: [...state.queue, { kind: "return", id: uid("q"), customerId: inv.customerId ?? "", invoiceId: inv.id, returnId: input.returnId, createdAt: now.toISOString() }],
  };
  return log(next, "UC-07 EF-02", `Loyalty không phản hồi — POS vẫn hoàn tiền; yêu cầu trừ điểm hoá đơn #${inv.id} vào hàng đợi đồng bộ`, "warn", now);
}

// ---------------------------------------------------------------------------
// UC-02 — Claim offers (redeem voucher with points / save coupon)
// ---------------------------------------------------------------------------

/** Window during which the offer is shown to this customer; null = not shown now. */
export function offerWindow(offer: Offer, customer: Customer, now: Date): { start: Date; end: Date } | null {
  if (offer.kind === "coupon" && offer.occasion === "birthday") {
    if (!isBirthdayMonth(customer, now)) return null; // BR-20
    return { start: startOfMonthVN(now), end: endOfMonthVN(now) };
  }
  if (!offer.startAt || !offer.endAt) return null;
  const start = new Date(offer.startAt);
  const end = endOfDayVN(new Date(offer.endAt));
  if (now < start || now > end) return null;
  return { start, end };
}

export type OfferAvailability =
  | "available"
  | "hidden" // stopped, outside window, or out-of-tier coupon
  | "out_of_tier" // voucher shown locked (FR-18)
  | "sold_out" // FR-19
  | "saved" // coupon already saved (BR-21)
  | "insufficient" // BR-04
  | "negative_balance"; // BR-12

export function hasClaimed(state: LoyaltyState, customerId: string, offerId: string) {
  return state.customerOffers.some((o) => o.customerId === customerId && o.offerId === offerId);
}

export function offerAvailability(state: LoyaltyState, customer: Customer, offer: Offer, now = new Date()): OfferAvailability {
  if (offer.status !== "active") return "hidden";
  if (!offerWindow(offer, customer, now)) return "hidden";
  const inTier = offer.tiers.includes(customer.tier);
  if (offer.kind === "coupon") {
    if (!inTier) return "hidden";
    if (hasClaimed(state, customer.id, offer.id)) return "saved";
    if (offer.stock !== null && offer.stock <= 0) return "sold_out";
    return "available";
  }
  if (!inTier) return "out_of_tier";
  if (offer.stock !== null && offer.stock <= 0) return "sold_out";
  if (customer.balance < 0) return "negative_balance";
  if (customer.balance < (offer.cost ?? 0)) return "insufficient";
  return "available";
}

export type OfferFilter = "all" | "gift" | "discount" | "vip";

export function isVipOnly(offer: Offer) {
  return offer.tiers.length === 1 && offer.tiers[0] === "vip";
}

/** FR-07 — offers listed in "Ưu đãi" for this customer with the chosen filter. */
export function listOffers(state: LoyaltyState, customer: Customer, filter: OfferFilter, now = new Date()) {
  return state.offers
    .filter((o) => (filter === "all" ? true : filter === "gift" ? o.kind === "voucher" : filter === "discount" ? o.kind === "coupon" : isVipOnly(o)))
    .map((offer) => ({ offer, availability: offerAvailability(state, customer, offer, now) }))
    .filter((x) => x.availability !== "hidden");
}

export type ClaimError =
  | "sold_out" // EF-01
  | "unavailable" // EF-02
  | "insufficient" // AF-01 / EF-03
  | "negative_balance"
  | "out_of_tier"
  | "already_saved"
  | "system_error"; // EF-04

export type ClaimResult = { ok: true; state: LoyaltyState; claimed: CustomerOffer } | { ok: false; state: LoyaltyState; reason: ClaimError };

export function claimOffer(state: LoyaltyState, customerId: string, offerId: string, now = new Date(), code = generateCode()): ClaimResult {
  const customer = state.customers.find((c) => c.id === customerId);
  const offer0 = state.offers.find((o) => o.id === offerId);
  if (!customer) throw new Error("Customer not found");
  const ref = offer0?.kind === "coupon" ? "UC-02 AF-03" : "UC-02";

  // Demo simulations that change the world right before confirmation
  let working = state;
  if (offer0 && state.settings.simulateOutOfStock) {
    working = {
      ...working,
      offers: working.offers.map((o) => (o.id === offerId ? { ...o, stock: 0 } : o)),
      settings: { ...working.settings, simulateOutOfStock: false },
    };
  }
  if (offer0 && working.settings.simulateOfferStopped) {
    working = {
      ...working,
      offers: working.offers.map((o) => (o.id === offerId ? { ...o, status: "stopped" as const } : o)),
      settings: { ...working.settings, simulateOfferStopped: false },
    };
  }

  const offer = working.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, state: log(working, `${ref} EF-02`, "Ưu đãi đã bị xoá — không còn khả dụng", "warn", now), reason: "unavailable" };
  }

  const a = offerAvailability(working, customer, offer, now);
  if (a !== "available") {
    const map: Record<Exclude<OfferAvailability, "available">, [ClaimError, string, string]> = {
      hidden: ["unavailable", "EF-02", `"${offer.name}" đã hết hạn hoặc bị dừng — không còn khả dụng`],
      sold_out: ["sold_out", "EF-01", `"${offer.name}" hết lượt — không trừ điểm`],
      saved: ["already_saved", "BR-21", `Khách đã lưu "${offer.name}" trước đó`],
      insufficient: ["insufficient", "EF-03", `Số dư ${customer.balance} < ${offer.cost} điểm — từ chối đổi`],
      negative_balance: ["negative_balance", "BR-12", `Số dư âm (${customer.balance}) — không được đổi voucher`],
      out_of_tier: ["out_of_tier", "AF-02", `${tierLabel(customer.tier)} ngoài hạng áp dụng của "${offer.name}"`],
    };
    const [reason, sub, msg] = map[a];
    return { ok: false, state: log(working, `UC-02 ${sub}`, msg, "warn", now), reason };
  }

  // EF-04 — system error: no points, no stock change
  if (working.settings.simulateSystemError) {
    let next: LoyaltyState = { ...working, settings: { ...working.settings, simulateSystemError: false } };
    next = log(next, "UC-02 EF-04", "Lỗi hệ thống — không trừ điểm, không trừ số lượng", "error", now);
    return { ok: false, state: next, reason: "system_error" };
  }

  const window = offerWindow(offer, customer, now)!;
  const cost = offer.kind === "voucher" ? (offer.cost ?? 0) : 0;
  const claimed: CustomerOffer = {
    id: uid("co"),
    customerId,
    offerId,
    kind: offer.kind,
    name: offer.name,
    description: offer.description,
    emoji: offer.emoji,
    code,
    cost,
    ...(offer.giftProduct ? { giftProduct: offer.giftProduct } : {}),
    ...(offer.discount ? { discount: offer.discount } : {}),
    claimedAt: now.toISOString(),
    expiresAt: window.end.toISOString(), // BR-05
    status: "unused",
  };

  let next: LoyaltyState = {
    ...working,
    offers: working.offers.map((o) => (o.id === offerId && o.stock !== null ? { ...o, stock: o.stock - 1 } : o)), // BR-23
    customerOffers: [claimed, ...working.customerOffers],
  };

  if (offer.kind === "voucher") {
    const tx: PointTransaction = {
      id: uid("tx"),
      customerId,
      type: "redeem",
      points: -cost,
      title: `Đổi voucher - ${offer.name}`,
      createdAt: now.toISOString(),
    };
    next = {
      ...next,
      customers: next.customers.map((c) => (c.id === customerId ? { ...c, balance: c.balance - cost } : c)),
      transactions: [tx, ...next.transactions],
    };
    next = notify(next, {
      customerId,
      kind: "redeem",
      title: "Đổi voucher thành công",
      body: `${offer.name} (−${cost.toLocaleString("vi-VN")} điểm) đã vào Ưu đãi của tôi.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "UC-02 B7-8", `${customer.memberCode} đổi "${offer.name}" −${cost} điểm → ${code}`, "success", now);
  } else {
    next = notify(next, {
      customerId,
      kind: "save",
      title: "Đã lưu coupon",
      body: `${offer.name} đã vào Ưu đãi của tôi. Đưa mã QR cho nhân viên khi thanh toán.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "UC-02 AF-03", `${customer.memberCode} lưu coupon "${offer.name}" (miễn phí) → ${code}`, "success", now);
  }

  return { ok: true, state: next, claimed };
}

export function formatDiscount(d: CouponDiscount) {
  return d.type === "percent" ? `Giảm ${d.value}%` : `Giảm ${d.value.toLocaleString("vi-VN")}đ`;
}

// ---------------------------------------------------------------------------
// UC-10 — Use voucher/coupon at the counter (FR-21, FR-22)
// ---------------------------------------------------------------------------

/** FR-21 — QR is only shown for offers that are unused and not expired (BR-05). */
export function isOfferUsable(o: CustomerOffer, now = new Date()): boolean {
  return o.status === "unused" && now.getTime() <= new Date(o.expiresAt).getTime();
}

/** Discount a coupon gives on a subtotal, using the content saved at claim time (BR-29). Never more than the subtotal. */
export function couponDiscountAmount(d: CouponDiscount, subtotal: number): number {
  const raw = d.type === "percent" ? Math.floor((subtotal * d.value) / 100) : d.value;
  return Math.max(0, Math.min(subtotal, raw));
}

export type UseOfferError =
  | "offline" // EF-03 — Loyalty unreachable, nothing marked used
  | "not_found"
  | "no_customer"
  | "wrong_customer"
  | "used" // EF-01 / BR-24
  | "expired" // EF-01 / BR-05
  | "second_coupon" // EF-02 / BR-22
  | "mixed_offer"; // PO decision — coupon and voucher cannot share an invoice

export type UseOfferResult =
  | { ok: true; state: LoyaltyState; offer: CustomerOffer }
  | { ok: false; state: LoyaltyState; reason: UseOfferError; offer?: CustomerOffer };

/**
 * Steps 4–8: POS sends the scanned code to Loyalty, Loyalty validates it (unused, not expired),
 * POS applies it and Loyalty marks it "Đã dùng". `appliedIds` = offers already applied to this invoice.
 */
export function redeemOfferAtPos(
  state: LoyaltyState,
  input: { code: string; invoiceId: string; customerId: string | null; appliedIds: string[] },
  now = new Date(),
): UseOfferResult {
  const code = input.code.trim().toUpperCase();
  if (state.settings.loyaltyOffline) {
    return { ok: false, state: log(state, "UC-10 EF-03", `Quét mã ${code}: Loyalty không phản hồi — ưu đãi chưa bị đánh dấu Đã dùng`, "error", now), reason: "offline" };
  }
  const offer = state.customerOffers.find((o) => o.code.toUpperCase() === code);
  if (!offer) {
    return { ok: false, state: log(state, "UC-10 EF-01", `Mã ${code} không tồn tại — từ chối`, "warn", now), reason: "not_found" };
  }
  if (!input.customerId || !state.customers.some((c) => c.id === input.customerId)) {
    return { ok: false, state, reason: "no_customer" };
  }
  if (offer.customerId !== input.customerId) {
    return { ok: false, state: log(state, "POS", `Hoá đơn #${input.invoiceId}: ưu đãi không thuộc khách hàng đã chọn — từ chối`, "warn", now), reason: "wrong_customer" };
  }
  if (offer.status === "used") {
    return { ok: false, state: log(state, "UC-10 EF-01", `Mã ${code} đã dùng (hoá đơn #${offer.usedInvoiceId ?? "?"}) — từ chối (BR-24)`, "warn", now), reason: "used", offer };
  }
  if (now.getTime() > new Date(offer.expiresAt).getTime()) {
    return { ok: false, state: log(state, "UC-10 EF-01", `Mã ${code} đã hết hạn — từ chối (BR-05)`, "warn", now), reason: "expired", offer };
  }
  const otherKind = state.customerOffers.find((o) => input.appliedIds.includes(o.id) && o.kind !== offer.kind);
  if (otherKind) {
    return { ok: false, state: log(state, "UC-10 PO", `Hoá đơn #${input.invoiceId} đã có ${otherKind.kind === "coupon" ? "coupon" : "voucher"} — không dùng chung coupon và voucher, từ chối ${code}`, "warn", now), reason: "mixed_offer", offer };
  }
  if (offer.kind === "coupon") {
    const hasCoupon = state.customerOffers.some((o) => input.appliedIds.includes(o.id) && o.kind === "coupon");
    if (hasCoupon) {
      return { ok: false, state: log(state, "UC-10 EF-02", `Hoá đơn #${input.invoiceId} đã có 1 coupon — từ chối coupon ${code} (BR-22)`, "warn", now), reason: "second_coupon", offer };
    }
  }

  const used: CustomerOffer = { ...offer, status: "used", usedAt: now.toISOString(), usedInvoiceId: input.invoiceId };
  let next: LoyaltyState = { ...state, customerOffers: state.customerOffers.map((o) => (o.id === offer.id ? used : o)) };
  next = log(
    next,
    offer.kind === "voucher" ? "UC-10 AF-01" : "UC-10 B6-8",
    offer.kind === "voucher"
      ? `Hoá đơn #${input.invoiceId}: voucher "${offer.name}" hợp lệ — trao quà ${offer.giftProduct ?? ""}, chuyển Đã dùng`
      : `Hoá đơn #${input.invoiceId}: coupon "${offer.name}" (${offer.discount ? formatDiscount(offer.discount) : ""}) hợp lệ — áp dụng, chuyển Đã dùng`,
    "success",
    now,
  );
  return { ok: true, state: next, offer: used };
}

/** Restore an offer scanned onto an unpaid invoice so the cashier can correct a mistake. */
export function unapplyOfferAtPos(
  state: LoyaltyState,
  input: { offerId: string; invoiceId: string },
  now = new Date(),
): LoyaltyState {
  const offer = state.customerOffers.find((o) => o.id === input.offerId);
  if (!offer || offer.status !== "used" || offer.usedInvoiceId !== input.invoiceId) return state;

  const restored: CustomerOffer = { ...offer, status: "unused" };
  delete restored.usedAt;
  delete restored.usedInvoiceId;

  const next = {
    ...state,
    customerOffers: state.customerOffers.map((o) => (o.id === restored.id ? restored : o)),
  };
  return log(
    next,
    "UC-10 AF-02",
    `POS gỡ ${offer.kind === "voucher" ? "voucher" : "coupon"} "${offer.name}" khỏi hoá đơn #${input.invoiceId} — mã ${offer.code} trở về chưa dùng`,
    "info",
    now,
  );
}

// ---------------------------------------------------------------------------
// UC-08 — Configure earn rate and tier thresholds
// ---------------------------------------------------------------------------

export type ConfigError =
  | "invalid" // EF-01 — value ≤ 0 (or not a whole number)
  | "not_increasing" // EF-02 / BR-19
  | "conflict" // EF-03 — another Admin saved first
  | "system_error"; // EF-04 — old config kept

export type ConfigResult = { ok: true; state: LoyaltyState } | { ok: false; state: LoyaltyState; reason: ConfigError };

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

/** Main flow step 3 / EF-01 */
export function validateEarnRate(rate: number): ConfigError | null {
  return isPositiveInt(rate) ? null : "invalid";
}

/** EF-01 / EF-02 / BR-19 — Thành viên (0) < Bạc < Vàng < Kim cương */
export function validateThresholds(th: TierThresholds): ConfigError | null {
  if (![th.silver, th.gold, th.vip].every(isPositiveInt)) return "invalid";
  if (!(th.silver < th.gold && th.gold < th.vip)) return "not_increasing";
  return null;
}

/** AF-01 step 2 — who would move up / down if these thresholds were applied at the next review */
export function previewTierChanges(state: LoyaltyState, th: TierThresholds) {
  const up: { customer: Customer; to: TierId }[] = [];
  const down: { customer: Customer; to: TierId }[] = [];
  let same = 0;
  for (const c of state.customers) {
    const to = tierForPoints(c.earned12m, th);
    if (tierRank(to) > tierRank(c.tier)) up.push({ customer: c, to });
    else if (tierRank(to) < tierRank(c.tier)) down.push({ customer: c, to });
    else same += 1;
  }
  return { up, down, same };
}

function guardConfig(state: LoyaltyState, baseVersion: number, ref: string, actor: string, now: Date): ConfigResult | null {
  if (baseVersion !== state.settings.configVersion) {
    return { ok: false, state: log(state, `${ref} EF-03`, "Cấu hình đã được Admin khác thay đổi — từ chối lưu, yêu cầu tải lại", "warn", now, actor), reason: "conflict" };
  }
  if (state.settings.simulateConfigError) {
    const next = { ...state, settings: { ...state.settings, simulateConfigError: false } };
    return { ok: false, state: log(next, `${ref} EF-04`, "Lỗi hệ thống khi lưu cấu hình — giữ nguyên cấu hình cũ", "error", now, actor), reason: "system_error" };
  }
  return null;
}

/** Main flow — new rate applies to transactions after saving; old transactions keep their rate (FR-02, BR-15). */
export function saveEarnRate(state: LoyaltyState, input: { rate: number; baseVersion: number; actor: string }, now = new Date()): ConfigResult {
  const invalid = validateEarnRate(input.rate);
  if (invalid) return { ok: false, state: log(state, "UC-08 EF-01", `Tỷ lệ quy đổi ${input.rate} không hợp lệ — từ chối lưu`, "warn", now, input.actor), reason: invalid };
  const blocked = guardConfig(state, input.baseVersion, "UC-08", input.actor, now);
  if (blocked) return blocked;
  const old = state.settings.earnRate;
  const next: LoyaltyState = { ...state, settings: { ...state.settings, earnRate: input.rate, configVersion: state.settings.configVersion + 1 } };
  return {
    ok: true,
    state: log(next, "UC-08 · BR-17", `Đổi tỷ lệ quy đổi ${old.toLocaleString("vi-VN")}đ → ${input.rate.toLocaleString("vi-VN")}đ = 1 điểm (áp dụng cho giao dịch mới)`, "success", now, input.actor),
  };
}

/** AF-01 — thresholds are saved as pending and take effect at the next tier review (FR-17, BR-18). */
export function saveTierThresholds(state: LoyaltyState, input: { thresholds: TierThresholds; baseVersion: number; actor: string }, now = new Date()): ConfigResult {
  const th = input.thresholds;
  const invalid = validateThresholds(th);
  if (invalid) {
    const msg = invalid === "invalid" ? "Ngưỡng hạng phải lớn hơn 0 — từ chối lưu" : "Ngưỡng không tăng dần (Bạc < Vàng < Kim cương) — từ chối lưu";
    return { ok: false, state: log(state, invalid === "invalid" ? "UC-08 EF-01" : "UC-08 EF-02", msg, "warn", now, input.actor), reason: invalid };
  }
  const blocked = guardConfig(state, input.baseVersion, "UC-08", input.actor, now);
  if (blocked) return blocked;
  const next: LoyaltyState = { ...state, settings: { ...state.settings, pendingTierThresholds: { ...th }, configVersion: state.settings.configVersion + 1 } };
  return {
    ok: true,
    state: log(next, "UC-08 AF-01 · BR-17", `Lưu ngưỡng hạng mới Bạc ${th.silver} / Vàng ${th.gold} / Kim cương ${th.vip} — áp dụng từ kỳ xét hạng kế tiếp`, "success", now, input.actor),
  };
}

/**
 * Tier review period (BR-13, BR-18): pending thresholds come into force and every customer's tier is
 * recalculated from points earned in the last 12 months. Demo-triggered — the BRD does not set the period length.
 */
export function runTierReview(state: LoyaltyState, now = new Date()): { state: LoyaltyState; changed: number } {
  const th = state.settings.pendingTierThresholds ?? state.settings.tierThresholds;
  let next: LoyaltyState = { ...state, settings: { ...state.settings, tierThresholds: th, pendingTierThresholds: null } };
  let changed = 0;
  next = {
    ...next,
    customers: next.customers.map((c) => {
      const to = tierForPoints(c.earned12m, th);
      if (to === c.tier) return c;
      changed += 1;
      return { ...c, tier: to };
    }),
  };
  for (const c of state.customers) {
    const updated = next.customers.find((x) => x.id === c.id)!;
    if (updated.tier === c.tier) continue;
    const up = tierRank(updated.tier) > tierRank(c.tier);
    next = notify(next, {
      customerId: c.id,
      kind: "tier",
      title: up ? `Chúc mừng! Bạn đã lên hạng ${tierLabel(updated.tier)}` : `Hạng thành viên của bạn: ${tierLabel(updated.tier)}`,
      body: `Kết quả xét hạng định kỳ theo điểm tích luỹ 12 tháng (${c.earned12m.toLocaleString("vi-VN")} điểm).`,
      createdAt: now.toISOString(),
    });
  }
  next = log(
    next,
    "BR-18 · BR-13",
    `Kỳ xét hạng: áp dụng ngưỡng Bạc ${th.silver} / Vàng ${th.gold} / Kim cương ${th.vip} — ${changed} khách đổi hạng`,
    "success",
    now,
  );
  return { state: next, changed };
}

// ───────────── UC-05 / UC-09 — Admin manages coupons & vouchers ─────────────

export type OfferDraft = Omit<Offer, "id" | "status"> & { id?: string; status?: Offer["status"] };

/** Returns a Vietnamese error message, or null when the draft is valid. */
export function validateOffer(d: OfferDraft): string | null {
  if (!d.name.trim()) return "Vui lòng nhập tên ưu đãi";
  if (d.tiers.length === 0) return "Chọn ít nhất một hạng áp dụng";
  if (d.kind === "voucher") {
    if (!d.giftProduct?.trim()) return "Vui lòng nhập sản phẩm quà tặng";
    if (!Number.isInteger(d.cost) || (d.cost ?? 0) <= 0) return "Số điểm đổi phải là số nguyên dương";
  } else {
    const v = d.discount?.value ?? 0;
    if (!(v > 0)) return "Mức giảm phải lớn hơn 0";
    if (d.discount?.type === "percent" && v > 100) return "Mức giảm phần trăm tối đa 100%";
  }
  if (d.occasion !== "birthday") {
    if (!d.startAt || !d.endAt) return "Vui lòng chọn thời gian áp dụng";
    if (new Date(d.endAt) <= new Date(d.startAt)) return "Ngày kết thúc phải sau ngày bắt đầu";
  }
  if (d.stock !== null && (!Number.isInteger(d.stock) || d.stock < 0)) return "Số lượng phải là số nguyên ≥ 0";
  return null;
}

/** Create or update an offer. Already-claimed offers keep their snapshot (BR-29). */
export function saveOffer(state: LoyaltyState, draft: OfferDraft, now = new Date()): { ok: true; state: LoyaltyState; offer: Offer } | { ok: false; state: LoyaltyState; error: string } {
  const error = validateOffer(draft);
  if (error) return { ok: false, state, error };
  const ref = draft.kind === "voucher" ? "UC-09" : "UC-05";
  const existing = draft.id ? state.offers.find((o) => o.id === draft.id) : undefined;
  const offer: Offer = { ...draft, id: existing?.id ?? uid("offer"), status: draft.status ?? existing?.status ?? "active", name: draft.name.trim() };
  if (offer.occasion === "birthday") { delete offer.startAt; delete offer.endAt; }
  const offers = existing ? state.offers.map((o) => (o.id === offer.id ? offer : o)) : [offer, ...state.offers];
  const next = log({ ...state, offers }, ref, `${existing ? "Cập nhật" : "Tạo mới"} ${offer.kind === "voucher" ? "voucher" : "coupon"} "${offer.name}"`, "success", now);
  return { ok: true, state: next, offer };
}

/** Pause / resume — paused offers disappear from the app and cannot be claimed. */
export function setOfferStatus(state: LoyaltyState, offerId: string, status: Offer["status"], now = new Date()): LoyaltyState {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o || o.status === status) return state;
  const next = { ...state, offers: state.offers.map((x) => (x.id === offerId ? { ...x, status } : x)) };
  return log(next, o.kind === "voucher" ? "UC-09" : "UC-05", `${status === "stopped" ? "Tạm dừng" : "Mở lại"} "${o.name}"`, status === "stopped" ? "warn" : "info", now);
}

/** BR-16 — an offer may be deleted only if no customer has redeemed/saved it; otherwise only stop it. */
export function deleteBlockReason(state: LoyaltyState, offerId: string): string | null {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o) return "Ưu đãi không tồn tại";
  if (!state.customerOffers.some((c) => c.offerId === offerId)) return null;
  return o.kind === "voucher" ? "Đã có khách đổi, chỉ có thể Dừng" : "Đã có khách lưu, chỉ có thể Dừng";
}

export function deleteOffer(state: LoyaltyState, offerId: string, now = new Date()): { ok: true; state: LoyaltyState } | { ok: false; state: LoyaltyState; error: string } {
  const error = deleteBlockReason(state, offerId);
  if (error) return { ok: false, state, error };
  const o = state.offers.find((x) => x.id === offerId)!;
  const next = { ...state, offers: state.offers.filter((x) => x.id !== offerId) };
  return { ok: true, state: log(next, o.kind === "voucher" ? "UC-09" : "UC-05", `Xoá ${o.kind === "voucher" ? "voucher" : "coupon"} "${o.name}"`, "warn", now) };
}
