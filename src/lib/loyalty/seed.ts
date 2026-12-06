import { endOfDayVN } from "./engine";
import type { LoyaltyState } from "./types";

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

const line = (id: string, qty: number, returnedQty = 0) => {
  const p = PRODUCTS.find((x) => x.id === id)!;
  return { productId: p.id, name: p.name, price: p.price, qty, returnedQty, ...(p.clearance ? { clearance: true } : {}) };
};

const d = (s: string) => new Date(`${s}T10:00:00+07:00`).toISOString();
const DAY = 86400000;

/**
 * Demo data. Offer date ranges are relative to `now` so the demo always has live offers,
 * and Thảo Vy's birthday falls in the current month so the birthday coupon (BR-20) is visible.
 */
export function createSeedState(now = new Date()): LoyaltyState {
  const rel = (days: number) => new Date(now.getTime() + days * DAY).toISOString();
  const vnMonth = String(new Date(now.getTime() + 7 * 3600_000).getUTCMonth() + 1).padStart(2, "0");
  return {
    activeCustomerId: "c1",
    customers: [
      { id: "c1", memberCode: "MLS000123", phone: "0901234567", name: "Nguyễn Thảo Vy", birthday: `1996-${vnMonth}-12`, tier: "gold", balance: 1450, earned12m: 1450, joinedAt: d("2025-11-02"), channel: "seed" },
      { id: "c2", memberCode: "MLS000087", phone: "0912345678", name: "Trần Minh Khoa", birthday: "1990-03-08", tier: "vip", balance: 3200, earned12m: 3900, joinedAt: d("2024-06-15"), channel: "seed" },
      { id: "c3", memberCode: "MLS000342", phone: "0987654321", name: "Lê Hoàng Nam", tier: "member", balance: 120, earned12m: 164, joinedAt: d("2026-08-20"), channel: "seed" },
      { id: "c4", memberCode: "MLS000256", phone: "0938765432", name: "Phạm Thu Hà", birthday: "1999-07-21", tier: "silver", balance: -35, earned12m: 315, joinedAt: d("2026-02-14"), channel: "seed" },
    ],
    transactions: [
      // Recent sales (within the 7-day return window, A9) — used to demo UC-07
      { id: "t11", customerId: "c1", type: "earn", points: 105, title: "Mua hàng - Hoá đơn #A1388", invoiceId: "A1388", amount: 1051000, rate: 10000, discount: 30000, createdAt: rel(-1) },
      { id: "t12", customerId: "c3", type: "earn", points: 130, title: "Mua hàng - Hoá đơn #A1395", invoiceId: "A1395", amount: 1309000, rate: 10000, createdAt: rel(-3) },
      { id: "t1", customerId: "c1", type: "earn", points: 245, title: "Mua hàng - Hoá đơn #A1234", invoiceId: "A1234", amount: 2450000, rate: 10000, createdAt: d("2026-10-18") },
      { id: "t2", customerId: "c1", type: "redeem", points: -300, title: "Đổi voucher - Ly giữ nhiệt MLS", createdAt: d("2026-10-15") },
      { id: "t3", customerId: "c1", type: "earn", points: 120, title: "Mua hàng - Hoá đơn #A1198", invoiceId: "A1198", amount: 1200000, rate: 10000, createdAt: d("2026-10-10") },
      { id: "t4", customerId: "c1", type: "earn", points: 48, title: "Mua hàng - Hoá đơn #A1150", invoiceId: "A1150", amount: 489000, rate: 10000, createdAt: d("2026-09-28") },
      { id: "t5", customerId: "c2", type: "earn", points: 89, title: "Mua hàng - Hoá đơn #A1301", invoiceId: "A1301", amount: 899000, rate: 10000, createdAt: d("2026-10-05") },
      { id: "t6", customerId: "c2", type: "redeem", points: -700, title: "Đổi voucher - Bộ dưỡng da mini", createdAt: d("2026-09-21") },
      { id: "t7", customerId: "c3", type: "earn", points: 34, title: "Mua hàng - Hoá đơn #A1288", invoiceId: "A1288", amount: 345000, rate: 10000, createdAt: d("2026-09-30") },
      { id: "t8", customerId: "c4", type: "earn", points: 85, title: "Mua hàng - Hoá đơn #A1310", invoiceId: "A1310", amount: 850000, rate: 10000, createdAt: d("2026-10-08") },
      { id: "t9", customerId: "c4", type: "redeem", points: -300, title: "Đổi voucher - Ly giữ nhiệt MLS", createdAt: d("2026-10-09") },
      { id: "t10", customerId: "c4", type: "reversal", points: -85, title: "Trả hàng - Hoá đơn #A1310", invoiceId: "A1310", amount: 850000, rate: 10000, createdAt: d("2026-10-12") },
    ],
    offers: [
      // Voucher – quà tặng (đổi bằng điểm)
      { id: "o1", kind: "voucher", name: "Ly giữ nhiệt MLS", description: "Ly giữ nhiệt 500ml in logo MLS. Nhận tại quầy khi xuất trình QR.", emoji: "🥤", tiers: ["member", "silver", "gold", "vip"], cost: 300, giftProduct: "Ly giữ nhiệt MLS 500ml", startAt: rel(-20), endAt: rel(40), stock: 40, status: "active" },
      { id: "o2", kind: "voucher", name: "Bộ dưỡng da mini", description: "Set 4 sản phẩm dưỡng da size du lịch.", emoji: "🎁", tiers: ["silver", "gold", "vip"], cost: 700, giftProduct: "Set dưỡng da mini 4 món", startAt: rel(-10), endAt: rel(50), stock: 6, status: "active" },
      { id: "o3", kind: "voucher", name: "Serum Vitamin C 15%", description: "Chai 30ml — đổi điểm nhận nguyên chai.", emoji: "🍊", tiers: ["gold", "vip"], cost: 1200, giftProduct: "Serum Vitamin C 15% 30ml", startAt: rel(-5), endAt: rel(30), stock: 15, status: "active" },
      { id: "o4", kind: "voucher", name: "Máy rửa mặt sonic", description: "Phiên bản giới hạn dành riêng hạng Kim cương.", emoji: "🫧", tiers: ["vip"], cost: 2500, giftProduct: "Máy rửa mặt sonic MLS", startAt: rel(-5), endAt: rel(25), stock: 5, status: "active" },
      { id: "o5", kind: "voucher", name: "Túi tote canvas", description: "Túi vải canvas thân thiện môi trường.", emoji: "👜", tiers: ["member", "silver", "gold", "vip"], cost: 150, giftProduct: "Túi tote canvas MLS", startAt: rel(-30), endAt: rel(20), stock: 0, status: "active" },
      { id: "o6", kind: "voucher", name: "Kem dưỡng ẩm ban đêm", description: "Hũ 50ml — chỉ hạng Vàng trở lên.", emoji: "🌙", tiers: ["gold", "vip"], cost: 1800, giftProduct: "Kem dưỡng ẩm ban đêm 50ml", startAt: rel(-3), endAt: rel(45), stock: null, status: "active" },
      // Coupon – giảm giá (lưu miễn phí)
      { id: "o7", kind: "coupon", name: "Sinh nhật vui vẻ", description: "Quà sinh nhật từ MLS — dùng trong suốt tháng sinh của bạn.", emoji: "🎂", tiers: ["member", "silver", "gold", "vip"], discount: { type: "percent", value: 20 }, occasion: "birthday", stock: null, status: "active" },
      { id: "o8", kind: "coupon", name: "Ngày đôi 11.11", description: "Ưu đãi ngày đôi cho mọi thành viên.", emoji: "🛍️", tiers: ["member", "silver", "gold", "vip"], discount: { type: "amount", value: 50000 }, occasion: "other", startAt: rel(-2), endAt: rel(12), stock: 200, status: "active" },
      { id: "o9", kind: "coupon", name: "Tri ân Kim cương", description: "Đặc quyền riêng hạng Kim cương (VIP).", emoji: "💎", tiers: ["vip"], discount: { type: "percent", value: 15 }, occasion: "other", startAt: rel(-7), endAt: rel(23), stock: 3, status: "active" },
      { id: "o10", kind: "coupon", name: "Bạc & Vàng cuối tuần", description: "Giảm giá cuối tuần cho hạng Bạc và Vàng.", emoji: "🌿", tiers: ["silver", "gold"], discount: { type: "amount", value: 30000 }, occasion: "other", startAt: rel(-1), endAt: rel(6), stock: null, status: "active" },
      { id: "o11", kind: "coupon", name: "Chào thu", description: "Chương trình đã kết thúc — dùng để demo mã hết hạn.", emoji: "🍂", tiers: ["member", "silver", "gold", "vip"], discount: { type: "amount", value: 40000 }, occasion: "other", startAt: rel(-60), endAt: rel(-45), stock: null, status: "active" },
    ],
    customerOffers: [
      { id: "co1", customerId: "c1", offerId: "o1", kind: "voucher", name: "Ly giữ nhiệt MLS", description: "Ly giữ nhiệt 500ml in logo MLS. Nhận tại quầy khi xuất trình QR.", emoji: "🥤", code: "MLS-7KQ2X9PA", cost: 300, giftProduct: "Ly giữ nhiệt MLS 500ml", claimedAt: d("2026-10-15"), expiresAt: rel(40), status: "unused" },
      { id: "co2", customerId: "c1", offerId: "o10", kind: "coupon", name: "Bạc & Vàng cuối tuần", description: "Giảm giá cuối tuần cho hạng Bạc và Vàng.", emoji: "🌿", code: "MLS-CPN30KVY", cost: 0, discount: { type: "amount", value: 30000 }, claimedAt: rel(-1), expiresAt: endOfDayVN(new Date(rel(6))).toISOString(), status: "unused" },
      { id: "co3", customerId: "c1", offerId: "o11", kind: "coupon", name: "Chào thu", description: "Chương trình đã kết thúc — dùng để demo mã hết hạn.", emoji: "🍂", code: "MLS-HETHAN01", cost: 0, discount: { type: "amount", value: 40000 }, claimedAt: rel(-55), expiresAt: endOfDayVN(new Date(rel(-45))).toISOString(), status: "unused" },
    ],
    notifications: [
      { id: "n1", customerId: "c1", kind: "earn", title: "Tích điểm thành công", body: "Bạn vừa nhận +245 điểm từ hoá đơn #A1234.", createdAt: d("2026-10-18"), read: true },
    ],
    queue: [],
    invoices: [
      { id: "A1395", customerId: "c3", lines: [line("p8", 2), line("p3", 1)], subtotal: 1309000, discount: 0, paid: 1309000, createdAt: rel(-3), returns: [] },
      // Walk-in guest, no member code → returning it deducts nothing (UC-07 EF-03)
      { id: "A1391", lines: [line("p1", 1), line("p5", 1)], subtotal: 290000, discount: 0, paid: 290000, createdAt: rel(-2), returns: [] },
      { id: "A1388", customerId: "c1", lines: [line("p3", 1), line("p2", 1), line("p4", 2), line("p9", 1)], subtotal: 1051000, discount: 30000, paid: 1021000, createdAt: rel(-1), returns: [] },
      { id: "A1310", customerId: "c4", lines: [line("p1", 1, 1), line("p2", 1, 1), line("p5", 1, 1), line("p6", 1, 1)], subtotal: 850000, discount: 0, paid: 850000, createdAt: d("2026-10-08"),
        returns: [{ id: "r1", createdAt: d("2026-10-12"), lines: [{ productId: "p1", qty: 1, condition: "sealed" }, { productId: "p2", qty: 1, condition: "sealed" }, { productId: "p5", qty: 1, condition: "sealed" }, { productId: "p6", qty: 1, condition: "sealed" }], value: 850000, refund: 850000, pointStatus: "deducted", points: 85 }] },
      { id: "A1301", customerId: "c2", lines: [line("p3", 1), line("p8", 1)], subtotal: 899000, discount: 0, paid: 899000, createdAt: d("2026-10-05"), returns: [] },
      { id: "A1288", customerId: "c3", lines: [line("p2", 1)], subtotal: 345000, discount: 0, paid: 345000, createdAt: d("2026-09-30"), returns: [] },
      { id: "A1234", customerId: "c1", lines: [line("p2", 1), line("p3", 1), line("p4", 2), line("p6", 2), line("p7", 2), line("p8", 1)], subtotal: 2450000, discount: 0, paid: 2450000, createdAt: d("2026-10-18"), returns: [] },
      { id: "A1198", customerId: "c1", lines: [line("p1", 1), line("p6", 1), line("p8", 2)], subtotal: 1200000, discount: 0, paid: 1200000, createdAt: d("2026-10-10"), returns: [] },
      { id: "A1150", customerId: "c1", lines: [line("p3", 1)], subtotal: 489000, discount: 0, paid: 489000, createdAt: d("2026-09-28"), returns: [] },
    ],
    settings: {
      earnRate: 10000,
      tierThresholds: { silver: 200, gold: 600, vip: 2000 },
      pendingTierThresholds: null,
      configVersion: 1,
      loyaltyOffline: false,
      simulateOutOfStock: false,
      simulateOfferStopped: false,
      simulateSystemError: false,
      simulateRegisterError: false,
      simulateConfigError: false,
    },
    log: [],
  };
}
