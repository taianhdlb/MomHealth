# Đóng gói và bàn giao MomHealth

## Chạy trên máy tính

Mở PowerShell tại thư mục `MomHealth`, dùng Node.js 24 LTS:

```powershell
npm ci
npm run web
```

Expo mở ứng dụng trong trình duyệt. Expo Go là ứng dụng trên điện thoại; không cần Expo Go để xem bản web trên máy tính. Để thử điện thoại, chạy `npm start`, dùng Expo Go tương thích SDK 58 và quét QR trên cùng mạng. Nếu Expo Go hiện tại không hỗ trợ SDK này, dùng APK đã đóng gói hoặc development build tương ứng.

## Kiểm tra trước khi đóng gói

```powershell
npm run typecheck
npm test
npx expo install --check
npx expo-doctor
npm audit
npm run test:e2e
npm run build:android-bundle
```

Kiểm tra giao diện dùng Edge ở chế độ ẩn, dữ liệu thử riêng. `build:android-bundle` kiểm tra bundler Android; thư mục kết quả chưa phải APK. Mọi cảnh báo từ `npm audit` cần được rà soát trước khi phát hành bản mới.

## Tạo APK cài trực tiếp

Dự án đã liên kết Expo `talonn/MomHealth`, Android `com.talonn.momhealth`. Giữ định danh này khi phát hành bản cập nhật.

```powershell
npx --yes eas-cli@latest whoami
npm run build:apk
```

Profile `preview` tạo APK cài trực tiếp, dùng khóa ký đã quản lý trên Expo. Nếu chưa có khóa ký, chủ tài khoản hoàn thành bước thiết lập trong CLI chính thức. Không gửi khóa hoặc mật khẩu vào chat. Không cần Expo Go để mở APK. EAS sử dụng hạn mức của tài khoản; xem [giá EAS](https://expo.dev/pricing).

`.easignore` loại tệp môi trường, khóa ký, kết quả kiểm tra và bản xuất khỏi gói tải lên. Luôn rà soát lại nếu thêm dịch vụ hoặc thông tin đăng nhập mới.

## Xuất web

```powershell
npm run build:web
npx expo serve --port 8089
```

Mở `http://localhost:8089`. Khi đưa lên hosting, tải nội dung `dist`; không mở `index.html` bằng đường dẫn file. Nhật ký web thuộc trình duyệt và địa chỉ website đang dùng. Xuất bản sao lưu trước khi đổi địa chỉ hoặc trình duyệt.

## Những việc cần làm trước khi công bố trên cửa hàng

- Thử APK trên điện thoại thật: chữ lớn hệ thống, bàn phím, back, ngoại tuyến, chia sẻ/nhập bản sao lưu và mở lại ứng dụng sau khi tắt.
- Đối chiếu quyền sử dụng dữ liệu công thức bên thứ ba, giữ thông báo giấy phép. Xem `vietnam-data-sources.md`.
- Đăng chính sách riêng tư tại URL công khai và hoàn thành khai báo dữ liệu theo hành vi thực tế: nhật ký lưu cục bộ chưa mã hóa, kết nối sức khỏe cần đồng ý, tìm thực phẩm gửi từ khóa cho Open Food Facts.
- Google Health/FHIR hiện là kết nối nâng cao cần thông tin truy cập do nguồn cung cấp, chưa phải đăng nhập Google một chạm. Phải kiểm thử bằng tài khoản/nguồn được cấp quyền trước khi quảng bá đồng bộ cho người dùng phổ thông.
- Tăng `android.versionCode` cho mỗi bản Play mới; dùng profile `production` tạo AAB. Bản APK nội bộ không đồng nghĩa đã được Play duyệt.
- iOS cần định danh riêng, tài khoản và khóa ký Apple; chưa cấu hình thay người sở hữu.

Nguồn hướng dẫn: [APK](https://docs.expo.dev/build-reference/apk/), [loại tệp khỏi gói tải lên](https://docs.expo.dev/build-reference/easignore/).
