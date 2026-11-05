/**
 * Prototype data model for the MLS Loyalty system (BRD v2.0 draft).
 * Each interface mirrors one logical table so the Dev team can map it to a real schema later.
 */

export type TierId = "member" | "silver" | "gold" | "vip";

/** tiers — FR-06 / BR-27 / BR-28 */
export interface Tier {
  id: TierId;
  name: string;
  /** Minimum points earned in the last 12 months to reach this tier */
  minPoints: number;
}

/** customers — UC-03, BR-07 (phone is unique), BR-26 (birthday editable by staff only) */
export interface Customer {
  id: string;
  memberCode: string;
  phone: string;
  name: string;
  /** YYYY-MM-DD, optional (UC-03 AF-01) */
  birthday?: string;
  tier: TierId;
  /** Spendable balance (FR-03). May be negative after a return (BR-12). */
  balance: number;
  /** Points earned in rolling 12 months — used for tiering (FR-06) */
  earned12m: number;
  joinedAt: string;
  /** Registration channel */
  channel?: "pos" | "app" | "seed";
}

export type PointTxType = "earn" | "redeem" | "reversal";

/** point_transactions — FR-03, FR-05, BR-08 */
export interface PointTransaction {
  id: string;
  customerId: string;
  type: PointTxType;
  /** Signed: positive for earn, negative for redeem/reversal */
  points: number;
  title: string;
  invoiceId?: string;
  amount?: number;
  /** Earn-rate snapshot (VND per point) at the time of the transaction — FR-02, BR-15 */
  rate?: number;
  /** Coupon discount on the invoice (VND). Points are earned on `amount` before this discount. */
  discount?: number;
  delayed?: boolean;
  createdAt: string;
}

/** voucher = quà tặng đổi bằng điểm (UC-09); coupon = giảm giá miễn phí, bấm "Lưu" (UC-05) */
export type OfferKind = "voucher" | "coupon";

/** UC-05 step 3 — "mức giảm (số tiền hoặc %)" */
export interface CouponDiscount {
  type: "amount" | "percent";
  value: number;
}

/** offers — FR-07, FR-10, FR-16, BR-25 */
export interface Offer {
  id: string;
  kind: OfferKind;
  name: string;
  description: string;
  emoji: string;
  /** Applicable tiers (BR-25) */
  tiers: TierId[];
  /** voucher only: points needed (BR-04) */
  cost?: number;
  /** voucher only: gift product from the company catalogue */
  giftProduct?: string;
  /** coupon only */
  discount?: CouponDiscount;
  /** coupon only: birthday = birth month of each customer (BR-20), other = admin date range */
  occasion?: "birthday" | "other";
  /** ISO; absent for birthday coupons */
  startAt?: string;
  endAt?: string;
  /** Remaining quantity; null = "Áp dụng toàn bộ" (unlimited) — BR-23, FR-19 */
  stock: number | null;
  status: "active" | "stopped";
}

/** customer_offers — "Ưu đãi của tôi". Content is a snapshot at claim time (BR-29). */
export interface CustomerOffer {
  id: string;
  customerId: string;
  offerId: string;
  kind: OfferKind;
  name: string;
  description: string;
  emoji: string;
  code: string;
  /** Points spent (0 for coupons) */
  cost: number;
  giftProduct?: string;
  discount?: CouponDiscount;
  claimedAt: string;
  expiresAt: string;
  /** UC-10 step 8 / BR-24 — each QR can be used once */
  status: "unused" | "used";
  usedAt?: string;
  usedInvoiceId?: string;
}

export type NotificationKind = "earn" | "redeem" | "save" | "tier" | "welcome" | "delayed";

/** notifications — FR-08 */
export interface AppNotification {
  id: string;
  customerId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

/** sync_queue — UC-01 EF-01 retry queue */
export interface QueuedPurchase {
  id: string;
  customerId: string;
  invoiceId: string;
  amount: number;
  discount?: number;
  createdAt: string;
}

/** Minimum points earned in 12 months for each tier above Thành viên (BR-28, FR-17) */
export interface TierThresholds {
  silver: number;
  gold: number;
  vip: number;
}

/** loyalty_settings — FR-02, FR-17 */
export interface Settings {
  /** VND per 1 point */
  earnRate: number;
  /** Thresholds in force now */
  tierThresholds: TierThresholds;
  /** Saved by Admin, applied at the next tier review period (BR-18); null = nothing pending */
  pendingTierThresholds: TierThresholds | null;
  /** Bumped on every config save — detects two Admins editing at once (UC-08 EF-03) */
  configVersion: number;
  /** Demo switches */
  loyaltyOffline: boolean;
  simulateOutOfStock: boolean;
  simulateOfferStopped: boolean;
  simulateSystemError: boolean;
  simulateRegisterError: boolean;
  simulateConfigError: boolean;
}

export interface SystemLogEntry {
  id: string;
  at: string;
  ref: string;
  message: string;
  /** Who made the change — BR-17 config audit */
  actor?: string;
  level: "info" | "success" | "warn" | "error";
}

export interface LoyaltyState {
  customers: Customer[];
  transactions: PointTransaction[];
  offers: Offer[];
  customerOffers: CustomerOffer[];
  notifications: AppNotification[];
  queue: QueuedPurchase[];
  settings: Settings;
  log: SystemLogEntry[];
  /** Customer signed in on the demo app; "" = signed out (self sign-up screen) */
  activeCustomerId: string;
}
