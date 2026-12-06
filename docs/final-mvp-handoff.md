# Bàn giao đợt hoàn thiện MomHealth

Đợt này gộp phần còn lại của bản thử nghiệm thành một lần triển khai. Luồng: chọn món → nhập khẩu phần → tính dinh dưỡng → ghi nhật ký → tổng hợp → nhận xét và gợi ý chung.

## Đã bổ sung

- Hồ sơ: tên, mục tiêu calories và giới hạn natri tùy chọn, điều quan tâm và ghi chú. Bỏ mục tiêu 1700 kcal mẫu. Dữ liệu hỏng không tự bị ghi đè.
- Báo cáo 7/30 ngày theo ngày địa phương. Ngày chưa ghi khác 0; trung bình chỉ tính ngày có ghi và ghi rõ mẫu số. Xem từng ngày cùng dinh dưỡng và chỉ số sức khỏe; biểu đồ thể hiện lượng đã ghi, không phải chất lượng chế độ ăn.
- Nhận xét từ dữ liệu: lượng đã ghi so với mục tiêu, chất thiếu dữ liệu, natri đã biết so với giới hạn. Nếu thiếu số liệu natri thì không khẳng định ở dưới giới hạn. Mục tiêu hiện tại được dùng cả khi xem ngày cũ.
- Gợi ý chung theo ưu tiên ăn đa dạng, muối/natri hoặc thực phẩm giàu chất xơ. Liên kết [WHO Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet). Ghi chú cá nhân được trình bày nguyên văn, không diễn giải bệnh lý.
- Tải hai bộ CSV trực tiếp từ GitHub bằng Papa Parse; kiểm tra cấu trúc/số lượng rồi mới lưu toàn bộ. Nếu tải/đọc/ghi lỗi, giữ bản trước hoặc dùng bản kèm app. Cố định commit để không đổi mã theo thứ tự dòng.
- Màn hình nguồn giải thích xuất xứ, lần tải gần nhất và nơi lưu dữ liệu cá nhân.
- Giữ chữ lớn +2; thêm nhãn hỗ trợ đọc màn hình ở các ô nhập mới và chặn chuyển loại chỉ số khi đang lưu.
- Lệnh kiểm tra, cấu hình APK và README thay hướng dẫn template cũ.

## Đọc code để học

1. `src/features/profile/profile-storage.ts`: schema hồ sơ; hồ sơ trống không tự có mục tiêu. `src/app/profile.tsx` dùng React Hook Form và Zod.
2. `src/features/insights/daily-summary.ts`: hàm thuần nhóm ngày và tạo nhận xét, độc lập với giao diện.
3. `src/features/use-focused-load.ts`: dùng chung tải lại khi quay về màn hình, mở lại app hoặc qua phút mới; bỏ kết quả cũ của lần tải chậm.
4. `src/features/meals/catalogue-parser.ts`: Papa Parse xử lý CSV có dấu phẩy/dấu nháy; Zod xác minh dữ liệu. Quy tắc giữ nguyên như snapshot trước.
5. `catalogue-storage.ts`: tải và kiểm tra cả hai nguồn trước khi lưu. Nhật ký đã ghi không bị tính lại theo danh mục tải mới.
6. `tests/app.test.cjs`: kiểm tra hồ sơ, ranh giới ngày/tháng, ngày trống, nhận xét khi thiếu natri, so sánh parser với snapshot và lỗi tải nguồn.

## Kiểm chứng

- 22 kiểm tra logic đạt: bữa ăn, chỉ số, hồ sơ, báo cáo, gợi ý và danh mục.
- TypeScript, xuất web và biên dịch gói JavaScript/Hermes cho Android đạt. Gói Android này là kiểm tra bundling, không phải APK đã ký hoặc kiểm thử trên thiết bị.
- Parser mới khớp toàn bộ 162 thực phẩm và 2345 công thức của snapshot.
- Kiểm tra mạng dùng phản hồi giả để thử thành công/thất bại; chưa xác nhận nút tải qua giao diện với mạng thực tế.
- Đã viết 2 kịch bản Playwright: luồng nhập liệu đến báo cáo và lỗi tải nguồn. Chưa chạy được vì yêu cầu mở trình duyệt ẩn bị từ chối. Chưa kiểm tra trực quan hoặc trên điện thoại thật.
- Khi cài thư viện, npm báo 14 cảnh báo mức moderate trong cây phụ thuộc. Audit offline không có dữ liệu cảnh báo, không đủ để kết luận đã hết. Cần audit trực tuyến trước khi phát hành công khai; không tự nâng cấp cưỡng bức gây đổi phiên bản Expo.

## Ranh giới bàn giao

Bản thử nghiệm chạy cục bộ, chưa phát hành trên cửa hàng. Máy chưa có phiên đăng nhập Expo, chưa có APK đã ký. `eas.json` chuẩn bị cấu hình tạo APK; hướng dẫn trong README.

Chưa có nhận diện món qua ảnh, tài khoản/đồng bộ, sao lưu/mã hóa nhật ký hoặc tư vấn điều trị cá nhân. Bảng 162 thực phẩm chưa bao phủ mọi công thức; không tự bịa dữ liệu cho nguyên liệu thiếu. Quyền nguồn công thức và kiểm chứng dinh dưỡng cần được làm rõ trước khi dùng thương mại (xem tài liệu nguồn).

## Tự nghiệm thu trong một lượt

1. Hồ sơ mới: Home không có mục tiêu mẫu. Lưu mục tiêu do bạn chọn và kiểm tra Home cập nhật.
2. Ghi Thịt bò 150 g: xem 177 kcal; đóng/mở lại để kiểm tra còn dữ liệu.
3. Ghép hai nguyên liệu, chia hai phần, ăn nửa phần: calories = tổng × 0,5 ÷ 2. Xem nguyên liệu gây thiếu dữ liệu.
4. Sửa khẩu phần, xóa rồi khôi phục trong lịch sử; tổng Home cập nhật.
5. Ghi huyết áp và đường huyết đúng đơn vị; xem bản gần nhất và lịch sử.
6. Xem 7/30 ngày; ngày chưa có món không bị trình bày như ăn 0 kcal.
7. Tải nguồn khi có mạng và khi ngắt mạng; danh mục cũ vẫn tra được.
8. Tăng chữ trong cài đặt điện thoại; kiểm tra nút, ô nhập, bàn phím và cuộn đến cuối.
