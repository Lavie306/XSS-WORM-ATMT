# CSP: ba virtual host độc lập

Trang demo đang chạy trên `csp-none.test`, `csp-apache.test` và `csp-php.test` qua proxy loopback cổng 8081. Mỗi script chỉ đổi chữ `blocked` thành `executed` trên trang. `image_www/csp/lab/index.php` có thêm trường hợp nonce sai để so sánh với nonce đúng được tạo bằng `random_bytes()` cho từng response PHP.

Không CSP: mọi script mẫu chạy. Apache: chỉ script cùng origin và `assets-a.test:8081` được phép; nonce do PHP gắn vào HTML không có trong header Apache nên bị chặn. PHP: cùng origin, assets A và inline có nonce đúng chạy; inline không nonce, nonce sai và assets B bị chặn. Bảng quan sát bằng Chrome và header nằm trong `docs/experiment_results.md`.

Elgg 3.3.3 hiện phát inline boot scripts. Chính sách `script-src 'self'` chặn chúng và có nguy cơ hỏng chức năng. Stack phòng thủ Phase 8 dùng chính sách tương thích có `'unsafe-inline'`; nó giới hạn nguồn script khác origin nhưng **không chặn inline XSS**. Cần kiểm kê/refactor inline script rồi thử nonce/hash trước khi tuyên bố CSP mạnh trên Elgg. CSP cũng không ngăn mọi HTML Injection.
