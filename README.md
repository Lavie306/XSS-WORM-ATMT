# XSS Security Lab

Lab phục vụ môn An toàn máy tính: nghiên cứu luồng dữ liệu trong Elgg, Stored HTML Injection, điều kiện hình thành Stored XSS, nguyên lý XSS Worm ở mức mô phỏng, và các lớp phòng thủ. Dự án phát triển từ [XSS-WORM-ATMT của Lavie306](https://github.com/Lavie306/XSS-WORM-ATMT), giữ nguồn gốc mã được kế thừa. Các file `attacks/` của mẫu chỉ được giữ để truy nguồn; **không chạy chúng**.

## Mục tiêu và phạm vi

- Theo dõi dữ liệu qua form → Apache/PHP/Elgg → MySQL → HTML response → trình duyệt.
- So sánh Elgg baseline với một bản phòng thủ riêng; đánh giá input sanitization, output encoding, CSP và cookie `HttpOnly`.
- Dùng trang độc lập để kiểm tra CSP và mô hình trạng thái để giải thích sự lan truyền. Luồng mặc định không chạy mã tự nhân bản; module opt-in [`experiments/worm_live/`](experiments/worm_live/README.md) mới trình diễn worm thật trên baseline, chỉ phục vụ file `.js` qua loopback và có guard hostname.
- Chỉ truy cập qua `127.0.0.1`; web/DB ở Docker network nội bộ. **Trình duyệt trên Windows vẫn có khả năng truy cập mạng ngoài lab** nếu không được kiểm soát riêng.

Stored XSS end-to-end đã được chứng minh trong module opt-in Phase 10 (`experiments/worm_live/`, chạy 2026-12-01); các phase 7–8 trước đó chỉ mới chứng minh Stored HTML Injection. [Báo cáo thực nghiệm](docs/experiment_results.md) phân biệt từng mức bằng chứng.

## Công nghệ và kiến trúc

| Thành phần | Baseline | Defense |
| --- | --- | --- |
| URL Elgg | `http://elgg-lab.test:8081/` | `http://elgg-lab.test:8082/` |
| Proxy | Nginx `1.30.8-alpine3.24` | Nginx cùng phiên bản |
| Web | Apache 2.4, PHP 7.4, Elgg 3.3.3 từ `handsonsecurity/seed-elgg:original`, với các bản vá yếu hóa của mẫu | Cùng image gốc; giữ input filter và output view gốc |
| Database | Image dựa trên `mysql:8.0.22` | Cùng DB image, datadir riêng |
| Storage | `xss-lab-db-data`, `xss-lab-elgg-data` | `xss-lab-phase8-db-data`, `xss-lab-phase8-elgg-data` |
| Network | `xss-lab-edge` + internal `xss-lab-network` | `xss-lab-phase8-edge` + internal `xss-lab-phase8-internal` |

Chỉ proxy publish `127.0.0.1:8081:80` hoặc `127.0.0.1:8082:80`. Web và DB không publish cổng. Proxy chuyển Host nguyên vẹn tới Apache; web kết nối DB bằng tên service Docker DNS `db`. Sơ đồ và luồng chi tiết: [architecture.md](docs/architecture.md).

## Cấu trúc thư mục

```text
.
├── docker-compose.yml              # Stack baseline
├── .env.example                    # Mẫu cấu hình, không chứa secret thật
├── .gitignore / .dockerignore      # Bảo vệ file runtime/build context
├── image_proxy/lab.conf            # Nginx baseline, chỉ sáu host lab
├── image_www/                      # Elgg baseline, Apache và trang CSP hiện hành
│   ├── elgg/                       # File chép đè từ repository mẫu
│   └── csp/lab/                    # Trang CSP vô hại hiện hành
├── image_mysql/                    # MySQL image, SQL giả lập, init scripts
├── experiments/
│   ├── stored_xss/                # Demo JS độc lập và ghi chú Phase 7.2
│   ├── worm_simulation/           # Mô phỏng trong bộ nhớ, mở file://
│   ├── worm_live/                 # Worm thật opt-in trên baseline: worm.js, server loopback, seed/verify/reset
│   ├── sanitization/              # Quan sát Elgg input filter
│   ├── output_encoding/           # PHP CLI probe dùng view Elgg thật
│   ├── csp/                       # Hướng dẫn ba virtual host
│   └── combined_defense/          # Stack defense độc lập
├── docs/                           # Kiến trúc, triển khai, bảo mật, kết quả, học tập
└── attacks/                         # Mã mẫu cũ; giữ truy nguồn, không dùng
```

`image_www/csp/index.html`, `phpindex.php`, `script_area*.js` là trang mẫu cũ; Virtual Host hiện dùng `/var/www/csp/lab`, `assets-a`, `assets-b`. `image_www/elgg/ajax.js` giống file trong base image và không được Dockerfile hiện tại COPY. Không xóa các file này trong phase tài liệu.

## Cài đặt từ đầu trên Windows

1. Cài Docker Desktop với Linux containers, khởi động Docker Engine; mở PowerShell ở thư mục repository. Kiểm tra `docker version` và `docker compose version`.
2. Kiểm tra cổng `8081` và `8082` chưa bị ứng dụng khác chiếm. Giữ hệ thống cũ ở `8080` nếu đang dùng.
3. Mở Notepad **Run as administrator** để sửa `C:\Windows\System32\drivers\etc\hosts`, thêm:

   ```text
   127.0.0.1 elgg-lab.test csp-none.test csp-apache.test csp-php.test assets-a.test assets-b.test
   ```

   Không tự ánh xạ các tên này tới IP LAN. File hosts chỉ đổi cách máy Windows phân giải tên; Docker DNS giữa các container dùng tên service `db`.
4. Sao chép `.env.example` thành `.env` **chỉ nếu `.env` chưa tồn tại**. Điền hai mật khẩu MySQL ngẫu nhiên, khác nhau; tạo mật khẩu thử nghiệm cho `lab_admin` và bốn người dùng còn lại, rồi tạo hai bcrypt hash bằng PHP 7.4. Hướng dẫn và lệnh an toàn ở [deployment_guide.md](docs/deployment_guide.md). Giữ `.env` ngoài Git, đặt hash trong dấu nháy đơn để Compose không nội suy ký tự `$`.
5. Build và chạy baseline:

   ```powershell
   docker compose config --quiet
   docker compose build web db
   docker compose up -d --no-build
   docker compose ps
   ```

6. Build và chạy defense sau baseline (dùng cùng `.env` nhưng volume riêng):

   ```powershell
   docker compose --env-file .env -f experiments/combined_defense/compose.yml config --quiet
   docker compose --env-file .env -f experiments/combined_defense/compose.yml build web
   docker compose --env-file .env -f experiments/combined_defense/compose.yml up -d --no-build
   docker compose --env-file .env -f experiments/combined_defense/compose.yml ps
   ```

Biến khởi tạo MySQL và hash tài khoản **chỉ có hiệu lực khi datadir mới/trống**. Sửa `.env` sau khi đã có volume không tự đổi mật khẩu database hoặc tài khoản Elgg. Xem hướng dẫn xử lý không cần xóa DB trong [deployment_guide.md](docs/deployment_guide.md).

## Truy cập và chạy demo

| Mục | Địa chỉ hoặc file |
| --- | --- |
| Elgg baseline | `http://elgg-lab.test:8081/` |
| Elgg defense | `http://elgg-lab.test:8082/` |
| Không CSP | `http://csp-none.test:8081/` |
| CSP qua Apache | `http://csp-apache.test:8081/` |
| CSP qua PHP | `http://csp-php.test:8081/` |
| JS cùng origin / khác origin | Các trang CSP tự tải từ `assets-a.test:8081`, `assets-b.test:8081` |
| Demo JS độc lập | Mở `experiments/stored_xss/demo.html` bằng `file://` |
| Mô phỏng worm | Mở `experiments/worm_simulation/index.html` bằng `file://` |
| Worm live (opt-in, baseline) | [experiments/worm_live/README.md](experiments/worm_live/README.md) |

Năm tài khoản giả lập: `lab_admin`, `student_one`, `student_two`, `reviewer`, `observer`. Chỉ dùng mật khẩu thử nghiệm do bạn tự đặt; repository không cung cấp mật khẩu thật. Hướng dẫn từng bước: [demo_guide.md](docs/demo_guide.md).

## Vận hành và dữ liệu

`docker compose ps` cho biết trạng thái baseline; DB phải `healthy`. Dùng cùng lệnh kèm `--env-file .env -f experiments/combined_defense/compose.yml` cho defense. Để dừng mà **giữ volume**, chạy `docker compose stop` cho từng stack; dùng `docker compose up -d` để chạy lại. Không dùng `down -v` khi muốn giữ dữ liệu. Trước reset, backup từng DB riêng; lệnh backup/khôi phục và điều kiện an toàn ở [deployment_guide.md](docs/deployment_guide.md). Không có lệnh reset tự động trong dự án.

## Giới hạn bảo mật và nguồn gốc

Baseline cố ý giữ các bản vá tắt một số phòng thủ để học nguyên nhân gốc; chỉ dùng dữ liệu giả lập trên localhost. Defense có CSP tương thích chứa `'unsafe-inline'`, nên **không chặn inline XSS trên Elgg**. `HttpOnly` đã thấy ở cookie session, chưa kiểm tra cookie remember-me. Chưa kiểm thử đầy đủ AJAX, mọi plugin, mọi ngữ cảnh output; Stored XSS end-to-end đã kiểm chứng trong module opt-in nhưng không suy rộng cho mọi ngữ cảnh. Trình duyệt cần được cô lập riêng khi làm thực nghiệm; network internal của Docker không giới hạn kết nối của trình duyệt Windows. Module `experiments/worm_live/` là opt-in, chỉ dùng baseline `:8081`, chỉ phục vụ `worm.js` trên `127.0.0.1:8000` và không áp dụng cho stack defense.

Nguồn kế thừa: [repository mẫu](https://github.com/Lavie306/XSS-WORM-ATMT), image `handsonsecurity/seed-elgg:original`, Elgg 3.3.3, MySQL 8.0.22, Nginx image đã pin. Tài liệu tham khảo: [Elgg 3.3 về lọc input](https://learn.elgg.org/en/3.3/appendix/faqs/security.html), [Elgg 3.3 về views](https://learn.elgg.org/en/3.3/guides/views.html), [Docker Compose networking](https://docs.docker.com/compose/how-tos/networking/), [Docker Compose volumes](https://docs.docker.com/reference/compose-file/volumes/), [Nginx proxy module](https://nginx.org/en/docs/http/ngx_http_proxy_module.html), [Apache Virtual Hosts](https://httpd.apache.org/docs/2.4/vhosts/), [PHP `htmlspecialchars()`](https://www.php.net/manual/en/function.htmlspecialchars.php), [CSP Level 3](https://www.w3.org/TR/CSP3/). Mã Elgg, htmLawed, Apache, PHP, MySQL, Nginx thuộc các dự án tương ứng; cần kiểm tra giấy phép của từng thành phần và quyền phân phối image/tài liệu gốc trước khi công bố lại. Xem [CHANGELOG](docs/CHANGELOG.md) để biết file nào kế thừa, file nào mới và lý do thay đổi.
