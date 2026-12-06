# Xuất APK MomHealth — hướng dẫn từng bước

APK là file cài đặt Android. Sau khi cài, MomHealth chạy bằng biểu tượng riêng và **không cần Expo Go hoặc bật máy tính**. Bạn vẫn cần mạng khi tra Open Food Facts hay đồng bộ sức khỏe; danh mục Việt và nhật ký có thể dùng ngoại tuyến.

Bản build được yêu cầu trong đợt bàn giao: [MomHealth 1.0.0 — Android preview](https://expo.dev/accounts/talonn/projects/MomHealth/builds/4f9cc00f-3fda-4e7d-a704-37f825d87301). Chỉ tải khi trang hiển thị `Finished`. Không cần gửi thêm yêu cầu build nếu bản này vẫn đang xếp hàng.

## 1. Mở đúng thư mục

Mở PowerShell rồi dán:

```powershell
cd "C:\Users\admin\Desktop\Project Health\MomHealth"
node --version
npm ci
```

Dự án được kiểm tra bằng Node.js 24 LTS. `npm ci` cài đúng thư viện trong file khóa phiên bản; thường chỉ cần khi mới tải dự án hoặc sau khi cập nhật thư viện.

## 2. Kiểm tra ứng dụng

```powershell
npm run typecheck
npm test
npx expo-doctor
```

Chỉ tiếp tục khi không có lỗi. Để thử giao diện trên máy tính: `npm run web`. Để chạy bộ kiểm tra giao diện tự động: `npm run test:e2e` (máy cần Microsoft Edge).

## 3. Kiểm tra tài khoản Expo

```powershell
npx --yes eas-cli@latest whoami
```

Dự án đang thuộc `talonn/MomHealth`. Nếu chưa đăng nhập, chạy:

```powershell
npx --yes eas-cli@latest login --browser
```

Hoàn tất đăng nhập trong trình duyệt bằng tài khoản có quyền dự án. Không gửi mật khẩu, mã xác thực hoặc khóa ký cho người khác. Nếu máy đã đăng nhập đúng tài khoản, bỏ qua lệnh đăng nhập.

## 4. Yêu cầu tạo APK

```powershell
npm run build:apk
```

Lệnh trên tương đương:

```powershell
npx --yes eas-cli@latest build --platform android --profile preview
```

Trong `eas.json`, profile `preview` có `distribution: internal` và `android.buildType: apk`. Đây là cấu hình cần dùng để có file `.apk`, không phải file `.aab` dành cho Play Store.

Mã ứng dụng hiện là `com.talonn.momhealth`. Dự án đã liên kết Expo, nên không cần chạy lại `eas init` hay tạo dự án khác.

Nếu CLI báo chưa có Android keystore, chủ tài khoản cần tự hoàn thành câu hỏi tạo khóa ký trong CLI chính thức. Có thể chọn để EAS tạo và quản lý khóa khi thiết lập lần đầu. **Nếu đã có ứng dụng phát hành với khóa cũ, phải dùng lại khóa đó.** Không chọn thay hoặc tạo lại khóa cho bản cập nhật. Keystore giúp Android xác nhận các bản cập nhật đến từ cùng nhà phát hành.

Expo tải mã nguồn rồi biên dịch trên máy chủ. Máy cần internet và tài khoản còn hạn mức build. Không cần cài Android Studio để dùng EAS cloud. Chờ đến khi trạng thái `Finished`; `Queued` hoặc `In progress` chưa có APK hoàn chỉnh. Nếu hết hạn mức, kiểm tra tài khoản và [hạn mức/chi phí Expo](https://expo.dev/pricing) trước khi tự quyết định nâng gói.

## 5. Lấy file APK

Sau khi hoàn tất, terminal hiển thị đường dẫn bản build. Mở đường dẫn đó và chọn tải file APK.

Nếu đã đóng terminal, vào [dự án MomHealth trên Expo](https://expo.dev/accounts/talonn/projects/MomHealth/builds), chọn đúng bản Android có profile `preview`, phiên bản và thời gian vừa tạo, trạng thái `Finished`, rồi tải bản cài đặt. Không lấy ngẫu nhiên một bản build cũ.

Lưu file vào thư mục `MomHealth\releases`, ví dụ `MomHealth-1.0.0.apk`. File trong `dist-android` là bundle kiểm tra, **không đổi đuôi thành APK**. `npm run build:web` cũng không tạo APK.

## 6. Cài lên điện thoại Android

1. Chuyển APK sang điện thoại hoặc mở trang build trên điện thoại để tải.
2. Mở file APK. Nếu Android hỏi, cho phép trình duyệt/trình quản lý tệp đang dùng cài ứng dụng từ nguồn đó.
3. Chọn **Cài đặt**, sau đó mở **MomHealth**.
4. Thử ghi một bữa ăn, đóng/mở lại app, kiểm tra lịch sử, phóng chữ hệ thống, xuất và nhập bản sao lưu.

Với bản cập nhật, cài đè bằng cùng mã ứng dụng và khóa ký để giữ dữ liệu. **Sao lưu nhật ký trước khi cập nhật.** Không gỡ ứng dụng để xử lý lỗi cài đặt nếu chưa sao lưu; gỡ app có thể xóa nhật ký.

## Khi có lỗi

| Thông báo/tình huống | Cách xử lý |
| --- | --- |
| Không tìm thấy `npm` | Cài Node.js 24 LTS, mở lại PowerShell. |
| Không tìm thấy `package.json` | Chạy lại lệnh `cd` ở bước 1. |
| Chưa đăng nhập hoặc không có quyền dự án | Đăng nhập đúng tài khoản; chủ dự án kiểm tra quyền truy cập. |
| Không có khóa ký ở chế độ tự động | Chạy `npm run build:apk` trực tiếp trong terminal để chủ tài khoản hoàn thành thiết lập khóa ký. |
| Build thất bại | Mở trang bản build, đọc công đoạn lỗi đầu tiên; sửa lỗi trước khi build lại. Không thay khóa ký để thử vận may. |
| APK không cài đè được | Kiểm tra app cùng package nhưng khác khóa ký, phiên bản thấp hơn hoặc thiết bị không tương thích; sao lưu trước mọi thao tác gỡ app. |
| Expo Go báo SDK không hỗ trợ | Đây là vấn đề Expo Go. Dùng APK đã build; APK không phụ thuộc Expo Go. |

## Khi muốn đưa lên Google Play

Profile `production` dùng để tạo AAB. Trước mỗi bản cập nhật Play, tăng `android.versionCode` trong `app.json`; giữ mã ứng dụng và khóa ký. Cần tài khoản Play Console, URL chính sách riêng tư, khai báo dữ liệu, xác minh quyền nguồn công thức và thử trên điện thoại thật. Việc build thành công chưa có nghĩa ứng dụng đã được cửa hàng phê duyệt.

Tài liệu chính thức: [tạo APK với EAS](https://docs.expo.dev/build-reference/apk/), [khóa ký ứng dụng](https://docs.expo.dev/app-signing/app-credentials/).
