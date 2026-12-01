# Mô phỏng nguyên lý XSS Worm (Phase 7.3)

## Mục đích và phạm vi

Trang tĩnh này minh họa chuỗi **dữ liệu được lưu → người khác xem → trình duyệt diễn giải → trạng thái có thể lan sang hồ sơ tiếp theo**. Đây là mô hình lý thuyết, không phải kiểm thử bảo mật trên Elgg. Mã của trang được viết mới; không chép hay chạy mã trong `attacks/`.

Mở `index.html` trực tiếp bằng trình duyệt (`file://`). Trang chỉ tải `style.css` và `simulation.js` cùng thư mục. Không cần Docker, Elgg, MySQL, tài khoản đăng nhập hoặc Internet. CSP trong HTML từ chối kết nối mạng (`connect-src 'none'`). JavaScript không dùng `fetch`, XHR, WebSocket, cookie, Web Storage hoặc form submit.

## Mô hình dữ liệu

Năm ID `lab_admin`, `student_one`, `student_two`, `reviewer`, `observer` là đối tượng giả lập. Chúng không liên kết với tài khoản Elgg có cùng tên. `student_one` là hồ sơ nguồn giả định. Trạng thái trong bộ nhớ gồm:

| Trường | Ý nghĩa |
| --- | --- |
| `markedProfiles` | Tập hồ sơ mang **cờ mô phỏng**. Không chứa HTML hoặc JavaScript tấn công. |
| `affectedUsers` | Tập người xem đã bị đánh dấu ảnh hưởng giả lập. |
| `views` | Các cặp hồ sơ → người xem để vẽ sơ đồ và đếm lượt. |
| `events` | Dòng giải thích từng bước, chỉ hiển thị qua `textContent`. |

Ở Baseline, khi người chưa bị ảnh hưởng xem một hồ sơ đã đánh dấu, mô hình đánh dấu người xem và hồ sơ của họ. Đây là **chuyển đổi cờ trong bộ nhớ**, không phải sao chép mã hay gửi request. Hồ sơ nguồn có cờ ban đầu nhưng tài khoản nguồn chưa được tính là người bị ảnh hưởng; nhờ đó số liệu phản ánh số người xem mới chịu tác động.

Đổi chế độ hoặc nhấn **Đặt lại trạng thái** sẽ khởi tạo lại toàn bộ trạng thái. Tải lại trang cũng đặt lại vì không có lưu trữ bền vững.

## Trình diễn đề xuất

1. Chọn **Baseline**. Chỉ ra `student_one` là nguồn, số người bị ảnh hưởng bằng 0.
2. Nhấn lần lượt ba nút gợi ý: `student_two` xem `student_one`; `reviewer` xem `student_two`; `observer` xem `reviewer`. Số người bị ảnh hưởng giả lập tăng 0 → 1 → 2 → 3. Các mũi tên là **lượt xem**, không phải HTTP request.
3. Nhấn **Đặt lại trạng thái**. Số liệu quay về ban đầu.
4. Lặp lại chuỗi ở từng chế độ phòng thủ. Số người bị ảnh hưởng vẫn bằng 0 trong mô hình; đọc phần giải thích của chế độ và nhật ký để chỉ ra mắt xích bị ngắt.
5. Dùng các hộp chọn để thử một lượt xem khác. Xem hồ sơ chưa đánh dấu không tạo chuyển trạng thái. Xem lại người đã ảnh hưởng không tăng số người.

## Các chế độ: giả định lý thuyết

| Chế độ | Dữ liệu giả định lúc lưu/hiển thị | Mắt xích bị ngắt |
| --- | --- | --- |
| Baseline | Dữ liệu nguy hiểm giả định tồn tại và được diễn giải thành mã | Không có lớp phòng thủ trong mô hình |
| Input Sanitization | Dấu hiệu nguy hiểm bị loại trước khi lưu | Không còn nội dung dẫn tới thực thi |
| Output Encoding | Dữ liệu vẫn có thể được lưu nhưng các ký tự đặc biệt được mã hóa đúng ngữ cảnh HTML | Trình duyệt hiển thị văn bản thay vì diễn giải mã |
| CSP | Dữ liệu vẫn có thể được lưu nhưng một chính sách phù hợp ngăn JavaScript trái phép | Chặn bước thực thi ở trình duyệt |
| Kết hợp | Áp dụng cả ba lớp | Nhiều cơ hội ngắt chuỗi sự kiện |

Đây là giả định để dạy nguyên lý. Hiệu quả thực tế phụ thuộc vị trí xử lý, ngữ cảnh HTML, chính sách CSP và cách Elgg tạo response. Phase 8 mới kiểm chứng các cơ chế phòng thủ trên môi trường lab.

## Kiến thức cần giải thích

- **Stored XSS**: dữ liệu nguy hiểm được lưu và về sau xuất hiện trong HTML response; nếu trình duyệt diễn giải nó như mã, người xem có thể chịu tác động. Một trường hợp Stored XSS riêng lẻ chưa nhất thiết tự lan.
- **XSS Worm**: thêm khả năng làm cho một hồ sơ hoặc nội dung tiếp theo mang cùng hành vi, tạo chuỗi qua nhiều lượt xem. Khả năng này làm phạm vi ảnh hưởng tăng theo quan hệ xem hồ sơ. Mô hình chỉ biểu diễn khả năng ấy bằng cờ trạng thái.
- **Trình duyệt, session, origin**: trình duyệt xử lý HTML và JavaScript trong origin của trang. Khi người dùng đã đăng nhập, trình duyệt có thể tự gửi cookie phiên cho request hợp lệ cùng origin. Demo này không có session, cookie hay request.
- **CSRF protection**: token và kiểm tra nguồn request nhằm cản một trang khác tạo action trái phép. XSS chạy trong origin bị ảnh hưởng có thể tương tác với trang theo quyền người dùng; vì vậy CSRF protection không thay thế việc ngăn dữ liệu bị diễn giải thành mã.
- **HttpOnly**: ngăn JavaScript đọc cookie mang cờ này; nó không tự ngăn JavaScript chạy và không ngăn trình duyệt tự đính kèm cookie vào request cùng origin.
- **Input Sanitization** giảm hoặc loại nội dung nguy hiểm trước lưu; **Output Encoding** giữ dữ liệu là văn bản tại ngữ cảnh xuất; **CSP** là lớp hạn chế thực thi ở trình duyệt. Chúng bổ sung cho nhau, không có lớp nào nên được suy luận là bảo vệ tuyệt đối từ mô hình này.

## Giới hạn

Sơ đồ không mô phỏng request thật, parser HTML, cách Elgg xác thực, mạng xã hội thực tế, thời gian phiên, hay sự khác biệt giữa các trình duyệt. Nó không chứng minh Elgg hiện có lỗ hổng hoặc một biện pháp phòng thủ đã được triển khai đúng. Không dùng kết quả mô phỏng như kết quả kiểm thử bảo mật Phase 8.
