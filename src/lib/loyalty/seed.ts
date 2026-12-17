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
  /** EAN-13 printed on the pack; the cashier scans it to add the product to the invoice */
  barcode: string;
  /** Opening stock at this branch; stock on hand = opening stock − net units sold (see `stockOnHand`) */
  stock: number;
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
  { id: "p1", name: "Sữa rửa mặt dịu nhẹ", price: 165000, emoji: "🧴", category: "Chăm Sóc Da Mặt", barcode: "8936012000016", stock: 40 },
  { id: "p2", name: "Kem chống nắng SPF50", price: 345000, emoji: "☀️", category: "Chăm Sóc Da Mặt", barcode: "8936012000023", stock: 40 },
  { id: "p3", name: "Serum Vitamin C 15%", price: 489000, emoji: "🍊", category: "Chăm Sóc Da Mặt", barcode: "8936012000030", stock: 40 },
  { id: "p4", name: "Son dưỡng môi", price: 89000, emoji: "💄", category: "Chăm Sóc Cá Nhân", barcode: "8936012000047", stock: 42 },
  { id: "p5", name: "Mặt nạ giấy (hộp 5)", price: 125000, emoji: "🎭", category: "Chăm Sóc Da Mặt", barcode: "8936012000054", stock: 40 },
  { id: "p6", name: "Nước tẩy trang 400ml", price: 215000, emoji: "💧", category: "Chăm Sóc Da Mặt", barcode: "8936012000061", stock: 40 },
  { id: "p7", name: "Vitamin tổng hợp", price: 299000, emoji: "💊", category: "Thực Phẩm Chức Năng", barcode: "8936012000078", stock: 40 },
  { id: "p8", name: "Kem dưỡng ẩm ban đêm", price: 410000, emoji: "🌙", category: "Chăm Sóc Da Mặt", barcode: "8936012000085", stock: 40 },
  { id: "p9", name: "Bông tẩy trang 120 miếng", price: 39000, emoji: "☁️", category: "Chăm Sóc Cá Nhân", clearance: true, barcode: "8936012000092", stock: 60 },
  { id: "p10", name: "Toner hoa hồng", price: 185000, emoji: "🌹", category: "Chăm Sóc Da Mặt", barcode: "8936012000108", stock: 3 },
  { id: "p11", name: "Gel rửa mặt trà xanh", price: 149000, emoji: "🍵", category: "Chăm Sóc Da Mặt", barcode: "8936012000115", stock: 27 },
  { id: "p12", name: "Dầu tẩy trang olive", price: 259000, emoji: "🫒", category: "Chăm Sóc Da Mặt", barcode: "8936012000122", stock: 0 },
  { id: "p13", name: "Tẩy tế bào chết AHA", price: 320000, emoji: "🧪", category: "Chăm Sóc Da Mặt", barcode: "8936012000139", stock: 15 },
  { id: "p14", name: "Xịt chống nắng body", price: 279000, emoji: "🌤️", category: "Chăm Sóc Cơ Thể", barcode: "8936012000146", stock: 36 },
  { id: "p15", name: "Sữa chống nắng trẻ em", price: 235000, emoji: "🏖️", category: "Chăm Sóc Cơ Thể", barcode: "8936012000153", stock: 8 },
  { id: "p16", name: "Kem chống nắng nâng tông", price: 365000, emoji: "🌞", category: "Chăm Sóc Da Mặt", barcode: "8936012000160", stock: 42 },
  { id: "p17", name: "Serum Niacinamide 10%", price: 399000, emoji: "✨", category: "Chăm Sóc Da Mặt", barcode: "8936012000177", stock: 5 },
  { id: "p18", name: "Kem mắt peptide", price: 455000, emoji: "👁️", category: "Chăm Sóc Da Mặt", barcode: "8936012000184", stock: 18 },
  { id: "p19", name: "Tinh chất rau má", price: 289000, emoji: "🌿", category: "Chăm Sóc Da Mặt", barcode: "8936012000191", stock: 30 },
  { id: "p20", name: "Mặt nạ ngủ nha đam", price: 199000, emoji: "🌵", category: "Chăm Sóc Da Mặt", barcode: "8936012000207", stock: 1 },
  { id: "p21", name: "Xịt khoáng 150ml", price: 159000, emoji: "💦", category: "Chăm Sóc Da Mặt", barcode: "8936012000214", stock: 60 },
  { id: "p22", name: "Dầu dưỡng da tầm xuân", price: 529000, emoji: "🌸", category: "Chăm Sóc Da Mặt", barcode: "8936012000221", stock: 3 },
  { id: "p23", name: "Phấn phủ kiềm dầu", price: 245000, emoji: "🪞", category: "Trang Điểm", barcode: "8936012000238", stock: 27 },
  { id: "p24", name: "Mascara dày mi", price: 219000, emoji: "👀", category: "Trang Điểm", barcode: "8936012000245", stock: 24 },
  { id: "p25", name: "Son kem lì", price: 189000, emoji: "💋", category: "Trang Điểm", barcode: "8936012000252", stock: 15 },
  { id: "p26", name: "Cushion che khuyết điểm", price: 425000, emoji: "🎨", category: "Trang Điểm", barcode: "8936012000269", stock: 36 },
  { id: "p27", name: "Chì kẻ mày", price: 99000, emoji: "✏️", category: "Trang Điểm", barcode: "8936012000276", stock: 0 },
  { id: "p28", name: "Dầu gội thảo dược", price: 175000, emoji: "🌾", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000283", stock: 42 },
  { id: "p29", name: "Dầu xả bưởi", price: 165000, emoji: "🍋", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000290", stock: 5 },
  { id: "p30", name: "Tinh dầu dưỡng tóc", price: 249000, emoji: "🫧", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000306", stock: 18 },
  { id: "p31", name: "Sữa tắm lavender", price: 145000, emoji: "💜", category: "Chăm Sóc Cơ Thể", barcode: "8936012000313", stock: 30 },
  { id: "p32", name: "Dưỡng thể shea", price: 229000, emoji: "🧈", category: "Chăm Sóc Cơ Thể", barcode: "8936012000320", stock: 12 },
  { id: "p33", name: "Kem dưỡng tay", price: 79000, emoji: "🤲", category: "Chăm Sóc Cơ Thể", barcode: "8936012000337", stock: 60 },
  { id: "p34", name: "Collagen dạng nước", price: 650000, emoji: "🥤", category: "Thực Phẩm Chức Năng", barcode: "8936012000344", stock: 3 },
  { id: "p35", name: "Viên uống Omega-3", price: 389000, emoji: "🐟", category: "Thực Phẩm Chức Năng", barcode: "8936012000351", stock: 27 },
  { id: "p36", name: "Vitamin E 400IU", price: 210000, emoji: "🌻", category: "Thực Phẩm Chức Năng", barcode: "8936012000368", stock: 24 },
  { id: "p37", name: "Kẽm & Vitamin C", price: 159000, emoji: "🍏", category: "Thực Phẩm Chức Năng", barcode: "8936012000375", stock: 15 },
  { id: "p38", name: "Nước hoa hồng mini", price: 59000, emoji: "🎀", category: "Chăm Sóc Da Mặt", clearance: true, barcode: "8936012000382", stock: 36 },
  { id: "p39", name: "Băng đô rửa mặt", price: 29000, emoji: "🎗️", category: "Chăm Sóc Cá Nhân", clearance: true, barcode: "8936012000399", stock: 8 },
  { id: "p40", name: "Kem dưỡng phục hồi da", price: 375000, emoji: "🧴", category: "Chăm Sóc Da Mặt", barcode: "8936012000405", stock: 42 },
  { id: "p41", name: "Serum B5 phục hồi", price: 329000, emoji: "🩹", category: "Chăm Sóc Da Mặt", barcode: "8936012000412", stock: 5 },
  { id: "p42", name: "Mặt nạ đất sét", price: 189000, emoji: "🪷", category: "Chăm Sóc Da Mặt", barcode: "8936012000429", stock: 18 },
  { id: "p43", name: "Sữa rửa mặt amino acid", price: 199000, emoji: "🫧", category: "Chăm Sóc Da Mặt", barcode: "8936012000436", stock: 30 },
  { id: "p44", name: "Tẩy trang dạng sáp", price: 265000, emoji: "🍦", category: "Chăm Sóc Da Mặt", barcode: "8936012000443", stock: 12 },
  { id: "p45", name: "Kem chống nắng thuần vật lý", price: 315000, emoji: "🛡️", category: "Chăm Sóc Da Mặt", barcode: "8936012000450", stock: 60 },
  { id: "p46", name: "Kem lót kiềm dầu", price: 225000, emoji: "🫙", category: "Trang Điểm", barcode: "8936012000467", stock: 3 },
  { id: "p47", name: "Kem nền satin", price: 395000, emoji: "🎨", category: "Trang Điểm", barcode: "8936012000474", stock: 27 },
  { id: "p48", name: "Kem che khuyết điểm", price: 185000, emoji: "🖌️", category: "Trang Điểm", barcode: "8936012000481", stock: 0 },
  { id: "p49", name: "Phấn nước dưỡng ẩm", price: 455000, emoji: "🪞", category: "Trang Điểm", barcode: "8936012000498", stock: 15 },
  { id: "p50", name: "Phấn má hồng kem", price: 175000, emoji: "🌺", category: "Trang Điểm", barcode: "8936012000504", stock: 36 },
  { id: "p51", name: "Bảng phấn mắt 9 ô", price: 329000, emoji: "🎨", category: "Trang Điểm", barcode: "8936012000511", stock: 8 },
  { id: "p52", name: "Kẻ mắt nước", price: 129000, emoji: "🖊️", category: "Trang Điểm", barcode: "8936012000528", stock: 42 },
  { id: "p53", name: "Tẩy trang mắt môi", price: 159000, emoji: "💧", category: "Trang Điểm", barcode: "8936012000535", stock: 5 },
  { id: "p54", name: "Son satin", price: 219000, emoji: "💄", category: "Trang Điểm", barcode: "8936012000542", stock: 18 },
  { id: "p55", name: "Son tint bóng", price: 179000, emoji: "💋", category: "Trang Điểm", barcode: "8936012000559", stock: 30 },
  { id: "p56", name: "Phấn highlight", price: 235000, emoji: "✨", category: "Trang Điểm", barcode: "8936012000566", stock: 12 },
  { id: "p57", name: "Phấn tạo khối", price: 255000, emoji: "🌗", category: "Trang Điểm", barcode: "8936012000573", stock: 60 },
  { id: "p58", name: "Xịt cố định trang điểm", price: 265000, emoji: "💦", category: "Trang Điểm", barcode: "8936012000580", stock: 2 },
  { id: "p59", name: "Mascara chống trôi", price: 239000, emoji: "👁️", category: "Trang Điểm", barcode: "8936012000597", stock: 27 },
  { id: "p60", name: "Gel kẻ mày", price: 149000, emoji: "✏️", category: "Trang Điểm", barcode: "8936012000603", stock: 24 },
  { id: "p61", name: "Phấn phủ dạng bột", price: 289000, emoji: "☁️", category: "Trang Điểm", barcode: "8936012000610", stock: 15 },
  { id: "p62", name: "Kem BB đa năng", price: 285000, emoji: "🧴", category: "Trang Điểm", barcode: "8936012000627", stock: 36 },
  { id: "p63", name: "Bộ cọ trang điểm 5 cây", price: 349000, emoji: "🖌️", category: "Trang Điểm", barcode: "8936012000634", stock: 0 },
  { id: "p64", name: "Tinh chất dưỡng mi", price: 199000, emoji: "👀", category: "Trang Điểm", barcode: "8936012000641", stock: 42 },
  { id: "p65", name: "Dầu gội không sulfate", price: 219000, emoji: "🧴", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000658", stock: 5 },
  { id: "p66", name: "Dầu gội trị gàu", price: 189000, emoji: "🌿", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000665", stock: 18 },
  { id: "p67", name: "Dầu gội cho tóc nhuộm", price: 235000, emoji: "🎨", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000672", stock: 30 },
  { id: "p68", name: "Dầu xả phục hồi", price: 199000, emoji: "🫧", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000689", stock: 12 },
  { id: "p69", name: "Kem ủ tóc keratin", price: 279000, emoji: "🥣", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000696", stock: 60 },
  { id: "p70", name: "Mặt nạ tóc argan", price: 259000, emoji: "🌰", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000702", stock: 3 },
  { id: "p71", name: "Tinh dầu argan", price: 289000, emoji: "🫒", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000719", stock: 27 },
  { id: "p72", name: "Serum dưỡng tóc collagen", price: 269000, emoji: "✨", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000726", stock: 24 },
  { id: "p73", name: "Xịt dưỡng tóc chống nắng", price: 215000, emoji: "☀️", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000733", stock: 15 },
  { id: "p74", name: "Xịt chăm sóc da đầu", price: 245000, emoji: "💦", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000740", stock: 36 },
  { id: "p75", name: "Tẩy tế bào chết da đầu", price: 229000, emoji: "🧂", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000757", stock: 8 },
  { id: "p76", name: "Dầu gội khô", price: 165000, emoji: "☁️", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000764", stock: 42 },
  { id: "p77", name: "Sữa dưỡng tóc không xả", price: 189000, emoji: "🥛", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000771", stock: 0 },
  { id: "p78", name: "Gel tạo kiểu tóc", price: 129000, emoji: "💧", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000788", stock: 18 },
  { id: "p79", name: "Sáp vuốt tóc matte", price: 159000, emoji: "🪮", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000795", stock: 30 },
  { id: "p80", name: "Keo xịt giữ nếp", price: 149000, emoji: "🌬️", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000801", stock: 12 },
  { id: "p81", name: "Mousse tạo độ phồng", price: 179000, emoji: "🫧", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000818", stock: 60 },
  { id: "p82", name: "Dầu dưỡng da đầu bưởi", price: 219000, emoji: "🍋", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000825", stock: 3 },
  { id: "p83", name: "Lược gỗ răng thưa", price: 89000, emoji: "🪵", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000832", stock: 27 },
  { id: "p84", name: "Mũ trùm ủ tóc", price: 59000, emoji: "🎀", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000849", stock: 24 },
  { id: "p85", name: "Bộ kẹp tóc salon", price: 69000, emoji: "📎", category: "Chăm Sóc Tóc Và Da Đầu", barcode: "8936012000856", stock: 15 },
  { id: "p86", name: "Sữa tắm hoa hồng", price: 169000, emoji: "🌹", category: "Chăm Sóc Cơ Thể", barcode: "8936012000863", stock: 36 },
  { id: "p87", name: "Sữa tắm không mùi", price: 159000, emoji: "🫧", category: "Chăm Sóc Cơ Thể", barcode: "8936012000870", stock: 8 },
  { id: "p88", name: "Sữa tắm trà xanh", price: 155000, emoji: "🍵", category: "Chăm Sóc Cơ Thể", barcode: "8936012000887", stock: 42 },
  { id: "p89", name: "Dưỡng thể vitamin E", price: 219000, emoji: "🌻", category: "Chăm Sóc Cơ Thể", barcode: "8936012000894", stock: 5 },
  { id: "p90", name: "Dưỡng thể trắng da", price: 249000, emoji: "🥛", category: "Chăm Sóc Cơ Thể", barcode: "8936012000900", stock: 18 },
  { id: "p91", name: "Dưỡng thể cấp ẩm 72h", price: 239000, emoji: "💧", category: "Chăm Sóc Cơ Thể", barcode: "8936012000917", stock: 30 },
  { id: "p92", name: "Kem dưỡng gót chân", price: 99000, emoji: "🦶", category: "Chăm Sóc Cơ Thể", barcode: "8936012000924", stock: 12 },
  { id: "p93", name: "Kem chống nắng toàn thân", price: 289000, emoji: "🌞", category: "Chăm Sóc Cơ Thể", barcode: "8936012000931", stock: 60 },
  { id: "p94", name: "Xịt chống nắng không nhờn", price: 299000, emoji: "🌤️", category: "Chăm Sóc Cơ Thể", barcode: "8936012000948", stock: 3 },
  { id: "p95", name: "Tẩy tế bào chết cơ thể", price: 189000, emoji: "🧂", category: "Chăm Sóc Cơ Thể", barcode: "8936012000955", stock: 0 },
  { id: "p96", name: "Muối tắm thư giãn", price: 139000, emoji: "🛁", category: "Chăm Sóc Cơ Thể", barcode: "8936012000962", stock: 24 },
  { id: "p97", name: "Dầu massage lavender", price: 259000, emoji: "💜", category: "Chăm Sóc Cơ Thể", barcode: "8936012000979", stock: 15 },
  { id: "p98", name: "Dầu massage gừng ấm", price: 229000, emoji: "🔥", category: "Chăm Sóc Cơ Thể", barcode: "8936012000986", stock: 36 },
  { id: "p99", name: "Lăn khử mùi khoáng", price: 119000, emoji: "🪨", category: "Chăm Sóc Cơ Thể", barcode: "8936012000993", stock: 8 },
  { id: "p100", name: "Xịt khử mùi dịu nhẹ", price: 135000, emoji: "🌬️", category: "Chăm Sóc Cơ Thể", barcode: "8936012001006", stock: 42 },
  { id: "p101", name: "Kem tẩy lông dịu nhẹ", price: 169000, emoji: "🪒", category: "Chăm Sóc Cơ Thể", barcode: "8936012001013", stock: 1 },
  { id: "p102", name: "Sữa dưỡng tay hoa nhài", price: 95000, emoji: "🌸", category: "Chăm Sóc Cơ Thể", barcode: "8936012001020", stock: 18 },
  { id: "p103", name: "Mặt nạ dưỡng tay", price: 69000, emoji: "🧤", category: "Chăm Sóc Cơ Thể", barcode: "8936012001037", stock: 30 },
  { id: "p104", name: "Mặt nạ dưỡng chân", price: 69000, emoji: "🧦", category: "Chăm Sóc Cơ Thể", barcode: "8936012001044", stock: 12 },
  { id: "p105", name: "Nước súc miệng không cồn", price: 109000, emoji: "🦷", category: "Chăm Sóc Cá Nhân", barcode: "8936012001051", stock: 60 },
  { id: "p106", name: "Kem đánh răng thảo dược", price: 69000, emoji: "🌿", category: "Chăm Sóc Cá Nhân", barcode: "8936012001068", stock: 3 },
  { id: "p107", name: "Bàn chải lông mềm", price: 49000, emoji: "🪥", category: "Chăm Sóc Cá Nhân", barcode: "8936012001075", stock: 27 },
  { id: "p108", name: "Chỉ nha khoa 50m", price: 45000, emoji: "🧵", category: "Chăm Sóc Cá Nhân", barcode: "8936012001082", stock: 24 },
  { id: "p109", name: "Nước rửa tay dịu nhẹ", price: 79000, emoji: "🧼", category: "Chăm Sóc Cá Nhân", barcode: "8936012001099", stock: 15 },
  { id: "p110", name: "Gel rửa tay khô", price: 55000, emoji: "🧴", category: "Chăm Sóc Cá Nhân", barcode: "8936012001105", stock: 0 },
  { id: "p111", name: "Xà phòng thiên nhiên", price: 65000, emoji: "🧼", category: "Chăm Sóc Cá Nhân", barcode: "8936012001112", stock: 8 },
  { id: "p112", name: "Dung dịch vệ sinh phụ nữ", price: 135000, emoji: "🌸", category: "Chăm Sóc Cá Nhân", barcode: "8936012001129", stock: 42 },
  { id: "p113", name: "Băng vệ sinh hữu cơ", price: 59000, emoji: "☁️", category: "Chăm Sóc Cá Nhân", barcode: "8936012001136", stock: 5 },
  { id: "p114", name: "Quần lót một lần cotton", price: 89000, emoji: "🩲", category: "Chăm Sóc Cá Nhân", barcode: "8936012001143", stock: 18 },
  { id: "p115", name: "Khăn giấy ướt không mùi", price: 39000, emoji: "🧻", category: "Chăm Sóc Cá Nhân", barcode: "8936012001150", stock: 30 },
  { id: "p116", name: "Khăn giấy ướt trà xanh", price: 45000, emoji: "🍃", category: "Chăm Sóc Cá Nhân", barcode: "8936012001167", stock: 12 },
  { id: "p117", name: "Bông tai gòn 200g", price: 49000, emoji: "☁️", category: "Chăm Sóc Cá Nhân", barcode: "8936012001174", stock: 60 },
  { id: "p118", name: "Tăm bông 200 que", price: 25000, emoji: "🪄", category: "Chăm Sóc Cá Nhân", barcode: "8936012001181", stock: 3 },
  { id: "p119", name: "Băng cá nhân chống nước", price: 35000, emoji: "🩹", category: "Chăm Sóc Cá Nhân", barcode: "8936012001198", stock: 27 },
  { id: "p120", name: "Gel giảm đau cơ", price: 89000, emoji: "🌿", category: "Chăm Sóc Cá Nhân", barcode: "8936012001204", stock: 24 },
  { id: "p121", name: "Dầu gió thảo dược", price: 59000, emoji: "🍃", category: "Chăm Sóc Cá Nhân", barcode: "8936012001211", stock: 15 },
  { id: "p122", name: "Miếng dán giữ ấm", price: 45000, emoji: "♨️", category: "Chăm Sóc Cá Nhân", barcode: "8936012001228", stock: 36 },
  { id: "p123", name: "Cao dán thảo dược", price: 65000, emoji: "🩹", category: "Chăm Sóc Cá Nhân", barcode: "8936012001235", stock: 8 },
  { id: "p124", name: "Nhiệt kế điện tử", price: 149000, emoji: "🌡️", category: "Chăm Sóc Cá Nhân", barcode: "8936012001242", stock: 42 },
  { id: "p125", name: "Hộp đựng thuốc 7 ngày", price: 39000, emoji: "💊", category: "Chăm Sóc Cá Nhân", barcode: "8936012001259", stock: 5 },
  { id: "p126", name: "Vitamin D3 K2", price: 265000, emoji: "☀️", category: "Thực Phẩm Chức Năng", barcode: "8936012001266", stock: 18 },
  { id: "p127", name: "Canxi từ tảo", price: 289000, emoji: "🦴", category: "Thực Phẩm Chức Năng", barcode: "8936012001273", stock: 30 },
  { id: "p128", name: "Magie glycinate", price: 279000, emoji: "🌙", category: "Thực Phẩm Chức Năng", barcode: "8936012001280", stock: 12 },
  { id: "p129", name: "Sắt hữu cơ", price: 239000, emoji: "🍎", category: "Thực Phẩm Chức Năng", barcode: "8936012001297", stock: 60 },
  { id: "p130", name: "Vitamin B complex", price: 219000, emoji: "⚡", category: "Thực Phẩm Chức Năng", barcode: "8936012001303", stock: 3 },
  { id: "p131", name: "Probiotics 10 chủng", price: 359000, emoji: "🦠", category: "Thực Phẩm Chức Năng", barcode: "8936012001310", stock: 0 },
  { id: "p132", name: "Men tiêu hóa", price: 185000, emoji: "🌿", category: "Thực Phẩm Chức Năng", barcode: "8936012001327", stock: 24 },
  { id: "p133", name: "Chất xơ hòa tan", price: 229000, emoji: "🌾", category: "Thực Phẩm Chức Năng", barcode: "8936012001334", stock: 15 },
  { id: "p134", name: "Nước yến chưng đường phèn", price: 39000, emoji: "🥣", category: "Thực Phẩm Chức Năng", barcode: "8936012001341", stock: 36 },
  { id: "p135", name: "Yến sào chưng sẵn hộp 6", price: 329000, emoji: "🥣", category: "Thực Phẩm Chức Năng", barcode: "8936012001358", stock: 8 },
  { id: "p136", name: "Trà thảo mộc ngủ ngon", price: 125000, emoji: "🍵", category: "Thực Phẩm Chức Năng", barcode: "8936012001365", stock: 42 },
  { id: "p137", name: "Trà gừng mật ong", price: 99000, emoji: "🫚", category: "Thực Phẩm Chức Năng", barcode: "8936012001372", stock: 5 },
  { id: "p138", name: "Mật ong rừng 500ml", price: 289000, emoji: "🍯", category: "Thực Phẩm Chức Năng", barcode: "8936012001389", stock: 18 },
  { id: "p139", name: "Tinh dầu hoa anh thảo", price: 299000, emoji: "🌼", category: "Thực Phẩm Chức Năng", barcode: "8936012001396", stock: 30 },
  { id: "p140", name: "Dầu cá Omega-3 không tanh", price: 429000, emoji: "🐟", category: "Thực Phẩm Chức Năng", barcode: "8936012001402", stock: 12 },
  { id: "p141", name: "CoQ10 100mg", price: 465000, emoji: "❤️", category: "Thực Phẩm Chức Năng", barcode: "8936012001419", stock: 60 },
  { id: "p142", name: "Lutein bảo vệ mắt", price: 325000, emoji: "👁️", category: "Thực Phẩm Chức Năng", barcode: "8936012001426", stock: 3 },
  { id: "p143", name: "Glucosamine hỗ trợ khớp", price: 399000, emoji: "🦵", category: "Thực Phẩm Chức Năng", barcode: "8936012001433", stock: 27 },
  { id: "p144", name: "Whey protein hương vani", price: 589000, emoji: "🥤", category: "Thực Phẩm Chức Năng", barcode: "8936012001440", stock: 24 },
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

  /** Members who joined close to the cycle end skip their first close, as a real registration would */
  const joined = (c: Customer): Customer =>
    cyc.end.getTime() - Date.parse(c.joinedAt) < 60 * DAY ? { ...c, skipCloseCycleId: cyc.id } : c;

  const offer = (o: Omit<Offer, "status" | "version">): Offer => ({ ...o, status: "active", version: 1 });

  let s: LoyaltyState = {
    activeCustomerId: "c1",
    customers: [
      customer({ id: "c1", memberCode: "MLS000123", phone: "0901234567", name: "Nguyễn Thảo Vy", birthday: `1996-${vnMonth}-12`, retainedTier: "gold", joinedAt: "2025-11-02T03:00:00.000Z" }),
      { ...customer({ id: "c2", memberCode: "MLS000087", phone: "0912345678", name: "Trần Minh Khoa", birthday: "1990-03-08", retainedTier: "vip", joinedAt: "2024-06-15T03:00:00.000Z" }), balance: 15000 },
      namProtected ? { ...nam, skipCloseCycleId: cyc.id } : nam,
      customer({ id: "c4", memberCode: "MLS000256", phone: "0938765432", name: "Phạm Thu Hà", birthday: "1999-07-21", retainedTier: "silver", joinedAt: "2026-02-14T03:00:00.000Z" }),
      customer({ id: "c5", memberCode: "MLS000045", phone: "0903456789", name: "Đặng Ngọc Ánh", birthday: "1988-11-03", retainedTier: "vip", joinedAt: "2024-03-22T03:00:00.000Z" }),
      customer({ id: "c6", memberCode: "MLS000178", phone: "0977112233", name: "Võ Quang Huy", birthday: "1993-05-17", retainedTier: "gold", joinedAt: "2025-01-09T03:00:00.000Z" }),
      customer({ id: "c7", memberCode: "MLS000201", phone: "0868334455", name: "Bùi Khánh Linh", birthday: "1997-09-26", retainedTier: "gold", joinedAt: "2025-04-18T03:00:00.000Z" }),
      customer({ id: "c8", memberCode: "MLS000289", phone: "0345667788", name: "Hoàng Gia Bảo", retainedTier: "silver", joinedAt: "2025-09-05T03:00:00.000Z" }),
      customer({ id: "c9", memberCode: "MLS000310", phone: "0796889900", name: "Đỗ Mai Phương", birthday: "2001-01-30", retainedTier: "silver", joinedAt: "2025-12-11T03:00:00.000Z" }),
      customer({ id: "c10", memberCode: "MLS000327", phone: "0559223344", name: "Ngô Thanh Tùng", birthday: "1995-06-08", retainedTier: "silver", joinedAt: "2026-03-27T03:00:00.000Z" }),
      joined(customer({ id: "c11", memberCode: "MLS000355", phone: "0329445566", name: "Lý Bảo Trân", birthday: "2000-12-19", retainedTier: "member", joinedAt: iso(-70) })),
      joined(customer({ id: "c12", memberCode: "MLS000361", phone: "0886778899", name: "Trương Đức Anh", retainedTier: "member", joinedAt: iso(-50) })),
      joined(customer({ id: "c13", memberCode: "MLS000372", phone: "0707990011", name: "Phan Yến Nhi", birthday: "1998-04-02", retainedTier: "member", joinedAt: iso(-30) })),
      joined(customer({ id: "c14", memberCode: "MLS000380", phone: "0981223355", name: "Dương Quốc Khánh", retainedTier: "member", joinedAt: iso(-6) })),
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

  // Ten more members across the ranks, so the Admin lists, rank report and Top spenders have something to compare
  const more: [string, number, [string, number][]][] = [
    ["c5", 150, [["p23", 1], ["p33", 2]]],
    ["c5", 120, [["p3", 1], ["p50", 1], ["p70", 2]]],
    ["c5", 90, [["p102", 1], ["p15", 2]]],
    ["c5", 60, [["p2", 1], ["p6", 1]]],
    ["c5", 33, [["p120", 2], ["p40", 1]]],
    ["c5", 9, [["p3", 1], ["p85", 1]]],
    ["c6", 140, [["p5", 1], ["p60", 1]]],
    ["c6", 100, [["p22", 2]]],
    ["c6", 70, [["p1", 1], ["p9", 2], ["p35", 1]]],
    ["c6", 40, [["p130", 1]]],
    ["c6", 14, [["p7", 1], ["p45", 1]]],
    ["c7", 130, [["p14", 1], ["p28", 1]]],
    ["c7", 80, [["p66", 2], ["p3", 1]]],
    ["c7", 35, [["p100", 1], ["p112", 1]]],
    ["c7", 6, [["p8", 3]]],
    ["c8", 110, [["p19", 1]]],
    ["c8", 75, [["p52", 1], ["p73", 1]]],
    ["c8", 22, [["p4", 1], ["p90", 2]]],
    ["c8", 4, [["p125", 1]]],
    ["c9", 95, [["p30", 2]]],
    ["c9", 48, [["p141", 1], ["p6", 1]]],
    ["c9", 11, [["p81", 1]]],
    ["c10", 85, [["p36", 1], ["p58", 1]]],
    ["c10", 30, [["p105", 1]]],
    ["c11", 55, [["p24", 1], ["p9", 1]]],
    ["c11", 16, [["p68", 1]]],
    ["c12", 42, [["p43", 1]]],
    ["c12", 7, [["p116", 2], ["p2", 1]]],
    ["c13", 24, [["p88", 1]]],
    ["c14", 5, [["p135", 1], ["p1", 1]]],
  ];
  for (const [customerId, daysAgo, lines] of [...more].sort((a, b) => b[1] - a[1])) {
    buy(`A${1392 - 2 * daysAgo}`, customerId, lines, inCycle(daysAgo));
  }
  // Quang Huy sent one item back three days after buying it
  const huyBack = acceptReturn(s, { invoiceId: "A1252", lines: [{ productId: "p1", qty: 1, condition: "sealed" }] }, inCycle(67));
  s = huyBack.state;
  if (huyBack.ok) s = applyReturnPoints(s, { invoiceId: "A1252", returnId: huyBack.ret.id }, inCycle(67)).state;

  // Walk-in guest, no member code → returning it deducts nothing
  buy("A1391", undefined, [["p1", 1], ["p5", 1]], rel(-2));

  // Walk-in sales earlier today (Vietnam time) so the POS daily summary opens with figures
  const dayStart = Math.floor((now.getTime() + 7 * 3600000) / DAY) * DAY - 7 * 3600000;
  const today = (fraction: number) => new Date(dayStart + Math.floor((now.getTime() - dayStart) * fraction));
  buy("A1396", undefined, [["p10", 1], ["p21", 2]], today(0.3));
  buy("A1397", undefined, [["p44", 1], ["p7", 1], ["p90", 3]], today(0.6));
  buy("A1398", undefined, [["p17", 1]], today(0.85));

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
