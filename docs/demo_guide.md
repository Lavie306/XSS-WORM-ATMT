# Kịch bản trình diễn an toàn

Chuẩn bị: Docker Desktop chạy; baseline `docker compose ps` và defense `docker compose --env-file .env -f experiments/combined_defense/compose.yml ps` đều có DB `healthy`. Windows hosts trỏ sáu tên lab về `127.0.0.1`. Dùng browser profile riêng, tài khoản giả lập, chỉ truy cập host lab; Docker internal network **không** chặn kết nối ra ngoài của browser Windows. Không mở/chạy `attacks/`. Trước khi sửa hồ sơ, ghi lại Brief description của chính tài khoản để trả lại sau phần trình diễn.

| Bước | URL/file và thao tác | Điều đã xác minh / điều cần nói |
| --- | --- | --- |
| 1. Kiến trúc | Mở [architecture.md](architecture.md), chỉ sơ đồ hai proxy, hai web/DB/volume | Hai stack độc lập; `web` → `db` bằng Docker DNS; proxy publish loopback. |
| 2. Baseline | `http://elgg-lab.test:8081/` | Profile `student_one` trả HTTP 200 trong kiểm tra Phase 8; web/DB không publish trực tiếp. |
| 3. Luồng hồ sơ | Đăng nhập `student_one` với mật khẩu lab của bạn; mở `/profile/student_one/edit`; chỉ ra `briefdescription`, token và GUID trong form; gửi văn bản thường rồi tải lại `/profile/student_one` | Phase 7.1/8 đã quan sát form → action → DB → response. Đừng hiển thị giá trị token trên slide/log. |
| 4. HTML Injection vô hại | Trên **chính hồ sơ giả lập**, dùng `<strong id="lab-markup">LAB_MARKUP</strong>` hoặc đọc bảng Phase 7.2 trong [experiment_results.md](experiment_results.md) | Phase 7.2 đã quan sát baseline lưu markup và tạo phần tử `strong`. Đây là HTML Injection; **không gọi là Stored XSS end-to-end đã chứng minh**. Trả lại giá trị hồ sơ ban đầu. |
| 5. JavaScript demo riêng | Mở `experiments/stored_xss/demo.html` bằng `file://` trong browser profile lab | Script chỉ đổi `not executed` → `executed` trong DOM trang riêng. Không có phiên Elgg, request hoặc sửa dữ liệu. Demo này khác bước 4. |
| 6. Worm mô phỏng | Mở `experiments/worm_simulation/index.html` bằng `file://`; nhấn ba bước gợi ý, Reset, thử các chế độ phòng thủ | Browser test Phase 7.3 đã thấy số người ảnh hưởng giả lập 0 → 1 → 2 → 3, Reset về 0; đây là **mô phỏng cờ trong bộ nhớ**, không lan truyền mã. |
| 7. Ba CSP host | `http://csp-none.test:8081/`, `http://csp-apache.test:8081/`, `http://csp-php.test:8081/`; xem các span và header trong Developer Tools | Chrome Phase 8 đã thấy ma trận ở [experiment_results.md](experiment_results.md): không CSP chạy mọi script mẫu; Apache chặn inline và assets B; PHP cho nonce đúng, chặn nonce sai/inline không nonce/assets B. Nonce PHP thay theo response. |
| 8. Defense | `http://elgg-lab.test:8082/`; đăng nhập `student_one`, thử P/S/H trong [experiment_results.md](experiment_results.md) trên chính hồ sơ | Phase 8 đã quan sát DB/HTML/Chrome DOM: input filter biến ký tự đặc biệt thành entity; markup hợp lệ được lưu nhưng output view hiển thị như văn bản. Trả lại Brief description ban đầu. |
| 9. So sánh | Chạy probe `experiments/output_encoding/check_views.php` theo [README](../experiments/output_encoding/README.md); mở bảng DB/DOM trong kết quả | Cùng bộ P/S/H cho hai image ở PHP CLI; phân biệt đầu vào lưu với đầu ra mã hóa. CSP demo không phải CSP mạnh trên Elgg. |
| 10. Kết luận | Mở [vulnerability_analysis.md](vulnerability_analysis.md), mục phòng thủ nhiều lớp | Nêu bằng chứng, giả định, giới hạn; Elgg defense vẫn có `'unsafe-inline'`, chưa kiểm thử hết AJAX/plugin, chưa chứng minh Stored XSS end-to-end. |

Nếu không muốn thay đổi bất kỳ hồ sơ nào trong buổi trình diễn, dùng ảnh chụp/bảng kết quả đã ghi trong tài liệu cho bước 3, 4, 8; chỉ demo read-only và các trang độc lập. Khi thao tác trực tiếp, chỉ dùng tài khoản `student_one` của môi trường tương ứng, không sửa hồ sơ người khác. Không hiển thị `.env`, mật khẩu, cookie hoặc token.

**Phân biệt bằng chứng:** kết quả trang CSP và DOM hồ sơ là quan sát trình duyệt; dữ liệu DB Phase 8 được đọc từ MySQL; trang worm là mô phỏng lý thuyết; JS trang `file://` không phải bằng chứng JavaScript đã chạy trong Elgg. `assets-a.test` và `assets-b.test` chỉ phục vụ script đổi chữ, không gửi dữ liệu ra ngoài.

## Tùy chọn: worm live (opt-in, chỉ baseline)

Khi bài tập yêu cầu trình diễn worm thật, dùng module [`experiments/worm_live/`](../experiments/worm_live/README.md): phục vụ `worm.js` trên `127.0.0.1:8000`, cài payload vào Brief Description của `student_one` bằng `tools/seed.py`, rồi đăng nhập từng nạn nhân để quan sát lan truyền. Module này **sửa hồ sơ của các tài khoản nạn nhân**; chạy `tools/reset.py` sau demo. Không áp dụng cho stack defense `:8082` và không thay thế luồng trình diễn an toàn ở trên. Kịch bản quay chi tiết: [`experiments/worm_live/DEMO_SCRIPT.md`](../experiments/worm_live/DEMO_SCRIPT.md).
