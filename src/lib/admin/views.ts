import type { Customer, CustomerOffer, Offer, PointBucket, PointTransaction } from "@/lib/loyalty/types";

/** Presentation helpers for the Admin tables: status labels, period filters and paging. No loyalty rules live here. */

const VN_OFFSET_MS = 7 * 3600_000;
const DAY_MS = 86_400_000;
const vnDay = (t: number) => Math.floor((t + VN_OFFSET_MS) / DAY_MS);

export function paginate<T>(items: readonly T[], requestedPage: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(
    pageCount,
    Math.max(1, Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1),
  );
  const offset = (page - 1) * pageSize;
  return {
    items: items.slice(offset, offset + pageSize),
    page,
    pageCount,
    total: items.length,
    start: items.length === 0 ? 0 : offset + 1,
    end: Math.min(offset + pageSize, items.length),
  };
}

export type Period = "all" | "today" | "7d" | "30d";
export const PERIOD_LABELS: Record<Period, string> = {
  all: "Toàn bộ thời gian",
  today: "Hôm nay",
  "7d": "7 ngày qua",
  "30d": "30 ngày qua",
};

/** "today" is the Vietnamese calendar day; "7d"/"30d" count calendar days back, today included. */
export function inPeriod(iso: string, period: Period, now: Date): boolean {
  if (period === "all") return true;
  const age = vnDay(now.getTime()) - vnDay(Date.parse(iso));
  if (age < 0) return false;
  return age < (period === "today" ? 1 : period === "7d" ? 7 : 30);
}

export type OfferStatus = "active" | "upcoming" | "stopped" | "expired" | "empty";
export const OFFER_STATUS_LABELS: Record<OfferStatus, string> = {
  active: "Đang diễn ra",
  upcoming: "Sắp diễn ra",
  stopped: "Đã dừng",
  expired: "Hết hạn",
  empty: "Hết số lượng",
};

export function offerStatus(o: Offer, now: Date): OfferStatus {
  if (o.status === "stopped") return "stopped";
  if (o.endAt && Date.parse(o.endAt) < now.getTime()) return "expired";
  if (o.stock === 0) return "empty";
  if (o.startAt && Date.parse(o.startAt) > now.getTime()) return "upcoming";
  return "active";
}

/** Totals the full filtered offer list, not a page. Unlimited allocations stay separate. */
export function offerSummary(
  offers: readonly Offer[],
  claims: readonly Pick<CustomerOffer, "offerId" | "status">[],
  now: Date,
) {
  const ids = new Set(offers.map((o) => o.id));
  const matchingClaims = claims.filter((co) => ids.has(co.offerId));
  return {
    total: offers.length,
    active: offers.filter((o) => offerStatus(o, now) === "active").length,
    remaining: offers.reduce((sum, o) => sum + (o.stock ?? 0), 0),
    unlimited: offers.filter((o) => o.stock === null).length,
    issued: matchingClaims.length,
    used: matchingClaims.filter((co) => co.status === "used").length,
    empty: offers.filter((o) => o.stock === 0).length,
  };
}

export type BucketStatus = "valid" | "soon" | "overdue" | "swept";
export const BUCKET_STATUS_LABELS: Record<BucketStatus, string> = {
  soon: "Sắp hết hạn (7 ngày)",
  valid: "Còn hạn",
  overdue: "Quá hạn chờ xử lý",
  swept: "Đã xử lý",
};

export function bucketStatus(b: PointBucket, now: Date): BucketStatus {
  if (b.sweptAt) return "swept";
  const days = vnDay(Date.parse(b.expiresAt)) - vnDay(now.getTime());
  return days < 0 ? "overdue" : days <= 7 ? "soon" : "valid";
}

/** Summaries use all filtered records before paging; return reversals are deductions, not refunds of points. */
export function transactionSummary(transactions: readonly Pick<PointTransaction, "type" | "points">[]) {
  const totals = { total: transactions.length, earned: 0, redeemed: 0, reversed: 0, expired: 0 };
  for (const tx of transactions) {
    if (tx.type === "earn") totals.earned += tx.points;
    else if (tx.type === "redeem") totals.redeemed -= tx.points;
    else if (tx.type === "reversal") totals.reversed -= tx.points;
    else totals.expired -= tx.points;
  }
  return totals;
}

/** Remaining includes overdue points awaiting sweep; those are not described as spendable. */
export function bucketSummary(buckets: readonly PointBucket[], now: Date) {
  const totals = {
    total: buckets.length, members: new Set(buckets.map((b) => b.customerId)).size,
    remaining: 0, soon: 0, overdue: 0, expired: 0,
  };
  for (const b of buckets) {
    const status = bucketStatus(b, now);
    if (status === "swept") totals.expired += b.expiredPoints ?? 0;
    else {
      totals.remaining += b.remaining;
      if (status === "soon") totals.soon += b.remaining;
      if (status === "overdue") totals.overdue += b.remaining;
    }
  }
  return totals;
}

export type MemberStatus = "normal" | "restricted" | "negative";
export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  normal: "Bình thường",
  restricted: "Đang bị hạn chế ưu đãi",
  negative: "Số dư điểm âm",
};

export function matchesMemberStatus(c: Customer, status: MemberStatus): boolean {
  if (status === "restricted") return !!c.restrictions;
  if (status === "negative") return c.balance < 0;
  return !c.restrictions && c.balance >= 0;
}

/** Totals the displayed member columns across all filtered rows, before paging. */
export function memberSummary(
  members: readonly Pick<Customer, "cycleOrders" | "cycleSpend" | "balance">[],
) {
  const total = members.length;
  const orders = members.reduce((sum, c) => sum + c.cycleOrders, 0);
  const spend = members.reduce((sum, c) => sum + c.cycleSpend, 0);
  const points = members.reduce((sum, c) => sum + c.balance, 0);
  return {
    total, orders, spend, points,
    averageOrders: total ? orders / total : 0,
    averageSpend: total ? spend / total : 0,
  };
}

export const textMatch = (haystack: string, query: string) =>
  haystack.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"));

export type SortDir = "asc" | "desc";
export interface DateSort {
  key: string;
  dir: SortDir;
}

/** Header click cycle for a date column: first direction → opposite → back to the table's default order. */
export function toggleDateSort(
  current: DateSort | null,
  key: string,
  first: SortDir = "desc",
): DateSort | null {
  if (current?.key !== key) return { key, dir: first };
  return current.dir === first ? { key, dir: first === "desc" ? "asc" : "desc" } : null;
}

/** Sorts by a date field; rows without a date always go last, whichever direction. */
export function sortByDate<T>(
  rows: readonly T[],
  get: (row: T) => string | undefined | null,
  dir: SortDir,
): T[] {
  const time = (row: T) => {
    const value = get(row);
    return value ? Date.parse(value) : NaN;
  };
  return [...rows].sort((a, b) => {
    const x = time(a);
    const y = time(b);
    if (Number.isNaN(x) || Number.isNaN(y)) return Number(Number.isNaN(x)) - Number(Number.isNaN(y));
    return dir === "asc" ? x - y : y - x;
  });
}

/** Sorts by a number column; rows without a value always go last, whichever direction. */
export function sortByNumber<T>(
  rows: readonly T[],
  get: (row: T) => number | undefined | null,
  dir: SortDir,
): T[] {
  const value = (row: T) => get(row) ?? NaN;
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (Number.isNaN(x) || Number.isNaN(y)) return Number(Number.isNaN(x)) - Number(Number.isNaN(y));
    return dir === "asc" ? x - y : y - x;
  });
}

/** Year / month of a moment on the Vietnamese calendar; `null` means "any". */
export function inYearMonth(iso: string, year: number | null, month: number | null): boolean {
  const d = new Date(Date.parse(iso) + VN_OFFSET_MS);
  return (
    (year === null || d.getUTCFullYear() === year) &&
    (month === null || d.getUTCMonth() + 1 === month)
  );
}

/** yyyy-mm-dd on the Vietnamese calendar, safe to compare lexicographically. */
export function vietnamDateKey(iso: string): string {
  const d = new Date(Date.parse(iso) + VN_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Inclusive Vietnamese-calendar day range; a missing end means one single day. */
export function inDateRange(iso: string, from: string, to?: string): boolean {
  const day = vietnamDateKey(iso);
  return day >= from && day <= (to ?? from);
}

export type AdminDateFilter =
  | { mode: "period"; period: Period }
  | { mode: "month"; year: number; month: number | null }
  | { mode: "range"; from: string; to?: string };

export function inAdminDateFilter(iso: string, filter: AdminDateFilter, now: Date): boolean {
  if (filter.mode === "period") return inPeriod(iso, filter.period, now);
  if (filter.mode === "month") return inYearMonth(iso, filter.year, filter.month);
  return inDateRange(iso, filter.from, filter.to);
}
