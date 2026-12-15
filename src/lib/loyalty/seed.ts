import {
  DEFAULT_EARN_RATE,
  DEFAULT_MIN_ORDER_VALUE,
  DEFAULT_TIER_RULES,
  acceptReturn,
  applyPurchase,
  applyReturnPoints,
  bucketExpiry,
  claimOffer,
  cycleOf,
  monthKey,
  recordSale,
} from "./engine";
import type { Customer, LoyaltyState, Offer, TierId } from "./types";

export interface Product {
  id: string;
  name: string;
  price: number;
  emoji: string;
  category: ProductCategory;
  /** A9: clearance-sale items can't be returned */
  clearance?: boolean;
}

export const PRODUCT_CATEGORIES = [
  "Chăm Sóc Da Mặt",
  "Trang Điểm",
  "Chăm Sóc Tóc Và Da Đầu",
  "Chăm Sóc Cơ Thể",
  "Chăm Sóc Cá Nhân",
  "Thực Phẩm Chức Năng",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** Cosmetics & health retail catalogue (assumption A8). */
export const PRODUCTS: Product[] = [
  { id: "p1", name: "Sữa rửa mặt dịu nhẹ", price: 165000, emoji: "🧴", category: "Chăm Sóc Da Mặt" },
  { id: "p2", name: "Kem chống nắng SPF50", price: 345000, emoji: "☀️", category: "Chăm Sóc Da Mặt" },
  { id: "p3", name: "Serum Vitamin C 15%", price: 489000, emoji: "🍊", category: "Chăm Sóc Da Mặt" },
  { id: "p4", name: "Son dưỡng môi", price: 89000, emoji: "💄", category: "Chăm Sóc Cá Nhân" },
  { id: "p5", name: "Mặt nạ giấy (hộp 5)", price: 125000, emoji: "🎭", category: "Chăm Sóc Da Mặt" },
  { id: "p6", name: "Nước tẩy trang 400ml", price: 215000, emoji: "💧", category: "Chăm Sóc Da Mặt" },
  { id: "p7", name: "Vitamin tổng hợp", price: 299000, emoji: "💊", category: "Thực Phẩm Chức Năng" },
  { id: "p8", name: "Kem dưỡng ẩm ban đêm", price: 410000, emoji: "🌙", category: "Chăm Sóc Da Mặt" },
  { id: "p9", name: "Bông tẩy trang 120 miếng", price: 39000, emoji: "☁️", category: "Chăm Sóc Cá Nhân", clearance: true },
  { id: "p10", name: "Toner hoa hồng", price: 185000, emoji: "🌹", category: "Chăm Sóc Da Mặt" },
  { id: "p11", name: "Gel rửa mặt trà xanh", price: 149000, emoji: "🍵", category: "Chăm Sóc Da Mặt" },
  { id: "p12", name: "Dầu tẩy trang olive", price: 259000, emoji: "🫒", category: "Chăm Sóc Da Mặt" },
  { id: "p13", name: "Tẩy tế bào chết AHA", price: 320000, emoji: "🧪", category: "Chăm Sóc Da Mặt" },
  { id: "p14", name: "Xịt chống nắng body", price: 279000, emoji: "🌤️", category: "Chăm Sóc Cơ Thể" },
  { id: "p15", name: "Sữa chống nắng trẻ em", price: 235000, emoji: "🏖️", category: "Chăm Sóc Cơ Thể" },
  { id: "p16", name: "Kem chống nắng nâng tông", price: 365000, emoji: "🌞", category: "Chăm Sóc Da Mặt" },
  { id: "p17", name: "Serum Niacinamide 10%", price: 399000, emoji: "✨", category: "Chăm Sóc Da Mặt" },
  { id: "p18", name: "Kem mắt peptide", price: 455000, emoji: "👁️", category: "Chăm Sóc Da Mặt" },
  { id: "p19", name: "Tinh chất rau má", price: 289000, emoji: "🌿", category: "Chăm Sóc Da Mặt" },
  { id: "p20", name: "Mặt nạ ngủ nha đam", price: 199000, emoji: "🌵", category: "Chăm Sóc Da Mặt" },
  { id: "p21", name: "Xịt khoáng 150ml", price: 159000, emoji: "💦", category: "Chăm Sóc Da Mặt" },
  { id: "p22", name: "Dầu dưỡng da tầm xuân", price: 529000, emoji: "🌸", category: "Chăm Sóc Da Mặt" },
  { id: "p23", name: "Phấn phủ kiềm dầu", price: 245000, emoji: "🪞", category: "Trang Điểm" },
  { id: "p24", name: "Mascara dày mi", price: 219000, emoji: "👀", category: "Trang Điểm" },
  { id: "p25", name: "Son kem lì", price: 189000, emoji: "💋", category: "Trang Điểm" },
  { id: "p26", name: "Cushion che khuyết điểm", price: 425000, emoji: "🎨", category: "Trang Điểm" },
  { id: "p27", name: "Chì kẻ mày", price: 99000, emoji: "✏️", category: "Trang Điểm" },
  { id: "p28", name: "Dầu gội thảo dược", price: 175000, emoji: "🌾", category: "Chăm Sóc Tóc Và Da Đầu" },
  { id: "p29", name: "Dầu xả bưởi", price: 165000, emoji: "🍋", category: "Chăm Sóc Tóc Và Da Đầu" },
  { id: "p30", name: "Tinh dầu dưỡng tóc", price: 249000, emoji: "🫧", category: "Chăm Sóc Tóc Và Da Đầu" },
  { id: "p31", name: "Sữa tắm lavender", price: 145000, emoji: "💜", category: "Chăm Sóc Cơ Thể" },
  { id: "p32", name: "Dưỡng thể shea", price: 229000, emoji: "🧈", category: "Chăm Sóc Cơ Thể" },
  { id: "p33", name: "Kem dưỡng tay", price: 79000, emoji: "🤲", category: "Chăm Sóc Cơ Thể" },
  { id: "p34", name: "Collagen dạng nước", price: 650000, emoji: "🥤", category: "Thực Phẩm Chức Năng" },
  { id: "p35", name: "Viên uống Omega-3", price: 389000, emoji: "🐟", category: "Thực Phẩm Chức Năng" },
  { id: "p36", name: "Vitamin E 400IU", price: 210000, emoji: "🌻", category: "Thực Phẩm Chức Năng" },
  { id: "p37", name: "Kẽm & Vitamin C", price: 159000, emoji: "🍏", category: "Thực Phẩm Chức Năng" },
  { id: "p38", name: "Nước hoa hồng mini", price: 59000, emoji: "🎀", category: "Chăm Sóc Da Mặt", clearance: true },
  { id: "p39", name: "Băng đô rửa mặt", price: 29000, emoji: "🎗️", category: "Chăm Sóc Cá Nhân", clearance: true },
];

const line = (id: string, qty: number) => {
  const p = PRODUCTS.find((x) => x.id === id)!;
  return { productId: p.id, name: p.name, price: p.price, qty, ...(p.clearance ? { clearance: true } : {}) };
};

const DAY = 86400000;
const ALL: TierId[] = ["member", "silver", "gold", "vip"];

/**
 * Demo data, built by replaying sales, exchanges and one return through the real rules so that wallets,
 * monthly buckets and rank progress always agree. Dates are relative to `now` (and kept inside the current
 * six-month cycle) so the demo always has live offers and visible rank progress.
 */
export function createSeedState(now = new Date()): LoyaltyState {
  const rel = (days: number) => new Date(now.getTime() + days * DAY);
  const iso = (days: number) => rel(days).toISOString();
  const cyc = cycleOf(now);
  /** `daysAgo` days back, but never before the current cycle started (order of events is kept) */
  const inCycle = (daysAgo: number) => new Date(Math.min(now.getTime(), Math.max(now.getTime() - daysAgo * DAY, cyc.start.getTime() + (200 - daysAgo) * 60_000)));
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const vnMonth = String(vn.getUTCMonth() + 1).padStart(2, "0");
  /** Same month last year — its bucket expires at the end of this month */
  const lastYear = new Date(Date.UTC(vn.getUTCFullYear() - 1, vn.getUTCMonth(), 15, 3));
  const launch = rel(-150);

  const customer = (c: Pick<Customer, "id" | "memberCode" | "phone" | "name" | "retainedTier" | "joinedAt"> & { birthday?: string }): Customer => ({
    ...c,
    tier: c.retainedTier,
    balance: 0,
    debt: 0,
    cycleOrders: 0,
    cycleSpend: 0,
    channel: "seed",
    consentAt: c.joinedAt,
  });
  const nam = customer({ id: "c3", memberCode: "MLS000342", phone: "0987654321", name: "Lê Hoàng Nam", retainedTier: "member", joinedAt: iso(-20) });
  const namProtected = cyc.end.getTime() - rel(-20).getTime() < 60 * DAY;

  const offer = (o: Omit<Offer, "status" | "version">): Offer => ({ ...o, status: "active", version: 1 });

  let s: LoyaltyState = {
    activeCustomerId: "c1",
    customers: [
      customer({ id: "c1", memberCode: "MLS000123", phone: "0901234567", name: "Nguyễn Thảo Vy", birthday: `1996-${vnMonth}-12`, retainedTier: "gold", joinedAt: "2025-11-02T03:00:00.000Z" }),
      { ...customer({ id: "c2", memberCode: "MLS000087", phone: "0912345678", name: "Trần Minh Khoa", birthday: "1990-03-08", retainedTier: "vip", joinedAt: "2024-06-15T03:00:00.000Z" }), balance: 15000 },
      namProtected ? { ...nam, skipCloseCycleId: cyc.id } : nam,
      customer({ id: "c4", memberCode: "MLS000256", phone: "0938765432", name: "Phạm Thu Hà", birthday: "1999-07-21", retainedTier: "silver", joinedAt: "2026-02-14T03:00:00.000Z" }),
    ],
    // Khoa's points from the old programme, converted once into the oldest bucket (BR-46)
    buckets: [{ id: "bk_c2_legacy", customerId: "c2", month: "legacy", earned: 15000, remaining: 15000, expiresAt: bucketExpiry(monthKey(launch)).toISOString() }],
    transactions: [],
    offers: [
      // Voucher – quà tặng (đổi bằng điểm)
      offer({ id: "o1", kind: "voucher", name: "Ly giữ nhiệt MLS", description: "Ly giữ nhiệt 500ml in logo MLS. Nhận tại quầy khi xuất trình QR.", emoji: "🥤", tiers: ALL, cost: 1500, giftProduct: "Ly giữ nhiệt MLS 500ml", startAt: iso(-200), endAt: iso(40), stock: 40 }),
      offer({ id: "o2", kind: "voucher", name: "Bộ dưỡng da mini", description: "Set 4 sản phẩm dưỡng da size du lịch.", emoji: "🎁", tiers: ["silver", "gold", "vip"], cost: 3000, giftProduct: "Set dưỡng da mini 4 món", startAt: iso(-200), endAt: iso(50), stock: 6 }),
      offer({ id: "o3", kind: "voucher", name: "Serum Vitamin C 15%", description: "Chai 30ml — đổi điểm nhận nguyên chai.", emoji: "🍊", tiers: ["gold", "vip"], cost: 5000, giftProduct: "Serum Vitamin C 15% 30ml", startAt: iso(-5), endAt: iso(30), stock: 15 }),
      offer({ id: "o4", kind: "voucher", name: "Máy rửa mặt sonic", description: "Phiên bản giới hạn dành riêng hạng Kim cương.", emoji: "🫧", tiers: ["vip"], cost: 12000, giftProduct: "Máy rửa mặt sonic MLS", startAt: iso(-5), endAt: iso(25), stock: 5 }),
      offer({ id: "o5", kind: "voucher", name: "Túi tote canvas", description: "Túi vải canvas thân thiện môi trường.", emoji: "👜", tiers: ALL, cost: 800, giftProduct: "Túi tote canvas MLS", startAt: iso(-30), endAt: iso(20), stock: 0 }),
      offer({ id: "o6", kind: "voucher", name: "Kem dưỡng ẩm ban đêm", description: "Hũ 50ml — chỉ hạng Vàng trở lên.", emoji: "🌙", tiers: ["gold", "vip"], cost: 8000, giftProduct: "Kem dưỡng ẩm ban đêm 50ml", startAt: iso(-3), endAt: iso(45), stock: 20 }),
      // Coupon – giảm giá (lưu miễn phí)
      offer({ id: "o7", kind: "coupon", name: "Sinh nhật vui vẻ", description: "Quà sinh nhật từ MLS — dùng trong suốt tháng sinh của bạn.", emoji: "🎂", tiers: ALL, discount: { type: "percent", value: 20, maxDiscount: 100000 }, minOrder: 200000, occasion: "birthday", stock: null }),
      offer({ id: "o8", kind: "coupon", name: "Ngày đôi", description: "Ưu đãi ngày đôi cho mọi thành viên.", emoji: "🛍️", tiers: ALL, discount: { type: "amount", value: 50000 }, minOrder: 300000, occasion: "other", startAt: iso(-2), endAt: iso(12), stock: 200 }),
      offer({ id: "o9", kind: "coupon", name: "Tri ân Kim cương", description: "Đặc quyền riêng hạng Kim cương (VIP).", emoji: "💎", tiers: ["vip"], discount: { type: "percent", value: 15, maxDiscount: 150000 }, occasion: "other", startAt: iso(-7), endAt: iso(23), stock: 3 }),
      offer({ id: "o10", kind: "coupon", name: "Bạc & Vàng cuối tuần", description: "Giảm giá cuối tuần cho hạng Bạc và Vàng.", emoji: "🌿", tiers: ["silver", "gold"], discount: { type: "amount", value: 30000 }, occasion: "other", startAt: iso(-2), endAt: iso(6), stock: null }),
      offer({ id: "o11", kind: "coupon", name: "Chào thu", description: "Chương trình đã kết thúc — dùng để demo mã hết hạn.", emoji: "🍂", tiers: ALL, discount: { type: "amount", value: 40000 }, occasion: "other", startAt: iso(-60), endAt: iso(-45), stock: null }),
    ],
    customerOffers: [],
    notifications: [],
    queue: [],
    invoices: [],
    riskFlags: [],
    reminderKeys: [],
    settings: {
      earnRate: DEFAULT_EARN_RATE,
      tierRules: structuredClone(DEFAULT_TIER_RULES),
      pendingTierRules: null,
      minOrderValue: DEFAULT_MIN_ORDER_VALUE,
      pendingMinOrderValue: null,
      configVersion: 1,
      currentCycleId: cyc.id,
      clockOffsetMs: 0,
      initializedAt: launch.toISOString(),
      loyaltyOffline: false,
      simulateOutOfStock: false,
      simulateOfferStopped: false,
      simulateSystemError: false,
      simulateRegisterError: false,
      simulateConfigError: false,
      simulateJobError: false,
      simulateNotifyError: false,
    },
    log: [],
  };

  const buy = (invoiceId: string, customerId: string | undefined, lines: [string, number][], at: Date, discount = 0) => {
    s = recordSale(s, { invoiceId, ...(customerId ? { customerId } : {}), lines: lines.map(([id, qty]) => line(id, qty)), discount }, at);
    const inv = s.invoices.find((i) => i.id === invoiceId)!;
    if (customerId) s = applyPurchase(s, { customerId, invoiceId, amount: inv.paid, ...(discount ? { discount } : {}), occurredAt: at.toISOString() }, now).state;
  };
  const claim = (customerId: string, offerId: string, at: Date, code: string) => {
    const r = claimOffer(s, customerId, offerId, at, code);
    s = r.state;
  };

  // Thảo Vy — points from the same month last year (expire at the end of this month), then this cycle's sales
  s = applyPurchase(s, { customerId: "c1", invoiceId: "A0871", amount: 2400000, occurredAt: lastYear.toISOString() }, now).state;
  buy("A1150", "c1", [["p3", 1]], inCycle(38));
  buy("A1198", "c1", [["p1", 1], ["p6", 1], ["p8", 2]], inCycle(26));
  claim("c1", "o1", inCycle(21), "MLS-7KQ2X9PA");
  buy("A1234", "c1", [["p2", 1], ["p3", 1], ["p4", 2], ["p6", 2], ["p7", 2], ["p8", 1]], inCycle(18));
  claim("c1", "o11", rel(-55), "MLS-HETHAN01");
  buy("A1388", "c1", [["p3", 1], ["p2", 1], ["p4", 2], ["p9", 1]], rel(-1), 30000);
  claim("c1", "o10", rel(-1), "MLS-CPN30KVY");

  // Minh Khoa — legacy points, one exchange, one sale
  claim("c2", "o2", inCycle(45), "MLS-KHOAMINI");
  buy("A1301", "c2", [["p3", 1], ["p8", 1]], inCycle(31));

  // Thu Hà — exchanged a voucher, then returned a whole invoice: the wallet goes negative
  buy("A1205", "c4", [["p8", 1], ["p7", 1]], inCycle(50));
  buy("A1310", "c4", [["p1", 1], ["p2", 1], ["p5", 1], ["p6", 1]], inCycle(28));
  claim("c4", "o1", inCycle(27), "MLS-HATHULY1");
  const back = acceptReturn(s, { invoiceId: "A1310", lines: ["p1", "p2", "p5", "p6"].map((productId) => ({ productId, qty: 1, condition: "sealed" as const })) }, inCycle(25));
  s = back.state;
  if (back.ok) s = applyReturnPoints(s, { invoiceId: "A1310", returnId: back.ret.id }, inCycle(25)).state;

  // Hoàng Nam — new member, one order away from Bạc
  buy("A1288", "c3", [["p2", 1]], rel(-12));
  buy("A1395", "c3", [["p8", 2], ["p3", 1]], rel(-3));

  // Walk-in guest, no member code → returning it deducts nothing
  buy("A1391", undefined, [["p1", 1], ["p5", 1]], rel(-2));

  const vy = s.transactions.find((t) => t.invoiceId === "A1388");
  return {
    ...s,
    transactions: [...s.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    invoices: [...s.invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    notifications: [
      { id: "n1", customerId: "c1", kind: "earn", title: "Tích điểm thành công", body: `Bạn vừa nhận +${(vy?.points ?? 0).toLocaleString("vi-VN")} điểm từ hoá đơn #A1388.`, createdAt: iso(-1), read: true, channel: "push", delivery: "sent", attempts: 1 },
    ],
    log: [],
  };
}
