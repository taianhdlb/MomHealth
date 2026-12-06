# Bước 11 — Lịch sử, sửa khẩu phần và khôi phục món đã xóa

## Mục tiêu

Lịch sử chính xác giúp việc tổng hợp dinh dưỡng đáng tin cậy hơn. Màn Home có nút “Lịch sử bữa ăn”. Lịch sử nhóm theo ngày địa phương, mới nhất trước, có tổng calories mỗi ngày.

## Tự thử từng bước

1. Chạy lại `npm start`, mở Home → Lịch sử bữa ăn.
2. Chọn Sửa ở một món từ bảng dữ liệu. Nếu trước đó ghi Thịt bò 100 g (118 kcal), đổi thành 150 g: bản xem trước thành 177 kcal, protein 31,5 g.
3. Nhấn Lưu thay đổi, quay về Home: tổng hôm nay phải cập nhật. Reload: lượng sửa vẫn còn.
4. Với món nhiều nguyên liệu, sửa số phần của cả món và số phần đã ăn. Ví dụ món tổng 284 kcal, chia 2 phần, ăn 0,5 phần → 71 kcal. Số phần ăn không được vượt cả món.
5. Nhấn Xóa: món biến mất khỏi lịch sử đang dùng và tổng ngày tương ứng.
6. Mở Đã xóa → Khôi phục: món trở về đúng ngày ban đầu, tổng cập nhật. Vẫn khôi phục được sau khi đóng/mở app.
7. Thử Hủy sửa: dữ liệu cũ giữ nguyên. Thử lượng 0, số âm hoặc tên trống: không lưu được với món có khẩu phần.

## Đọc code

- `meal-history.tsx`: SectionList của React Native nhóm dữ liệu theo ngày; Paper tạo nút, thẻ và hai mục Lịch sử/Đã xóa. Lỗi đọc/ghi có nút thử lại.
- `MealEditor.tsx`: React Hook Form + Zod quản lý tên, ghi chú, lượng hoặc số phần. Bản xem trước cho thấy calories và dinh dưỡng sau sửa.
- `meal-edit.ts`: thực phẩm đơn lẻ nhân dinh dưỡng với lượng mới/lượng cũ. Món ghép tính lại từ snapshot nguyên liệu của cả món, không nhân tổng đã chia lần nữa. Chất thiếu vẫn là null.
- `meal-storage.ts`: thêm update/delete/restore vào cùng hàng đợi ghi như save. Luôn đọc cả món đã xóa trước khi ghi để không vô tình làm mất chúng. Trường deletedAt đánh dấu xóa; getMeals mặc định chỉ trả món đang dùng nên Home tự loại món đã xóa.

Ngày tạo, id, nguồn và dữ liệu nguyên liệu được giữ nguyên. Không gọi API bên ngoài khi sửa lượng: sử dụng bản dinh dưỡng đã ghi tại thời điểm lưu món.

## Phạm vi

- Sửa tên, ghi chú, lượng g/ml hoặc số phần. Món nhập thủ công ở bước 7–8 vẫn sửa calories trực tiếp.
- Chưa thay thực phẩm, đổi đơn vị, thay nguyên liệu trong món ghép hoặc đổi ngày ghi. Đổi tên chỉ đổi nhãn hiển thị; không đổi danh tính thực phẩm hay dinh dưỡng của nguồn.
- Xóa là đưa vào mục Đã xóa, chưa xóa vĩnh viễn. Dữ liệu vẫn nằm trong kho cục bộ và có thể khôi phục.
- Giữ cỡ chữ lớn từ bước 10, không thêm dependency.
- Bản sửa chưa lưu bị bỏ khi hủy/rời màn. Chưa xử lý nhiều tab cùng sửa một món đồng thời; dùng một tab khi thử.

Kiểm tra: `node --test tests/meal-storage.test.cjs`, `npx tsc --noEmit`, `npx expo export --platform web`.
