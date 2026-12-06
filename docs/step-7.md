# Bước 7 — Màn Ghi bữa ăn

## 1. Cấu trúc

- `src/app`: chỉ chứa màn hình và layout của Expo Router.
- `src/components`: chứa CalorieCard, NutritionCard, HealthMetricCard dùng lại.
- `src/features/meals/meal-schema.ts`: quy tắc kiểm tra dữ liệu bữa ăn.
- `example`: code mẫu giữ để tham khảo, được loại khỏi kiểm tra TypeScript.

## 2. Đọc code theo thứ tự

1. `src/app/index.tsx`: nút gọi `router.push("/add-meal")`.
2. `src/app/_layout.tsx`: đặt tiêu đề màn hình mới.
3. `src/features/meals/meal-schema.ts`: Zod yêu cầu tên món, calories không âm và ghi chú tối đa 300 ký tự. Đây là kiểm tra định dạng, không phải đánh giá sức khỏe.
4. `src/app/add-meal.tsx`: `useForm` quản lý form; `Controller` nối TextInput của Paper với form; `zodResolver` nối Zod với React Hook Form.

`handleSubmit` chỉ gọi hàm xem thử khi dữ liệu hợp lệ. Trước kiểm tra, calories là chuỗi từ bàn phím; sau kiểm tra, Zod đổi thành số. `z.input` và `z.output` mô tả hai kiểu này mà không khai báo lặp.

Ba ô nhập dùng chung cách hiển thị nên được tạo từ mảng `fields`. Chưa cần xây một hệ thống form tổng quát.

## 3. Tự chạy và kiểm tra

Mở terminal tại thư mục MomHealth:

```sh
npm start
```

Mở ứng dụng trên thiết bị đang dùng, hoặc nhấn `w` để mở web.

1. Từ Home, nhấn **Ghi bữa ăn**: màn mới phải có tiêu đề tương ứng.
2. Để trống rồi nhấn **Kiểm tra bữa ăn**: tên món và calories báo lỗi.
3. Nhập tên chỉ có dấu cách: vẫn báo lỗi.
4. Thử calories `-1` hoặc chữ trên web: báo lỗi.
5. Nhập `Cơm gà`, `350,5`, ghi chú tùy ý: hiện bản xem thử 350,5 kcal. Thử lại với `350.5`.
6. Đóng hộp thoại: nội dung vừa nhập còn nguyên để chỉnh sửa.
7. Dùng nút quay lại: trở về Home.
8. Trên điện thoại, kiểm tra cuộn form và nhấn nút khi bàn phím đang mở.

## Giới hạn của bước này

Dữ liệu mới chỉ nằm trong màn hình, chưa lưu sau khi rời màn hoặc tải lại. Home vẫn dùng dữ liệu mẫu. Nút ghi rõ “Kiểm tra bữa ăn” để tránh hiểu nhầm đã lưu.

Bước tiếp theo: chọn cách lưu bữa ăn và nối dữ liệu thật vào Home.

Tài liệu: https://docs.expo.dev/router/basics/navigation/ và https://github.com/react-hook-form/resolvers#zod
