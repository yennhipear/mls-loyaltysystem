import type { Customer, Offer, PointBucket } from "@/lib/loyalty/types";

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

export const textMatch = (haystack: string, query: string) =>
  haystack.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"));
