/**
 * Prototype data model for the MLS Loyalty system.
 * Each interface mirrors one logical table so the Dev team can map it to a real schema later.
 */

export type TierId = "member" | "silver" | "gold" | "vip";

/** tiers — FR-06 / A3 */
export interface Tier {
  id: TierId;
  name: string;
  /** Minimum points earned in the last 12 months to reach this tier */
  minPoints: number;
}

/** customers — UC-03, BR-07 (phone is unique) */
export interface Customer {
  id: string;
  memberCode: string;
  phone: string;
  name: string;
  tier: TierId;
  /** Spendable balance (FR-03) */
  balance: number;
  /** Points earned in rolling 12 months — used for tiering (FR-06) */
  earned12m: number;
  joinedAt: string;
}

export type PointTxType = "earn" | "redeem" | "bonus" | "reversal";

/** point_transactions — FR-03, FR-05, BR-08 */
export interface PointTransaction {
  id: string;
  customerId: string;
  type: PointTxType;
  /** Signed: positive for earn/bonus, negative for redeem/reversal */
  points: number;
  title: string;
  invoiceId?: string;
  amount?: number;
  /** Earn-rate snapshot (VND per point) at the time of the transaction — FR-02 */
  rate?: number;
  multiplier?: number;
  delayed?: boolean;
  createdAt: string;
}

export type VoucherCategory = "discount" | "gift";

/** voucher_catalog — FR-04, FR-10 */
export interface Voucher {
  id: string;
  name: string;
  description: string;
  category: VoucherCategory;
  cost: number;
  stock: number;
  vipOnly: boolean;
  validDays: number;
  emoji: string;
}

/** customer_vouchers — UC-02 postconditions, BR-05 */
export interface CustomerVoucher {
  id: string;
  customerId: string;
  voucherId: string;
  name: string;
  code: string;
  cost: number;
  redeemedAt: string;
  expiresAt: string;
}

export type NotificationKind = "earn" | "redeem" | "tier" | "welcome" | "delayed";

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
  createdAt: string;
}

/** loyalty_settings + vip_promotions — FR-02, FR-07, UC-05 */
export interface Settings {
  /** VND per 1 point */
  earnRate: number;
  vipPromoActive: boolean;
  vipPromoName: string;
  /** Demo switches */
  loyaltyOffline: boolean;
  simulateOutOfStock: boolean;
  simulateSystemError: boolean;
}

export interface SystemLogEntry {
  id: string;
  at: string;
  ref: string;
  message: string;
  level: "info" | "success" | "warn" | "error";
}

export interface LoyaltyState {
  customers: Customer[];
  transactions: PointTransaction[];
  vouchers: Voucher[];
  customerVouchers: CustomerVoucher[];
  notifications: AppNotification[];
  queue: QueuedPurchase[];
  settings: Settings;
  log: SystemLogEntry[];
  activeCustomerId: string;
}
