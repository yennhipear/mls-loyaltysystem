/**
 * Prototype data model for the MLS Loyalty system (BRD v4.0).
 * Each interface mirrors one logical table so the Dev team can map it to a real schema later.
 */

export type TierId = "member" | "silver" | "gold" | "vip";

/** BR-40 — a rank needs BOTH a number of valid orders AND a spend amount within one six-month cycle */
export interface TierRule {
  orders: number;
  spend: number;
}
export type TierRules = Record<Exclude<TierId, "member">, TierRule>;

export interface Tier extends TierRule {
  id: TierId;
  name: string;
}

/** BR-45 — restrictions an Admin can put on a flagged account (never automatic) */
export interface CustomerRestrictions {
  /** Cannot exchange points for vouchers */
  blockRedeem?: boolean;
  /** Cycle id during which rank-restricted offers are blocked */
  blockPrivilegedCycleId?: string;
}

/** customers — UC-03, BR-07 (phone is unique), BR-26 (birthday editable by staff only) */
export interface Customer {
  id: string;
  memberCode: string;
  phone: string;
  name: string;
  /** YYYY-MM-DD, optional */
  birthday?: string;
  /** Current rank = higher of retained rank and the rank reached by this cycle's progress (BR-42) */
  tier: TierId;
  /** Rank kept from the last cycle close; only changes at cycle close (BR-33) */
  retainedTier: TierId;
  /** Wallet: sum of bucket remainders minus `debt`. Negative only after a return. */
  balance: number;
  /** Points owed after a return took more than the wallet held; new earnings fill this first */
  debt: number;
  /** Rank progress in the current cycle (BR-41). May be negative after a cross-cycle return (BR-43). */
  cycleOrders: number;
  cycleSpend: number;
  /** BR-46 — this cycle's close is skipped for the customer (progress carries on) */
  skipCloseCycleId?: string;
  /** Last cycle already closed for this customer — makes the close job safe to re-run */
  lastClosedCycleId?: string;
  joinedAt: string;
  channel?: "pos" | "app" | "seed";
  /** BR-36 — when the customer agreed to the personal-data policy */
  consentAt?: string;
  notifPrefs?: NotificationPrefs;
  restrictions?: CustomerRestrictions;
}

/** UC-06 — notification types the customer can turn off (welcome/account messages are always sent) */
export interface NotificationPrefs {
  transaction: boolean;
  points: boolean;
  offers: boolean;
  tier: boolean;
  expiry: boolean;
  retention: boolean;
}

/** point_buckets — UC-12 / BR-34: points are grouped by the month they were earned and expire together */
export interface PointBucket {
  id: string;
  customerId: string;
  /** "YYYY-MM", or "legacy" for points converted from the old programme */
  month: string;
  earned: number;
  remaining: number;
  expiresAt: string;
  /** Set once the expiry job has handled this bucket */
  sweptAt?: string;
  expiredPoints?: number;
}

export type PointTxType = "earn" | "redeem" | "reversal" | "expire";

/** point_transactions */
export interface PointTransaction {
  id: string;
  customerId: string;
  type: PointTxType;
  /** Signed: positive for earn, negative otherwise */
  points: number;
  title: string;
  invoiceId?: string;
  /** Goods amount actually paid (after discounts/coupon) that the points were calculated on */
  amount?: number;
  /** Earn-rate snapshot (VND per point) at the time POS recorded the sale — BR-15 */
  rate?: number;
  discount?: number;
  delayed?: boolean;
  /** Earn only: this invoice counted as one valid order for rank progress */
  countedOrder?: boolean;
  createdAt: string;
}

export type OfferKind = "voucher" | "coupon";

export interface CouponDiscount {
  type: "amount" | "percent";
  value: number;
  /** percent only — cap on the discount in VND (FR-10) */
  maxDiscount?: number;
}

/** offers */
export interface Offer {
  id: string;
  kind: OfferKind;
  name: string;
  description: string;
  emoji: string;
  tiers: TierId[];
  /** voucher only */
  cost?: number;
  giftProduct?: string;
  /** coupon only */
  discount?: CouponDiscount;
  /** coupon only — minimum invoice value in VND (FR-10) */
  minOrder?: number;
  occasion?: "birthday" | "other";
  startAt?: string;
  endAt?: string;
  /** Remaining quantity. Vouchers always have a number; null = unlimited (coupons only). */
  stock: number | null;
  status: "active" | "stopped";
  /** Bumped on every save — detects two Admins editing the same offer */
  version: number;
}

/** customer_offers — "Ưu đãi của tôi". A snapshot at claim time, including ranks and conditions (BR-29). */
export interface CustomerOffer {
  id: string;
  customerId: string;
  offerId: string;
  kind: OfferKind;
  name: string;
  description: string;
  emoji: string;
  code: string;
  cost: number;
  giftProduct?: string;
  discount?: CouponDiscount;
  minOrder?: number;
  tiers: TierId[];
  claimedAt: string;
  expiresAt: string;
  status: "unused" | "used";
  /** BR-24 — held for an unpaid invoice; the app still shows "Chưa dùng" */
  hold?: { invoiceId: string; at: string };
  usedAt?: string;
  usedInvoiceId?: string;
  /** gift = handed over with "Đổi quà bằng voucher", no invoice */
  usedVia?: "invoice" | "gift";
}

export type NotificationKind =
  | "earn"
  | "redeem"
  | "save"
  | "gift"
  | "tier"
  | "welcome"
  | "delayed"
  | "reversal"
  | "expire"
  | "expiry_reminder"
  | "retention";

export interface AppNotification {
  id: string;
  customerId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  /** push when the customer is signed in to the app, SMS otherwise */
  channel: "push" | "sms";
  delivery: "sent" | "failed";
  attempts: number;
}

/** sync_queue — sale waiting for Loyalty; keeps the rate and time POS recorded (BR-15) */
export interface QueuedPurchase {
  kind?: "purchase";
  id: string;
  customerId: string;
  invoiceId: string;
  amount: number;
  discount?: number;
  rate: number;
  createdAt: string;
}

export interface QueuedReturn {
  kind: "return";
  id: string;
  customerId: string;
  invoiceId: string;
  returnId: string;
  createdAt: string;
}

export type QueuedItem = QueuedPurchase | QueuedReturn;

export interface InvoiceLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
  returnedQty: number;
  clearance?: boolean;
}

export type ReturnCondition = "sealed" | "defective" | "opened";

export interface InvoiceReturn {
  id: string;
  createdAt: string;
  lines: { productId: string; qty: number; condition: ReturnCondition }[];
  /** Returned goods at invoice price */
  value: number;
  /** BR-30 — value × paid ÷ subtotal, rounded down to the đồng */
  refund: number;
  pointStatus: "deducted" | "queued" | "no_points";
  points: number;
}

export interface Invoice {
  id: string;
  customerId?: string;
  lines: InvoiceLine[];
  subtotal: number;
  discount: number;
  paid: number;
  createdAt: string;
  returns: InvoiceReturn[];
  /** BR-43 — the order count was already reduced once for this invoice */
  orderDecremented?: boolean;
}

/** BR-45 — account suspected of using a higher-rank offer and then returning goods to lose that rank */
export interface RiskFlag {
  id: string;
  customerId: string;
  invoiceId: string;
  returnId: string;
  offers: { name: string; code: string; requiredTier: TierId; usedAt: string }[];
  lostTier: TierId;
  newTier: TierId;
  at: string;
  status: "open" | "cleared" | "restricted";
  action?: "clear" | "block_redeem" | "block_privileged";
  reason?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface Settings {
  /** VND per 1 point */
  earnRate: number;
  tierRules: TierRules;
  /** Saved by Admin, applied from the next cycle (BR-18) */
  pendingTierRules: TierRules | null;
  /** BR-41 — paid goods value from which an invoice counts as one order */
  minOrderValue: number;
  pendingMinOrderValue: number | null;
  configVersion: number;
  /** Cycle currently open, e.g. "2026-H2" */
  currentCycleId: string;
  /** Demo clock: milliseconds added to the real time so jobs can be shown */
  clockOffsetMs: number;
  /** When existing customers and old points were brought into the programme (once) */
  initializedAt: string | null;
  loyaltyOffline: boolean;
  simulateOutOfStock: boolean;
  simulateOfferStopped: boolean;
  simulateSystemError: boolean;
  simulateRegisterError: boolean;
  simulateConfigError: boolean;
  /** Next scheduled job stops half-way; running it again must not double-process */
  simulateJobError: boolean;
  /** Next notification fails to send; the transaction itself is unaffected */
  simulateNotifyError: boolean;
}

export interface SystemLogEntry {
  id: string;
  at: string;
  ref: string;
  message: string;
  actor?: string;
  before?: string;
  after?: string;
  level: "info" | "success" | "warn" | "error";
}

export interface LoyaltyState {
  customers: Customer[];
  buckets: PointBucket[];
  transactions: PointTransaction[];
  offers: Offer[];
  customerOffers: CustomerOffer[];
  notifications: AppNotification[];
  queue: QueuedItem[];
  invoices: Invoice[];
  riskFlags: RiskFlag[];
  /** Reminders already sent (one per milestone) */
  reminderKeys: string[];
  settings: Settings;
  log: SystemLogEntry[];
  /** Customer signed in on the demo app; "" = signed out */
  activeCustomerId: string;
}
