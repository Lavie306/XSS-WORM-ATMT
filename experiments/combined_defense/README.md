# Elgg phòng thủ riêng cho Phase 8

Stack này dùng image Elgg gốc và chỉ chép `settings.php` để đọc biến môi trường. Nó **không chép các bản vá làm tắt lọc đầu vào hoặc output encoding** từ baseline. Apache thêm CSP tương thích và `HttpOnly` cho PHP session cookie. Nó dùng database, Elgg data volume và hai network **mới**, độc lập với baseline cổng 8081 và dự án cũ cổng 8080.

Từ thư mục gốc repository:

```powershell
docker compose --env-file .env -f experiments/combined_defense/compose.yml config --quiet
docker compose --env-file .env -f experiments/combined_defense/compose.yml build web
docker compose --env-file .env -f experiments/combined_defense/compose.yml up -d --no-build
docker compose --env-file .env -f experiments/combined_defense/compose.yml ps
```

Truy cập `http://elgg-lab.test:8082/` sau khi ánh xạ `elgg-lab.test` về `127.0.0.1` trong Windows hosts. Có thể đặt `PHASE8_WEB_PORT` trong môi trường trước khi chạy Compose; nếu đổi cổng, tạo lại proxy/web để `ELGG_URL` đồng bộ. Cổng chỉ bind loopback. Web và DB chỉ ở network nội bộ, DB không publish. Các biến mật khẩu đọc từ `.env` gốc; không ghi chúng vào file Phase 8. **Biến khởi tạo MySQL chỉ tác dụng với datadir mới.**

Để dừng mà giữ dữ liệu, dùng `docker compose --env-file .env -f experiments/combined_defense/compose.yml stop`. Để chạy lại, dùng `up -d`. Không dùng `down -v` vì lệnh đó xóa dữ liệu. Bộ thử Phase 8 đã phục hồi hồ sơ và hash của `student_one` trong database riêng sau khi quan sát.

Để tự lặp lại kiểm tra hồ sơ: đăng nhập `student_one` bằng mật khẩu lab của bạn (hash trong `.env` chỉ dùng khi volume Phase 8 được khởi tạo lần đầu), ghi lại Brief description hiện tại, rồi thử lần lượt P/S/H trong `docs/experiment_results.md`. Sau mỗi lần lưu, tải lại hồ sơ và xem HTML response bằng Developer Tools. Đọc giá trị lưu bằng lệnh dưới; chỉ dùng dữ liệu của tài khoản giả lập. Kết thúc bằng việc trả lại Brief description ban đầu qua form và đăng xuất.

```powershell
docker exec xss-lab-phase8-db sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql --protocol=tcp -h 127.0.0.1 -u "$MYSQL_USER" "$MYSQL_DATABASE" --default-character-set=utf8mb4 -e "SELECT value FROM elgg_annotations WHERE owner_guid=56 AND name=\"profile:briefdescription\" ORDER BY id DESC LIMIT 1"'
```

## Giới hạn CSP trên Elgg

Header đang áp dụng `script-src 'self' 'unsafe-inline'`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`. Vì Elgg gốc cần inline boot scripts, `'unsafe-inline'` giữ chức năng hợp lệ nhưng không bảo vệ khỏi inline XSS. Lớp phòng thủ chính của bản này là lọc đầu vào và mã hóa đầu ra từ Elgg gốc. `HttpOnly` đã quan sát trên cookie session, không chứng minh cookie remember-me có cùng cờ. `Secure` không đặt được đúng nghĩa trên HTTP localhost; `SameSite` cần kiểm tra và thiết kế riêng.
