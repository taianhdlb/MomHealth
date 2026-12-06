# Bước 9 — Dinh dưỡng từ Open Food Facts

## Mục tiêu

Đọc `docs/product-direction.md` trước khi phát triển tiếp. Luồng chính là tìm thực phẩm → chọn đúng sản phẩm → nhập khẩu phần → lấy calories và chất dinh dưỡng → lưu → tổng hợp trên Home.

Người dùng đã chọn Open Food Facts làm nguồn đầu tiên. Không cần API key. Đây là nguồn thực phẩm đóng gói, chưa giải quyết đầy đủ món Việt nấu sẵn hoặc nhận diện món từ ảnh.

## Đọc code theo từng phần

1. `food-api.ts`: gọi tìm kiếm khi nhấn nút, nhận JSON và dùng Zod kiểm tra. Chuyển dữ liệu nguồn thành kiểu `Food` để màn hình không phụ thuộc cấu trúc API. Lấy 20 kết quả đầu, bỏ bản ghi thiếu calories/tên/mã. Cache 5 phút và giãn truy vấn ít nhất 6,5 giây.
2. `FoodSearch.tsx`: Paper Searchbar/List hiển thị tìm kiếm, đang tải, lỗi, không có kết quả. Hủy yêu cầu cũ khi đổi từ khóa hoặc rời màn; hết 20 giây báo chậm để thử lại.
3. `FoodPortionForm.tsx`: React Hook Form + Zod kiểm tra lượng dùng và đơn vị. Không nhập calories bằng tay. Phải chọn g/ml đúng với bảng trên nhãn. Không chuyển khối lượng sang thể tích hay tự suy đoán công thức sau pha chế.
4. `nutrition.ts`: mỗi chất được nhân với lượng dùng / 100. Protein, carbohydrate, chất béo, chất xơ, đường dùng g; natri dùng mg. Dữ liệu thiếu giữ `null`; không biến thành 0.
5. `meal-schema.ts` và `meal-storage.ts`: lưu dinh dưỡng đã tính, nguồn, mã sản phẩm, lượng và đơn vị. Trường mới là optional để giữ khả năng đọc dữ liệu bước 8.
6. `TodayMeals.tsx`: cộng số liệu đã ghi của hôm nay. Tổng chất có nhãn “chưa đủ” nếu bất kỳ món nào thiếu dữ liệu. Đã bỏ bảng dinh dưỡng mẫu và gợi ý chất xơ mẫu trên Home.

Ví dụ toán học: một sản phẩm có 200 kcal và 10 g protein / 100 g. Ăn 150 g thì 200 × 150 / 100 = 300 kcal, protein = 15 g. Đây là ví dụ kiểm tra công thức, không phải dữ liệu sản phẩm cụ thể.

Không thêm dependency: dùng fetch/AbortController có sẵn, cùng Paper, React Hook Form và Zod đã cài.

## Tự thử

1. Chạy `npm start`, vào “Ghi bữa ăn”.
2. Tìm `Nutella` hoặc tên nhãn hiệu trên sản phẩm bạn có; nhấn “Tìm sản phẩm”. Danh sách cần mạng và có thể thay đổi theo nguồn.
3. Chọn đúng mã/sản phẩm. Xem nguồn nếu cần đối chiếu.
4. Chọn g nếu nhãn ghi theo 100 g; chọn ml nếu theo 100 ml. Nhập 30 rồi thử 60: calories và các chất đã biết phải tăng gấp đôi.
5. Để trống, nhập 0 hoặc số âm: không lưu được. `30,5` và `30.5` đều dùng được.
6. Lưu → Home hiện khẩu phần và tổng mới. Reload → số liệu vẫn còn.
7. Nếu có món cũ nhập tay, các chất sẽ hiển thị “chưa đủ” hoặc “Chưa có dữ liệu”.
8. Thử mất mạng hoặc từ khóa không có kết quả: thấy thông báo, không tự thay bằng dữ liệu mẫu.

## Giới hạn và việc tiếp theo

- Dữ liệu cộng đồng có thể thiếu/sai. Cần đối chiếu nhãn; không đưa khuyến nghị sức khỏe cá nhân ở bước này.
- Chỉ hỗ trợ giá trị của sản phẩm như nguồn cung cấp; cần chú ý dạng khô và sau pha chế. Nguồn chưa cho đơn vị g/ml đáng tin cậy trong luồng này nên người dùng xác nhận theo nhãn.
- Chưa có nhận diện ảnh, tách công thức món Việt, quét mã vạch hoặc phân trang. Không có kết quả phù hợp thì thử từ khóa/nguồn khác, không đoán thành phần.
- Tìm tên dùng endpoint CGI vì API v2 không hỗ trợ tìm văn bản tự do; tách trong adapter để chuyển sang Search-a-licious khi phù hợp.
- Chỉ gửi từ khóa tìm sản phẩm tới Open Food Facts; bữa ăn và thông tin sức khỏe tiếp tục lưu cục bộ.
- API có giới hạn truy cập theo IP. Khi phát hành cần đăng ký thông tin ứng dụng/contact theo hướng dẫn của nguồn; browser có thể không cho tự đặt User-Agent, khi đó cần proxy máy chủ để nhận diện ứng dụng nhất quán.
- Cần giữ ghi nguồn/ODbL khi dùng dữ liệu. Chưa có đồng bộ hay mã hóa kho cục bộ.

Tài liệu nguồn: https://openfoodfacts.github.io/openfoodfacts-server/api/ và https://openfoodfacts.github.io/openfoodfacts-server/api/tutorial-off-api/

Kiểm tra: `npx tsc --noEmit`, `node --test tests/meal-storage.test.cjs`, `npx expo export --platform web`.
