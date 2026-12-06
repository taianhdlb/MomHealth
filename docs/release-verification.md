# Kết quả kiểm tra MomHealth — 02/12/2026

## Phạm vi bàn giao

Hoàn thiện bản Android/web để thử nội bộ: giao diện chữ lớn, tra dinh dưỡng theo khẩu phần, nhật ký, báo cáo, sao lưu và kết nối sức khỏe nâng cao. Không đồng nghĩa đã được Google Play/App Store phê duyệt.

## Kết quả đã xác minh

Trạng thái APK kiểm tra lúc **23:15 ngày 02/12/2026 (UTC+7)**: `IN_QUEUE`. Expo đã nhận yêu cầu và dùng khóa ký hiện có; chưa bắt đầu biên dịch, chưa có APK để bàn giao. Mở trang build dưới đây để xem trạng thái hiện tại. Không tạo thêm build trùng khi bản này còn chờ.

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| TypeScript | Đạt | `npm run typecheck`, không có lỗi |
| Chức năng và dữ liệu | 66/66 đạt | `npm test`: phép tính/đơn vị, ghi đồng thời, phục hồi lỗi, bản ghi cũ, sao lưu, token, ngày nguồn, thu hồi FHIR |
| Giao diện tích hợp | 20/20 đạt | `npm run test:e2e`: Microsoft Edge, bản web production, dữ liệu và HTTP giả lập |
| Màn hình hẹp và máy tính | Đạt trong bộ web | Kiểm tra 320px, điện thoại 390px và máy tính 1280px; ảnh trong `test-results` |
| Tương thích Expo | 20/20 đạt | `npx expo-doctor`; `npx expo install --check`: up to date |
| Thư viện | 0 cảnh báo tại thời điểm kiểm tra | `npm audit`; Expo 58.1.1, React Native 0.88.1, Node 24.21.0 |
| Bản web | Đã xuất thành công | `dist`, được dùng trực tiếp trong kiểm tra E2E |
| Bundle Android | Đã xuất thành công | `npm run build:android-bundle`, Hermes bundle trong `dist-android` |
| Gói nguồn EAS | Đã kiểm tra | 110 tệp trong lần inspect; không có tệp khóa/môi trường hoặc kết quả thử. EAS tự thêm shallow Git metadata; đã rà mẫu credential và tên tệp snapshot |
| APK | EAS đã nhận, đang chờ máy build | [Build Android preview](https://expo.dev/accounts/talonn/projects/MomHealth/builds/4f9cc00f-3fda-4e7d-a704-37f825d87301), ID `4f9cc00f-3fda-4e7d-a704-37f825d87301`; chưa có APK hoàn chỉnh |

## Các thay đổi chính trong đợt này

- Icon/splash MomHealth riêng, bố cục thống nhất, giữ chữ tăng 2 đơn vị và font scaling; nút có thể xuống dòng.
- Sao lưu JSON có xem trước/xác nhận; loại token, giới hạn 20 MB, kiểm tra cấu trúc; nhập lặp không trùng, giữ chỉnh sửa và bản xóa trên thiết bị. Từng kho ghi riêng, lỗi giữa chừng có thể thử lại.
- Bản sao lưu chia sẻ trên điện thoại dùng tệp cache riêng, giữ sau khi đóng màn hình chia sẻ; lần xuất sau dọn tệp của MomHealth đã cũ hơn 7 ngày. Cần kiểm thử ứng dụng nhận file trên điện thoại thật.
- Ghi lại món đã ăn cho hôm nay, giữ nguồn và định lượng; danh mục tra cứu chuẩn hóa một lần để giảm xử lý mỗi lần gõ.
- Chỉ số dạng tổng hợp ngày giữ ngày gốc của nguồn khi khác múi giờ; FHIR có trạng thái thu hồi sẽ bỏ số liệu cũ khỏi tổng hợp. Không coi bản ghi vắng mặt là đã bị nguồn xóa.
- Cập nhật thư viện theo SDK 58 và gỡ ba thư viện mẫu không dùng. Bỏ các override cũ khi Expo đã thay thế phần phụ thuộc đó. Override còn lại: `@expo/fingerprint → minimatch 11.0.10`, có kiểm tra đường dẫn/loại trừ tương thích.
- Hướng dẫn APK riêng, lệnh build gọn, CI kiểm tra TypeScript/chức năng/Expo/audit/web. CI được cấu hình, chưa có lần chạy GitHub Actions trong phiên này.

Gói nguồn và web ở `releases`; `source-sha256.json` ghi hash mã/config đã đối chiếu khớp gói EAS inspect. Git commit hiển thị trên Expo là commit nền của thư mục làm việc; bản build có cả thay đổi chưa commit. Đã có lượt rà soát độc lập về mất/trùng dữ liệu, loại token, vòng đời tệp chia sẻ và hướng dẫn APK; lỗi phát hiện đã sửa và kiểm tra lại.

## Phần chưa được xác minh

- Chưa thao tác trên điện thoại Android/iPhone thật; kết quả web không thay thế thử native, đặc biệt chọn/chia sẻ file và cỡ chữ hệ thống.
- Google Health và FHIR đã kiểm tra bằng dữ liệu mô phỏng, chưa chứng minh kết nối tài khoản thực của người dùng. Không có luồng đăng nhập Google OAuth một chạm.
- Chưa nhận diện món qua ảnh; công thức cần định lượng thực tế. Nguồn nguyên liệu hiện tại chưa bao phủ mọi món Việt.
- Nhật ký và file sao lưu chưa mã hóa. Cần chính sách riêng tư công khai, quyền dùng nội dung bên thứ ba và thủ tục tài khoản cửa hàng trước khi công bố thương mại.

Đọc [xuất APK từng bước](xuat-apk.md) và [hướng dẫn phát hành](release-guide.md). Các giới hạn trên được giữ trong bàn giao, không thay bằng tuyên bố “sẵn sàng phát hành công khai”.
