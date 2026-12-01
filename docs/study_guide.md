# Tài liệu học để bảo vệ XSS Security Lab

Học theo thứ tự chương. Khi trình bày, chỉ nhận một kết luận là “đã kiểm thử” nếu có dòng tương ứng trong [experiment_results.md](experiment_results.md). Trang worm là mô phỏng; trang JS `file://` là demo riêng; Stored XSS end-to-end đã xác minh trong module opt-in Phase 10 (`experiments/worm_live/`), không suy rộng cho mọi ngữ cảnh.

## 1. Tổng quan dự án

Mục tiêu là hiểu **dữ liệu đi đâu và khi nào trình duyệt coi nó là mã**. Repository mẫu cung cấp Elgg bị yếu hóa và hướng dẫn tấn công; dự án này giữ một baseline localhost để đối chứng, thêm bản defense tách dữ liệu, trang CSP vô hại, mô phỏng worm không request và bộ tài liệu tái lập. Docker/Apache/MySQL dựng môi trường; trọng tâm học thuật là Stored XSS và các lớp phòng thủ. Hãy mở [architecture.md](architecture.md) trước khi học các file.

## 2. Docker Image và Container

**Image** là khuôn bất biến gồm filesystem/lệnh khởi động; **container** là tiến trình chạy từ image với lớp ghi riêng và mount volume. `image_www/Dockerfile` dùng `FROM handsonsecurity/seed-elgg:original`, chép các file Elgg yếu hóa và trang CSP; `experiments/combined_defense/Dockerfile` cũng dùng base đó nhưng không chép các file yếu hóa. `image_mysql/Dockerfile` giữ `mysql:8.0.22` và chép SQL/init scripts. Build image **không** tự khởi tạo DB trong volume; DB init xảy ra khi container MySQL chạy lần đầu với datadir trống. Rebuild image không thay dữ liệu trong named volume.

**Tự hỏi:** Vì sao hai container web có thể dùng cùng base image nhưng khác hành vi? Vì các lớp COPY/config của Dockerfile khác nhau. Vì sao đổi image DB không tự cập nhật dữ liệu hiện hữu? Vì datadir ở volume nằm ngoài layer image.

## 3. Docker Compose, Network và Volume

Compose mô tả service, image/build, biến môi trường, port, network, volume, healthcheck và phụ thuộc. `docker-compose.yml` đặt project `xss-security-lab`; file defense đặt `xss-lab-phase8`. Cả hai có `proxy`/`web`/`db`. `web` và `db` chỉ tham gia network `internal: true`; proxy nối thêm edge network và chỉ publish loopback. Docker DNS giải `db` thành địa chỉ container DB **trong cùng network**, nên không cần IP tĩnh. `depends_on: service_healthy` khiến web đợi DB trả truy vấn healthcheck; nó không chứng minh toàn bộ Elgg đã sẵn sàng.

Named volume của MySQL giữ `/var/lib/mysql`; volume Elgg giữ `/var/elgg-data/` qua restart/recreate. Baseline và defense có bốn volume khác nhau. `stop` giữ volume; `down -v` xóa volume của project và không dùng khi muốn giữ dữ liệu. `WEB_PORT=8081`, `PHASE8_WEB_PORT=8082` là **cổng host**; port trong container vẫn 80 cho HTTP, 3306 cho MySQL. Docker internal network hạn chế đường ra của container web/DB, **không chặn trình duyệt Windows**.

## 4. Nginx Reverse Proxy

Reverse proxy nhận request từ browser rồi gửi vào một server phía sau. `image_proxy/lab.conf` dùng Docker DNS chuyển tới `web:80`, giữ Host header bằng `$http_host`; do đó Apache/Elgg thấy `elgg-lab.test:8081` và sinh link/redirect đúng cổng. Proxy baseline chỉ nhận sáu hostname; proxy defense chỉ nhận `elgg-lab.test`. Host ngoài danh sách bị đóng. Nginx không chuyển request tới bất kỳ URL tùy ý do người dùng đưa ra, nên nó không phải forward proxy. **Tự hỏi:** Vì sao không publish web trực tiếp? Để web/DB chỉ ở network nội bộ, proxy là điểm vào duy nhất.

## 5. Apache Virtual Host

Virtual Host chọn website theo `Host` trong HTTP request. `image_www/apache_elgg.conf` phục vụ `/var/www/elgg`; `apache_csp.conf` dùng năm hostname còn lại cho ba policy CSP và hai origin JS. `csp-none` không đặt header; `csp-apache` đặt header qua `Header always set`; `csp-php` do PHP tạo header/nonce. Defense `apache.conf` chỉ phục vụ Elgg, thêm CSP tương thích và cấu hình HttpOnly. Tất cả Apache vhost nghe cổng **80 trong container**, không phải 8081/8082. Nginx/Compose xử lý cổng host. Các trang CSP cũ trong `image_www/csp/index.html` và `phpindex.php` không phải DocumentRoot hiện hành.

## 6. PHP và Elgg

Apache chuyển request phù hợp tới PHP; Elgg định tuyến URL tới page hoặc action. `settings.php` đưa dataroot, URL và biến DB vào cấu hình Elgg. Khi người dùng sửa hồ sơ, form chứa trường dữ liệu, `guid`, `__elgg_ts`, `__elgg_token`; action cần session và quyền phù hợp. `get_input()` nhận giá trị; đường lọc gốc dùng `filter_tags()` và hook htmLawed. Elgg ghi metadata/annotation và tạo response qua view. `text.php`, `dropdown.php`, `url.php` là **view xuất dữ liệu**, không phải nơi lưu DB. Baseline chép file làm yếu filter/encoding; defense dùng file gốc từ base image. `ajax.js` trong repository mẫu trùng bản gốc và Dockerfile mới không COPY. Cần phân biệt “file nằm trong repository” với “file được image hiện hành sử dụng”.

## 7. MySQL và mô hình Entity–Metadata

`elgg_entities` lưu GUID, loại entity, owner/container và trạng thái; một user là entity `type=user`. `elgg_metadata` lưu thuộc tính tên/giá trị của entity, ví dụ username, email, password hash, tên site. `elgg_annotations` gắn nội dung bổ sung với entity và owner; `profile:briefdescription` của `student_one` nằm ở đây trong phép thử. `entity_guid` là liên hệ logic đến entity; `owner_guid` chỉ chủ sở hữu. Các bảng khác lưu quan hệ, access collection, private settings, migration, river/log/queue, session/API/remember-me. `elgg_config` chứa giá trị cấu hình, một số là **PHP serialized** (`i:`, `b:`, `s:`); đổi chuỗi trong serialized value mà không cập nhật chiều dài sẽ làm hỏng dữ liệu.

Seed có GUID 49 cho `lab_admin`, 56–59 cho `student_one`, `student_two`, `reviewer`, `observer`. Đây là dữ liệu giả, email `.invalid`. Hash bcrypt được nạp từ env khi datadir trống; site secret mới được sinh lúc init. Không in hash/site secret. MySQL image dùng 8.0.22 và `mysql_native_password` để tương thích với PHP/Elgg cũ; nâng cấp DB cần thử trên bản sao, không tự nâng.

## 8. HTTP Request, Response, Session và Cookie

Request có method, URL, Host, header, cookie và có thể có body form. Response có status, header (`Location`, `Set-Cookie`, `Content-Security-Policy`) và HTML. GET hồ sơ đọc dữ liệu; POST action chỉnh sửa ghi dữ liệu sau xác thực/quyền/token. Browser parse HTML thành DOM rồi thực thi script được policy cho phép. Cookie phiên là mã định danh mà browser có thể tự gửi; server gắn nó với phiên. Origin gồm **scheme + hostname + port**: hai Elgg `:8081`/`:8082` khác origin dù cùng hostname. Windows hosts chỉ ánh xạ tên về IP, không quyết định origin hoặc port.

## 9. Kiến thức XSS

Reflected XSS: dữ liệu request hiện ngay trong response. Stored XSS: dữ liệu được lưu rồi hiện ở lần xem sau. DOM-based XSS: JavaScript phía client đưa dữ liệu vào DOM sai cách. HTML Injection tạo cấu trúc HTML ngoài ý định; cần khả năng thực thi mã mới kết luận XSS. Baseline Phase 7.2 đã chứng minh markup `<strong>` được lưu và xuất thành element; chưa chứng minh script chạy trong Elgg. Demo JS riêng chỉ đổi chữ và không có session. **Câu hỏi gốc:** Dữ liệu trong DB khác với bytes HTML response ra sao, và browser có tạo node hay thực thi script từ bytes đó không?

## 10. Nguyên lý XSS Worm

Worm là Stored XSS có thêm cơ chế khiến một lượt xem có thể tạo nguồn ảnh hưởng tiếp theo, làm hiệu ứng lặp qua mạng quan hệ. Trình duyệt và session của người xem có thể mở rộng phạm vi tác động trong tình huống thực; lab **không triển khai cơ chế đó**. `experiments/worm_simulation/simulation.js` dùng các tập `markedProfiles`, `affectedUsers`, danh sách `views` và nhật ký trong bộ nhớ. Nhấn nút chỉ thêm cờ; không request/copy JS/sửa hồ sơ. Bốn mode phòng thủ cho thấy **mắt xích giả định** bị ngắt, không phải số đo trên Elgg.

## 11. Các cơ chế phòng thủ

| Lớp | Vị trí | Điều cần nhớ |
| --- | --- | --- |
| Input Sanitization | Trước/khi lưu | htmLawed có thể giữ HTML hợp lệ; không xử lý dữ liệu cũ hoặc mọi đường ghi |
| Output Encoding | Khi tạo response | `htmlspecialchars()` hợp HTML text/attribute phù hợp; URL/JS cần xử lý theo ngữ cảnh |
| CSP | Trình duyệt theo response header | Nonce hợp lệ phải khớp header và markup, đổi mỗi response; policy Elgg hiện có `'unsafe-inline'` nên không chặn inline XSS |
| HttpOnly | Thuộc tính cookie | Hạn chế JavaScript đọc cookie, không ngăn script chạy/request có cookie |
| Secure / SameSite | Thuộc tính cookie | Secure cần HTTPS; SameSite kiểm soát một số lần gửi cookie theo site |
| CSRF token | Action/request | Cản request giả mạo từ trang khác; không sửa lỗi output thành mã |

Các lớp bổ sung nhau vì tác động ở các bước khác nhau. Giữ chức năng hợp lệ là một phần của đánh giá, không chỉ đếm script bị chặn.

## 12. Giải thích các thực nghiệm

- **Phase 7.1:** Gửi văn bản thường qua profile để nhận diện form, action, DB và response. Có request thật tới Elgg; không cần mã XSS.
- **Phase 7.2:** Văn bản, ký tự đặc biệt và markup vô hại trên baseline; DB và HTML cho thấy HTML Injection. Demo JS `file://` chứng minh hành vi browser trên trang độc lập. Không gộp hai kết quả thành “Stored XSS đã chạy trong Elgg”.
- **Phase 7.3:** Sơ đồ năm tài khoản là mô phỏng trạng thái. Baseline tăng số người ảnh hưởng giả lập theo ba lượt; các mode phòng thủ chặn chuyển trạng thái theo quy tắc lý thuyết.
- **Phase 8:** Input filter gốc đổi một số ký tự trước lưu nhưng giữ `<strong>` hợp lệ. Output view gốc mã hóa markup khi trả HTML, Chrome thấy text chứ không có element. CSP demo có ma trận thực thi rõ; defense Elgg giữ chức năng form cơ bản nhưng CSP phải có `'unsafe-inline'`. Xem bảng và giới hạn trong [experiment_results.md](experiment_results.md).

## 13. Câu hỏi giảng viên có thể đặt

1. **Vì sao cần Nginx nếu Apache đã phục vụ web?** Nginx là điểm vào loopback; web/DB ở internal network, không publish. Apache vẫn xử lý vhost/PHP.
2. **Vì sao dùng `db` thay IP tĩnh?** Docker DNS theo service trong từng network; địa chỉ container có thể đổi.
3. **Named volume khác bind mount thế nào?** Docker quản lý vị trí volume; dữ liệu độc lập với layer container và đường dẫn máy tác giả. Cả hai đều cần backup.
4. **Vì sao đổi `.env` không đổi mật khẩu MySQL đã chạy?** Entrypoint init scripts chỉ chạy với datadir trống; mật khẩu/hash đã nằm trong DB.
5. **Vì sao `<strong>` còn trong DB defense?** htmLawed cho phép HTML hợp lệ. Output encoding của view ngăn nó thành node ở trường thử.
6. **`htmlspecialchars()` có đủ cho URL/JS không?** Không; phải kiểm soát scheme URL và mã hóa dữ liệu theo ngữ cảnh JavaScript.
7. **CSP nonce hoạt động thế nào?** Server tạo nonce mới cho response, cùng giá trị trong header/markup; browser chỉ cho script khớp policy.
8. **Vì sao CSP Elgg còn yếu?** Elgg 3.3.3 phát inline boot scripts; `'unsafe-inline'` giữ chúng chạy nhưng cũng cho inline script khác chạy. Cần refactor và regression test.
9. **HttpOnly có ngăn XSS không?** Không; nó ngăn JS đọc cookie mang cờ, không ngăn JS thực thi.
10. **CSRF token có thay output encoding không?** Không; token giải quyết request giả mạo, còn output encoding giải quyết dữ liệu biến thành mã ở browser.
11. **Đã chứng minh Stored XSS end-to-end trong Elgg chưa?** Chưa. Đã quan sát HTML Injection ở baseline và JS vô hại ở trang độc lập; phải nói đúng phạm vi.
12. **Mô phỏng worm có gửi request/sao chép mã không?** Không; chỉ thay tập cờ trong RAM của trang `file://`.
13. **Có thể đưa lab lên Internet không?** Không. Baseline có phòng thủ cố ý bị tắt, image/stack cũ, và dữ liệu chỉ dành cho localhost.

Khi trả lời, dẫn file thực tế, kết quả đo và giới hạn. Nếu chưa kiểm chứng, nói rõ “chưa kiểm chứng”.
