# Bước 13 — Hiểu kết quả phân tích khẩu phần

Mục tiêu: trước khi ghi bữa ăn, biết kết quả được tính thế nào và chất nào chưa thể tính đủ từ nguồn hiện có.

## Thử từng bước

1. Vào **Ghi bữa ăn**, tìm **Thịt bò** trong nguồn thực phẩm Việt rồi chọn món.
2. Nhập **150 g**. Snapshot hiện tại cho kết quả **177 kcal**, **31,5 g protein**, **124,5 mg natri**. Phép tính là dữ liệu trên 100 g nhân 150 rồi chia 100.
3. Mở **Đối chiếu dữ liệu gốc**: đây là số trên 100 g, còn bảng phía trên là số cho 150 g.
4. Mở **Xem dữ liệu còn thiếu**. Đường chưa có số liệu; app không biến dữ liệu thiếu thành 0.
5. Tạo món nhiều nguyên liệu, chia phần và xem calories của cả món cùng phần đã ăn. Mục dữ liệu thiếu chỉ ra tên nguyên liệu chưa có số liệu cho từng chất.
6. Lưu món rồi về Home. Phần tổng ngày chỉ ra món nào làm thiếu dữ liệu. Khi sửa khẩu phần trong lịch sử, phần giải thích cũng được hiển thị.

Với sản phẩm đóng gói, chọn g hoặc ml đúng theo bảng trên nhãn; app không đổi khối lượng thành thể tích. Món nhiều nguyên liệu vẫn chia đều theo số phần và chưa tính hao hụt chế biến.

## Hiểu code

`nutritionCoverage` trong `src/features/meals/nutrition.ts` kiểm tra từng chất và trả về tên các món/nguyên liệu thiếu số liệu. Số 0 được coi là có dữ liệu; `null` hoặc không có trường mới là thiếu.

`NutritionCoverage.tsx` dùng lại List.Accordion và Text của React Native Paper. Thành phần này được dùng ở màn hình chọn khẩu phần, ghép món, sửa món và Home. Không thêm thư viện hay thay cấu trúc dữ liệu đã lưu.

“Đủ x/6 chất” chỉ nói về 6 trường đang theo dõi: protein, carbohydrate, chất béo, chất xơ, đường và natri. Đây không phải điểm sức khỏe, độ tin cậy của nguồn hay danh sách toàn bộ dưỡng chất. Tổng ngày có thể hiển thị phần đã biết với nhãn “chưa đủ”; với món ghép, thiếu ở một nguyên liệu thì tổng chất đó vẫn chưa xác định.

## Kiểm tra

Chạy `node --test tests/meal-storage.test.cjs tests/health.test.cjs` và `npx tsc --noEmit`. Kiểm tra bổ sung đảm bảo số 0 không bị coi là thiếu và nguyên liệu báo thiếu khớp với kết quả tính món ghép. Cần kiểm tra thêm giao diện trên điện thoại, đặc biệt với chữ hệ thống lớn.
