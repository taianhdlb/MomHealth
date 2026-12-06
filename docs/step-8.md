# Bước 8 — Lưu bữa ăn và cập nhật Home

## 1. Kết quả

Nút “Lưu bữa ăn” ghi dữ liệu vào AsyncStorage rồi trở về Home. Home liệt kê món đã ghi hôm nay, giờ ghi, ghi chú và tổng calories thật. Tắt/mở ứng dụng vẫn đọc lại được dữ liệu.

AsyncStorage 2.2.0 là phiên bản Expo SDK 57 hỗ trợ. Chỉ thêm một thư viện để dùng trên Android, iOS và web. Phần lưu được tách riêng, có thể thay bằng SQLite khi cần truy vấn lịch sử phức tạp hơn.

## 2. Đọc theo luồng dữ liệu

1. `src/app/add-meal.tsx`: React Hook Form và Zod kiểm tra dữ liệu như bước 7. `await saveMeal(meal)` đợi ghi xong mới về Home. Nếu lỗi, giữ form và báo thử lại. `isSubmitting` khóa nút và ô nhập khi đang lưu; `useRef` chặn hai lần bấm sát nhau.
2. `src/features/meals/meal-storage.ts`: `saveMeal` thêm mã và thời gian vào món, chuyển danh sách sang JSON rồi lưu. `getMeals` đọc JSON và dùng Zod kiểm tra cấu trúc. Dữ liệu hỏng sẽ báo lỗi, không tự xóa hoặc ghi đè.
3. `src/features/meals/use-today-meals.ts`: hook đọc dữ liệu mỗi lần Home được mở lại. Đồng thời làm mới khi app quay lại từ nền và mỗi phút khi Home đang mở để xử lý sang ngày mới. Ngày được tính theo múi giờ thiết bị.
4. `src/features/meals/TodayMeals.tsx`: hiển thị đang tải, lỗi kèm nút thử lại, danh sách trống hoặc các món hôm nay. Cộng calories từ danh sách đã lọc.
5. `src/app/index.tsx`: ghép `TodayMeals` vào Home. Các số mẫu còn lại được đánh dấu rõ.

Không cần thêm thư viện quản lý state ở bước này: Home đọc lại khi được focus, còn kho lưu chịu trách nhiệm dữ liệu lâu dài.

## 3. Thử từng bước

Trong terminal tại thư mục MomHealth, chạy `npm start`. Nếu Expo đang chạy trước lúc cài thư viện mới, dừng và chạy lại.

1. Home chưa có dữ liệu: thấy 0 kcal và thông báo chưa có bữa ăn.
2. Chọn “Ghi bữa ăn”, nhập “Cơm gà”, `350,5`, ghi chú “Phần nhỏ”, rồi lưu.
3. App về Home, xuất hiện món và tổng 350,5 kcal.
4. Ghi “Sữa” với 120 kcal: tổng thành 470,5 kcal.
5. Reload web hoặc đóng/mở app: hai món vẫn còn. Dùng cùng trình duyệt và địa chỉ web.
6. Thử bỏ trống tên hoặc nhập calories không hợp lệ: vẫn báo lỗi như bước 7.
7. Nhấn lưu nhanh hai lần: chỉ thêm một món cho lần nhập đó.

Kiểm tra tự động: `node --test tests/meal-storage.test.cjs` và `npx tsc --noEmit`.

## 4. Phạm vi hiện tại

- Lưu cục bộ trên từng thiết bị/trình duyệt, chưa đồng bộ tài khoản hoặc sao lưu. Xóa dữ liệu app/trình duyệt sẽ mất dữ liệu. AsyncStorage không mã hóa.
- Bữa ăn được ghi vào thời điểm hiện tại, chưa chọn ngày cũ hay sửa/xóa. Món của các ngày trước vẫn được giữ trong kho lưu nhưng chưa có màn lịch sử.
- Calories do người dùng nhập; chưa có cơ sở dữ liệu món ăn hoặc tự tính dinh dưỡng.
- Mục tiêu 1.700 kcal, dinh dưỡng, huyết áp, đường huyết và gợi ý vẫn là ví dụ, không được tính từ các bữa ăn vừa ghi.
- Kho JSON phù hợp quy mô bản học tập này. Chưa giải quyết ghi đồng thời từ nhiều tab web; dùng một tab để thử.

Tài liệu: https://docs.expo.dev/versions/v57.0.0/sdk/async-storage/

Bước tiếp theo có thể là lịch sử bữa ăn và sửa/xóa món đã ghi.
