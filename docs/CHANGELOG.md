# CHANGELOG — XSS Security Lab

Mốc tổng kết: 2026-11-30. Repository gốc: [Lavie306/XSS-WORM-ATMT](https://github.com/Lavie306/XSS-WORM-ATMT). Đây là changelog theo **phase của đề tài**, không hàm ý các thay đổi đã được commit. Worktree còn thay đổi chưa commit; không push. File `attack/` và các file CSP mẫu cũ giữ để truy nguồn, không chạy hay xóa.

| Phase | Công việc và file | Lý do | Kiểm tra / vấn đề / cách xử lý |
| --- | --- | --- | --- |
| 1 — Audit | Đọc cấu trúc mẫu, Dockerfile, Compose, Apache, Elgg, SQL; **không sửa file** | Xác định mã kế thừa, bản vá yếu hóa, IP/domain/credential cũ | Phát hiện IP tĩnh, credential trong Dockerfile MySQL, file attack và CSP cũ. Đây là phân tích, không có phép thử vận hành mới của phase này trong tài liệu cuối. |
| 2 — Thiết kế | Chọn định danh `xss-security-lab`, hostname `.test`, service `web`/`db`, network/volume; **không sửa file** | Thiết kế khác biệt kỹ thuật, localhost và dữ liệu giả | Đối chiếu cấu hình trước khi triển khai; cổng sau đó đổi từ 8080 dự kiến sang 8081 để không dừng Elgg cũ. |
| 3 — `image_www` | Sửa `image_www/Dockerfile`, `apache_elgg.conf`, `apache_csp.conf`, `elgg/settings.php`; tạo `image_www/csp/lab/`, `assets-a/`, `assets-b/` | Giữ base image Elgg, chuyển URL/DB sang env, trang CSP vô hại; giữ các bản vá XSS baseline có chủ đích | Apache configtest/build đã được kiểm tra ở các phase sau. `ajax.js` mẫu trùng file gốc nên không COPY nữa; các file input/output yếu hóa vẫn chỉ ở baseline. |
| 4 — `image_mysql` | Sửa `Dockerfile`, `elgg.sql`; tạo `00-validate.sh`, `20-configure-lab.sh` | Giữ MySQL 8.0.22; dữ liệu/tài khoản giả, bcrypt từ env, site secret mới, không lưu credential trong image | Init DB và healthcheck đã chạy thành công ở stack hiện tại. Biến init chỉ áp dụng datadir trống; không tự xóa volume. |
| 5 — Compose | Sửa `docker-compose.yml`, `.gitignore`; tạo `.env.example` | Bỏ `version`/IP tĩnh, dùng Docker DNS, named volumes, loopback, healthcheck, env riêng tư | `docker compose config --quiet` đạt. Đổi cổng theo yêu cầu từ 8080 dự kiến sang `WEB_PORT=8081`. |
| 6 — Tích hợp | Đồng bộ ELGG_URL/cổng trong Compose, Apache/PHP/CSP; rà SQL và không thấy URL cổng cần sửa | Giữ container Elgg cũ ở 8080, dùng 8081 cho lab | Stack baseline hiện đang chạy, DB healthy. URL và CSP được kiểm tra qua proxy ở Phase 8. |
| 7.1 — Luồng dữ liệu | Phân tích form, action, session, lưu/đọc profile; tài liệu báo cáo lúc đó | Hiểu luồng trước thực nghiệm XSS | Kiểm tra hồ sơ bằng văn bản thường; không triển khai mã tấn công. |
| 7.1.1 — Network isolation | Tạo `image_proxy/lab.conf`, sửa Compose thành `proxy`/`web`/`db`, edge + internal | Giữ khả năng truy cập Windows nhưng hạn chế đường ra của web/DB | Phase 8 kiểm lại network membership, không default route của web/DB, chỉ proxy publish loopback. Browser Windows vẫn cần cô lập riêng. |
| 7.2 — Stored XSS an toàn | Tạo `experiments/stored_xss/demo.html`, `README.md` | So dữ liệu văn bản, ký tự đặc biệt, markup và JS vô hại ở trang riêng | Phase 7.2 thấy baseline lưu/hiển thị markup; **chưa chứng minh JS chạy trong Elgg**. Hồ sơ thử nghiệm đã khôi phục. |
| 7.3 — Worm mô phỏng | Tạo `experiments/worm_simulation/index.html`, `style.css`, `simulation.js`, `README.md` | Mô phỏng lan truyền bằng cờ trạng thái, không request/sao chép mã | Chrome test nút, reset, 5 chế độ và không request ngoài demo trong phiên kiểm tra. Đây là lý thuyết, không phải Elgg. |
| 8 — Phòng thủ | Tạo `experiments/combined_defense/*`, `sanitization/README.md`, `output_encoding/*`, `csp/README.md`, `docs/experiment_results.md`, `.dockerignore`; thêm nonce sai vào `image_www/csp/lab/index.php` | Defense tách DB/volume; giữ Elgg input/output gốc; so DB, HTML, DOM, CSP; chặn `.env` khỏi build context | Build/Apache/PHP/Compose đạt; login/edit/logout, DB/DOM, ma trận CSP đã kiểm tra. CSP Elgg phải dùng `'unsafe-inline'` để giữ inline boot scripts, nên chưa là phòng thủ inline mạnh. |
| 9 — Tài liệu cuối | Tạo `README.md`, `docs/architecture.md`, `vulnerability_analysis.md`, `deployment_guide.md`, `demo_guide.md`, `study_guide.md`, `CHANGELOG.md`; rà `experiment_results.md`; bổ sung `PHASE8_WEB_PORT` vào `.env.example` | Để người mới triển khai, thuyết trình và phân biệt bằng chứng với mô phỏng | Kiểm tra nhất quán Compose/URL, Git ignore, build context, tài nguyên đang chạy; không đổi code ứng dụng, không xóa dữ liệu. |

## Khác biệt có giá trị so với mẫu

| Repository mẫu | Dự án hiện tại | Ý nghĩa |
| --- | --- | --- |
| Hai service web/MySQL, IP tĩnh `10.9.0.5/.6` | Proxy/web/DB; Docker DNS `db`; edge + internal network | Tách lối vào khỏi xử lý và DB, không phụ thuộc IP container |
| Publish web cổng 80; MySQL dùng bind mount | Proxy bind `127.0.0.1:8081`/`:8082`; DB không publish; named volumes riêng | Giới hạn phạm vi truy cập, bền vững và tách dữ liệu đối chứng |
| Credential MySQL hardcode trong Dockerfile | `.env` riêng tư, `.env.example`, init validation, hash qua env | Không đưa secret mới vào image/Git; cần hiểu giới hạn init datadir |
| SQL mẫu và site secret cũ | Tài khoản/dữ liệu giả lập; site secret sinh mới khi init | Dữ liệu có thể giảng giải, tránh tái dùng bí mật mẫu |
| Elgg bản vá yếu hóa, trang CSP mẫu và file attack | Baseline giữ bản vá để đối chứng; defense kế thừa file gốc; CSP demo vô hại; attack chỉ lưu truy nguồn | So sánh nguyên nhân và phòng thủ mà không chạy worm thực |
| Không có trang mô phỏng trạng thái | Mô hình 5 tài khoản và 5 chế độ trong bộ nhớ | Giải thích cơ chế lan truyền mà không gửi request hoặc sửa tài khoản |
| Chưa có hệ thống tài liệu tái lập | README, kiến trúc, triển khai, kết quả, demo và học tập | Phân biệt kết quả thực nghiệm, mô phỏng và phần chưa xác minh |

**Thành phần kế thừa:** Elgg/PHP/Apache từ `handsonsecurity/seed-elgg:original`, MySQL 8.0.22, các file Elgg chép đè baseline và `attack/` từ repository mẫu. **Thành phần mới:** Compose/proxy/network/volume design, cấu hình env/init, CSP demo hiện hành, defense stack, các demo an toàn và tài liệu. Các giấy phép/quyền phân phối của image và tài liệu bên thứ ba cần được kiểm tra trước khi phát hành rộng rãi.
