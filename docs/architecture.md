# Kiến trúc hệ thống

## 1. Từ repository mẫu đến lab hiện tại

Repository [XSS-WORM-ATMT](https://github.com/Lavie306/XSS-WORM-ATMT) có hai service `elgg` và `mysql`, dùng IP tĩnh trong subnet `10.9.0.0/24`, publish web cổng 80 và bind mount `mysql_data`. Web build từ `handsonsecurity/seed-elgg:original`, COPY các file Elgg đã sửa để tắt lọc đầu vào/mã hóa đầu ra, và chứa trang CSP mẫu. MySQL build từ `mysql:8.0.22` với credential hardcode. Các file `attacks/` của mẫu hiện còn trong Git nhưng không tham gia build/Compose mới.

Dự án hiện tại có **hai stack độc lập**. Baseline giữ hành vi Elgg yếu hóa của mẫu để quan sát trong localhost. Defense dùng file input/output gốc của base image, database/volume mới, và chính sách CSP tương thích. Cả hai được truy cập qua Nginx reverse proxy. Ba trang CSP chỉ nằm ở baseline; hai trang `file://` trong `experiments/` không qua Docker.

```mermaid
flowchart LR
    B[Trình duyệt Windows] -->|127.0.0.1:8081| P1[Nginx baseline]
    B -->|127.0.0.1:8082| P2[Nginx defense]
    P1 -->|Docker DNS: web:80| W1[Apache/PHP/Elgg baseline]
    W1 -->|Docker DNS: db:3306| D1[MySQL baseline]
    P2 -->|Docker DNS: web:80| W2[Apache/PHP/Elgg gốc]
    W2 -->|Docker DNS: db:3306| D2[MySQL defense]
    D1 --- V1[(xss-lab-db-data)]
    W1 --- F1[(xss-lab-elgg-data)]
    D2 --- V2[(xss-lab-phase8-db-data)]
    W2 --- F2[(xss-lab-phase8-elgg-data)]
```

`web` và `db` là tên service **trong từng Compose project**, nên Docker DNS giải quyết chúng trên network của stack tương ứng; hai stack không dùng chung DB dù cùng tên service. Proxy nối edge và internal network. Web/DB chỉ nối internal network, không có default route ra ngoài theo kiểm tra Phase 8. Chỉ proxy publish địa chỉ loopback. Điều này **không cô lập trình duyệt Windows**; trình duyệt cần được kiểm soát riêng khi thực nghiệm.

## 2. Tài nguyên Docker

| Tài nguyên | Baseline | Defense |
| --- | --- | --- |
| Compose file/project | `docker-compose.yml` / `xss-security-lab` | `experiments/combined_defense/compose.yml` / `xss-lab-phase8` |
| Proxy | `xss-lab-proxy` | `xss-lab-phase8-proxy` |
| Web | `xss-lab-web:1.0`, container `xss-lab-web` | `xss-lab-phase8-web:1.0`, container `xss-lab-phase8-web` |
| DB | `xss-lab-db:1.0`, container `xss-lab-db` | Cùng image DB, container `xss-lab-phase8-db` |
| Edge / internal | `xss-lab-edge` / `xss-lab-network` | `xss-lab-phase8-edge` / `xss-lab-phase8-internal` |
| MySQL datadir | `xss-lab-db-data` → `/var/lib/mysql` | `xss-lab-phase8-db-data` → `/var/lib/mysql` |
| Elgg files | `xss-lab-elgg-data` → `/var/elgg-data/` | `xss-lab-phase8-elgg-data` → `/var/elgg-data/` |

Không mount Docker socket, không dùng privileged mode, DB không publish cổng. Healthcheck DB chạy truy vấn tới `elgg_config.__site_secret__` bằng tài khoản ứng dụng; `web` có `depends_on: service_healthy`. Proxy chỉ đợi web bắt đầu (`service_started`), vì vậy lần đầu có thể cần tải lại sau vài giây dù DB đã healthy. `WEB_PORT` điều khiển baseline; `PHASE8_WEB_PORT` điều khiển defense; cả hai chỉ đổi cổng host, Apache/Nginx vẫn nghe 80 trong container.

## 3. Nginx, Apache, PHP và Elgg

Baseline Nginx ở `image_proxy/lab.conf` chỉ nhận `elgg-lab.test`, `csp-none.test`, `csp-apache.test`, `csp-php.test`, `assets-a.test`, `assets-b.test`; host khác bị đóng kết nối. Nginx chuyển request tới `web:80`, giữ `Host` gồm cổng qua `$http_host`. Defense proxy chỉ nhận `elgg-lab.test`. Đây là **reverse proxy**, không phải forward proxy.

Apache baseline dùng `image_www/apache_elgg.conf` cho Elgg và `image_www/apache_csp.conf` cho ba site CSP/two asset hosts. Site không CSP không gửi CSP header. Site Apache gửi header qua `mod_headers`; site PHP gửi header chứa nonce sinh bằng `random_bytes()` cho từng response. Các Virtual Host đều nghe `*:80` **bên trong container**; tên miền và cổng ngoài đi qua Nginx. Các trang `image_www/csp/index.html`, `phpindex.php`, `script_area*.js` là mẫu cũ ngoài DocumentRoot hiện hành.

Defense Apache ở `experiments/combined_defense/apache.conf` phục vụ Elgg, đặt CSP tương thích và `session.cookie_httponly`. CSP còn `'unsafe-inline'` vì Elgg 3.3.3 phát inline boot scripts. Nó hạn chế một số nguồn nhưng không chặn inline XSS. `settings.php` đọc `ELGG_URL` và `ELGG_DB_*` từ môi trường; Compose ánh xạ `MYSQL_DATABASE/USER/PASSWORD` sang `ELGG_DB_NAME/USER/PASSWORD`, còn `ELGG_DB_HOST=db`. PHP/Elgg dùng site URL để sinh redirect, link, AJAX và tài nguyên có cổng đúng.

## 4. Luồng HTTP request và response

```mermaid
sequenceDiagram
    participant U as Trình duyệt
    participant N as Nginx proxy
    participant A as Apache/PHP
    participant E as Elgg
    participant M as MySQL
    U->>N: GET /profile/student_one; Host elgg-lab.test:8081 hoặc :8082
    N->>A: Chuyển tiếp, giữ Host
    A->>E: Rewrite tới Elgg front controller
    E->>M: Đọc entity, metadata và annotation qua db:3306
    M-->>E: Dữ liệu hồ sơ
    E-->>A: Tạo HTML qua output views
    A-->>N: HTTP response + cookie/header
    N-->>U: Chuyển response
    U->>U: Parse HTML, tạo DOM, áp CSP nếu có
```

Với chỉnh sửa hồ sơ, Elgg đưa form có `__elgg_ts`, `__elgg_token` và `guid`. Trình duyệt gửi POST `/action/profile/edit` cùng cookie phiên. Apache chuyển đến PHP; Elgg xác thực session, token/permission và chạy action profile. `get_input()`/`filter_tags()` xử lý dữ liệu đầu vào theo image đang chạy. Elgg lưu trường hồ sơ qua entity/annotation và có metadata tương thích; khi GET lại, view tạo HTML. Baseline `input.php` bỏ hook lọc và `text.php`/`dropdown.php` xuất thẳng; defense kế thừa file gốc. Trình duyệt không biết giá trị DB nào là “mã”: nó chỉ diễn giải HTML response nhận được.

## 5. MySQL và dữ liệu

`image_mysql/elgg.sql` có 17 bảng Elgg: entity và quan hệ, metadata/annotations, cấu hình, nhật ký/queue/migration, và bảng session/API/remember-me. Tài khoản giả lập có GUID `49` (`lab_admin`), `56`–`59` (bốn tài khoản còn lại); tên/email là dữ liệu giả. Mật khẩu được lưu dưới dạng bcrypt hash trong `elgg_metadata`, không trong SQL seed. `elgg_config` chứa một số giá trị PHP serialize; site secret sinh mới cho mỗi datadir trống. MySQL entrypoint chỉ import SQL và chạy init scripts khi volume DB mới/trống. Named volume giữ dữ liệu qua restart; thay biến môi trường sau init không tự cập nhật DB cũ.

Xem [vulnerability_analysis.md](vulnerability_analysis.md), [experiment_results.md](experiment_results.md) và [deployment_guide.md](deployment_guide.md) để phân biệt hành vi đã kiểm chứng với giả định.

## 6. Audit file, cấu hình cố định và nguồn gốc

| Nhóm | File / tình trạng |
| --- | --- |
| Đang được build/serve | Hai Compose file; `image_proxy/lab.conf`; Dockerfile/Apache/Elgg overrides ở `image_www/`; `image_www/csp/lab/`, `assets-a/`, `assets-b/`; Dockerfile/SQL/init scripts ở `image_mysql/`; Dockerfile/Apache/proxy của defense. |
| Demo độc lập | `experiments/stored_xss/demo.html`, `experiments/worm_simulation/*`, output CLI probe; không COPY vào Elgg. |
| Opt-in worm live | `experiments/worm_live/*`: `worm.js` có guard hostname, server chỉ loopback `127.0.0.1:8000`, tools Python seed/verify/reset; không tham gia Compose gốc hay build image Elgg. |
| Kế thừa mẫu, còn dùng ở baseline | `image_www/elgg/input.php`, `text.php`, `dropdown.php`, `url.php` (cố ý yếu hóa); `settings.php` đã chỉnh env; base Elgg vẫn từ `handsonsecurity/seed-elgg:original`. |
| Giữ để truy nguồn, không chạy | `attacks/*`; `image_www/csp/index.html`, `phpindex.php`, `script_area*.js` của mẫu; `image_www/elgg/ajax.js` (trùng file base image, không COPY). |
| Mới | Proxy, cấu hình init DB, CSP lab mới, defense stack, demo/mô phỏng an toàn, tài liệu; `image_www/elgg/profile_edit.php` (maxlength 250 cho Brief Description ở baseline). |

Giá trị cố định **có chủ ý** gồm `dbport=3306`, dataroot `/var/elgg-data/`, tên host `.test` trong Nginx/Apache, GUID tài khoản giả lập trong init script và cổng mặc định 8081/8082 trong mẫu env/Compose defense. `WEB_PORT` và `PHASE8_WEB_PORT` là điểm đổi cổng host; URL Elgg nhận từ env, CSP baseline nhận `WEB_PORT`. Tìm kiếm chuỗi `8080` trong SQL seed chỉ khớp một phần timestamp migration, không phải URL đang dùng. Các URL `www.example60.com`/`www.example70.com` còn ở trang CSP mẫu cũ **ngoài DocumentRoot**; old hostname/IP còn trong `attacks/`, không thuộc luồng chạy hiện tại. Không thay chúng bằng replace hàng loạt vì giữ file mẫu để truy nguồn.

`.env` có mật khẩu/hash thật, đang bị `.gitignore` bỏ qua và không được in hoặc commit. `.env.example` chỉ có placeholder. `.dockerignore` ở root loại `.env` khỏi build context defense; build context web/MySQL là thư mục riêng của chúng. Dump DB/backup có thể chứa hash và site secret, nên lưu ngoài repository. `attacks/` và SQL seed là **file đang được Git theo dõi**; `.gitignore` không xóa lịch sử Git. Commit cũ của repository mẫu vẫn chứa credential hardcode trong Dockerfile MySQL cũ; nếu phát hành công khai cần xem xét lịch sử và quyền phân phối, không tự rewrite history trong phase này. Giấy phép/quyền phân phối chính xác của image gốc và tài liệu bên thứ ba **chưa được xác minh đầy đủ**.
