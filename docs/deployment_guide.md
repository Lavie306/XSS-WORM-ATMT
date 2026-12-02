# Hướng dẫn triển khai và vận hành

Mọi lệnh PowerShell dưới đây chạy tại **thư mục gốc repository**. Chỉ chạy trên máy cá nhân, với Docker Desktop Linux containers. Không chạy file trong `attacks/`. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu.

## 1. Chuẩn bị máy

1. Cài Docker Desktop, bật backend WSL 2/Linux containers và khởi động Docker Engine. Kiểm tra `docker version` và `docker compose version`. Nếu không kết nối được Engine, kiểm tra Docker Desktop đang chạy, context bằng `docker context ls`, rồi mở lại PowerShell; không tự sửa quyền hệ thống khi chưa biết nguyên nhân.
2. Kiểm tra hai cổng bằng `Get-NetTCPConnection -State Listen -LocalPort 8081,8082 -ErrorAction SilentlyContinue`. Nếu có ứng dụng khác dùng cổng, chọn cổng khác trong `.env`/`PHASE8_WEB_PORT`, kiểm tra URL và hosts; không dừng container dự án khác chỉ để lấy cổng. Baseline mặc định 8081; defense mặc định 8082; Elgg cũ 8080 không bị hai Compose file này quản lý.
3. Mở `C:\Windows\System32\drivers\etc\hosts` trong Notepad chạy quyền Administrator, thêm một dòng:

   ```text
   127.0.0.1 elgg-lab.test csp-none.test csp-apache.test csp-php.test assets-a.test assets-b.test
   ```

   Lưu file; có thể dùng `ping elgg-lab.test` để kiểm tra phân giải tới `127.0.0.1`. Hosts không chứa cổng. Không chỉnh hosts của người khác hoặc hệ thống ngoài lab.

## 2. Tạo `.env` và mật khẩu giả lập

Nếu chưa có `.env`, dùng `Copy-Item .env.example .env`; **không ghi đè `.env` đã tồn tại**. Giữ `MYSQL_DATABASE=xss_lab_db`, `MYSQL_USER=xss_lab_user`, `WEB_PORT=8081`, `PHASE8_WEB_PORT=8082` trừ khi có xung đột. Thay tất cả `REPLACE_WITH_...`. Hai mật khẩu MySQL root và user phải khác nhau, không dùng lại mật khẩu tài khoản thật. Có thể tạo chuỗi ngẫu nhiên cho từng mật khẩu bằng:

```powershell
$randomBytes = New-Object byte[] 24
$randomSource = [Security.Cryptography.RandomNumberGenerator]::Create()
$randomSource.GetBytes($randomBytes)
[BitConverter]::ToString($randomBytes).Replace('-', '')
$randomSource.Dispose()
Remove-Variable randomBytes,randomSource
```

Chọn riêng một mật khẩu thử nghiệm cho `lab_admin` và một mật khẩu khác cho bốn tài khoản còn lại. Để tạo hash PHP bcrypt mà không đưa mật khẩu vào dòng lệnh hoặc lịch sử PowerShell:

```powershell
$labSecure = Read-Host 'Nhập mật khẩu lab' -AsSecureString
$labPlain = [System.Net.NetworkCredential]::new('', $labSecure).Password
$labPlain | docker run --rm -i --network none --entrypoint php handsonsecurity/seed-elgg:original -r 'echo password_hash(trim(fgets(STDIN)), PASSWORD_BCRYPT), PHP_EOL;'
Remove-Variable labPlain,labSecure
```

Chạy hai lần với hai mật khẩu. Dán hash tương ứng vào `ELGG_ADMIN_PASSWORD_HASH` và `ELGG_LAB_PASSWORD_HASH`, bọc **dấu nháy đơn** trong `.env` để Compose giữ nguyên ký tự `$`. Không đưa `.env`, mật khẩu, hash hoặc site secret vào báo cáo hay Git. `.gitignore` bỏ qua `.env`; `.dockerignore` chặn `.env` khỏi build context của image defense. Hai hash này được áp dụng **một lần khi volume DB trống**. Nếu volume đã có dữ liệu, đổi `.env` không đổi mật khẩu đã lưu; dùng chức năng đổi mật khẩu của Elgg hoặc quy trình cập nhật tài khoản giả lập sau khi backup.

## 3. Build và chạy baseline

```powershell
docker compose config --quiet
docker compose build web db
docker compose up -d --no-build
docker compose ps
```

Lần đầu MySQL import `image_mysql/elgg.sql`; `00-validate.sh` kiểm tra biến/hash, `20-configure-lab.sh` tạo site secret mới và đặt hash cho năm tài khoản. Healthcheck dùng tài khoản DB của ứng dụng để xác nhận bảng cấu hình và site secret tồn tại. Web chỉ khởi động khi DB `healthy`. `http://elgg-lab.test:8081/` phải tải được. Ba trang CSP hiện hành: `http://csp-none.test:8081/`, `http://csp-apache.test:8081/`, `http://csp-php.test:8081/`. `assets-a.test:8081` và `assets-b.test:8081` là origin JS kiểm thử.

## 4. Build và chạy defense

```powershell
docker compose --env-file .env -f experiments/combined_defense/compose.yml config --quiet
docker compose --env-file .env -f experiments/combined_defense/compose.yml build web
docker compose --env-file .env -f experiments/combined_defense/compose.yml up -d --no-build
docker compose --env-file .env -f experiments/combined_defense/compose.yml ps
```

Truy cập `http://elgg-lab.test:8082/`. Stack này dùng **volume khác**, cùng dữ liệu giả lập ban đầu từ DB image. `PHASE8_WEB_PORT` có thể thay trong `.env` hoặc PowerShell trước lần chạy; Compose truyền giá trị đó vào `ELGG_URL`. Apache vẫn nghe cổng 80 trong container. Defense chỉ phục vụ `elgg-lab.test`, không phục vụ ba host CSP.

## 5. Kiểm tra trạng thái và đăng nhập

`docker compose ps` và lệnh tương ứng của defense ở trên phải cho thấy DB `healthy`, web/proxy `running`. `docker inspect xss-lab-web xss-lab-db` hoặc tên Phase 8 cho biết network; chỉ proxy có port publish trên `127.0.0.1`. `docker exec xss-lab-web apache2ctl configtest` và `docker exec xss-lab-phase8-web apache2ctl configtest` kiểm tra Apache. Dùng Developer Tools → Network để xem `Host`, URL redirect, `Set-Cookie`, CSP và tài nguyên. Không in `docker compose config` đã nội suy vì có thể lộ secret; dùng `config --quiet`.

Đăng nhập bằng `lab_admin`, `student_one`, `student_two`, `reviewer` hoặc `observer` và mật khẩu thử nghiệm bạn đã tự đặt. Profile của `student_one`: `/profile/student_one`; chỉ chỉnh sửa hồ sơ của chính tài khoản đang đăng nhập. Demo và bảng kết quả ở [demo_guide.md](demo_guide.md) và [experiment_results.md](experiment_results.md).

## 6. Dừng, khởi động lại và backup

```powershell
docker compose stop
docker compose --env-file .env -f experiments/combined_defense/compose.yml stop
docker compose up -d
docker compose --env-file .env -f experiments/combined_defense/compose.yml up -d
```

`stop` giữ container và volume; `up -d` chạy lại. Không xóa volume để đặt lại mật khẩu. Trước khi thay đổi lớn, dừng thao tác ghi hồ sơ và backup **từng stack riêng**. Ví dụ baseline, lưu ngoài repository:

```powershell
$backupDir = Join-Path $env:USERPROFILE 'xss-lab-backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
docker exec xss-lab-db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump --protocol=socket -u root --single-transaction "$MYSQL_DATABASE" > /tmp/xss-lab-backup.sql'
docker cp xss-lab-db:/tmp/xss-lab-backup.sql (Join-Path $backupDir 'baseline-db.sql')
docker run --rm --network none --mount type=volume,source=xss-lab-elgg-data,target=/data,readonly --mount "type=bind,source=$backupDir,target=/backup" --entrypoint tar xss-lab-web:1.0 -C /data -czf /backup/baseline-elgg-data.tar.gz .
Get-Item (Join-Path $backupDir 'baseline-db.sql'),(Join-Path $backupDir 'baseline-elgg-data.tar.gz') | Select-Object Name,Length
```

Kiểm tra file backup tồn tại, dung lượng hợp lý và giữ nơi lưu riêng tư. Với defense, thay đúng cặp tên container/volume/image: `xss-lab-phase8-db`, `xss-lab-phase8-elgg-data`, `xss-lab-phase8-web:1.0`; dùng tên file backup khác. Dump SQL có thể chứa hash và dữ liệu giả lập, vì vậy không commit. Lệnh dump tạo bản tạm trong container; có thể xóa **đúng file tạm** sau khi xác minh bản sao, không đụng datadir.

Khôi phục là thao tác **ghi đè dữ liệu đích**. Thử khôi phục vào volume **mới** trước, không import thẳng vào baseline/defense hiện hữu. Ví dụ dưới đây tạo hai volume có tên riêng, không publish MySQL và chưa chuyển Elgg đang chạy sang dữ liệu mới. Kiểm tra tên chưa tồn tại bằng `docker volume inspect xss-lab-restore-db-data xss-lab-restore-elgg-data` và `docker ps -a --filter name=xss-lab-restore-db` trước khi chạy; nếu đã tồn tại, chọn tên khác sau khi hiểu dữ liệu đó thuộc về ai.

```powershell
docker volume create xss-lab-restore-db-data
docker volume create xss-lab-restore-elgg-data
docker run -d --name xss-lab-restore-db --network none --env-file .env --mount type=volume,source=xss-lab-restore-db-data,target=/var/lib/mysql mysql:8.0.22 --default-authentication-plugin=mysql_native_password
docker exec xss-lab-restore-db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin --protocol=socket -u root ping'
docker cp (Join-Path $backupDir 'baseline-db.sql') xss-lab-restore-db:/tmp/restore.sql
docker exec xss-lab-restore-db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket -u root "$MYSQL_DATABASE" < /tmp/restore.sql'
docker run --rm --network none --mount type=volume,source=xss-lab-restore-elgg-data,target=/data --mount "type=bind,source=$backupDir,target=/backup,readonly" --entrypoint tar xss-lab-web:1.0 -C /data -xzf /backup/baseline-elgg-data.tar.gz
```

Chờ `mysqladmin ping` báo sẵn sàng; nếu chưa, thử lại sau vài giây. Xác minh số bảng, dữ liệu giả lập và file trước khi dùng bản khôi phục. Việc nối Elgg tới hai volume mới cần một Compose riêng với tên resource đúng và kiểm tra site secret/URL; **không đổi Compose đang chạy chỉ để thử restore**. Không dùng dump/volume này để ghi đè môi trường cũ nếu chưa có bản backup và chủ ý rõ ràng. Để “reset” một giá trị hồ sơ kiểm thử, ưu tiên trả lại giá trị ban đầu qua form rồi đối chiếu MySQL. Tài liệu này không cung cấp lệnh xóa volume. **Phase 9 chỉ kiểm tra lệnh đọc `mysqldump` và `tar`; quy trình khôi phục đầy đủ vào volume mới chưa được thực thi.**

## 7. Lỗi thường gặp

| Biểu hiện | Kiểm tra và xử lý an toàn |
| --- | --- |
| Không kết nối Docker Engine | Docker Desktop đã chạy chưa, context hiện tại, WSL 2; không tự thay quyền hệ thống. |
| Port 8081/8082 đã dùng | `Get-NetTCPConnection`; chọn port khác trong env, kiểm tra URL; không dừng dự án khác. |
| Tên miền không mở được | Hosts phải về `127.0.0.1`; URL phải có cổng; proxy chỉ nhận host đã khai báo. |
| DB không `healthy` | `docker compose logs db` trên đúng stack, kiểm tra `.env` placeholder/hash, nhớ init chỉ chạy với datadir trống. Không xóa volume để thử lại. |
| Login sai sau khi sửa `.env` | Hash trong DB hiện hữu không tự cập nhật. Dùng mật khẩu đã đặt khi init, hoặc đổi mật khẩu tài khoản giả lập sau backup. |
| CSP hoặc tài nguyên khác origin không đúng | Kiểm tra `WEB_PORT`, Apache `PassEnv`, response header và hosts cho hai asset host. |
| Defense dùng nhầm dữ liệu baseline | Kiểm tra `docker inspect` tên volume/network; hai Compose file có tên resource riêng. |
| Chuỗi tiếng Việt sai trong terminal | Dùng PowerShell/Python UTF-8 khi đọc dump; xác minh trong DB và trình duyệt trước khi kết luận dữ liệu lỗi. |

Không mở cổng ra LAN/Internet, không mount Docker socket, không chạy `attacks/`, không dùng phiên đăng nhập của dịch vụ thật.
