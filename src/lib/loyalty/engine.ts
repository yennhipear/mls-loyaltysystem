import type {
  AppNotification,
  CouponDiscount,
  Customer,
  CustomerOffer,
  Invoice,
  InvoiceLine,
  InvoiceReturn,
  LoyaltyState,
  NotificationPrefs,
  Offer,
  PointBucket,
  PointTransaction,
  ReturnCondition,
  RiskFlag,
  SystemLogEntry,
  Tier,
  TierId,
  TierRules,
} from "./types";

/** BR-01 — default 1.000đ = 1 point */
export const DEFAULT_EARN_RATE = 1000;
/** BR-40 — default rank rules: orders AND spend within one six-month cycle */
export const DEFAULT_TIER_RULES: TierRules = {
  silver: { orders: 3, spend: 1_000_000 },
  gold: { orders: 10, spend: 4_000_000 },
  vip: { orders: 15, spend: 7_000_000 },
};
/** BR-41 — an invoice counts as one order from this paid goods value */
export const DEFAULT_MIN_ORDER_VALUE = 50_000;
/** BR-46 — accounts created fewer than this many days before a cycle ends skip that close */
export const NEW_ACCOUNT_PROTECTION_DAYS = 60;
/** BR-24 — an offer held for an unpaid invoice is released after this long */
export const HOLD_MINUTES = 15;

const TIER_IDS: TierId[] = ["member", "silver", "gold", "vip"];
const TIER_NAMES: Record<TierId, string> = { member: "Thành viên", silver: "Bạc", gold: "Vàng", vip: "Kim cương" };

export function tiersFor(rules: TierRules = DEFAULT_TIER_RULES): Tier[] {
  return [
    { id: "member", name: TIER_NAMES.member, orders: 0, spend: 0 },
    { id: "silver", name: TIER_NAMES.silver, ...rules.silver },
    { id: "gold", name: TIER_NAMES.gold, ...rules.gold },
    { id: "vip", name: TIER_NAMES.vip, ...rules.vip },
  ];
}

export const TIERS: Tier[] = tiersFor(DEFAULT_TIER_RULES);
export const tierRank = (id: TierId) => TIER_IDS.indexOf(id);
const maxTier = (a: TierId, b: TierId): TierId => (tierRank(a) >= tierRank(b) ? a : b);

export const LOYALTY_TIMEOUT_MS = 3000;
const VN_OFFSET_MS = 7 * 3600_000; // Asia/Ho_Chi_Minh, no DST
const DAY_MS = 86_400_000;
const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
const pts = (n: number) => n.toLocaleString("vi-VN");

let counter = 0;
export function uid(prefix = "id"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function tierName(id: TierId): string {
  return TIER_NAMES[id];
}

export function tierLabel(id: TierId): string {
  return id === "vip" ? "Kim cương (VIP)" : tierName(id);
}

/** BR-40 — highest rank whose order count AND spend are both reached */
export function tierForProgress(orders: number, spend: number, rules: TierRules = DEFAULT_TIER_RULES): TierId {
  let current: TierId = "member";
  for (const t of tiersFor(rules)) if (orders >= t.orders && spend >= t.spend) current = t.id;
  return current;
}

/** BR-42 — current rank = higher of the retained rank and the rank reached this cycle */
export function currentTier(c: Pick<Customer, "retainedTier" | "cycleOrders" | "cycleSpend">, rules: TierRules): TierId {
  return maxTier(c.retainedTier, tierForProgress(c.cycleOrders, c.cycleSpend, rules));
}

/** Progress shown on the app home: what is missing to move up, and to keep the current rank at cycle close. */
export function tierProgress(c: Pick<Customer, "tier" | "cycleOrders" | "cycleSpend">, rules: TierRules = DEFAULT_TIER_RULES) {
  const tiers = tiersFor(rules);
  const idx = tierRank(c.tier);
  const current = tiers[idx]!;
  const next = tiers[idx + 1] ?? null;
  const need = (t: Tier) => ({
    ordersRemaining: Math.max(0, t.orders - c.cycleOrders),
    spendRemaining: Math.max(0, t.spend - c.cycleSpend),
    ordersPercent: t.orders > 0 ? Math.min(100, Math.max(0, (c.cycleOrders / t.orders) * 100)) : 100,
    spendPercent: t.spend > 0 ? Math.min(100, Math.max(0, (c.cycleSpend / t.spend) * 100)) : 100,
  });
  const keepNeed = need(current);
  return {
    current,
    next,
    up: next ? need(next) : null,
    /** null for Thành viên — nothing to keep */
    keep: c.tier === "member" ? null : { ...keepNeed, met: keepNeed.ordersRemaining === 0 && keepNeed.spendRemaining === 0 },
  };
}

/** BR-01 / BR-31 — floor of the goods amount actually paid (after discounts and coupon) ÷ rate */
export function calcEarnedPoints(paidAmount: number, rate: number): number {
  return Math.max(0, Math.floor(paidAmount / rate));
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

export function searchCustomersByName(state: LoyaltyState, query: string): Customer[] {
  const q = fold(query);
  if (q.length < 2 || /\d/.test(q)) return [];
  return state.customers.filter((c) => fold(c.name).includes(q));
}

// ---------------------------------------------------------------------------
// Dates (Asia/Ho_Chi_Minh), cycles and buckets
// ---------------------------------------------------------------------------

function vnParts(d: Date) {
  const v = new Date(d.getTime() + VN_OFFSET_MS);
  return { y: v.getUTCFullYear(), m: v.getUTCMonth(), day: v.getUTCDate() };
}
const vnDate = (y: number, m: number, day = 1) => new Date(Date.UTC(y, m, day) - VN_OFFSET_MS);

export function endOfMonthVN(d: Date): Date {
  const { y, m } = vnParts(d);
  return new Date(vnDate(y, m + 1).getTime() - 1);
}

export function startOfMonthVN(d: Date): Date {
  const { y, m } = vnParts(d);
  return vnDate(y, m);
}

export function endOfDayVN(d: Date): Date {
  const { y, m, day } = vnParts(d);
  return new Date(vnDate(y, m, day + 1).getTime() - 1);
}

/** Whole VN calendar days from `from` to `to` */
export function daysUntilVN(from: Date, to: Date): number {
  return Math.round((endOfDayVN(to).getTime() - endOfDayVN(from).getTime()) / DAY_MS);
}

export function isBirthdayMonth(customer: Customer, now: Date): boolean {
  if (!customer.birthday) return false;
  const month = Number(customer.birthday.slice(5, 7)) - 1;
  return vnParts(now).m === month;
}

/** The demo clock: real time plus the offset set from the admin "Tác vụ" panel. */
export function demoNow(state: LoyaltyState): Date {
  return new Date(Date.now() + (state.settings.clockOffsetMs || 0));
}

export interface Cycle {
  id: string;
  start: Date;
  end: Date;
}

/** BR-28 — fixed cycles 01/01–30/06 and 01/07–31/12, Vietnam time */
export function cycleOf(d: Date): Cycle {
  const { y, m } = vnParts(d);
  const first = m < 6;
  const start = vnDate(y, first ? 0 : 6);
  const end = new Date(vnDate(first ? y : y + 1, first ? 6 : 0).getTime() - 1);
  return { id: `${y}-H${first ? 1 : 2}`, start, end };
}

export function cycleById(id: string): Cycle {
  const y = Number(id.slice(0, 4));
  return cycleOf(vnDate(y, id.endsWith("H1") ? 0 : 6, 2));
}

export const nextCycle = (c: Cycle): Cycle => cycleOf(new Date(c.end.getTime() + 1));

/** BR-46 — the end of the cycle that will actually close for this customer */
export function effectiveCycleEnd(c: Customer, now: Date): Date {
  const cyc = cycleOf(now);
  return c.skipCloseCycleId === cyc.id ? nextCycle(cyc).end : cyc.end;
}

export function monthKey(d: Date): string {
  const { y, m } = vnParts(d);
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** BR-34 — a month's points expire at the end of the same month one year later (01/2026 → 31/01/2027) */
export function bucketExpiry(key: string): Date {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7)) - 1;
  return new Date(vnDate(y + 1, m + 1).getTime() - 1);
}

export function bucketLabel(b: PointBucket): string {
  return b.month === "legacy" ? "Điểm kế thừa" : `Tháng ${b.month.slice(5, 7)}/${b.month.slice(0, 4)}`;
}

const bucketOrder = (a: PointBucket, b: PointBucket) =>
  a.month === "legacy" ? -1 : b.month === "legacy" ? 1 : a.expiresAt.localeCompare(b.expiresAt);

/** Buckets of a customer, oldest first (legacy points are always the oldest) */
export function customerBuckets(state: LoyaltyState, customerId: string): PointBucket[] {
  return state.buckets.filter((b) => b.customerId === customerId).sort(bucketOrder);
}

/**
 * Soonest expiring point group for the App's single-line expiry notice.
 * Buckets expiring in the same Vietnam month (including legacy points) are merged together.
 */
export function nextExpiringBucket(state: LoyaltyState, customerId: string, now = new Date()): { points: number; expiresAt: string } | null {
  const live = state.buckets.filter((b) => b.customerId === customerId && !b.sweptAt && b.remaining > 0 && new Date(b.expiresAt).getTime() >= now.getTime());
  if (live.length === 0) return null;
  let soonestKey = "";
  let soonestAt = "";
  let soonestMs = Infinity;
  const totals = new Map<string, number>();
  for (const b of live) {
    const dt = new Date(b.expiresAt);
    const key = monthKey(dt);
    totals.set(key, (totals.get(key) ?? 0) + b.remaining);
    if (dt.getTime() < soonestMs) {
      soonestMs = dt.getTime();
      soonestKey = key;
      soonestAt = b.expiresAt;
    }
  }
  return { points: totals.get(soonestKey) ?? 0, expiresAt: soonestAt };
}

const isLive = (b: PointBucket, now: Date) => !b.sweptAt && new Date(b.expiresAt).getTime() >= now.getTime();

/** BR-34 — points past their expiry can't be spent even before the expiry job has run */
export function spendableBalance(state: LoyaltyState, customerId: string, now = new Date()): number {
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) return 0;
  const live = state.buckets.filter((b) => b.customerId === customerId && isLive(b, now)).reduce((s, b) => s + b.remaining, 0);
  return live - c.debt;
}

/** New points fill a negative balance first, the rest goes to the bucket of the month they were earned. */
function credit(state: LoyaltyState, customerId: string, points: number, at: Date): { state: LoyaltyState; covered: number } {
  const c = state.customers.find((x) => x.id === customerId);
  if (!c || points <= 0) return { state, covered: 0 };
  const covered = Math.min(points, c.debt);
  const rest = points - covered;
  const key = monthKey(at);
  const existing = state.buckets.find((b) => b.customerId === customerId && b.month === key && !b.sweptAt);
  const buckets = existing
    ? state.buckets.map((b) => (b.id === existing.id ? { ...b, earned: b.earned + points, remaining: b.remaining + rest } : b))
    : [
        ...state.buckets,
        { id: `bk_${customerId}_${key}_${state.buckets.length}`, customerId, month: key, earned: points, remaining: rest, expiresAt: bucketExpiry(key).toISOString() },
      ];
  return {
    state: { ...state, buckets, customers: state.customers.map((x) => (x.id === customerId ? { ...x, balance: x.balance + points, debt: x.debt - covered } : x)) },
    covered,
  };
}

/** Takes points from the oldest bucket first (FIFO). `allowDebt` is only for returns. */
function debit(state: LoyaltyState, customerId: string, points: number, now: Date, allowDebt: boolean): LoyaltyState {
  if (points <= 0) return state;
  let left = points;
  const take = new Map<string, number>();
  for (const b of customerBuckets(state, customerId)) {
    if (left === 0) break;
    if (!isLive(b, now) || b.remaining <= 0) continue;
    const t = Math.min(b.remaining, left);
    take.set(b.id, t);
    left -= t;
  }
  if (left > 0 && !allowDebt) throw new Error("Not enough points");
  return {
    ...state,
    buckets: state.buckets.map((b) => (take.has(b.id) ? { ...b, remaining: b.remaining - take.get(b.id)! } : b)),
    customers: state.customers.map((x) => (x.id === customerId ? { ...x, balance: x.balance - points, debt: x.debt + left } : x)),
  };
}

// ---------------------------------------------------------------------------
// Log and notifications
// ---------------------------------------------------------------------------

function log(
  state: LoyaltyState,
  ref: string,
  message: string,
  level: SystemLogEntry["level"] = "info",
  now = new Date(),
  actor?: string,
  change?: { before: string; after: string },
): LoyaltyState {
  const entry: SystemLogEntry = { id: uid("log"), at: now.toISOString(), ref, message, level, ...(actor ? { actor } : {}), ...(change ?? {}) };
  return { ...state, log: [entry, ...state.log].slice(0, 200) };
}

export { log as appendLog };

/** UC-06 — notification kind → preference; null = always sent */
export function notifGroup(kind: AppNotification["kind"]): keyof NotificationPrefs | null {
  switch (kind) {
    case "welcome":
      return null;
    case "delayed":
      return "transaction";
    case "earn":
    case "reversal":
    case "expire":
      return "points";
    case "redeem":
    case "save":
    case "gift":
      return "offers";
    case "tier":
      return "tier";
    case "expiry_reminder":
      return "expiry";
    case "retention":
      return "retention";
  }
}

export const DEFAULT_NOTIF_PREFS: NotificationPrefs = { transaction: true, points: true, offers: true, tier: true, expiry: true, retention: true };
/** NFR — a failed notification is retried this many times; the transaction never depends on it */
export const NOTIFY_MAX_ATTEMPTS = 3;

export function wantsNotification(state: LoyaltyState, customerId: string, kind: AppNotification["kind"]): boolean {
  const g = notifGroup(kind);
  if (!g) return true;
  const prefs = { ...DEFAULT_NOTIF_PREFS, ...state.customers.find((c) => c.id === customerId)?.notifPrefs };
  return prefs[g];
}

export function setNotificationPrefs(state: LoyaltyState, customerId: string, prefs: NotificationPrefs): LoyaltyState {
  return { ...state, customers: state.customers.map((c) => (c.id === customerId ? { ...c, notifPrefs: prefs } : c)) };
}

function notify(state: LoyaltyState, n: Pick<AppNotification, "customerId" | "kind" | "title" | "body" | "createdAt">): LoyaltyState {
  if (!wantsNotification(state, n.customerId, n.kind)) return state;
  const channel = state.activeCustomerId === n.customerId ? "push" : "sms";
  const failed = state.settings.simulateNotifyError;
  let next: LoyaltyState = {
    ...state,
    notifications: [{ ...n, id: uid("ntf"), read: false, channel, delivery: failed ? "failed" : "sent", attempts: failed ? NOTIFY_MAX_ATTEMPTS : 1 }, ...state.notifications],
  };
  if (failed) {
    next = { ...next, settings: { ...next.settings, simulateNotifyError: false } };
    next = log(next, "Thông báo", `Gửi "${n.title}" thất bại sau ${NOTIFY_MAX_ATTEMPTS} lần thử — giao dịch không bị ảnh hưởng`, "error", new Date(n.createdAt));
  }
  return next;
}

/** Admin re-sends a notification that failed. */
export function resendNotification(state: LoyaltyState, id: string, now = new Date()): LoyaltyState {
  const n = state.notifications.find((x) => x.id === id);
  if (!n || n.delivery !== "failed") return state;
  const next = { ...state, notifications: state.notifications.map((x) => (x.id === id ? { ...x, delivery: "sent" as const, attempts: x.attempts + 1 } : x)) };
  return log(next, "Thông báo", `Gửi lại "${n.title}" thành công`, "success", now);
}

export type HistoryFilter = "all" | "earn" | "deduct";

/** UC-04 — point history, newest first. "deduct" groups exchange, return and expiry. */
export function pointHistory(state: LoyaltyState, customerId: string, filter: HistoryFilter = "all"): PointTransaction[] {
  return state.transactions
    .filter((t) => t.customerId === customerId && (filter === "all" || (filter === "earn" ? t.type === "earn" : t.type !== "earn")))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** UC-04 — the customer's invoices, newest first */
export function orderHistory(state: LoyaltyState, customerId: string): Invoice[] {
  return state.invoices.filter((i) => i.customerId === customerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// ---------------------------------------------------------------------------
// UC-03 — Register member, OTP
// ---------------------------------------------------------------------------

export type RegisterError = "invalid_phone" | "invalid_name" | "invalid_birthday" | "no_consent" | "duplicate" | "system_error";
export type RegisterResult =
  | { ok: true; state: LoyaltyState; customer: Customer }
  | { ok: false; state: LoyaltyState; reason: RegisterError; existing?: Customer };

export function validateRegistration(
  _state: LoyaltyState,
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
  input: { phone: string; name: string; birthday?: string; channel: "pos" | "app"; consent: boolean },
  now = new Date(),
): RegisterResult {
  const phone = normalizePhone(input.phone);
  const name = input.name.trim();
  const birthday = input.birthday || undefined;
  const invalid = validateRegistration(state, { phone, name, ...(birthday ? { birthday } : {}) }, now);
  if (invalid) return { ok: false, state, reason: invalid };
  // BR-36 — no account without agreeing to the personal-data policy
  if (!input.consent) return { ok: false, state, reason: "no_consent" };

  const existing = state.customers.find((c) => c.phone === phone);
  if (existing) {
    const next = log(state, "Đăng ký", `Số ${phone} đã có tài khoản ${existing.memberCode} — từ chối đăng ký, gợi ý tra cứu`, "warn", now);
    return { ok: false, state: next, reason: "duplicate", existing };
  }

  if (state.settings.simulateRegisterError) {
    let next: LoyaltyState = { ...state, settings: { ...state.settings, simulateRegisterError: false } };
    next = log(next, "Đăng ký", "Lỗi hệ thống khi tạo tài khoản — không tạo tài khoản dở dang", "error", now);
    return { ok: false, state: next, reason: "system_error" };
  }

  const cyc = cycleOf(now);
  const protectedFirstClose = cyc.end.getTime() - now.getTime() < NEW_ACCOUNT_PROTECTION_DAYS * DAY_MS;
  const seq = 400 + state.customers.length;
  const customer: Customer = {
    id: uid("cus"),
    memberCode: `MLS${String(seq).padStart(6, "0")}`,
    phone,
    name,
    ...(birthday ? { birthday } : {}),
    tier: "member",
    retainedTier: "member",
    balance: 0,
    debt: 0,
    cycleOrders: 0,
    cycleSpend: 0,
    ...(protectedFirstClose ? { skipCloseCycleId: cyc.id } : {}),
    joinedAt: now.toISOString(),
    channel: input.channel,
    consentAt: now.toISOString(),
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
    "Đăng ký",
    `Tạo tài khoản ${customer.memberCode} (${customer.name}) tại ${input.channel === "app" ? "App" : "quầy"} — đã đồng ý chính sách dữ liệu${
      protectedFirstClose ? "; đăng ký sát cuối kỳ nên bỏ qua kỳ chốt đầu tiên" : ""
    }`,
    "success",
    now,
  );
  return { ok: true, state: next, customer };
}

/** BR-26 — only store staff can set/change the birthday; old and new values are logged. */
export function updateBirthday(state: LoyaltyState, customerId: string, birthday: string, now = new Date(), actor = "Nhân viên quầy"): LoyaltyState {
  const c = state.customers.find((x) => x.id === customerId);
  if (!c) return state;
  const next = { ...state, customers: state.customers.map((x) => (x.id === customerId ? { ...x, birthday } : x)) };
  return log(next, "Ngày sinh", `Cập nhật ngày sinh cho ${c.memberCode}`, "info", now, actor, { before: c.birthday ?? "chưa có", after: birthday });
}

/** Draft values from the BRD: code valid 5 minutes, 5 wrong tries, then a 15-minute lock */
export const OTP_TTL_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCK_MINUTES = 15;

export interface OtpSession {
  code: string;
  sentAt: string;
  attempts: number;
  lockedUntil?: string;
}

export type OtpResult =
  | { ok: true }
  | { ok: false; reason: "locked" | "expired" | "wrong"; session: OtpSession; attemptsLeft: number };

export function verifyOtp(session: OtpSession, input: string, now = new Date()): OtpResult {
  if (session.lockedUntil && now.getTime() < new Date(session.lockedUntil).getTime()) return { ok: false, reason: "locked", session, attemptsLeft: 0 };
  if (now.getTime() - new Date(session.sentAt).getTime() > OTP_TTL_MINUTES * 60_000) {
    return { ok: false, reason: "expired", session, attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - session.attempts) };
  }
  if (input.trim() === session.code) return { ok: true };
  const attempts = session.attempts + 1;
  if (attempts >= OTP_MAX_ATTEMPTS) {
    const lockedUntil = new Date(now.getTime() + OTP_LOCK_MINUTES * 60_000).toISOString();
    return { ok: false, reason: "locked", session: { ...session, attempts, lockedUntil }, attemptsLeft: 0 };
  }
  return { ok: false, reason: "wrong", session: { ...session, attempts }, attemptsLeft: OTP_MAX_ATTEMPTS - attempts };
}

// ---------------------------------------------------------------------------
// UC-01 — Earn points on purchase
// ---------------------------------------------------------------------------

export interface EarnOutcome {
  customer: Customer;
  points: number;
  coveredNegative: number;
  tierUpgradedTo?: TierId;
  /** BR-32 — this invoice was already processed; nothing was added again */
  duplicate: boolean;
  countedOrder: boolean;
  /** Sale recorded in a cycle that is already closed: wallet points only, no rank progress */
  lateForCycle: boolean;
}

export interface PurchaseInput {
  customerId: string;
  invoiceId: string;
  /** Goods amount actually paid, after discounts and coupon (BR-31) */
  amount: number;
  discount?: number;
  delayed?: boolean;
  /** When POS recorded the sale; defaults to now */
  occurredAt?: string;
  /** Rate in force when POS recorded the sale (BR-15); defaults to the current rate */
  rate?: number;
}

export function applyPurchase(state: LoyaltyState, input: PurchaseInput, now = new Date()): { state: LoyaltyState; outcome: EarnOutcome } {
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) throw new Error("Customer not found");

  // BR-32 — one invoice is only ever processed once
  if (state.transactions.some((t) => t.type === "earn" && t.invoiceId === input.invoiceId)) {
    return {
      state: log(state, "Tích điểm", `Hoá đơn #${input.invoiceId} đã được xử lý — bỏ qua bản gửi lại, không cộng điểm lần hai`, "warn", now),
      outcome: { customer, points: 0, coveredNegative: 0, duplicate: true, countedOrder: false, lateForCycle: false },
    };
  }

  const { tierRules, minOrderValue } = state.settings;
  const rate = input.rate ?? state.settings.earnRate;
  const at = input.occurredAt ? new Date(input.occurredAt) : now;
  const points = calcEarnedPoints(input.amount, rate);
  const lateForCycle = at.getTime() < cycleOf(now).start.getTime();
  const countedOrder = !lateForCycle && input.amount >= minOrderValue;

  const credited = credit(state, customer.id, points, at);
  const before = credited.state.customers.find((c) => c.id === customer.id)!;
  const progressed: Customer = lateForCycle
    ? before
    : { ...before, cycleSpend: before.cycleSpend + input.amount, cycleOrders: before.cycleOrders + (countedOrder ? 1 : 0) };
  const newTier = currentTier(progressed, tierRules);
  const upgraded = tierRank(newTier) > tierRank(customer.tier);
  const updated: Customer = { ...progressed, tier: newTier };

  const tx: PointTransaction = {
    id: uid("tx"),
    customerId: customer.id,
    type: "earn",
    points,
    title: `Mua hàng - Hoá đơn #${input.invoiceId}`,
    invoiceId: input.invoiceId,
    amount: input.amount,
    rate,
    ...(input.discount ? { discount: input.discount } : {}),
    ...(input.delayed ? { delayed: true } : {}),
    ...(countedOrder ? { countedOrder: true } : {}),
    createdAt: at.toISOString(),
  };

  let next: LoyaltyState = {
    ...credited.state,
    customers: credited.state.customers.map((c) => (c.id === customer.id ? updated : c)),
    transactions: [tx, ...credited.state.transactions],
  };

  next = notify(next, {
    customerId: customer.id,
    kind: input.delayed ? "delayed" : "earn",
    title: input.delayed ? "Điểm đã được cộng bù" : "Tích điểm thành công",
    body: input.delayed
      ? `Xin lỗi vì sự chậm trễ! +${pts(points)} điểm từ hoá đơn #${input.invoiceId} đã được cộng vào tài khoản.`
      : `Bạn vừa nhận +${pts(points)} điểm từ hoá đơn #${input.invoiceId}.${credited.covered ? ` ${pts(credited.covered)} điểm đã bù vào số dư âm.` : ""}`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    "Tích điểm",
    `${customer.memberCode}: thanh toán ${vnd(input.amount)}${input.discount ? ` (đã trừ coupon ${vnd(input.discount)})` : ""} ÷ ${vnd(rate)} = +${pts(points)} điểm${
      credited.covered ? ` (bù âm ${pts(credited.covered)})` : ""
    }${lateForCycle ? " — giao dịch thuộc kỳ đã chốt, chỉ cộng ví điểm" : countedOrder ? " · +1 đơn hợp lệ" : ` · dưới ${vnd(minOrderValue)}, không tính đơn`}`,
    "success",
    now,
  );

  if (upgraded) {
    next = notify(next, {
      customerId: customer.id,
      kind: "tier",
      title: `Chúc mừng! Bạn đã lên hạng ${tierLabel(newTier)}`,
      body: `Bạn đã đạt ${updated.cycleOrders} đơn hợp lệ và chi tiêu ${vnd(updated.cycleSpend)} trong kỳ này.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "Nâng hạng", `${customer.memberCode} nâng hạng ${tierName(customer.tier)} → ${tierLabel(newTier)}`, "success", now);
  }

  return {
    state: next,
    outcome: { customer: updated, points, coveredNegative: credited.covered, ...(upgraded ? { tierUpgradedTo: newTier } : {}), duplicate: false, countedOrder, lateForCycle },
  };
}

/** Loyalty unreachable — keep the sale with the rate and time POS recorded it. */
export function queuePurchase(state: LoyaltyState, input: { customerId: string; invoiceId: string; amount: number; discount?: number }, now = new Date()): LoyaltyState {
  if (state.queue.some((q) => q.kind !== "return" && q.invoiceId === input.invoiceId)) return state;
  const next: LoyaltyState = {
    ...state,
    queue: [...state.queue, { id: uid("q"), ...input, rate: state.settings.earnRate, createdAt: now.toISOString() }],
  };
  return log(next, "Hàng đợi", `Loyalty không phản hồi sau 3s — hoá đơn #${input.invoiceId} vào hàng đợi đồng bộ (giữ tỷ lệ ${vnd(state.settings.earnRate)}/điểm)`, "warn", now);
}

/** Replays the queue: sales first (with their own rate and time), then the returns that were waiting. */
export function syncQueue(state: LoyaltyState, now = new Date()): { state: LoyaltyState; synced: number } {
  let next: LoyaltyState = { ...state, queue: [] };
  const sales = state.queue.filter((q) => q.kind !== "return");
  const returns = state.queue.filter((q) => q.kind === "return");
  for (const q of sales) {
    next = applyPurchase(next, { customerId: q.customerId, invoiceId: q.invoiceId, amount: q.amount, ...(q.discount ? { discount: q.discount } : {}), delayed: true, occurredAt: q.createdAt, rate: q.rate }, now).state;
  }
  for (const q of returns) {
    if (q.kind !== "return") continue;
    next = applyReturnPoints(next, { invoiceId: q.invoiceId, returnId: q.returnId, delayed: true }, now).state;
  }
  return { state: next, synced: state.queue.length };
}

export function recordSale(
  state: LoyaltyState,
  input: { invoiceId: string; customerId?: string; lines: Omit<InvoiceLine, "returnedQty">[]; discount: number },
  now = new Date(),
): LoyaltyState {
  if (state.invoices.some((i) => i.id === input.invoiceId)) return state;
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
// UC-07 — Returns: points and rank progress
// ---------------------------------------------------------------------------

export const RETURN_WINDOW_DAYS = 7;

export function findInvoice(state: LoyaltyState, query: string): Invoice | undefined {
  const id = query.trim().replace(/^#/, "").toUpperCase();
  return state.invoices.find((i) => i.id.toUpperCase() === id);
}

export function returnDeadline(invoice: Invoice): Date {
  return new Date(new Date(invoice.createdAt).getTime() + RETURN_WINDOW_DAYS * DAY_MS);
}

export type ReturnError = "not_found" | "expired" | "nothing_selected" | "too_many" | "opened" | "clearance";
export type ReturnLineInput = { productId: string; qty: number; condition: ReturnCondition };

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

/** BR-30 — refund = returned goods value × amount paid ÷ invoice subtotal, rounded DOWN to the đồng */
export function refundFor(value: number, paid: number, subtotal: number): number {
  return subtotal > 0 ? Math.floor((value * paid) / subtotal) : 0;
}

/**
 * BR-30 — points to take back = points earned − points the remaining paid amount is still worth − already taken back.
 * Example: paid 837.000đ (837 points), refund 153.498đ → 683.502đ left → 683 points → take back 154.
 */
export function returnPointsFor(earnedPoints: number, paid: number, cumulativeRefund: number, rate: number, alreadyDeducted: number): number {
  const remainingPoints = calcEarnedPoints(Math.max(0, paid - cumulativeRefund), rate);
  return Math.max(0, earnedPoints - remainingPoints - alreadyDeducted);
}

export type AcceptReturnResult =
  | { ok: true; state: LoyaltyState; invoice: Invoice; ret: InvoiceReturn }
  | { ok: false; state: LoyaltyState; reason: ReturnError };

/** POS accepts the return and refunds via the original payment method. Points are handled separately. */
export function acceptReturn(state: LoyaltyState, input: { invoiceId: string; lines: ReturnLineInput[] }, now = new Date()): AcceptReturnResult {
  const invoice = findInvoice(state, input.invoiceId);
  const err = validateReturn(invoice, input.lines, now);
  if (err) {
    return { ok: false, state: log(state, "Trả hàng", `POS từ chối trả hàng #${input.invoiceId.replace(/^#/, "")} — ${RETURN_ERROR_LOG[err]}. Điểm không thay đổi`, "warn", now), reason: err };
  }
  const inv = invoice!;
  const chosen = input.lines.filter((l) => l.qty > 0);
  const value = chosen.reduce((s, l) => s + inv.lines.find((x) => x.productId === l.productId)!.price * l.qty, 0);
  const lines = inv.lines.map((l) => {
    const r = chosen.find((c) => c.productId === l.productId);
    return r ? { ...l, returnedQty: l.returnedQty + r.qty } : l;
  });
  const previousRefunds = inv.returns.reduce((s, r) => s + r.refund, 0);
  const everythingReturned = lines.every((l) => l.returnedQty >= l.qty);
  // A full return gives back exactly what was paid, so rounding never leaves a remainder
  const refund = everythingReturned ? inv.paid - previousRefunds : refundFor(value, inv.paid, inv.subtotal);
  const ret: InvoiceReturn = { id: uid("ret"), createdAt: now.toISOString(), lines: chosen, value, refund, pointStatus: "no_points", points: 0 };
  const updated: Invoice = { ...inv, lines, returns: [...inv.returns, ret] };
  let next: LoyaltyState = { ...state, invoices: state.invoices.map((i) => (i.id === inv.id ? updated : i)) };
  next = log(
    next,
    "Trả hàng",
    `POS chấp nhận trả${value < inv.subtotal ? " một phần" : ""} hoá đơn #${inv.id} — hàng trả ${vnd(value)}, hoàn ${vnd(refund)} theo hình thức thanh toán ban đầu`,
    "info",
    now,
  );
  return { ok: true, state: next, invoice: updated, ret };
}

export interface ReturnOutcome {
  points: number;
  customer?: Customer;
  /** BR-42 — a rank reached this cycle was taken back immediately */
  tierRevokedTo?: TierId;
  /** No matching earn transaction (walk-in guest) */
  noEarn: boolean;
  /** The sale itself is still waiting in the queue — the deduction waits behind it */
  held: boolean;
  /** BR-45 — a risk flag was raised for Admin review */
  flagged: boolean;
}

/** Loyalty takes back points (oldest bucket first), reduces rank progress and re-checks the rank. */
export function applyReturnPoints(
  state: LoyaltyState,
  input: { invoiceId: string; returnId: string; delayed?: boolean },
  now = new Date(),
): { state: LoyaltyState; outcome: ReturnOutcome } {
  const none: ReturnOutcome = { points: 0, noEarn: true, held: false, flagged: false };
  const inv = state.invoices.find((i) => i.id === input.invoiceId);
  const ret = inv?.returns.find((r) => r.id === input.returnId);
  if (!inv || !ret) return { state, outcome: none };
  if (ret.pointStatus === "deducted") return { state, outcome: { ...none, noEarn: false } }; // BR-32 — already processed

  // The sale is still queued: don't conclude "no earn", wait for it
  if (state.queue.some((q) => q.kind !== "return" && q.invoiceId === inv.id)) {
    const already = state.queue.some((q) => q.kind === "return" && q.returnId === ret.id);
    return { state: already ? state : queueReturn(state, { invoiceId: inv.id, returnId: ret.id }, now, true), outcome: { ...none, noEarn: false, held: true } };
  }

  const setInv = (s: LoyaltyState, patch: Partial<Invoice>, retPatch: Partial<InvoiceReturn>): LoyaltyState => ({
    ...s,
    invoices: s.invoices.map((i) => (i.id === inv.id ? { ...i, ...patch, returns: i.returns.map((r) => (r.id === ret.id ? { ...r, ...retPatch } : r)) } : i)),
  });

  const earnTx = inv.customerId ? state.transactions.find((t) => t.type === "earn" && t.invoiceId === inv.id && t.customerId === inv.customerId) : undefined;
  const customer = earnTx ? state.customers.find((c) => c.id === earnTx.customerId) : undefined;
  if (!earnTx || !customer) {
    const next = log(setInv(state, {}, { pointStatus: "no_points", points: 0 }), "Trả hàng", `Hoá đơn #${inv.id} không có giao dịch tích điểm — không trừ điểm, ghi log đối soát`, "warn", now);
    return { state: next, outcome: none };
  }

  const { tierRules, minOrderValue } = state.settings;
  const rate = earnTx.rate ?? state.settings.earnRate;
  const cumulativeRefund = inv.returns.filter((r) => r.pointStatus === "deducted" || r.id === ret.id).reduce((s, r) => s + r.refund, 0);
  const alreadyDeducted = -state.transactions.filter((t) => t.type === "reversal" && t.invoiceId === inv.id && t.customerId === customer.id).reduce((s, t) => s + t.points, 0);
  const points = returnPointsFor(earnTx.points, inv.paid, cumulativeRefund, rate, alreadyDeducted);
  const remainingPaid = inv.paid - cumulativeRefund;

  // BR-43 — spend drops by the refund; the order is un-counted at most once per invoice
  const dropOrder = !!earnTx.countedOrder && !inv.orderDecremented && remainingPaid < minOrderValue;

  let next = debit(state, customer.id, points, now, true); // FIFO; a shortfall becomes a negative balance
  const debited = next.customers.find((c) => c.id === customer.id)!;
  const progressed: Customer = { ...debited, cycleSpend: debited.cycleSpend - ret.refund, cycleOrders: debited.cycleOrders - (dropOrder ? 1 : 0) };
  const newTier = currentTier(progressed, tierRules);
  const revoked = tierRank(newTier) < tierRank(customer.tier);
  const updated: Customer = { ...progressed, tier: newTier };
  const partial = remainingPaid > 0;

  const tx: PointTransaction = {
    id: uid("tx"),
    customerId: customer.id,
    type: "reversal",
    points: -points,
    title: `Trả hàng${partial ? " một phần" : ""} - Hoá đơn #${inv.id}`,
    invoiceId: inv.id,
    amount: ret.refund,
    rate,
    ...(input.delayed ? { delayed: true } : {}),
    createdAt: now.toISOString(),
  };
  next = {
    ...setInv(next, dropOrder ? { orderDecremented: true } : {}, { pointStatus: "deducted", points }),
    customers: next.customers.map((c) => (c.id === customer.id ? updated : c)),
    transactions: [tx, ...next.transactions],
  };
  next = notify(next, {
    customerId: customer.id,
    kind: "reversal",
    title: "Điểm đã được trừ do trả hàng",
    body: `−${pts(points)} điểm vì bạn đã trả ${partial ? "một phần " : ""}hoá đơn #${inv.id}. Số dư hiện tại: ${pts(updated.balance)} điểm.${
      updated.balance < 0 ? " Số dư đang âm — chưa đổi được voucher; điểm tích lần sau sẽ bù phần âm trước." : ""
    }`,
    createdAt: now.toISOString(),
  });
  next = log(
    next,
    "Trả hàng",
    `${customer.memberCode}: hoàn ${vnd(ret.refund)} của hoá đơn #${inv.id} — còn lại ${vnd(remainingPaid)} = ${pts(calcEarnedPoints(remainingPaid, rate))} điểm → −${pts(points)} điểm; chi tiêu kỳ −${vnd(ret.refund)}${
      dropOrder ? ", −1 đơn hợp lệ" : ""
    }${updated.balance < 0 ? `, số dư âm ${pts(updated.balance)}` : ""}`,
    "success",
    now,
  );

  let flagged = false;
  if (revoked) {
    next = notify(next, {
      customerId: customer.id,
      kind: "tier",
      title: `Hạng thành viên của bạn: ${tierLabel(newTier)}`,
      body: `Sau khi trả hàng, tiến trình kỳ này không còn đủ điều kiện hạng ${tierLabel(customer.tier)}.`,
      createdAt: now.toISOString(),
    });
    next = log(next, "Thu hồi hạng", `${customer.memberCode}: ${tierLabel(customer.tier)} → ${tierLabel(newTier)} do trả hàng (hạng bảo lưu ${tierLabel(customer.retainedTier)} giữ nguyên)`, "warn", now);

    // BR-45 — used an offer that needed the lost rank during this cycle?
    const cycleStart = cycleOf(now).start.getTime();
    const evidence = next.customerOffers.filter(
      (o) => o.customerId === customer.id && o.status === "used" && o.usedAt && new Date(o.usedAt).getTime() >= cycleStart && !o.tiers.includes(newTier) && tierRank(lowestTier(o.tiers)) > tierRank(newTier),
    );
    if (evidence.length > 0) {
      const flag: RiskFlag = {
        id: uid("risk"),
        customerId: customer.id,
        invoiceId: inv.id,
        returnId: ret.id,
        offers: evidence.map((o) => ({ name: o.name, code: o.code, requiredTier: lowestTier(o.tiers), usedAt: o.usedAt! })),
        lostTier: customer.tier,
        newTier,
        at: now.toISOString(),
        status: "open",
      };
      next = { ...next, riskFlags: [flag, ...next.riskFlags] };
      next = log(next, "Rủi ro", `${customer.memberCode} đã dùng ưu đãi hạng ${tierLabel(flag.offers[0]!.requiredTier)} rồi trả hàng mất hạng — gắn cờ chờ Admin xem xét (không khoá tài khoản)`, "warn", now);
      flagged = true;
    }
  }
  return { state: next, outcome: { points, customer: updated, ...(revoked ? { tierRevokedTo: newTier } : {}), noEarn: false, held: false, flagged } };
}

export function queueReturn(state: LoyaltyState, input: { invoiceId: string; returnId: string }, now = new Date(), waitingForSale = false): LoyaltyState {
  const inv = state.invoices.find((i) => i.id === input.invoiceId);
  if (!inv) return state;
  const next: LoyaltyState = {
    ...state,
    invoices: state.invoices.map((i) => (i.id === inv.id ? { ...i, returns: i.returns.map((r) => (r.id === input.returnId ? { ...r, pointStatus: "queued" as const } : r)) } : i)),
    queue: [...state.queue, { kind: "return", id: uid("q"), customerId: inv.customerId ?? "", invoiceId: inv.id, returnId: input.returnId, createdAt: now.toISOString() }],
  };
  return log(
    next,
    "Hàng đợi",
    waitingForSale
      ? `Hoá đơn #${inv.id} còn chờ tích điểm — giữ yêu cầu trừ điểm để xử lý ngay sau đó`
      : `Loyalty không phản hồi — POS vẫn hoàn tiền; yêu cầu trừ điểm hoá đơn #${inv.id} vào hàng đợi đồng bộ`,
    "warn",
    now,
  );
}

// ---------------------------------------------------------------------------
// UC-02 — Claim offers (exchange a voucher with points / save a coupon)
// ---------------------------------------------------------------------------

export function lowestTier(tiers: TierId[]): TierId {
  return TIER_IDS.find((t) => tiers.includes(t)) ?? "member";
}

/** An offer limited to some ranks only */
export const isPrivileged = (o: { tiers: TierId[] }) => o.tiers.length < TIER_IDS.length;

export function offerWindow(offer: Offer, customer: Customer, now: Date): { start: Date; end: Date } | null {
  if (offer.kind === "coupon" && offer.occasion === "birthday") {
    if (!isBirthdayMonth(customer, now)) return null;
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
  | "hidden"
  | "out_of_tier"
  | "sold_out"
  | "saved"
  | "insufficient"
  | "negative_balance"
  | "blocked"; // BR-45 — restricted by Admin after a risk review

export function hasClaimed(state: LoyaltyState, customerId: string, offerId: string) {
  return state.customerOffers.some((o) => o.customerId === customerId && o.offerId === offerId);
}

function isRestricted(customer: Customer, offer: { kind: Offer["kind"]; tiers: TierId[] }, now: Date): boolean {
  const r = customer.restrictions;
  if (!r) return false;
  if (r.blockRedeem && offer.kind === "voucher") return true;
  return r.blockPrivilegedCycleId === cycleOf(now).id && isPrivileged(offer);
}

export function offerAvailability(state: LoyaltyState, customer: Customer, offer: Offer, now = new Date()): OfferAvailability {
  if (offer.status !== "active") return "hidden";
  if (!offerWindow(offer, customer, now)) return "hidden";
  const inTier = offer.tiers.includes(customer.tier);
  if (offer.kind === "coupon") {
    if (!inTier) return "hidden";
    if (hasClaimed(state, customer.id, offer.id)) return "saved";
    if (isRestricted(customer, offer, now)) return "blocked";
    if (offer.stock !== null && offer.stock <= 0) return "sold_out";
    return "available";
  }
  if (!inTier) return "out_of_tier";
  if (isRestricted(customer, offer, now)) return "blocked";
  if (offer.stock !== null && offer.stock <= 0) return "sold_out";
  const balance = spendableBalance(state, customer.id, now);
  if (balance < 0) return "negative_balance";
  if (balance < (offer.cost ?? 0)) return "insufficient";
  return "available";
}

export type OfferFilter = "all" | "gift" | "discount" | "vip";

export function isVipOnly(offer: Offer) {
  return offer.tiers.length === 1 && offer.tiers[0] === "vip";
}

export function listOffers(state: LoyaltyState, customer: Customer, filter: OfferFilter, now = new Date()) {
  return state.offers
    .filter((o) => (filter === "all" ? true : filter === "gift" ? o.kind === "voucher" : filter === "discount" ? o.kind === "coupon" : isVipOnly(o)))
    .map((offer) => ({ offer, availability: offerAvailability(state, customer, offer, now) }))
    .filter((x) => x.availability !== "hidden");
}

export type ClaimError = "sold_out" | "unavailable" | "insufficient" | "negative_balance" | "out_of_tier" | "already_saved" | "blocked" | "system_error";

export type ClaimResult = { ok: true; state: LoyaltyState; claimed: CustomerOffer } | { ok: false; state: LoyaltyState; reason: ClaimError };

export function claimOffer(state: LoyaltyState, customerId: string, offerId: string, now = new Date(), code = generateCode()): ClaimResult {
  const customer = state.customers.find((c) => c.id === customerId);
  const offer0 = state.offers.find((o) => o.id === offerId);
  if (!customer) throw new Error("Customer not found");

  let working = state;
  if (offer0 && state.settings.simulateOutOfStock) {
    working = { ...working, offers: working.offers.map((o) => (o.id === offerId ? { ...o, stock: 0 } : o)), settings: { ...working.settings, simulateOutOfStock: false } };
  }
  if (offer0 && working.settings.simulateOfferStopped) {
    working = { ...working, offers: working.offers.map((o) => (o.id === offerId ? { ...o, status: "stopped" as const } : o)), settings: { ...working.settings, simulateOfferStopped: false } };
  }

  const offer = working.offers.find((o) => o.id === offerId);
  if (!offer) return { ok: false, state: log(working, "Ưu đãi", "Ưu đãi đã bị xoá — không còn khả dụng", "warn", now), reason: "unavailable" };

  const a = offerAvailability(working, customer, offer, now);
  if (a !== "available") {
    const balance = spendableBalance(working, customer.id, now);
    const map: Record<Exclude<OfferAvailability, "available">, [ClaimError, string]> = {
      hidden: ["unavailable", `"${offer.name}" đã hết hạn hoặc bị dừng — không còn khả dụng`],
      sold_out: ["sold_out", `"${offer.name}" hết lượt — không trừ điểm`],
      saved: ["already_saved", `Khách đã lưu "${offer.name}" trước đó`],
      insufficient: ["insufficient", `Điểm khả dụng ${pts(balance)} < ${pts(offer.cost ?? 0)} điểm — từ chối đổi`],
      negative_balance: ["negative_balance", `Số dư âm (${pts(balance)}) — không được đổi voucher`],
      out_of_tier: ["out_of_tier", `${tierLabel(customer.tier)} ngoài hạng áp dụng của "${offer.name}"`],
      blocked: ["blocked", `${customer.memberCode} đang bị hạn chế nhận "${offer.name}" theo quyết định của Admin`],
    };
    const [reason, msg] = map[a];
    return { ok: false, state: log(working, "Ưu đãi", msg, "warn", now), reason };
  }

  if (working.settings.simulateSystemError) {
    let next: LoyaltyState = { ...working, settings: { ...working.settings, simulateSystemError: false } };
    next = log(next, "Ưu đãi", "Lỗi hệ thống — không trừ điểm, không trừ số lượng", "error", now);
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
    ...(offer.discount ? { discount: { ...offer.discount } } : {}),
    ...(offer.minOrder ? { minOrder: offer.minOrder } : {}),
    tiers: [...offer.tiers], // BR-29 — ranks and conditions are frozen with the claim
    claimedAt: now.toISOString(),
    expiresAt: window.end.toISOString(),
    status: "unused",
  };

  let next: LoyaltyState = {
    ...working,
    offers: working.offers.map((o) => (o.id === offerId && o.stock !== null ? { ...o, stock: o.stock - 1 } : o)),
    customerOffers: [claimed, ...working.customerOffers],
  };

  if (offer.kind === "voucher") {
    next = debit(next, customerId, cost, now, false); // oldest bucket first
    const tx: PointTransaction = { id: uid("tx"), customerId, type: "redeem", points: -cost, title: `Đổi voucher - ${offer.name}`, createdAt: now.toISOString() };
    next = { ...next, transactions: [tx, ...next.transactions] };
    next = notify(next, { customerId, kind: "redeem", title: "Đổi voucher thành công", body: `${offer.name} (−${pts(cost)} điểm) đã vào Ưu đãi của tôi.`, createdAt: now.toISOString() });
    next = log(next, "Ưu đãi", `${customer.memberCode} đổi "${offer.name}" −${pts(cost)} điểm (trừ rổ cũ nhất trước) → ${code}`, "success", now);
  } else {
    next = notify(next, { customerId, kind: "save", title: "Đã lưu coupon", body: `${offer.name} đã vào Ưu đãi của tôi. Đưa mã QR cho nhân viên khi thanh toán.`, createdAt: now.toISOString() });
    next = log(next, "Ưu đãi", `${customer.memberCode} lưu coupon "${offer.name}" (miễn phí) → ${code}`, "success", now);
  }

  return { ok: true, state: next, claimed };
}

export function formatDiscount(d: CouponDiscount) {
  if (d.type === "amount") return `Giảm ${vnd(d.value)}`;
  return `Giảm ${d.value}%${d.maxDiscount ? ` (tối đa ${vnd(d.maxDiscount)})` : ""}`;
}

// ---------------------------------------------------------------------------
// UC-10 — Use voucher/coupon at the counter
// ---------------------------------------------------------------------------

export function isOfferUsable(o: CustomerOffer, now = new Date()): boolean {
  return o.status === "unused" && now.getTime() <= new Date(o.expiresAt).getTime();
}

export type MyOfferState = "unused" | "needs_tier" | "used" | "expired";

/** BR-35 / BR-44 — where a saved offer sits in "Ưu đãi của tôi". A hold for an unpaid invoice still counts as unused. */
export function myOfferState(o: CustomerOffer, customer: Pick<Customer, "tier">, now = new Date()): MyOfferState {
  if (o.status === "used") return "used";
  if (now.getTime() > new Date(o.expiresAt).getTime()) return "expired";
  return o.tiers.includes(customer.tier) ? "unused" : "needs_tier";
}

/** Discount from the snapshot saved at claim time: percent is capped, and nothing below the minimum invoice value. */
export function couponDiscountAmount(d: CouponDiscount, subtotal: number, minOrder = 0): number {
  if (subtotal < minOrder) return 0;
  let raw = d.type === "percent" ? Math.floor((subtotal * d.value) / 100) : d.value;
  if (d.type === "percent" && d.maxDiscount) raw = Math.min(raw, d.maxDiscount);
  return Math.max(0, Math.min(subtotal, raw));
}

const holdActive = (o: CustomerOffer, now: Date) => !!o.hold && now.getTime() - new Date(o.hold.at).getTime() <= HOLD_MINUTES * 60_000;

export type UseOfferError =
  | "offline"
  | "not_found"
  | "no_customer"
  | "wrong_customer"
  | "used"
  | "expired"
  | "out_of_tier" // BR-44 — rank is checked again when the offer is used
  | "held_other" // BR-24 — already held for another unpaid invoice
  | "below_min"
  | "second_coupon"
  | "mixed_offer";

export type UseOfferResult =
  | { ok: true; state: LoyaltyState; offer: CustomerOffer }
  | { ok: false; state: LoyaltyState; reason: UseOfferError; offer?: CustomerOffer };

/**
 * POS scans an offer for an open invoice. The offer is only HELD for that invoice (the app still shows
 * "Chưa dùng"); it becomes "Đã dùng" when the invoice is paid (`finalizeInvoiceOffers`).
 */
export function redeemOfferAtPos(
  state: LoyaltyState,
  input: { code: string; invoiceId: string; customerId: string | null; appliedIds: string[]; subtotal?: number },
  now = new Date(),
): UseOfferResult {
  const code = input.code.trim().toUpperCase();
  const refuse = (reason: UseOfferError, msg: string, offer?: CustomerOffer, level: SystemLogEntry["level"] = "warn"): UseOfferResult => ({
    ok: false,
    state: log(state, "Quét ưu đãi", msg, level, now),
    reason,
    ...(offer ? { offer } : {}),
  });
  if (state.settings.loyaltyOffline) return refuse("offline", `Quét mã ${code}: Loyalty không phản hồi — ưu đãi không bị giữ`, undefined, "error");
  const offer = state.customerOffers.find((o) => o.code.toUpperCase() === code);
  if (!offer) return refuse("not_found", `Mã ${code} không tồn tại — từ chối`);
  const customer = state.customers.find((c) => c.id === input.customerId);
  if (!customer) return { ok: false, state, reason: "no_customer" };
  if (offer.customerId !== customer.id) return refuse("wrong_customer", `Hoá đơn #${input.invoiceId}: ưu đãi không thuộc khách hàng đã chọn — từ chối`);
  if (offer.status === "used") return refuse("used", `Mã ${code} đã dùng${offer.usedInvoiceId ? ` (hoá đơn #${offer.usedInvoiceId})` : ""} — từ chối`, offer);
  if (now.getTime() > new Date(offer.expiresAt).getTime()) return refuse("expired", `Mã ${code} đã hết hạn — từ chối`, offer);
  if (!offer.tiers.includes(customer.tier)) {
    return refuse("out_of_tier", `Mã ${code} cần hạng ${tierLabel(lowestTier(offer.tiers))}, khách đang hạng ${tierLabel(customer.tier)} — từ chối, ưu đãi vẫn Chưa dùng`, offer);
  }
  if (holdActive(offer, now)) {
    if (offer.hold!.invoiceId === input.invoiceId) return { ok: true, state, offer }; // same invoice scanned twice
    return refuse("held_other", `Mã ${code} đang được giữ cho hoá đơn #${offer.hold!.invoiceId} — từ chối trên hoá đơn #${input.invoiceId}`, offer);
  }
  const otherKind = state.customerOffers.find((o) => input.appliedIds.includes(o.id) && o.kind !== offer.kind);
  if (otherKind) return refuse("mixed_offer", `Hoá đơn #${input.invoiceId} đã có ${otherKind.kind} — không dùng chung coupon và voucher, từ chối ${code}`, offer);
  if (offer.kind === "coupon") {
    if (state.customerOffers.some((o) => input.appliedIds.includes(o.id) && o.kind === "coupon")) {
      return refuse("second_coupon", `Hoá đơn #${input.invoiceId} đã có 1 coupon — từ chối coupon ${code}`, offer);
    }
    if (offer.minOrder && (input.subtotal ?? 0) < offer.minOrder) {
      return refuse("below_min", `Coupon ${code} cần hoá đơn từ ${vnd(offer.minOrder)} — hoá đơn #${input.invoiceId} chưa đủ`, offer);
    }
  }

  const held: CustomerOffer = { ...offer, hold: { invoiceId: input.invoiceId, at: now.toISOString() } };
  const next: LoyaltyState = { ...state, customerOffers: state.customerOffers.map((o) => (o.id === offer.id ? held : o)) };
  return {
    ok: true,
    state: log(next, "Quét ưu đãi", `Hoá đơn #${input.invoiceId}: ${offer.kind} "${offer.name}" hợp lệ — giữ cho hoá đơn, chuyển Đã dùng khi thanh toán thành công`, "success", now),
    offer: held,
  };
}

function withoutHold(o: CustomerOffer): CustomerOffer {
  const { hold: _hold, ...rest } = o;
  return rest;
}

/** The cashier removes a scanned offer (or cancels the invoice) before payment: the hold is released. */
export function unapplyOfferAtPos(state: LoyaltyState, input: { offerId: string; invoiceId: string }, now = new Date()): LoyaltyState {
  const offer = state.customerOffers.find((o) => o.id === input.offerId);
  if (!offer || offer.status !== "unused" || offer.hold?.invoiceId !== input.invoiceId) return state;
  const next = { ...state, customerOffers: state.customerOffers.map((o) => (o.id === offer.id ? withoutHold(o) : o)) };
  return log(next, "Quét ưu đãi", `POS gỡ ${offer.kind} "${offer.name}" khỏi hoá đơn #${input.invoiceId} — mã ${offer.code} được giải phóng`, "info", now);
}

/** BR-24 — holds with no payment result after 15 minutes are released. */
export function releaseExpiredHolds(state: LoyaltyState, now = new Date()): { state: LoyaltyState; released: number } {
  const stale = state.customerOffers.filter((o) => o.status === "unused" && o.hold && !holdActive(o, now));
  if (stale.length === 0) return { state, released: 0 };
  let next: LoyaltyState = { ...state, customerOffers: state.customerOffers.map((o) => (stale.some((s) => s.id === o.id) ? withoutHold(o) : o)) };
  for (const o of stale) next = log(next, "Quét ưu đãi", `Mã ${o.code} giữ cho hoá đơn #${o.hold!.invoiceId} quá ${HOLD_MINUTES} phút không có kết quả thanh toán — giải phóng`, "info", now);
  return { state: next, released: stale.length };
}

/**
 * Payment succeeded: the offers held for this invoice become "Đã dùng". A late payment result after the hold
 * was released is still honoured unless the offer was used or held elsewhere — then a conflict is logged.
 */
export function finalizeInvoiceOffers(
  state: LoyaltyState,
  input: { invoiceId: string; offerIds: string[] },
  now = new Date(),
): { state: LoyaltyState; used: CustomerOffer[]; conflicts: CustomerOffer[] } {
  let next = state;
  const used: CustomerOffer[] = [];
  const conflicts: CustomerOffer[] = [];
  for (const id of input.offerIds) {
    const o = next.customerOffers.find((x) => x.id === id);
    if (!o) continue;
    if (o.status === "used" && o.usedInvoiceId === input.invoiceId) continue; // already finalised
    const elsewhere = o.status === "used" || (holdActive(o, now) && o.hold!.invoiceId !== input.invoiceId);
    if (elsewhere) {
      conflicts.push(o);
      next = log(next, "Quét ưu đãi", `Xung đột: kết quả thanh toán hoá đơn #${input.invoiceId} đến muộn, mã ${o.code} đã được dùng/giữ ở nơi khác — cần đối soát`, "error", now);
      continue;
    }
    const done: CustomerOffer = { ...withoutHold(o), status: "used", usedAt: now.toISOString(), usedInvoiceId: input.invoiceId, usedVia: "invoice" };
    used.push(done);
    next = { ...next, customerOffers: next.customerOffers.map((x) => (x.id === id ? done : x)) };
    next = log(next, "Quét ưu đãi", `Hoá đơn #${input.invoiceId} thanh toán thành công — ${o.kind} "${o.name}" chuyển Đã dùng`, "success", now);
  }
  return { state: next, used, conflicts };
}

export type GiftError = "offline" | "not_found" | "not_voucher" | "used" | "expired" | "out_of_tier" | "held";
export type GiftResult =
  | { ok: true; state: LoyaltyState; offer: CustomerOffer; customer: Customer }
  | { ok: false; state: LoyaltyState; reason: GiftError; offer?: CustomerOffer; customer?: Customer };

/**
 * "Đổi quà bằng voucher" — the customer shows a voucher QR without buying anything. The customer is taken
 * from the QR; the gift is handed over and the voucher becomes "Đã dùng". No invoice, no points, no rank progress.
 */
export function redeemVoucherGift(state: LoyaltyState, input: { code: string }, now = new Date()): GiftResult {
  const code = input.code.trim().toUpperCase();
  const refuse = (reason: GiftError, msg: string, offer?: CustomerOffer, customer?: Customer): GiftResult => ({
    ok: false,
    state: log(state, "Đổi quà", msg, reason === "offline" ? "error" : "warn", now),
    reason,
    ...(offer ? { offer } : {}),
    ...(customer ? { customer } : {}),
  });
  if (state.settings.loyaltyOffline) return refuse("offline", `Quét mã ${code}: Loyalty không phản hồi — voucher chưa bị đánh dấu Đã dùng`);
  const offer = state.customerOffers.find((o) => o.code.toUpperCase() === code);
  const customer = offer ? state.customers.find((c) => c.id === offer.customerId) : undefined;
  if (!offer || !customer) return refuse("not_found", `Mã ${code} không tồn tại — từ chối`);
  if (offer.kind !== "voucher") return refuse("not_voucher", `Mã ${code} là coupon giảm giá — chỉ dùng trên hoá đơn mua hàng`, offer, customer);
  if (offer.status === "used") return refuse("used", `Voucher ${code} đã dùng — từ chối`, offer, customer);
  if (now.getTime() > new Date(offer.expiresAt).getTime()) return refuse("expired", `Voucher ${code} đã hết hạn — từ chối`, offer, customer);
  if (!offer.tiers.includes(customer.tier)) return refuse("out_of_tier", `Voucher ${code} cần hạng ${tierLabel(lowestTier(offer.tiers))} — khách đang hạng ${tierLabel(customer.tier)}`, offer, customer);
  if (holdActive(offer, now)) return refuse("held", `Voucher ${code} đang được giữ cho hoá đơn #${offer.hold!.invoiceId} — gỡ khỏi hoá đơn trước`, offer, customer);

  const done: CustomerOffer = { ...withoutHold(offer), status: "used", usedAt: now.toISOString(), usedVia: "gift" };
  let next: LoyaltyState = { ...state, customerOffers: state.customerOffers.map((o) => (o.id === offer.id ? done : o)) };
  next = notify(next, { customerId: customer.id, kind: "gift", title: "Đã nhận quà", body: `Bạn đã nhận ${offer.giftProduct ?? offer.name} tại quầy. Voucher chuyển sang Đã dùng.`, createdAt: now.toISOString() });
  next = log(next, "Đổi quà", `${customer.memberCode} nhận quà "${offer.giftProduct ?? offer.name}" bằng voucher ${code} — không tạo hoá đơn, không tích điểm`, "success", now);
  return { ok: true, state: next, offer: done, customer };
}

// ---------------------------------------------------------------------------
// UC-08 — Configure earn rate and rank rules
// ---------------------------------------------------------------------------

export type ConfigError = "invalid" | "not_increasing" | "conflict" | "system_error";
export type ConfigResult = { ok: true; state: LoyaltyState } | { ok: false; state: LoyaltyState; reason: ConfigError };

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

export function validateEarnRate(rate: number): ConfigError | null {
  return isPositiveInt(rate) ? null : "invalid";
}

/** BR-19 — every value > 0, and both orders and spend strictly increase Bạc < Vàng < Kim cương */
export function validateTierRules(r: TierRules, minOrderValue: number): ConfigError | null {
  const all = [r.silver, r.gold, r.vip];
  if (!all.every((x) => isPositiveInt(x.orders) && isPositiveInt(x.spend)) || !isPositiveInt(minOrderValue)) return "invalid";
  if (!(r.silver.orders < r.gold.orders && r.gold.orders < r.vip.orders && r.silver.spend < r.gold.spend && r.gold.spend < r.vip.spend)) return "not_increasing";
  return null;
}

/** Who would reach a different rank with their current progress under these rules */
export function previewTierChanges(state: LoyaltyState, rules: TierRules) {
  const up: { customer: Customer; to: TierId }[] = [];
  const down: { customer: Customer; to: TierId }[] = [];
  let same = 0;
  for (const c of state.customers) {
    const nowTier = tierForProgress(c.cycleOrders, c.cycleSpend, state.settings.tierRules);
    const to = tierForProgress(c.cycleOrders, c.cycleSpend, rules);
    if (tierRank(to) > tierRank(nowTier)) up.push({ customer: c, to });
    else if (tierRank(to) < tierRank(nowTier)) down.push({ customer: c, to });
    else same += 1;
  }
  return { up, down, same };
}

function guardConfig(state: LoyaltyState, baseVersion: number, actor: string, now: Date): ConfigResult | null {
  if (baseVersion !== state.settings.configVersion) {
    return { ok: false, state: log(state, "Cấu hình", "Cấu hình đã được Admin khác thay đổi — từ chối lưu, yêu cầu tải lại", "warn", now, actor), reason: "conflict" };
  }
  if (state.settings.simulateConfigError) {
    const next = { ...state, settings: { ...state.settings, simulateConfigError: false } };
    return { ok: false, state: log(next, "Cấu hình", "Lỗi hệ thống khi lưu cấu hình — giữ nguyên cấu hình cũ", "error", now, actor), reason: "system_error" };
  }
  return null;
}

/** The new rate applies to sales POS records after saving; earlier sales keep their rate (BR-15). */
export function saveEarnRate(state: LoyaltyState, input: { rate: number; baseVersion: number; actor: string }, now = new Date()): ConfigResult {
  const invalid = validateEarnRate(input.rate);
  if (invalid) return { ok: false, state: log(state, "Cấu hình", `Tỷ lệ quy đổi ${input.rate} không hợp lệ — từ chối lưu`, "warn", now, input.actor), reason: invalid };
  const blocked = guardConfig(state, input.baseVersion, input.actor, now);
  if (blocked) return blocked;
  const old = state.settings.earnRate;
  const next: LoyaltyState = { ...state, settings: { ...state.settings, earnRate: input.rate, configVersion: state.settings.configVersion + 1 } };
  return { ok: true, state: log(next, "Cấu hình", "Đổi tỷ lệ quy đổi (áp dụng cho giao dịch mới)", "success", now, input.actor, { before: `${vnd(old)} = 1 điểm`, after: `${vnd(input.rate)} = 1 điểm` }) };
}

export const describeRules = (r: TierRules, minOrder: number) =>
  `Bạc ${r.silver.orders} đơn & ${vnd(r.silver.spend)} · Vàng ${r.gold.orders} đơn & ${vnd(r.gold.spend)} · Kim cương ${r.vip.orders} đơn & ${vnd(r.vip.spend)} · đơn hợp lệ từ ${vnd(minOrder)}`;

/** BR-18 — rank rules and the minimum order value are saved as pending and start with the next cycle. */
export function saveTierRules(state: LoyaltyState, input: { rules: TierRules; minOrderValue: number; baseVersion: number; actor: string }, now = new Date()): ConfigResult {
  const invalid = validateTierRules(input.rules, input.minOrderValue);
  if (invalid) {
    const msg = invalid === "invalid" ? "Điều kiện hạng phải là số nguyên lớn hơn 0 — từ chối lưu" : "Điều kiện hạng không tăng dần (Bạc < Vàng < Kim cương) — từ chối lưu";
    return { ok: false, state: log(state, "Cấu hình", msg, "warn", now, input.actor), reason: invalid };
  }
  const blocked = guardConfig(state, input.baseVersion, input.actor, now);
  if (blocked) return blocked;
  const s = state.settings;
  const next: LoyaltyState = {
    ...state,
    settings: { ...s, pendingTierRules: structuredClone(input.rules), pendingMinOrderValue: input.minOrderValue, configVersion: s.configVersion + 1 },
  };
  return {
    ok: true,
    state: log(next, "Cấu hình", "Lưu điều kiện hạng mới — áp dụng từ kỳ kế tiếp", "success", now, input.actor, {
      before: describeRules(s.tierRules, s.minOrderValue),
      after: describeRules(input.rules, input.minOrderValue),
    }),
  };
}

// ---------------------------------------------------------------------------
// UC-11 — Cycle close · UC-12 — Bucket expiry · reminders
// ---------------------------------------------------------------------------

function closeOneCycle(state: LoyaltyState, cyc: Cycle, now: Date): { state: LoyaltyState; done: boolean; changed: number } {
  const rules = state.settings.tierRules;
  const todo = state.customers.filter((c) => c.lastClosedCycleId !== cyc.id);
  const fail = state.settings.simulateJobError;
  const batch = fail ? todo.slice(0, Math.ceil(todo.length / 2)) : todo;
  let next = state;
  let changed = 0;
  for (const c of batch) {
    if (c.skipCloseCycleId === cyc.id) {
      // BR-46 — first close skipped, progress carries into the next full cycle
      const { skipCloseCycleId: _skip, ...rest } = c;
      next = { ...next, customers: next.customers.map((x) => (x.id === c.id ? { ...rest, lastClosedCycleId: cyc.id } : x)) };
      next = log(next, "Chốt kỳ", `${c.memberCode} được bảo vệ kỳ đầu — bỏ qua kỳ chốt ${cyc.id}, giữ nguyên tiến trình`, "info", now);
      continue;
    }
    const earned = tierForProgress(c.cycleOrders, c.cycleSpend, rules);
    const updated: Customer = { ...c, retainedTier: earned, tier: earned, cycleOrders: 0, cycleSpend: 0, lastClosedCycleId: cyc.id };
    next = { ...next, customers: next.customers.map((x) => (x.id === c.id ? updated : x)) };
    if (earned !== c.tier) {
      changed += 1;
      next = notify(next, {
        customerId: c.id,
        kind: "tier",
        title: `Hạng thành viên kỳ mới: ${tierLabel(earned)}`,
        body: `Kỳ ${cyc.id} đã kết thúc với ${c.cycleOrders} đơn hợp lệ và chi tiêu ${vnd(c.cycleSpend)}. Tiến trình hạng bắt đầu lại từ 0; ví điểm không thay đổi.`,
        createdAt: now.toISOString(),
      });
      next = log(next, "Chốt kỳ", `${c.memberCode}: ${tierLabel(c.tier)} → ${tierLabel(earned)} (${c.cycleOrders} đơn, ${vnd(c.cycleSpend)})`, "info", now);
    }
  }
  if (fail) {
    next = { ...next, settings: { ...next.settings, simulateJobError: false } };
    return { state: log(next, "Chốt kỳ", `Tác vụ chốt kỳ ${cyc.id} dừng giữa chừng sau ${batch.length}/${todo.length} tài khoản — chạy lại sẽ tiếp tục, không xử lý trùng`, "error", now), done: false, changed };
  }
  const s = next.settings;
  next = {
    ...next,
    settings: {
      ...s,
      currentCycleId: nextCycle(cyc).id,
      tierRules: s.pendingTierRules ?? s.tierRules,
      pendingTierRules: null,
      minOrderValue: s.pendingMinOrderValue ?? s.minOrderValue,
      pendingMinOrderValue: null,
    },
  };
  next = log(next, "Chốt kỳ", `Hoàn tất chốt kỳ ${cyc.id}: ${changed} tài khoản đổi hạng, tiến trình đặt lại về 0, ví điểm giữ nguyên${s.pendingTierRules ? "; áp dụng điều kiện hạng mới" : ""}`, "success", now);
  return { state: next, done: true, changed };
}

/** UC-11 — closes every cycle that has ended. Safe to run again: each account is closed once per cycle. */
export function runCycleClose(state: LoyaltyState, now = new Date()): { state: LoyaltyState; closed: number; changed: number; failed: boolean } {
  let next = state;
  let closed = 0;
  let changed = 0;
  while (cycleById(next.settings.currentCycleId).end.getTime() < now.getTime()) {
    const r = closeOneCycle(next, cycleById(next.settings.currentCycleId), now);
    next = r.state;
    changed += r.changed;
    if (!r.done) return { state: next, closed, changed, failed: true };
    closed += 1;
  }
  return { state: next, closed, changed, failed: false };
}

/** UC-12 — removes what is left in buckets past their expiry. Never makes a balance negative, never touches ranks. */
export function runExpirySweep(state: LoyaltyState, now = new Date()): { state: LoyaltyState; buckets: number; points: number; failed: boolean } {
  const due = state.buckets.filter((b) => !b.sweptAt && new Date(b.expiresAt).getTime() < now.getTime());
  const fail = state.settings.simulateJobError && due.length > 0;
  const batch = fail ? due.slice(0, Math.ceil(due.length / 2)) : due;
  let next = state;
  let points = 0;
  for (const b of batch) {
    const expired = b.remaining;
    points += expired;
    next = {
      ...next,
      buckets: next.buckets.map((x) => (x.id === b.id ? { ...x, remaining: 0, sweptAt: now.toISOString(), expiredPoints: expired } : x)),
      customers: next.customers.map((c) => (c.id === b.customerId ? { ...c, balance: c.balance - expired } : c)),
    };
    if (expired > 0) {
      const tx: PointTransaction = { id: uid("tx"), customerId: b.customerId, type: "expire", points: -expired, title: `Điểm hết hạn - ${bucketLabel(b)}`, createdAt: now.toISOString() };
      next = { ...next, transactions: [tx, ...next.transactions] };
      next = notify(next, { customerId: b.customerId, kind: "expire", title: "Điểm đã hết hạn", body: `${pts(expired)} điểm của ${bucketLabel(b).toLowerCase()} đã hết hạn.`, createdAt: now.toISOString() });
    }
  }
  if (fail) {
    next = { ...next, settings: { ...next.settings, simulateJobError: false } };
    next = log(next, "Hết hạn điểm", `Tác vụ hết hạn dừng giữa chừng sau ${batch.length}/${due.length} rổ — chạy lại sẽ tiếp tục, không trừ trùng`, "error", now);
  } else if (batch.length > 0) {
    next = log(next, "Hết hạn điểm", `Quét hết hạn: ${batch.length} rổ, trừ ${pts(points)} điểm còn lại`, "success", now);
  }
  return { state: next, buckets: batch.length, points, failed: fail };
}

export const EXPIRY_REMINDER_DAYS = [7, 1];
export const RETENTION_REMINDER_DAYS = [14, 3];

/** Daily reminders: point expiry 7 and 1 days ahead; rank retention 14 and 3 days before the customer's cycle end. One message per milestone. */
export function runReminders(state: LoyaltyState, now = new Date()): { state: LoyaltyState; sent: number } {
  let next = state;
  let sent = 0;
  const mark = (key: string) => {
    next = { ...next, reminderKeys: [...next.reminderKeys, key] };
    sent += 1;
  };
  for (const b of state.buckets) {
    if (b.sweptAt || b.remaining <= 0) continue;
    const days = daysUntilVN(now, new Date(b.expiresAt));
    const key = `exp:${b.id}:${days}`;
    if (!EXPIRY_REMINDER_DAYS.includes(days) || next.reminderKeys.includes(key)) continue;
    next = notify(next, {
      customerId: b.customerId,
      kind: "expiry_reminder",
      title: days === 1 ? "Điểm sẽ hết hạn vào ngày mai" : `Điểm sẽ hết hạn sau ${days} ngày`,
      body: `${pts(b.remaining)} điểm (${bucketLabel(b).toLowerCase()}) hết hạn sau ${days} ngày. Đổi quà ngay để không bị mất điểm.`,
      createdAt: now.toISOString(),
    });
    mark(key);
  }
  for (const c of state.customers) {
    if (c.tier === "member") continue;
    const end = effectiveCycleEnd(c, now);
    const days = daysUntilVN(now, end);
    const key = `ret:${c.id}:${cycleOf(end).id}:${days}`;
    if (!RETENTION_REMINDER_DAYS.includes(days) || next.reminderKeys.includes(key)) continue;
    const keep = tierProgress(c, state.settings.tierRules).keep;
    if (!keep || keep.met) continue;
    const parts = [keep.ordersRemaining > 0 ? `${keep.ordersRemaining} đơn hợp lệ` : "", keep.spendRemaining > 0 ? `chi tiêu ${vnd(keep.spendRemaining)}` : ""].filter(Boolean);
    next = notify(next, {
      customerId: c.id,
      kind: "retention",
      title: `Còn ${days} ngày để giữ hạng ${tierLabel(c.tier)}`,
      body: `Bạn cần thêm ${parts.join(" và ")} trước khi kỳ kết thúc để giữ hạng ${tierLabel(c.tier)}.`,
      createdAt: now.toISOString(),
    });
    mark(key);
  }
  if (sent > 0) next = log(next, "Nhắc nhở", `Gửi ${sent} nhắc nhở hết hạn điểm / giữ hạng`, "info", now);
  return { state: next, sent };
}

export interface JobSummary {
  released: number;
  cyclesClosed: number;
  expiredBuckets: number;
  expiredPoints: number;
  reminders: number;
  failed: boolean;
}

/** Everything the scheduler does, in order. In the prototype it runs when the demo clock moves. */
export function runScheduledJobs(state: LoyaltyState, now = new Date()): { state: LoyaltyState; summary: JobSummary } {
  const a = releaseExpiredHolds(state, now);
  const b = runCycleClose(a.state, now);
  if (b.failed) return { state: b.state, summary: { released: a.released, cyclesClosed: b.closed, expiredBuckets: 0, expiredPoints: 0, reminders: 0, failed: true } };
  const c = runExpirySweep(b.state, now);
  const d = c.failed ? { state: c.state, sent: 0 } : runReminders(c.state, now);
  return { state: d.state, summary: { released: a.released, cyclesClosed: b.closed, expiredBuckets: c.buckets, expiredPoints: c.points, reminders: d.sent, failed: c.failed } };
}

/**
 * BR-46 — one-time start of the programme for existing customers: the retained rank comes from member-linked,
 * return-adjusted invoices of the six months before launch; progress starts at 0; the cycle in progress is not
 * closed for them; old points are converted at the same value into the oldest "legacy" bucket. Old offers are not migrated.
 */
export function initializeProgram(
  state: LoyaltyState,
  input: { launchAt: Date; oldRate: number; legacy: { customerId: string; oldBalance: number }[] },
): LoyaltyState {
  if (state.settings.initializedAt) return state; // runs once
  const { tierRules, minOrderValue, earnRate } = state.settings;
  const launch = input.launchAt.getTime();
  const from = launch - 183 * DAY_MS;
  const cyc = cycleOf(input.launchAt);
  const legacyExpiry = bucketExpiry(monthKey(input.launchAt)).toISOString();
  const buckets: PointBucket[] = [];
  const customers = state.customers.map((c) => {
    const invoices = state.invoices.filter((i) => i.customerId === c.id && new Date(i.createdAt).getTime() >= from && new Date(i.createdAt).getTime() < launch);
    const net = invoices.map((i) => i.paid - i.returns.reduce((s, r) => s + r.refund, 0));
    const retained = tierForProgress(net.filter((n) => n >= minOrderValue).length, net.reduce((s, n) => s + n, 0), tierRules);
    const old = input.legacy.find((l) => l.customerId === c.id)?.oldBalance ?? 0;
    const converted = Math.floor((old * input.oldRate) / earnRate);
    if (converted > 0) buckets.push({ id: `bk_${c.id}_legacy`, customerId: c.id, month: "legacy", earned: converted, remaining: converted, expiresAt: legacyExpiry });
    return { ...c, retainedTier: retained, tier: retained, cycleOrders: 0, cycleSpend: 0, balance: converted, debt: 0, skipCloseCycleId: cyc.id };
  });
  const next: LoyaltyState = { ...state, customers, buckets: [...state.buckets.filter((b) => b.month !== "legacy"), ...buckets], settings: { ...state.settings, initializedAt: input.launchAt.toISOString() } };
  return log(next, "Khởi tạo", `Khởi tạo ${customers.length} khách hiện có: hạng theo 6 tháng trước vận hành, tiến trình từ 0, quy đổi điểm cũ vào rổ kế thừa`, "success", input.launchAt);
}

// ---------------------------------------------------------------------------
// BR-45 — Risk review (manual, never locks an account automatically)
// ---------------------------------------------------------------------------

export type RiskAction = "clear" | "block_redeem" | "block_privileged";
export type RiskResult = { ok: true; state: LoyaltyState } | { ok: false; state: LoyaltyState; error: string };

export function resolveRiskFlag(state: LoyaltyState, input: { flagId: string; action: RiskAction; reason: string; actor: string }, now = new Date()): RiskResult {
  const flag = state.riskFlags.find((f) => f.id === input.flagId);
  const customer = flag ? state.customers.find((c) => c.id === flag.customerId) : undefined;
  if (!flag || !customer) return { ok: false, state, error: "Không tìm thấy cờ rủi ro" };
  const reason = input.reason.trim();
  if (reason.length < 3) return { ok: false, state, error: "Vui lòng nhập lý do xử lý" };

  const upcoming = nextCycle(cycleOf(now)).id;
  const restrictions =
    input.action === "clear"
      ? undefined
      : input.action === "block_redeem"
        ? { ...customer.restrictions, blockRedeem: true }
        : { ...customer.restrictions, blockPrivilegedCycleId: upcoming };
  const { restrictions: _old, ...bare } = customer;
  const updated: Customer = restrictions ? { ...bare, restrictions } : bare;
  const label: Record<RiskAction, string> = {
    clear: "Gỡ cờ, bỏ mọi hạn chế",
    block_redeem: "Khoá đổi quà bằng điểm",
    block_privileged: `Chặn ưu đãi đặc quyền kỳ ${upcoming}`,
  };
  const next: LoyaltyState = {
    ...state,
    customers: state.customers.map((c) => (c.id === customer.id ? updated : c)),
    riskFlags: state.riskFlags.map((f) =>
      f.id === flag.id ? { ...f, status: input.action === "clear" ? ("cleared" as const) : ("restricted" as const), action: input.action, reason, resolvedBy: input.actor, resolvedAt: now.toISOString() } : f,
    ),
  };
  const statusLabel = (f: RiskFlag) => (f.status === "open" ? "Đang chờ xử lý" : f.status === "cleared" ? "Đã gỡ cờ" : "Đang hạn chế");
  return {
    ok: true,
    state: log(next, "Rủi ro", `${customer.memberCode}: ${label[input.action]} — lý do: ${reason}`, input.action === "clear" ? "info" : "warn", now, input.actor, {
      before: statusLabel(flag),
      after: label[input.action],
    }),
  };
}

// ---------------------------------------------------------------------------
// UC-05 / UC-09 — Admin manages coupons & vouchers
// ---------------------------------------------------------------------------

export type OfferDraft = Omit<Offer, "id" | "status" | "version"> & { id?: string; status?: Offer["status"]; baseVersion?: number };

export function validateOffer(d: OfferDraft): string | null {
  if (!d.name.trim()) return "Vui lòng nhập tên ưu đãi";
  if (d.tiers.length === 0) return "Chọn ít nhất một hạng áp dụng";
  if (d.kind === "voucher") {
    if (!d.giftProduct?.trim()) return "Vui lòng nhập sản phẩm quà tặng";
    if (!Number.isInteger(d.cost) || (d.cost ?? 0) <= 0) return "Số điểm đổi phải là số nguyên dương";
    // Vouchers always have a finite quantity; a new voucher needs at least 1
    if (d.stock === null || !Number.isInteger(d.stock) || d.stock < (d.id ? 0 : 1)) return "Voucher phải có số lượng là số nguyên lớn hơn 0";
  } else {
    const v = d.discount?.value ?? 0;
    if (!(v > 0)) return "Mức giảm phải lớn hơn 0";
    if (d.discount?.type === "percent" && v > 100) return "Mức giảm phần trăm tối đa 100%";
    const cap = d.discount?.maxDiscount;
    if (cap !== undefined && (d.discount?.type !== "percent" || !isPositiveInt(cap))) return "Mức giảm tối đa phải là số nguyên lớn hơn 0 và chỉ dùng cho coupon phần trăm";
    if (d.minOrder !== undefined && !isPositiveInt(d.minOrder)) return "Giá trị hoá đơn tối thiểu phải là số nguyên lớn hơn 0";
    if (d.stock !== null && (!Number.isInteger(d.stock) || d.stock < 0)) return "Số lượng phải là số nguyên ≥ 0";
  }
  if (d.occasion !== "birthday") {
    if (!d.startAt || !d.endAt) return "Vui lòng chọn thời gian áp dụng";
    if (new Date(d.endAt) <= new Date(d.startAt)) return "Ngày kết thúc phải sau ngày bắt đầu";
  }
  return null;
}

export const OFFER_CONFLICT = "Ưu đãi này vừa được người khác chỉnh sửa. Vui lòng tải lại để xem nội dung mới nhất.";

/** Create or update an offer. Offers already claimed keep their snapshot. Saving on a stale version is refused. */
export function saveOffer(
  state: LoyaltyState,
  draft: OfferDraft,
  now = new Date(),
  actor = "Admin",
): { ok: true; state: LoyaltyState; offer: Offer } | { ok: false; state: LoyaltyState; error: string; conflict?: true } {
  const error = validateOffer(draft);
  if (error) return { ok: false, state, error };
  const existing = draft.id ? state.offers.find((o) => o.id === draft.id) : undefined;
  if (existing && draft.baseVersion !== undefined && draft.baseVersion !== existing.version) {
    return { ok: false, state: log(state, "Kho ưu đãi", `"${existing.name}" đã được Admin khác sửa — từ chối lưu, yêu cầu tải lại`, "warn", now, actor), error: OFFER_CONFLICT, conflict: true };
  }
  const { baseVersion: _base, ...fields } = draft;
  const offer: Offer = { ...fields, id: existing?.id ?? uid("offer"), status: draft.status ?? existing?.status ?? "active", name: draft.name.trim(), version: (existing?.version ?? 0) + 1 };
  if (offer.occasion === "birthday") {
    delete offer.startAt;
    delete offer.endAt;
  }
  const offers = existing ? state.offers.map((o) => (o.id === offer.id ? offer : o)) : [offer, ...state.offers];
  const kind = offer.kind === "voucher" ? "voucher" : "coupon";
  const next = log({ ...state, offers }, "Kho ưu đãi", `${existing ? "Cập nhật" : "Tạo mới"} ${kind} "${offer.name}"${existing ? " — ưu đãi khách đã nhận giữ nội dung cũ" : ""}`, "success", now, actor);
  return { ok: true, state: next, offer };
}

export function setOfferStatus(state: LoyaltyState, offerId: string, status: Offer["status"], now = new Date(), actor = "Admin"): LoyaltyState {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o || o.status === status) return state;
  const next = { ...state, offers: state.offers.map((x) => (x.id === offerId ? { ...x, status, version: x.version + 1 } : x)) };
  return log(next, "Kho ưu đãi", `${status === "stopped" ? "Tạm dừng" : "Mở lại"} "${o.name}"`, status === "stopped" ? "warn" : "info", now, actor, {
    before: o.status === "active" ? "Đang chạy" : "Đã dừng",
    after: status === "active" ? "Đang chạy" : "Đã dừng",
  });
}

/** BR-16 — an offer may be deleted only if no customer has claimed it; otherwise it can only be stopped. */
export function deleteBlockReason(state: LoyaltyState, offerId: string): string | null {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o) return "Ưu đãi không tồn tại";
  if (!state.customerOffers.some((c) => c.offerId === offerId)) return null;
  return o.kind === "voucher" ? "Đã có khách đổi, chỉ có thể Dừng" : "Đã có khách lưu, chỉ có thể Dừng";
}

export function deleteOffer(state: LoyaltyState, offerId: string, now = new Date(), actor = "Admin"): { ok: true; state: LoyaltyState } | { ok: false; state: LoyaltyState; error: string } {
  const error = deleteBlockReason(state, offerId);
  if (error) return { ok: false, state, error };
  const o = state.offers.find((x) => x.id === offerId)!;
  const next = { ...state, offers: state.offers.filter((x) => x.id !== offerId) };
  return { ok: true, state: log(next, "Kho ưu đãi", `Xoá ${o.kind === "voucher" ? "voucher" : "coupon"} "${o.name}"`, "warn", now, actor) };
}
