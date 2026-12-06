# Hai nguồn dữ liệu Việt cho MomHealth

## Kết quả tích hợp

- `Vietnamese-Food-Nutrition-Analysis`: 162 thực phẩm, dùng cho tra cứu và ghi khẩu phần. Bảng có calories, protein, chất béo, carbohydrate, chất xơ, natri và một số vi chất khác. MomHealth hiện dùng các trường phù hợp bảng dinh dưỡng hiện có; đường không có nên để thiếu dữ liệu.
- `NutriCare_Agents`: CSV chứa 2.350 bản ghi tên món, nguyên liệu và nội dung công thức; không có cột calories hay chất dinh dưỡng. Nhập 2.345 bản ghi đủ tên/nguyên liệu vào mục Công thức, bỏ 5 dòng thiếu. Không tự gán calories cho công thức.
- Open Food Facts vẫn có ở mục Đóng gói; màn Ghi bữa ăn mở mặc định ở Dữ liệu Việt.

## Nguồn và phiên bản

1. https://github.com/technoob05/NutriCare_Agents
   - Commit: `d0993d0cc48b777ba70479877627fa54a10459fe`
   - File: `public/data/vn_food_translated.csv`
   - Bản gốc: `data/sources/nutricare.csv`.
2. https://github.com/nguyenkhangme/Vietnamese-Food-Nutrition-Analysis
   - Commit: `3e62770d874a6665137b9fd6fe25b63ff016556d`
   - File: `data/data.csv`
   - Bản gốc: `data/sources/vietnam-food.csv`.

README nguồn thứ hai dẫn Bảng thành phần thực phẩm Việt Nam 2007 (Bộ Y tế/Viện Dinh dưỡng), và bảng Excel được trích bởi thehinh.com. Tài liệu gốc ghi giá trị trên 100 g phần ăn được: https://www.fao.org/fileadmin/templates/food_composition/documents/pdf/VTN_FCT_2007.pdf . CSV trích xuất không được coi là đã đối chiếu toàn bộ với PDF, cũng không phải toàn bộ bảng gốc.

Hai repository có MIT LICENSE; bản giấy phép và thông báo tác giả được giữ trong `data/sources`. Giấy phép repository không tự xác minh nguồn gốc/quyền của mọi nội dung công thức mà tác giả đã thu thập. Dữ liệu hiện phục vụ bản học tập; cần làm rõ nguồn công thức trước khi phân phối thương mại.

## Quy tắc chuyển dữ liệu

- Đọc CSV bằng parser có sẵn của PowerShell, không tự tách theo dấu phẩy vì nguyên liệu có dấu phẩy và dấu nháy.
- `8,6` thành 8.6, không cắt bỏ phần thập phân.
- `Natri (mg)` của Muối có giá trị `39 g`: đổi thành 39000 mg; các giá trị natri đã là mg được giữ nguyên, không nhân thêm 1000.
- Bảng có nhiều số 0 nhưng không đủ thông tin để phân biệt thiếu dữ liệu với 0 thực. Để thận trọng, số 0 ở các chất dinh dưỡng chuyển thành `null` trong dữ liệu ứng dụng; số gốc vẫn giữ trong CSV. Đây là chính sách của MomHealth, không phải khẳng định tất cả số 0 trong nguồn đều thiếu. Calories 0 vẫn được giữ nếu có.
- Công thức NutriCare giữ nguyên tên/nguyên liệu; không tự phân tích “1M”, “1 trái”, dầu ăn vừa đủ hoặc số phần. Một số chuỗi nguyên liệu bị lặp trong nguồn; không tự nhân thành hai lần khối lượng.
- Mã bản ghi dựa vào dòng của snapshot; không tự cập nhật nguồn. Cập nhật phiên bản sau phải có kế hoạch giữ mã cũ cho lịch sử.
- Ghi thực phẩm Việt chỉ dùng gram phần ăn được, không cho chọn ml. Không coi gạo là cơm, bánh phở là cả tô phở, hay nguyên liệu sống là món chín.

## Cách vận hành

App có JSON chuẩn hóa kèm sẵn để tra offline. Màn Nguồn dữ liệu đã thêm nút tải trực tiếp hai CSV từ raw.githubusercontent.com, chuẩn hóa bằng Papa Parse và lưu trên thiết bị. Dữ liệu vẫn cố định theo hai commit nêu trên; không chạy API, AI, Firebase hay backend của tác giả. Tải lại không có nghĩa là lấy nhánh mới nhất.

Chạy lại nhập dữ liệu bằng `./scripts/import-food-sources.ps1` từ thư mục MomHealth. Script chỉ đọc hai CSV đã tải, xuất JSON và manifest có commit/hash/count. Không tự tải phiên bản mới.

## Tự thử trong app

1. Chọn Ghi bữa ăn → Dữ liệu Việt → Thực phẩm.
2. Tìm `thit bo` (không dấu vẫn được), chọn Thịt bò, nhập 150 g.
3. Theo bảng đã nhập, kết quả phải là 177 kcal, 31,5 g protein, 5,7 g chất béo và 124,5 mg natri. Đây là giá trị của bản ghi nguồn, không khẳng định mọi loại thịt bò có cùng thành phần.
4. Lưu, kiểm tra Home ghi nguồn Bảng thực phẩm Việt và reload vẫn còn.
5. Quay lại Dữ liệu Việt → Công thức, tìm `ca trung`: xem tên và nguyên liệu từ NutriCare. Mục này chưa cho lưu calories khi chưa có định lượng đầy đủ.
6. Mục Đóng gói (OFF) vẫn tra cứu như bước 9, cần mạng.

Luồng ghép công thức đã có: xác nhận từng thực phẩm, nhập khối lượng nguyên liệu và số phần ăn để tính tổng món. Bộ 162 thực phẩm chưa đủ bao phủ mọi nguyên liệu trong 2.345 công thức.
