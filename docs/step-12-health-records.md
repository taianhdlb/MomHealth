# Bước 12 — Ghi chỉ số sức khỏe thực tế

Home đã thay huyết áp và đường huyết mẫu bằng bản ghi gần nhất của từng loại. Nếu chưa ghi, app hiển thị trạng thái trống. Đây là dữ liệu nền để kết hợp với dinh dưỡng ở các bước sau.

## Thử từng bước

1. Mở Home → **Ghi chỉ số sức khỏe**.
2. Chọn **Huyết áp**, nhập tâm thu, tâm trương và nhịp tim nếu có. Nhấn **Lưu chỉ số**.
3. Chọn **Đường huyết**, chọn đúng đơn vị trên máy và hoàn cảnh đo. Có thể nhập số thập phân bằng dấu phẩy hoặc dấu chấm.
4. Quay về Home: mỗi loại hiển thị bản gần nhất và thời gian ghi. Đóng/mở app để kiểm tra dữ liệu còn được lưu.
5. Trong lịch sử, thử xóa một bản ghi nhầm rồi vào **Đã xóa → Khôi phục**. Nếu xóa bản gần nhất, Home dùng bản trước đó của cùng loại.

Thời gian là lúc ghi vào app, chưa hỗ trợ nhập lại ngày đo cũ. Khi nhập sai, xóa bản nhầm rồi ghi lại. Không tự quy đổi giữa mmol/L và mg/dL.

## Code hoạt động thế nào?

- `src/features/health/health-form-schema.ts`: Zod kiểm tra và chuyển chữ nhập thành số; React Hook Form quản lý biểu mẫu.
- `health-schema.ts`: cấu trúc bản ghi, cách chọn bản gần nhất và hiển thị đơn vị.
- `health-storage.ts`: AsyncStorage lưu riêng ở khóa `momhealth.health.v1`; các lần ghi xếp hàng để tránh mất dữ liệu. Lỗi đọc không được tự coi là kho trống.
- `HealthOverview.tsx`: tải lại khi quay về Home.
- `src/app/health-log.tsx`: màn hình nhập, lịch sử và khôi phục.

Dùng lại các thư viện hiện có; giữ theme chữ lớn từ bước 10. Dữ liệu lưu cục bộ qua AsyncStorage, chưa mã hóa, sao lưu hay đồng bộ máy chủ. App chưa phân loại tốt/xấu hoặc đưa tư vấn điều trị. Các giới hạn số trong biểu mẫu phục vụ kiểm tra định dạng, không phải ngưỡng sức khỏe.

## Kiểm tra tự động

`node --test tests/meal-storage.test.cjs tests/health.test.cjs` kiểm tra phép tính/lưu bữa ăn cùng việc nhập số, giữ đơn vị, chọn bản gần nhất, lưu đồng thời, xóa/khôi phục và xử lý lỗi lưu chỉ số. Cần thử thêm giao diện và bàn phím trên điện thoại thật.
