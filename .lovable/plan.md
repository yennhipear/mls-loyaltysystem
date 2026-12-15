# Cập nhật prototype theo BRD 4.0

## Quy định đã chốt
- Không dùng chung coupon và voucher trên cùng một hoá đơn; mỗi hoá đơn tối đa 1 coupon.
- Khách dùng voucher tại quầy mà không cần mua hàng.
- Trả hàng trừ rổ điểm theo FIFO.
- Hạ hạng theo BR-42: hạng bảo lưu chỉ đổi khi chốt kỳ; hạng đạt thêm trong kỳ có thể bị thu hồi ngay.
- POS có nút "Đổi quà bằng voucher": quét voucher của khách, không tạo hoá đơn; quét thành công thì voucher trong "Ưu đãi của tôi" trên App chuyển sang "Đã dùng".

## Thứ tự thực hiện

### Đợt 1 — Tích điểm và ví điểm
- Tỷ lệ mặc định 1.000đ = 1 điểm, làm tròn xuống, tính trên tiền hàng sau giảm giá và coupon.
- Cập nhật điểm dự kiến trên POS, kết quả thanh toán, lịch sử và dữ liệu mẫu.
- Hoá đơn gửi lại không cộng điểm hai lần; giao dịch xử lý trễ dùng tỷ lệ tại thời điểm POS ghi nhận.
- Ví điểm theo rổ tháng: đổi quà trừ rổ cũ nhất trước, điểm mới bù số dư âm trước, không đổi bằng điểm đã quá hạn.

### Đợt 2 — Xếp hạng theo số đơn và chi tiêu
- Bạc 3 đơn và 1.000.000đ; Vàng 10 đơn và 4.000.000đ; Kim cương 15 đơn và 7.000.000đ; phải đạt cả hai.
- Hoá đơn từ 50.000đ mới tính một đơn; dưới mức này vẫn cộng chi tiêu và điểm.
- Chu kỳ 6 tháng cố định (01/01 và 01/07); tách hạng bảo lưu và hạng đạt trong kỳ; nâng hạng ngay khi đủ điều kiện.
- Quản trị: cấu hình hai ngưỡng mỗi hạng và mức đơn tối thiểu, áp dụng từ kỳ kế tiếp; bảng thành viên hiện số đơn, chi tiêu, kỳ.
- App: tiến trình lên/giữ hạng theo hai điều kiện, phần còn thiếu, ngày kết thúc kỳ.

### Đợt 3 — Trả hàng
- Tiền hoàn phân bổ giảm giá theo tỷ lệ, làm tròn xuống đến đồng; điểm thu hồi = điểm đã tích − điểm của phần tiền còn lại (ví dụ 837.000đ, hoàn 153.498đ → thu hồi 154 điểm).
- Trừ điểm theo FIFO: rổ cũ nhất trước; thiếu thì ghi âm (theo quyết định của bạn, không theo BR-12).
- Giảm chi tiêu và số đơn (tối đa một lần mỗi hoá đơn); theo BR-42, hạng đạt thêm trong kỳ bị thu hồi ngay khi không còn đủ điều kiện; hạng bảo lưu chỉ đổi khi chốt kỳ.
- Trả hàng đến trước giao dịch tích điểm đang chờ thì giữ lại xử lý sau.

### Đợt 4 — Ưu đãi và "Đổi quà bằng voucher"
- Nút "Đổi quà bằng voucher" trên POS: nhận diện khách, quét voucher, trao quà không cần mua hàng; không tạo hoá đơn, điểm hay tiến trình hạng; từ chối coupon; App chuyển voucher sang "Đã dùng".
- Trên hoá đơn: quét mã chỉ giữ ưu đãi, thanh toán thành công mới thành "Đã dùng"; gỡ mã, huỷ hoá đơn hoặc quá 15 phút thì giải phóng.
- Giữ quy định không dùng chung coupon và voucher, tối đa 1 coupon mỗi hoá đơn.
- Kiểm tra hạng cả lúc nhận và lúc dùng; ưu đãi ngoài hạng hiện "Cần hạng X", không hiện QR.
- Coupon phần trăm có mức giảm tối đa và giá trị hoá đơn tối thiểu; voucher bắt buộc số lượng hữu hạn.
- Quản trị: xem trước ưu đãi, xác nhận sửa/dừng, phát hiện hai người sửa cùng lúc.
- App: ba mục "Chưa dùng / Đã dùng / Hết hạn".

### Đợt 5 — Chốt kỳ và hết hạn điểm
- Mô phỏng chốt kỳ 6 tháng: hạng bảo lưu, hạ hạng, đặt lại tiến trình, không đổi ví điểm; bảo vệ khách đăng ký dưới 60 ngày trước hạn kỳ.
- Khởi tạo khách hiện có và rổ "điểm kế thừa".
- Quét hết hạn rổ tháng, chỉ trừ phần còn lại, chạy lại không xử lý trùng.
- Thay bảng "Hết hạn điểm" bằng rổ tháng, điểm còn lại, ngày hết hạn, kết quả xử lý.

### Đợt 6 — Quản lý rủi ro
- Gắn cờ khách dùng ưu đãi hạng cao rồi trả hàng làm mất hạng; Quản trị xem bằng chứng, gỡ cờ hoặc hạn chế, bắt buộc lý do, không tự khoá tài khoản.
- Nhật ký ghi người thực hiện và giá trị trước/sau.

### Đợt 7 — App, đăng ký, thông báo
- Lịch sử đơn hàng riêng; lịch sử điểm có nhóm "Trừ điểm", xem tiếp giao dịch cũ.
- Đăng ký yêu cầu đồng ý chính sách dữ liệu; OTP hết hạn 5 phút, sai 5 lần thì khoá 15 phút (mô phỏng).
- Cài đặt thông báo theo loại của bản 4.0; nhắc hết hạn điểm 7 và 1 ngày, nhắc giữ hạng 14 và 3 ngày.

## Ngoài phạm vi đợt này
BR-38 (điều chỉnh điểm thủ công và duyệt bởi người quản trị thứ hai) được để lại phase sau.

Đăng nhập thật, SMS OTP, dữ liệu dùng chung nhiều thiết bị và lịch chạy tự động (Đợt 8) cần Lovable Cloud và sẽ là một kế hoạch riêng. Prototype tiếp tục lưu dữ liệu demo trong trình duyệt.

## Chi tiết kỹ thuật
- Quy tắc nằm trong `src/lib/loyalty/engine.ts` dạng hàm thuần, mỗi quy tắc một kiểm thử trong `engine.test.ts` với số liệu lấy từ BRD.
- Mở rộng `types.ts` (rổ điểm, tiến trình kỳ, hạng bảo lưu, trạng thái giữ mã, cờ rủi ro) và `seed.ts`; tăng `STORAGE_KEY` mỗi lần đổi mô hình dữ liệu.
- "Đổi quà bằng voucher" là action riêng trong store, dùng mã thành viên trên POS, không đi qua luồng hoá đơn.
- Cập nhật `AGENTS.md`, `roadmap.md` sau mỗi đợt; kiểm tra bằng Vitest và Playwright trên `/app`, `/pos`, `/admin`.
- Thực hiện tuần tự từng đợt, commit sau mỗi đợt.
