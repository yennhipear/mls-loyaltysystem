# Roadmap

## Cập nhật theo BRD 4.0 (kế hoạch duyệt 15/12/2026)
- [x] Đợt 1 — 1.000đ = 1 điểm sau coupon, không cộng trùng, giữ tỷ lệ lúc POS ghi nhận, rổ điểm theo tháng (FIFO)
- [x] Đợt 2 — Hạng theo số đơn và chi tiêu trong kỳ 6 tháng, hạng bảo lưu, cấu hình áp dụng từ kỳ kế tiếp
- [x] Đợt 3 — Trả hàng: tiền hoàn làm tròn xuống, công thức điểm mới, trừ FIFO, giảm tiến trình, thu hồi hạng ngay
- [x] Đợt 4 — Giữ mã đến khi thanh toán, nút “Đổi quà bằng voucher”, kiểm tra hạng khi dùng, điều kiện coupon, xem trước/xác nhận ở Quản trị, ba mục ưu đãi
- [x] Đợt 5 — Chốt kỳ, hết hạn rổ điểm, nhắc nhở, khởi tạo khách hiện có (mô phỏng bằng đồng hồ demo)
- [x] Đợt 6 — Cờ rủi ro và xử lý của Quản trị, nhật ký có người thực hiện và giá trị trước/sau
- [x] Đợt 7 — Lịch sử đơn hàng, nhóm “Trừ điểm”, đồng ý chính sách dữ liệu, giới hạn OTP, cài đặt thông báo theo loại
- [ ] Để sau theo yêu cầu: BR-38 (điều chỉnh điểm thủ công, duyệt bởi người thứ hai) — chờ bạn yêu cầu
- [ ] Đợt 8 — đăng nhập thật, SMS OTP, dữ liệu dùng chung nhiều thiết bị, lịch chạy tự động — cần kế hoạch riêng với Lovable Cloud

## Lịch sử — BRD v2.0 (UC-01, UC-02, UC-03)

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

## Phân trang và mở rộng danh mục POS
- [x] Mỗi danh mục có 24 sản phẩm, trong giới hạn 20–45 sản phẩm
- [x] Hiển thị tối đa 20 sản phẩm mỗi trang, có điều hướng trang và đặt lại trang khi đổi bộ lọc/sắp xếp
- [x] Kiểm thử quy tắc phân trang, số lượng danh mục và thao tác trên POS

## Chỉnh sửa hoá đơn POS trước thanh toán
- [x] Thêm nút xóa sản phẩm và gỡ mã ưu đãi đã quét
- [x] Khôi phục mã ưu đãi về chưa dùng khi gỡ trước thanh toán
- [x] Kiểm thử thao tác gỡ và quét lại voucher/coupon
- [x] POS: tra cứu khách bằng SĐT hoặc mã thành viên và chọn bằng nút “Chọn”

## Đồng bộ khách hàng POS
- [x] Đồng nhất nút Chọn và tài khoản App khi nhận diện khách
- [x] Ưu đãi theo khách trên hoá đơn, từ chối mã của người khác
- [x] Kiểm thử tìm tên, SĐT/mã, hai tab và thanh toán

## POS: quét mã vạch, tồn kho và doanh số ngày
- [x] Nhập sản phẩm bằng mã vạch hoặc chọn trên lưới
- [x] Hiển thị số tồn kho, làm mờ và khoá sản phẩm hết hàng, không vượt quá tồn kho
- [x] Tóm tắt doanh số hôm nay cho POS

## Nâng cấp trang Quản trị
- [x] Bộ lọc, phân trang và nhãn trạng thái cho mọi tab (Giao dịch điểm, Thành viên, Kho ưu đãi, Chốt kỳ & hết hạn, Rủi ro, Nhật ký)
- [x] Thành viên: bảng chi tiết hồ sơ khi bấm vào một dòng
- [x] Kho ưu đãi: tách cột Bắt đầu – Kết thúc, sắp xếp lại các cột
- [x] Form tạo/sửa voucher, coupon theo nhóm, có xem trước trực tiếp
- [x] Thiết kế lại Trang chủ và phần đầu trang

## Quản trị: sắp xếp ngày, lọc rổ điểm, doanh thu
- [x] Nút sắp xếp trên mọi cột ngày của các bảng Quản trị
- [x] Rổ điểm lọc theo năm và tháng (tháng tích điểm hoặc tháng hết hạn)
- [x] Tab Doanh thu: tổng quan tiền và số đơn, doanh thu theo danh mục, danh sách đơn hàng, bảng sản phẩm kèm tồn kho

## Quản trị: bộ lọc lịch doanh thu
- [x] Chọn mốc nhanh, năm/tháng hoặc khoảng ngày bắt đầu – kết thúc; kiểm thử ngày biên và thao tác trên trình duyệt

## Quản trị: doanh thu theo hạng và Top khách
- [x] Mục "Hạng & Top khách" trong tab Doanh thu: bảng theo hạng, Top 20 khách chi tiêu, chi tiết đơn hàng trong kỳ của từng khách
- [x] Nút sắp xếp cao–thấp / thấp–cao trên mọi cột số của các bảng Quản trị
- [x] Thêm 10 khách hàng mẫu (tổng 14) đủ các hạng, kèm 30 đơn hàng và 1 lượt trả hàng

## Tổng kết các bảng quản trị còn lại
- [x] Giao dịch điểm: dòng tổng kết toàn bộ kết quả lọc, phân biệt tích điểm, đổi quà, trả hàng và hết hạn
- [x] Chốt kỳ & hết hạn: dòng tổng kết rổ điểm, điểm còn lại, sắp hết hạn, chờ xử lý và đã hết hạn
- [x] Kiểm thử tính tổng, bộ lọc, phân trang và màn hình hẹp
