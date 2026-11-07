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
  /** UC-06 — notification preferences set in the app; missing = all on */
  notifPrefs?: NotificationPrefs;
}

/** UC-06 — which notification groups the customer receives (account/welcome messages are always sent) */
export interface NotificationPrefs {
  points: boolean;
  tier: boolean;
  offers: boolean;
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

export type NotificationKind = "earn" | "redeem" | "save" | "tier" | "welcome" | "delayed" | "reversal";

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
  kind?: "purchase";
  id: string;
  customerId: string;
  invoiceId: string;
  amount: number;
  discount?: number;
  createdAt: string;
}

/** sync_queue — UC-07 EF-02: point deduction waiting for Loyalty to come back */
export interface QueuedReturn {
  kind: "return";
  id: string;
  customerId: string;
  invoiceId: string;
  returnId: string;
  createdAt: string;
}

export type QueuedItem = QueuedPurchase | QueuedReturn;

/** invoice_lines — POS sale line; `returnedQty` grows with each accepted return */
export interface InvoiceLine {
  productId: string;
  name: string;
  price: number;
  qty: number;
  returnedQty: number;
  /** A9: clearance-sale items can't be returned */
  clearance?: boolean;
}

/** UC-07 AF-02 — opened items are only accepted when defective or wrong item */
export type ReturnCondition = "sealed" | "defective" | "opened";

/** invoice_returns — one accepted return on an invoice (UC-07) */
export interface InvoiceReturn {
  id: string;
  createdAt: string;
  lines: { productId: string; qty: number; condition: ReturnCondition }[];
  /** Value of returned goods at invoice price (before coupon) — basis for points (AF-01) */
  value: number;
  /** Refunded to the customer via the original payment method (BR-14), coupon share deducted */
  refund: number;
  /** deducted = points taken back; queued = waiting for Loyalty (EF-02); no_points = original sale earned nothing (EF-03) */
  pointStatus: "deducted" | "queued" | "no_points";
  points: number;
}

/** invoices — POS sale record kept by the POS; Loyalty only sees what POS sends (BR-14) */
export interface Invoice {
  id: string;
  /** Absent for walk-in guests (UC-07 EF-03) */
  customerId?: string;
  lines: InvoiceLine[];
  subtotal: number;
  discount: number;
  paid: number;
  createdAt: string;
  returns: InvoiceReturn[];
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
  queue: QueuedItem[];
  invoices: Invoice[];
  settings: Settings;
  log: SystemLogEntry[];
  /** Customer signed in on the demo app; "" = signed out (self sign-up screen) */
  activeCustomerId: string;
}
