# Roadmap — BRD v2.0 (UC-01, UC-02, UC-03)

- [x] Engine, types, seed, store for new BRD
- [x] Tests updated to new rules
- [x] POS: earn without VIP x2, name lookup (AF-02), register with birthday/validation/dup/system error, staff birthday edit (BR-26)
- [x] App: self sign-up with OTP (UC-03 AF-02), sign out
- [x] App: "Ưu đãi" with voucher/coupon, filters, tier lock, Đổi/Lưu, all EF states
- [x] App: "Ưu đãi của tôi", home, points history
- [x] Admin + demo controls + overview page updated
- [x] Verify end-to-end in browser
- [x] Điểm tích trên tạm tính (trước coupon) — quyết định của user
- [x] Đợt 3 — UC-08: Admin chỉnh tỷ lệ quy đổi + ngưỡng hạng, kiểm tra hợp lệ, xem trước lên/xuống hạng, chờ kỳ xét hạng, phát hiện 2 Admin sửa cùng lúc, lỗi hệ thống, lịch sử thay đổi
- [x] Đợt 2 — UC-07: POS trả hàng (7 ngày, seal, lỗi/giao sai, xả kho), trừ điểm theo tỷ lệ, số dư âm, giữ hạng, hàng đợi khi mất kết nối, khách lẻ
- [x] Đợt 4 — UC-05 & UC-09: Admin tạo/sửa/dừng/xoá coupon & voucher
- [x] Đợt 5 — UC-04 lọc lịch sử theo loại, chi tiết giao dịch, màn hình trống cho khách mới; UC-06 cài đặt thông báo
- [x] PO: không dùng chung coupon + voucher/hoá đơn; điểm trả hàng làm tròn xuống; kỳ xét hạng mỗi quý
- [x] Đợt 1 — UC-10: POS quét QR voucher/coupon, tối đa 1 coupon/hoá đơn, đánh dấu Đã dùng, từ chối mã hết hạn/đã dùng/sai, lỗi kết nối

PO decisions recorded (Nov 2026): kỳ xét hạng mỗi quý; không dùng chung coupon + voucher.

## Giao diện theo phản hồi mới
- [x] Trang chủ chọn vai trò, bỏ tổng quan demo kết hợp
- [x] Admin: tab Điểm & hạng / Kho ưu đãi (Voucher, Coupon) / Thành viên / Nhật ký
- [x] POS giao diện sáng và căn đều nút Sửa/Xoá tại Admin
- [x] Kiểm tra các trang và thao tác trên màn hình

## Cập nhật theo ảnh quản trị và header
- [x] Kho ưu đãi: tìm kiếm, lọc, trạng thái rõ ràng và thao tác căn đều
- [x] Giao dịch điểm: bảng toàn bộ thành viên, tìm kiếm và lọc loại
- [x] Thành viên: cột SĐT riêng; theo dõi ngày hết hạn điểm (chỉ đọc)
- [x] Header giống bố cục tham khảo, trang chủ chọn vai trò gọn hơn
- [x] Kiểm tra các thao tác và màn hình nhỏ

## Cập nhật danh mục POS
- [x] Phân loại sản phẩm theo sáu danh mục và thêm lọc/sắp xếp danh sách
- [x] Kiểm thử thứ tự mới nhất, bán chạy (đã trừ hàng trả), và giá

## Chỉnh sửa hoá đơn POS trước thanh toán
- [x] Thêm nút xóa sản phẩm và gỡ mã ưu đãi đã quét
- [x] Khôi phục mã ưu đãi về chưa dùng khi gỡ trước thanh toán
- [x] Kiểm thử thao tác gỡ và quét lại voucher/coupon
- [x] POS: tra cứu khách bằng SĐT hoặc mã thành viên và chọn bằng nút “Chọn”

## Đồng bộ khách hàng POS
- [x] Đồng nhất nút Chọn và tài khoản App khi nhận diện khách
- [x] Ưu đãi theo khách trên hoá đơn, từ chối mã của người khác
- [x] Kiểm thử tìm tên, SĐT/mã, hai tab và thanh toán
