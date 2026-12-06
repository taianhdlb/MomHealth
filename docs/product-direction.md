# Định hướng MomHealth

Mục tiêu đã thống nhất với người dùng: xác định calories và thành phần dinh dưỡng của món ăn từ dữ liệu máy chủ bên ngoài, tính theo khẩu phần thực tế, tổng hợp theo bữa/ngày và kết hợp thông tin sức khỏe để đưa ra gợi ý phù hợp.

Nhập calories thủ công ở bước 7–8 chỉ phục vụ dựng khung. Đây không phải luồng chính của sản phẩm.

## Nguyên tắc phát triển

- Ưu tiên framework/library đã có; hướng dẫn người dùng đang học theo từng bước.
- Ưu tiên người trung niên: cỡ chữ tăng 2 đơn vị so với theme Paper ban đầu, giữ font scaling hệ thống và tránh cắt chữ khi xuống dòng.
- Nội dung trong app phải là nội dung sản phẩm: ngắn gọn, chuyên nghiệp; không chèn lời trao đổi với người học, số bước phát triển, giải thích code hoặc các đoạn diễn giải lặp lại. Hướng dẫn học tập để trong tài liệu. Giữ đơn vị, nguồn, trạng thái dữ liệu và thông tin riêng tư cần thiết.
- Giữ phần kết nối nguồn dữ liệu riêng với giao diện và phép tính để dễ thay nguồn.
- Lưu nguồn, mã món, khẩu phần và bản dinh dưỡng tại thời điểm ghi bữa ăn.
- Phân biệt dữ liệu thiếu với giá trị bằng 0. Không suy diễn dinh dưỡng từ tên món hoặc calories.
- Không tự nhận rằng tên món hay ảnh đủ để xác định chính xác công thức và khối lượng.
- Nguồn thực phẩm đóng gói chỉ là bước tích hợp đầu tiên, chưa thay thế cơ sở dữ liệu món Việt, nguyên liệu và công thức.
- Gợi ý sức khỏe cá nhân cần dữ liệu đầy đủ và quy tắc được kiểm chứng; chưa đưa gợi ý cá nhân dựa trên dữ liệu mẫu.

## Trình tự ưu tiên

1. Tra cứu dữ liệu bên ngoài và tính dinh dưỡng theo khẩu phần.
2. Mở rộng nguồn phù hợp món Việt và bữa ăn nhiều nguyên liệu.
3. Tổng hợp dinh dưỡng và thông tin sức khỏe thực tế.
4. Xây gợi ý phù hợp, có căn cứ và thể hiện mức độ chắc chắn.

Các chức năng lịch sử, sửa/xóa và đồng bộ phục vụ luồng chính này.

## Mốc bàn giao bản thử nghiệm

Đã gộp hồ sơ/mục tiêu, báo cáo 7/30 ngày, nhận xét theo dữ liệu và tải lại hai nguồn GitHub vào một đợt hoàn thiện. Xem `docs/final-mvp-handoff.md` để biết kết quả kiểm tra và giới hạn. Không gọi bản thử nghiệm là bản đã phát hành hoặc hệ thống tư vấn điều trị; không áp lại mục tiêu calories mẫu.

## Nguồn người dùng đã chọn

- Open Food Facts: thực phẩm đóng gói.
- technoob05/NutriCare_Agents: dữ liệu công thức/nguyên liệu, CSV không có số liệu dinh dưỡng.
- nguyenkhangme/Vietnamese-Food-Nutrition-Analysis: bảng thực phẩm có số liệu dinh dưỡng.

Đọc `docs/vietnam-data-sources.md` để biết snapshot, giới hạn và quy tắc chuyển dữ liệu. Không mô tả dữ liệu công thức NutriCare là bảng calories có sẵn.
