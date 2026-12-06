# Bước 10 — Món nhiều nguyên liệu và chữ lớn hơn

## Kết quả

Trong Ghi bữa ăn có nút “Tạo món nhiều nguyên liệu”. Có thể bắt đầu từ công thức NutriCare bằng nút “Tính món từ nguyên liệu”.

Chọn từng thực phẩm từ bảng Việt hoặc Open Food Facts, nhập lượng dùng cho cả món rồi nhấn “Thêm vào món”. Các nguyên liệu chỉ nằm trong bản nháp đến khi nhấn “Lưu phần đã ăn”; không bị ghi riêng vào Home.

Nhập số phần của cả món và số phần đã ăn. Công thức: tổng từng nguyên liệu × số phần đã ăn / số phần cả món. Không dùng trọng lượng sau nấu để suy ra hao hụt hoặc tự đổi g/ml. Phần ăn được giả định chia đều.

## Chữ lớn hơn

- Theme Paper tăng fontSize và lineHeight mỗi kiểu chữ thêm 2 đơn vị: bodyMedium 14 → 16, bodyLarge 16 → 18, titleLarge 22 → 24.
- Text không chỉ định variant dùng cỡ 16; ô nhập đặt 18 vì Paper dùng kích thước riêng cho phần nhập. Nhãn nổi thu nhỏ vẫn theo cơ chế của Paper.
- Tiêu đề điều hướng đặt 20. Chữ vẫn theo tùy chọn tăng cỡ chữ hệ thống; không khóa font scaling.
- Dòng dinh dưỡng cho xuống dòng khi thiếu chiều ngang. Nhãn ô nhập được rút gọn để dễ đọc trên điện thoại.

## Đọc code

1. `_layout.tsx`: chỉnh theme một lần cho các màn hình.
2. `FoodPortionForm.tsx`: tái sử dụng form khẩu phần. Khi nhận `onAdd`, chuyển nguyên liệu về bản nháp; nếu không có thì giữ cách lưu một thực phẩm như trước.
3. `compose-meal.tsx`: React Hook Form + Zod quản lý tên và số phần. Danh sách nguyên liệu được giữ bằng React state; không thêm thư viện.
4. `recipe-calculation.ts`: phép cộng và chia phần được tách để kiểm thử. Nếu bất kỳ nguyên liệu nào thiếu chất nào, tổng chất đó giữ null, không tạo tổng thấp giả.
5. `meal-schema.ts`: lưu snapshot nguyên liệu và nguồn, số phần, lượng đã ăn và mã công thức tham khảo nếu có. Dữ liệu cũ vẫn đọc được.
6. `TodayMeals.tsx`: chạm tên món đã lưu để mở chi tiết nguyên liệu của cả món.

## Tự thử

1. Chạy lại `npm start` để Expo nhận màn mới.
2. Ghi bữa ăn → Tạo món nhiều nguyên liệu. Đặt tên “Món thử”, cả món 2 phần, đã ăn 1 phần.
3. Thêm Thịt bò 100 g, rồi Trứng gà 100 g từ bảng Việt.
4. Theo snapshot hiện tại: cả món 284 kcal; phần đã ăn 142 kcal, protein 17,9 g. Chất thiếu vẫn báo chưa có dữ liệu.
5. Đổi phần đã ăn thành 0,5: calories còn 71. Nhập 3 phần: báo lỗi vì vượt cả món.
6. Xác nhận đã thêm đủ nguyên liệu (kể cả dầu/gia vị), rồi lưu. Home chỉ thêm một món 142 kcal nếu đã ăn 1/2.
7. Reload, mở chi tiết món: vẫn thấy hai nguyên liệu và lượng của cả món.
8. Thử từ Công thức NutriCare; tên món và nguyên liệu gốc hiện để đối chiếu. Tự chọn thực phẩm và lượng tương ứng, không tự phân tích chuỗi công thức.
9. Kiểm tra chữ, ô nhập và nút trên điện thoại, đặc biệt khi bật chữ lớn trong cài đặt hệ thống.

## Giới hạn

Bản nháp chưa lưu sẽ mất khi rời màn hoặc reload. Chưa chỉnh trực tiếp nguyên liệu: bỏ rồi thêm lại. Tối đa 50 nguyên liệu và 100 phần; hỗ trợ phần thập phân. Không ước tính nguyên liệu chưa có trong nguồn; chưa tính hao hụt khi nấu hoặc gợi ý y tế cá nhân. Chưa có tính năng sửa/xóa bữa đã lưu.
