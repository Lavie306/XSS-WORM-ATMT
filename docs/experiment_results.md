# Báo cáo thực nghiệm Phase 7–8

Ngày tổng kết: 2026-11-30. Phạm vi: lab localhost. Không sử dụng file trong `attacks/`, mã tự lan, cookie/token của người dùng hoặc dịch vụ bên ngoài. **Quan sát thực tế**, **mô phỏng lý thuyết**, **dự kiến** và **chưa kiểm chứng** được ghi riêng dưới đây.

## Tổng hợp Phase 7.1–7.3

| Phase | Cách làm | Bằng chứng và mức kết luận |
| --- | --- | --- |
| 7.1 — Luồng dữ liệu | Dùng chỉnh sửa hồ sơ bằng văn bản thường; xem form, action, lưu/đọc profile | **Quan sát Elgg thực tế:** form chứa `briefdescription`, `guid`, `__elgg_ts`, `__elgg_token`; dữ liệu hồ sơ được đọc lại từ MySQL và đưa vào HTML. Mã Elgg action dùng phiên/quyền; Phase 8 lặp lại đường đi form trên stack defense. Không dùng mã XSS. |
| 7.1.1 — Cô lập network | Nginx trước Apache/Elgg, web/DB ở internal network | **Quan sát cấu hình/container:** chỉ proxy publish loopback; web/DB không có default route. Browser Windows là tiến trình ngoài Docker và cần kiểm soát mạng riêng. |
| 7.2 — Stored HTML Injection | Gửi văn bản, ký tự HTML và `<strong id="lab-markup">LAB_MARKUP</strong>` qua `student_one` ở baseline; xem DB/HTML và tải lại | **Quan sát Elgg thực tế:** giá trị được lưu nguyên văn ở annotation/metadata tương thích; markup xuất trong response và tạo element `strong` khi render fragment. Dữ liệu thử đã khôi phục. **Chưa kiểm chứng:** JavaScript thực thi trong trang Elgg có phiên đăng nhập; không kết luận Stored XSS end-to-end. |
| 7.2 — JavaScript demo | Chạy HTML tương đương trong browser `data:` cô lập; lưu `experiments/stored_xss/demo.html` để tự mở lại | **Quan sát demo độc lập:** script đổi chữ `#status`, không kết nối Elgg/DB hoặc dùng session. File `demo.html` chưa được báo cáo là phép thử browser riêng; không cộng hai kết quả thành một phép thử Elgg end-to-end. |
| 7.3 — Worm simulation | Mở `experiments/worm_simulation/index.html` bằng `file://`; nhấn ba lượt xem gợi ý, reset và đổi mode | **Mô phỏng lý thuyết:** cờ ảnh hưởng tăng 0 → 1 → 2 → 3 ở baseline; reset về 0; bốn mode phòng thủ chặn chuyển trạng thái theo quy tắc trong RAM. Browser test xác nhận nút hoạt động và không ghi nhận request ngoài demo trong phiên thử. Không có mã tự lan/request/hồ sơ thật. |

Tại thời điểm Phase 7–8, trên Elgg baseline **chưa kiểm chứng Stored XSS end-to-end**; kết quả worm là mô phỏng; trang CSP và JS là demo độc lập. Phase 10 đã kiểm chứng end-to-end trong module opt-in (`experiments/worm_live/`); các bảng dưới đây vẫn giữ phạm vi Phase 8.

## Phase 8 — Đánh giá cơ chế phòng chống XSS

## 1. Kiến trúc và tính độc lập

| Chế độ | Nơi chạy | Cách tách biến | Mức bằng chứng |
| --- | --- | --- | --- |
| Baseline | Elgg hiện có `elgg-lab.test:8081` | Giữ image/DB/volume gốc của lab; không gửi dữ liệu Phase 8 vào DB này | Response đọc lại trong Phase 8; hồ sơ nhập/lưu ở Phase 7.2 |
| Input Sanitization | Elgg gốc trong stack Phase 8 `:8082` | So input với `elgg_annotations.value`, trước bước xuất HTML | Form + DB thực tế |
| Output Encoding | PHP CLI `--network none` dùng đúng view trong hai image | Truyền cùng giá trị thẳng cho view, bỏ qua input và DB | Output HTML của view thực tế |
| CSP | Ba virtual host `csp-none`, `csp-apache`, `csp-php` trên `:8081` | Cùng trang demo, chỉ khác response header | Header + Chrome DOM thực tế |
| Kết hợp | Elgg gốc trong stack Phase 8 `:8082` | DB/volume mới, lọc và view gốc, CSP tương thích, HttpOnly | Form + DB + response + Chrome DOM + chức năng |

Đây là năm **góc đối chứng** với điểm đo khác nhau, không phải năm bản Elgg đồng nhất chỉ khác một cờ. Chỉ so trực tiếp những điểm dùng cùng dữ liệu và cùng lớp xử lý: hai image ở probe output view, ba CSP virtual host ở trang demo, và kết quả lưu/hiển thị hồ sơ ở Elgg. Không suy hiệu quả của CSP demo sang Elgg. Chế độ phòng thủ được quyết định bởi image/configuration, không có tham số request bật/tắt bảo mật.

Stack Phase 8 có proxy Nginx ở `127.0.0.1:8082`, web và DB chỉ trong `xss-lab-phase8-internal`, proxy còn ở `xss-lab-phase8-edge`. Volume `xss-lab-phase8-db-data` và `xss-lab-phase8-elgg-data` mới. Baseline `:8081` và dự án cũ `:8080` không bị thay đổi dữ liệu. Image phòng thủ bắt đầu từ `handsonsecurity/seed-elgg:original` và chỉ chép cấu hình kết nối, không chép bốn file làm yếu `filter_tags()`/output view của repository mẫu.

## 2. Bộ dữ liệu an toàn

| Mã | Giá trị nhập |
| --- | --- |
| P | `Phase 8: văn bản thông thường.` |
| S | `Phase 8: 2 < 3 & "double" 'single' – tiếng Việt.` |
| H | `<strong id="phase8-markup">Nội dung mẫu</strong>` |

P/S/H đã được đưa qua form `briefdescription` của `student_one` trong stack riêng và qua probe output view. H là markup vô hại; không có JavaScript trong dữ liệu hồ sơ. CSP demo dùng các script vô hại chỉ đổi nội dung `span` trên trang riêng.

## 3. Input Sanitization và dữ liệu MySQL — quan sát thực tế

Elgg gốc: `get_input()` gọi đường lấy request có tùy chọn lọc; `filter_tags()` kích hoạt hook `validate`, `input`; `_elgg_htmlawed_filter_tags()` dùng htmLawed với cấu hình `safe`, cấm thuộc tính `on*` và hạn chế URL scheme. Repository mẫu thay `filter_tags()` bằng `return $var`, làm mất bước lọc này. Image phòng thủ kế thừa file gốc.

Đã đăng nhập bằng `student_one`, gửi form chỉnh sửa chính hồ sơ đó, đọc giá trị mới từ `elgg_annotations` và tải trang hồ sơ. Kết quả:

| Case | Giá trị trong `elgg_annotations.value` sau lưu | So với input | Diễn giải |
| --- | --- | --- | --- |
| P | `Phase 8: văn bản thông thường.` | Giống | Văn bản thường giữ nguyên |
| S | `Phase 8: 2 &lt; 3 &amp; "double" 'single' – tiếng Việt.` | Khác ở `<` và `&` | htmLawed biến ký tự HTML đặc biệt thành entity trước khi lưu |
| H | `<strong id="phase8-markup">Nội dung mẫu</strong>` | Giống | HTML hợp lệ có thể được phép giữ lại |

Nguồn Phase 7.2 đã quan sát trên baseline: ba loại dữ liệu văn bản, ký tự HTML và `<strong>` được lưu nguyên văn vì bản vá `filter_tags()` bỏ hook. Đó là **kết quả Phase 7.2**, không phải lần gửi lại bộ P/S/H vào baseline trong Phase 8. Không thể dùng dữ liệu này để khẳng định mọi ngữ cảnh nhập của Elgg đều được lọc giống nhau.

## 4. Output Encoding, HTML response và DOM

Probe CLI thực tế nạp `text.php` và `dropdown.php` từ từng image với cùng P/S/H, không dùng DB hoặc network:

| Case | Baseline view | View gốc trong image phòng thủ |
| --- | --- | --- |
| P | Văn bản giữ nguyên | Văn bản giữ nguyên |
| S | `<` và `&` xuất thẳng | `&lt;`, `&amp;`, `&quot;`, `&#039;` trong HTML |
| H | Thẻ `<strong>` xuất thẳng | `&lt;strong ...&gt;` trong HTML |

Trên hồ sơ Elgg phòng thủ, response thực tế tại trường Brief description có các đoạn:

```html
<span class="">Phase 8: văn bản thông thường.</span>
<span class="">Phase 8: 2 &lt; 3 &amp; &quot;double&quot; &#039;single&#039; – tiếng Việt.</span>
<span class="">&lt;strong id=&quot;phase8-markup&quot;&gt;Nội dung mẫu&lt;/strong&gt;</span>
```

Chrome headless đã render lại từng hồ sơ: P và S hiện thành văn bản đọc đúng, gồm tiếng Việt; H hiện nguyên chuỗi thẻ như văn bản, không có phần tử `#phase8-markup` trong DOM. Giá trị S lưu dưới dạng entity nhưng trình duyệt vẫn hiển thị `2 < 3 & ...` đúng nhờ giải mã entity. Giá trị H được lưu như markup nhưng output view mã hóa nó trước khi tạo HTML. Tải hồ sơ lần thứ hai vẫn cho cùng nội dung hiển thị; **toàn bộ HTML response không giống byte-for-byte** do token/giá trị động, nên không dùng phép so toàn trang để kết luận về dữ liệu.

`htmlspecialchars()` với `ENT_QUOTES | ENT_SUBSTITUTE`, UTF-8 và cấu hình tránh double-encode dùng cho HTML text/attribute phù hợp. Đây không phải encoder tổng quát cho URL hoặc JavaScript. `url.php` còn xử lý chuẩn hóa URL, trust và thuộc tính liên kết; Phase 8 chưa probe riêng mọi nhánh của view này.

## 5. CSP demo — Chrome và header thực tế

Giá trị `executed` nghĩa là script vô hại đổi chữ trên trang demo; `blocked` nghĩa là chữ ban đầu không đổi.

| Nguồn script | Không CSP | CSP Apache | CSP PHP |
| --- | --- | --- | --- |
| Inline không nonce | executed | blocked | blocked |
| Inline có nonce sinh bởi PHP | executed | blocked | executed |
| Inline có nonce sai | executed | blocked | blocked |
| Cùng origin | executed | executed | executed |
| `assets-a.test:8081` | executed | executed | executed |
| `assets-b.test:8081` | executed | blocked | blocked |

Đã xác minh response không CSP không có header CSP; host Apache và PHP có header. Hai response liên tiếp của PHP có nonce khác nhau và nonce trong header khớp markup của cùng response. Apache không cấp quyền theo nonce PHP nên chặn script đó. Trong phiên Chrome thử ba trang, không có request tới hostname ngoài danh sách lab. Trình duyệt có thử `favicon.ico` trên từng host và nhận 404; đây là request nội bộ lab, không ảnh hưởng kết luận script.

## 6. CSP và cookie trên Elgg phòng thủ

Response của stack Phase 8 có `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`. Chính sách giữ được inline boot scripts của Elgg 3.3.3 nhưng `'unsafe-inline'` **không chặn inline XSS**. Vì vậy bản này không được tuyên bố có CSP mạnh cho inline script. Muốn áp dụng chính sách nghiêm ngặt cần kiểm kê và chuyển các inline script hợp lệ sang nonce/hash hoặc file cùng origin, kiểm tra đăng nhập, form, AJAX và plugin sau từng bước.

Response đã quan sát cookie `Elgg` với `HttpOnly`. Cờ này ngăn JavaScript đọc cookie, không ngăn JavaScript chạy hay trình duyệt tự gửi cookie khi request hợp lệ. `Secure` chỉ nên dùng khi site thực sự chạy HTTPS; lab hiện là HTTP. `SameSite` điều chỉnh việc gửi cookie theo site của request, khác với `HttpOnly` và `Secure`. Cookie remember-me chưa được kiểm tra. Token CSRF bảo vệ action trước request giả mạo từ origin khác; nó không sửa nguyên nhân dữ liệu bị trình duyệt diễn giải thành mã.

## 7. Chức năng hợp lệ và khôi phục — quan sát thực tế

- `docker compose config --quiet`, build image phòng thủ và Apache `configtest` thành công; DB Phase 8 báo `healthy`; cả baseline `:8081` và phòng thủ `:8082` trả profile HTTP 200.
- Đăng nhập `student_one` vào stack Phase 8 thành công; xem và chỉnh sửa chính hồ sơ với P/S/H qua action Elgg; tải lại trang; đăng xuất thành công.
- Hash đăng nhập tạm thời và giá trị hồ sơ thử nghiệm trong DB Phase 8 đã được trả về giá trị trước thử nghiệm. Không đặt lại database hay xóa volume.
- Web và DB Phase 8 chỉ thuộc network internal, không publish cổng và không có default route trong `/proc/net/route`; proxy publish `127.0.0.1:8082`. Host ngoài danh sách bị proxy đóng kết nối.
- Kiểm tra giao diện đầy đủ bằng thao tác chuột, AJAX chỉnh sửa hồ sơ và cookie remember-me **chưa thực hiện**. Các thao tác form được gửi qua HTTP client; Chrome đã dùng để render DOM công khai của hồ sơ và trang CSP.

## 8. So sánh cơ chế và giới hạn

| Cơ chế | Điểm tác động | Ưu điểm đã thấy | Giới hạn |
| --- | --- | --- | --- |
| Input Sanitization | Trước lưu | S đổi `<`/`&` thành entity | H hợp lệ vẫn được lưu; phụ thuộc hook và đường nhập; không xử lý dữ liệu lưu cũ |
| Output Encoding | Khi tạo HTML | H trở thành văn bản trong response/DOM; dữ liệu DB có thể giữ markup | Phải đúng ngữ cảnh; thay đổi cách hiển thị rich text |
| CSP | Trình duyệt | Demo chặn inline/nguồn không được phép khi policy nghiêm | Elgg cần inline boot scripts; policy tương thích trên Elgg còn `'unsafe-inline'`; CSP không chặn mọi HTML Injection |
| HttpOnly | Cookie | Cookie session quan sát có cờ | Không ngăn thực thi script hoặc request có cookie |
| Kết hợp | Nhiều tầng | Lọc + encoding giữ chức năng form cơ bản; CSP hạn chế nguồn ngoài, HttpOnly giảm khả năng đọc cookie | Chưa có CSP inline nghiêm trên Elgg; chưa kiểm thử toàn bộ plugin/AJAX/ngữ cảnh URL/JS |

## 9. Cách tái lập và bước tiếp theo

Lệnh chạy stack và cách dừng an toàn nằm trong `experiments/combined_defense/README.md`; probe view trong `experiments/output_encoding/README.md`; bảng CSP trong `experiments/csp/README.md`. Không chạy `docker compose down -v`. Để khôi phục trạng thái sạch sau bài thực hành, dùng chính form của tài khoản giả lập để trả về giá trị hồ sơ ban đầu, kiểm tra DB rồi đăng xuất; volume vẫn được giữ.

Tài liệu tổng hợp và quy trình tái lập được hoàn thiện ở Phase 9; kết quả lý thuyết của Phase 7.3 vẫn được ghi riêng. Cần một đợt tương thích riêng nếu muốn CSP nonce nghiêm ngặt trên toàn Elgg.

## 10. Kiểm tra tài liệu và vận hành ở Phase 9

Hai lệnh `docker compose config --quiet` (baseline và defense) đạt. `docker ps` thấy baseline, defense và container Elgg cũ ở 8080 vẫn chạy; hai DB lab báo `healthy`. Kiểm tra HTTP qua `curl --resolve` cho sáu hostname baseline và Elgg defense đều trả 200. Lệnh đọc `mysqldump` và `tar` trên volume baseline chạy thành công; **chưa kiểm thử khôi phục đầy đủ**. Kiểm tra Markdown thấy 8 tài liệu chính không có link nội bộ thiếu; SQL seed có 17 bảng, không có hàng init cho `elgg_users_sessions`. `git check-ignore .env` xác nhận file `.env` đang bị bỏ qua; lịch sử Git mẫu vẫn chứa credential cũ và các file `attacks/` đang được theo dõi.

File Windows hosts của máy kiểm tra **chưa có** ánh xạ tên lab khi audit. Các phép thử HTTP cuối dùng `curl --resolve`, còn phép thử browser trước dùng ánh xạ host trong browser profile thử nghiệm; người trình diễn cần thêm hosts theo [deployment_guide.md](deployment_guide.md) trước khi mở URL bằng browser thông thường. Không tự sửa hosts trong phase này.
