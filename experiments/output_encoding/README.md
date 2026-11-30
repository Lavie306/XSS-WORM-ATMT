# Output Encoding: đối chiếu view Elgg

`check_views.php` nạp **đúng file view đã cài trong image được chọn** và render ba giá trị an toàn ở chế độ PHP CLI không có network hoặc database. Chạy từ thư mục gốc repository trong PowerShell:

```powershell
$probe = (Resolve-Path experiments/output_encoding/check_views.php).Path
docker run --rm --network none --mount "type=bind,source=$probe,target=/probe.php,readonly" xss-lab-web:1.0 php /probe.php
docker run --rm --network none --mount "type=bind,source=$probe,target=/probe.php,readonly" xss-lab-phase8-web:1.0 php /probe.php
```

Baseline xuất thẳng `text.php` và `dropdown.php`; image phòng thủ dùng view gốc với `htmlspecialchars()` nên `<`, `&`, dấu nháy được biểu diễn thành entity. Trình duyệt giải mã entity thành **văn bản**, không tạo phần tử `strong`. Thử nghiệm CLI không đi qua input sanitizer, nhờ đó quan sát riêng lớp output encoding. Dữ liệu database không tham gia probe này. Kết quả HTML/DOM của hồ sơ Elgg được ghi riêng trong báo cáo.

`htmlspecialchars()` phù hợp cho HTML text và giá trị attribute được đặt trong dấu nháy với cờ phù hợp. URL còn cần kiểm soát scheme và quy tắc URL; giá trị đưa vào JavaScript cần cách mã hóa hoặc truyền dữ liệu riêng cho JavaScript. `url.php` chưa có probe độc lập trong Phase 8; không suy kết quả của `text.php` sang mọi ngữ cảnh.
