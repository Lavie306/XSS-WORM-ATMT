# Kế hoạch sản phẩm nộp bài (10 phút)

> Tài liệu này là kịch bản thuyết trình và ghi hình cho **mô hình mô phỏng an toàn** hiện có. Bằng chứng worm thật nằm ở module opt-in `experiments/worm_live/` (Phase 10), không thay thế bằng kịch bản này.

## Trạng thái đối chiếu yêu cầu

| Sản phẩm/yêu cầu | Trạng thái | Bằng chứng/việc còn lại |
|---|---|---|
| Phân tích Stored XSS end-to-end trên Elgg | Đã xác minh (Phase 10) | `experiments/worm_live/` + `tools/browser_check.mjs`: `worm.js` 200, About me đổi, Brief Description chứa payload, kết bạn attacker trên `student_two` và `reviewer`. |
| Worm tự sửa hồ sơ/kết bạn | Có (opt-in): `experiments/worm_live/` | Luồng mặc định vẫn dùng mô phỏng cờ trạng thái; module live chỉ chạy trên baseline `:8081` và có `reset.py`. |
| Mô phỏng chuỗi student_one → student_two → người xem tiếp theo | Có | `experiments/worm_simulation/index.html`; trình diễn các bước gợi ý và trạng thái. |
| So sánh lớp phòng thủ | Có mô hình và một số thực nghiệm riêng | Phân biệt kết quả đo trên Elgg, CSP demo, PHP CLI và mô phỏng; không gộp thành một kết luận. |
| Video và PowerPoint | Chưa tạo | Quay theo kịch bản dưới đây; tạo slide trong PowerPoint và chèn ảnh chụp thật. |
| Phân công nhóm | Cần nhóm bổ sung | Thay các vai trò mẫu bằng tên thật và phần việc đã thực hiện; không tự suy đoán. |
| Đường dẫn video unlisted | Chưa có | Chỉ điền sau khi nhóm tự tải video lên YouTube và xác nhận chế độ Unlisted. |

## Dàn ý PowerPoint 10 phút

### Slide 1 — Tên đề tài và thành viên (0:30)
- Đề tài: Stored XSS và mô hình lan truyền của XSS worm.
- Môn học, lớp, nhóm, thành viên.
- Ảnh: trang mở đầu lab hoặc sơ đồ tổng quan; không chụp mật khẩu/token.

### Slide 2 — Mục tiêu và phạm vi (0:45)
- Mục tiêu: theo dõi luồng dữ liệu profile, phân biệt HTML injection với XSS, giải thích điều kiện để worm lan truyền.
- Phạm vi lab: dữ liệu giả lập, hai stack localhost, defense đối chứng.
- Nêu rõ: luồng mặc định dùng mô phỏng; module opt-in `experiments/worm_live/` mới chạy worm thật trên baseline.

### Slide 3 — Kiến trúc (1:00)
- Trình duyệt → Nginx proxy → Apache/PHP/Elgg → MySQL.
- Baseline `127.0.0.1:8081`; defense `127.0.0.1:8082`; DB/web không publish trực tiếp.
- Nhấn mạnh browser Windows không tự bị cô lập khỏi Internet chỉ vì Docker dùng internal network.
- Ảnh: sơ đồ từ `docs/architecture.md` và `docker compose ps` đã che thông tin nhạy cảm.

### Slide 4 — Luồng dữ liệu profile (1:00)
- Form chỉnh sửa → action Elgg → input processing → lưu annotation/metadata → output view → HTML response → DOM.
- So sánh baseline và defense theo bằng chứng đã thu thập.
- Ảnh: form/response hoặc bảng kết quả, che token/session và dữ liệu không cần thiết.

### Slide 5 — Payload length và external script: nguyên lý (1:00)
- Brief Description có giới hạn độ dài; bài giảng dùng tham chiếu script ngoài để giảm nội dung lưu trong trường.
- Module `experiments/worm_live/` trình diễn payload hoạt động trên baseline; slide chỉ nêu nguyên lý và không chiếu mật khẩu/token.
- Không đưa credential, session token hoặc thông tin cá nhân vào slide.

### Slide 6 — Mô phỏng lan truyền (1:30)
- Mở `experiments/worm_simulation/index.html` bằng `file://`.
- Baseline: `student_two` xem `student_one`; tiếp theo `reviewer` xem `student_two`; sau đó `observer` xem `reviewer`.
- Giải thích màu/cờ là trạng thái trong RAM; không có mã sao chép, HTTP request hoặc profile Elgg bị sửa.
- Ảnh: trạng thái ban đầu và sau chuỗi ba lượt.

### Slide 7 — Các lớp phòng thủ (1:30)
- Input sanitization: thay đổi/loại dữ liệu nguy hiểm trước lưu.
- Output encoding: dữ liệu được hiển thị như văn bản ở đúng ngữ cảnh.
- CSP: giảm nguồn script được phép, nhưng hiệu quả phụ thuộc policy.
- HttpOnly: giảm khả năng đọc cookie, không ngăn script thực thi hoặc request hợp lệ.
- Ảnh: bảng đối chiếu kết quả trong `docs/experiment_results.md`.

### Slide 8 — Kết quả và giới hạn (1:00)
- Nêu tách bạch phần quan sát thực tế, mô phỏng, và phần chưa kiểm chứng.
- Stored HTML Injection đã quan sát; Phase 10 đã xác minh JavaScript chạy và worm lan trên baseline (module opt-in).
- CSP của Elgg defense hiện có `'unsafe-inline'`; không tuyên bố chặn mọi inline XSS.

### Slide 9 — Phân công và kết luận (1:00)
- Điền tên và đóng góp thật: kiến trúc/lab; thực nghiệm input-output; CSP/defense; tài liệu/video/thuyết trình.
- Kết luận: ngăn trình duyệt diễn giải dữ liệu lưu thành mã là trọng tâm; dùng nhiều lớp phòng thủ và xác minh theo từng ngữ cảnh.
- Câu hỏi.

## Kịch bản ghi video

1. Mở đầu: giới thiệu nhóm, mục tiêu, phạm vi lab và ranh giới giữa quan sát với mô phỏng.
2. Chỉ sơ đồ kiến trúc; cho thấy hai cổng localhost và DB không publish trực tiếp. Không mở hoặc quay `.env`.
3. Dùng ảnh/bảng kết quả để giải thích form → action → lưu → response. Che token, cookie, hash và mật khẩu.
4. Mở mô phỏng worm; trình diễn từng lượt xem, trạng thái tăng, sau đó reset. Nói rõ đây là cờ trong RAM, không gửi request.
5. Trình bày bảng sanitization/output encoding/CSP/HttpOnly và giới hạn của kết quả.
6. Kết luận: Phase 10 đã chứng minh worm thật chạy trên baseline trong module opt-in; luồng mặc định vẫn là mô phỏng an toàn.
7. Trước khi nộp, xem lại video để bảo đảm không lộ `.env`, credential, cookie, token, lịch sử trình duyệt hoặc thông tin cá nhân.

## Danh sách ảnh cần tự chụp

- Sơ đồ kiến trúc hai stack.
- Trạng thái container/healthcheck, đã kiểm tra không lộ biến môi trường.
- Trang baseline và defense với dữ liệu thử vô hại.
- Bảng kết quả sanitization/output encoding/CSP.
- Mô phỏng trước khi xem và sau mỗi lượt trong chuỗi.
- Slide phân công nhóm đã được thành viên xác nhận.

Không tạo ảnh minh chứng giả hoặc trình bày ảnh mô phỏng như ảnh chụp một cuộc tấn công thật.

## Kiểm tra trước khi nộp

- [ ] Điền thành viên và phần việc thực tế.
- [ ] Chụp ảnh trực tiếp từ lab/mô phỏng, không có credential/token.
- [ ] Hoàn thiện slide và canh thời lượng 10 phút.
- [ ] Quay, xem lại và xác nhận video không lộ bí mật.
- [ ] Tự tải lên YouTube với chế độ Unlisted theo quy định lớp.
- [ ] Điền đường dẫn video vào biểu mẫu Classroom; không đưa link riêng tư vào Git.
- [ ] Đối chiếu mọi kết luận trong slide với `docs/experiment_results.md`.
