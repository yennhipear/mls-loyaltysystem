import type { LoyaltyState } from "./types";

export interface Product {
  id: string;
  name: string;
  price: number;
  emoji: string;
  category: string;
}

/** Cosmetics & health retail catalogue (assumption A8). */
export const PRODUCTS: Product[] = [
  { id: "p1", name: "Sữa rửa mặt dịu nhẹ", price: 165000, emoji: "🧴", category: "Làm sạch" },
  { id: "p2", name: "Kem chống nắng SPF50", price: 345000, emoji: "☀️", category: "Chống nắng" },
  { id: "p3", name: "Serum Vitamin C 15%", price: 489000, emoji: "🍊", category: "Dưỡng da" },
  { id: "p4", name: "Son dưỡng môi", price: 89000, emoji: "💄", category: "Trang điểm" },
  { id: "p5", name: "Mặt nạ giấy (hộp 5)", price: 125000, emoji: "🎭", category: "Dưỡng da" },
  { id: "p6", name: "Nước tẩy trang 400ml", price: 215000, emoji: "💧", category: "Làm sạch" },
  { id: "p7", name: "Vitamin tổng hợp", price: 299000, emoji: "💊", category: "Sức khoẻ" },
  { id: "p8", name: "Kem dưỡng ẩm ban đêm", price: 410000, emoji: "🌙", category: "Dưỡng da" },
];

const d = (s: string) => new Date(`${s}T10:00:00+07:00`).toISOString();

export function createSeedState(): LoyaltyState {
  return {
    activeCustomerId: "c1",
    customers: [
      {
        id: "c1",
        memberCode: "MLS000123",
        phone: "0901234567",
        name: "Nguyễn Thảo Vy",
        tier: "gold",
        balance: 2450,
        earned12m: 2450,
        joinedAt: d("2025-11-02"),
      },
      {
        id: "c2",
        memberCode: "MLS000087",
        phone: "0912345678",
        name: "Trần Minh Khoa",
        tier: "vip",
        balance: 5200,
        earned12m: 6100,
        joinedAt: d("2024-06-15"),
      },
      {
        id: "c3",
        memberCode: "MLS000342",
        phone: "0987654321",
        name: "Lê Hoàng Nam",
        tier: "member",
        balance: 320,
        earned12m: 320,
        joinedAt: d("2026-08-20"),
      },
    ],
    transactions: [
      { id: "t1", customerId: "c1", type: "earn", points: 245, title: "Mua hàng - Hoá đơn #A1234", invoiceId: "A1234", amount: 2450000, rate: 10000, multiplier: 1, createdAt: d("2026-09-18") },
      { id: "t2", customerId: "c1", type: "redeem", points: -500, title: "Đổi voucher - Giảm 50.000đ", createdAt: d("2026-09-15") },
      { id: "t3", customerId: "c1", type: "earn", points: 120, title: "Mua hàng - Hoá đơn #A1198", invoiceId: "A1198", amount: 1200000, rate: 10000, multiplier: 1, createdAt: d("2026-09-10") },
      { id: "t4", customerId: "c1", type: "bonus", points: 300, title: "Thưởng sinh nhật VIP", createdAt: d("2026-09-02") },
      { id: "t5", customerId: "c1", type: "redeem", points: -1200, title: "Đổi voucher - Tai nghe quà tặng", createdAt: d("2026-08-28") },
      { id: "t6", customerId: "c2", type: "earn", points: 96, title: "Mua hàng - Hoá đơn #A1301", invoiceId: "A1301", amount: 480000, rate: 10000, multiplier: 2, createdAt: d("2026-10-05") },
      { id: "t7", customerId: "c2", type: "redeem", points: -900, title: "Đổi voucher - Giảm 100.000đ", createdAt: d("2026-09-21") },
      { id: "t8", customerId: "c3", type: "earn", points: 32, title: "Mua hàng - Hoá đơn #A1288", invoiceId: "A1288", amount: 325000, rate: 10000, multiplier: 1, createdAt: d("2026-09-30") },
    ],
    vouchers: [
      { id: "v1", name: "Giảm 50.000đ", description: "Áp dụng cho hoá đơn từ 300.000đ tại mọi chi nhánh.", category: "discount", cost: 500, stock: 120, vipOnly: false, validDays: 30, emoji: "🎟️" },
      { id: "v2", name: "Giảm 100.000đ", description: "Áp dụng cho hoá đơn từ 500.000đ.", category: "discount", cost: 900, stock: 80, vipOnly: false, validDays: 30, emoji: "🎫" },
      { id: "v3", name: "Tai nghe quà tặng", description: "Tai nghe bluetooth phiên bản MLS. Nhận tại quầy.", category: "gift", cost: 1200, stock: 6, vipOnly: false, validDays: 30, emoji: "🎧" },
      { id: "v4", name: "Ly giữ nhiệt", description: "Ly giữ nhiệt 500ml in logo MLS.", category: "gift", cost: 800, stock: 40, vipOnly: false, validDays: 30, emoji: "🥤" },
      { id: "v5", name: "Nhân đôi điểm 7 ngày", description: "Mọi hoá đơn trong 7 ngày được nhân đôi điểm.", category: "discount", cost: 1500, stock: 20, vipOnly: true, validDays: 30, emoji: "✨" },
      { id: "v6", name: "Voucher 200.000đ", description: "Áp dụng cho hoá đơn từ 800.000đ.", category: "discount", cost: 1800, stock: 30, vipOnly: false, validDays: 30, emoji: "💳" },
      { id: "v7", name: "Bộ dưỡng da mini", description: "Set 4 sản phẩm dưỡng da size du lịch.", category: "gift", cost: 600, stock: 0, vipOnly: false, validDays: 30, emoji: "🎁" },
      { id: "v8", name: "Máy rửa mặt sonic", description: "Phiên bản giới hạn — ưu tiên khách VIP.", category: "gift", cost: 3500, stock: 5, vipOnly: true, validDays: 30, emoji: "🫧" },
      { id: "v9", name: "Voucher 500.000đ", description: "Áp dụng cho hoá đơn từ 1.500.000đ.", category: "discount", cost: 4500, stock: 15, vipOnly: false, validDays: 30, emoji: "💎" },
    ],
    customerVouchers: [
      { id: "cv1", customerId: "c1", voucherId: "v1", name: "Giảm 50.000đ", code: "MLS-7KQ2X9PA", cost: 500, redeemedAt: d("2026-09-15"), expiresAt: d("2026-10-15") },
    ],
    notifications: [
      { id: "n1", customerId: "c1", kind: "earn", title: "Tích điểm thành công", body: "Bạn vừa nhận +245 điểm từ hoá đơn #A1234.", createdAt: d("2026-09-18"), read: true },
    ],
    queue: [],
    settings: {
      earnRate: 10000,
      vipPromoActive: true,
      vipPromoName: "Tháng tri ân VIP — x2 điểm",
      loyaltyOffline: false,
      simulateOutOfStock: false,
      simulateSystemError: false,
    },
    log: [],
  };
}
