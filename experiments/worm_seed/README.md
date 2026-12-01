# Worm trên lab SEED — `www.seed-server.com`

Module opt-in cho **lab SEED Elgg** (khác với `worm_live/` chạy trên `elgg-lab.test:8081`).
Mục tiêu: tái hiện đúng bài tập trên môi trường SEED quen thuộc:

- attacker `samy` (GUID 59), nạn nhân `alice` (56), `boby` (57), `charlie` (58);
- payload nằm trong **Brief Description** (53 ký tự), worm thật ở web server ngoài;
- worm tự kết bạn, chép payload sang nạn nhân, đổi About me thành
  “Tài khoản này đã bị Hack bởi 23001913”.

> ⚠️ Chỉ dùng trong lab cục bộ. `www.seed-server.com` phải trỏ về `127.0.0.1`
> (container SEED), không trỏ ra Internet. Mật khẩu dưới đây là mặc định của lab SEED,
> không dùng cho hệ thống thật.
>
> 📘 Thực hành từng phần, có checkpoint: [PRACTICE.md](PRACTICE.md).
> 📘 Kịch bản đầy đủ từ đầu (lệnh + output mong đợi): [../../guide.md](../../guide.md).

## 1. Dựng lab SEED

```powershell
# 1) Giải nén zip SEED ra thư mục riêng
#    Ví dụ: C:\Users\<user>\Downloads\XSS-ATMT.zip -> D:\Workplace\seed-server-lab

# 2) hosts (PowerShell Run as Administrator)
#    127.0.0.1 www.seed-server.com

# 3) Chạy lab
cd D:\Workplace\seed-server-lab
docker compose up -d --build
curl.exe -s -o NUL -w "%{http_code}`n" http://www.seed-server.com:8080/
```

Kết quả đúng: `200`. Lab gồm `elgg-10.9.0.5` (publish **8080** → 80 trong container)
và `mysql-10.9.0.6`.

> Vì sao dùng 8080? Trên máy thử nghiệm, AV/filter chặn **hostname + cổng 80** của lab
> (`ERR_BLOCKED_BY_CLIENT`), trong khi `127.0.0.1:80` và hostname + cổng khác vẫn mở.
> Lab publish 8080 và đặt `wwwroot = http://www.seed-server.com:8080/` để trình duyệt
> truy cập được mà vẫn giữ đúng tên miền SEED.
>
> Nếu dựng lại từ zip, sửa 2 chỗ rồi rebuild:
> ```yaml
> # docker-compose.yml, service elgg
> ports:
>   - "8080:80"
> ```
> ```php
> // image_www/elgg/settings.php
> $CONFIG->wwwroot = "http://www.seed-server.com:8080/";
> ```
> ```powershell
> cd D:\Workplace\seed-server-lab
> docker compose build elgg
> docker compose up -d --no-deps elgg
> ```

Form SEED đã được thêm `maxlength=250` cho Brief Description
(`image_www/elgg/profile_edit.php` + một dòng COPY trong `image_www/Dockerfile`)
để đúng tiền đề giới hạn độ dài của đề bài. Nếu dựng lại lab từ zip, thêm lại:

```powershell
Copy-Item D:\Workplace\XSS-WORM-ATMT\image_www\elgg\profile_edit.php D:\Workplace\seed-server-lab\image_www\elgg\profile_edit.php -Force
# Thêm dòng sau vào D:\Workplace\seed-server-lab\image_www\Dockerfile:
# COPY elgg/profile_edit.php $WWWDir/mod/profile/views/default/forms/profile/edit.php
cd D:\Workplace\seed-server-lab
docker compose build elgg
docker compose up -d --no-deps elgg
```

## 2. Tài khoản

| Tài khoản | GUID | Vai trò | Mật khẩu |
| --- | --- | --- | --- |
| `samy` | 59 | Tài khoản tấn công | `seedsamy` |
| `alice` | 56 | Nạn nhân 1 | `seedalice` |
| `boby` | 57 | Nạn nhân 2 | `seedboby` |
| `charlie` | 58 | Nạn nhân dự phòng | `seedcharlie` |
| `admin` | 49 | Quản trị | `seedelgg` |

## 3. Chạy demo

Terminal A — web server chứa worm (giữ mở):

```powershell
cd D:\Workplace\XSS-WORM-ATMT\experiments\worm_seed\worm_payload
python -m http.server 8000 --bind 127.0.0.1
```

Terminal B — cài payload rồi kiểm chứng tự động:

```powershell
cd D:\Workplace\XSS-WORM-ATMT
python experiments\worm_seed\tools\seed.py
node experiments\worm_seed\tools\browser_check.mjs
```

`browser_check.mjs` tự đăng nhập `alice` → mở hồ sơ `samy`, rồi `boby` → mở hồ sơ
`alice`, bắt request `worm.js` và đọc lại hồ sơ. Kết quả đúng có `"ok": true`.

Demo thủ công:

1. Đăng nhập `alice / seedalice`; mở `http://www.seed-server.com:8080/profile/samy`;
   F12 → Network → thấy `worm.js` 200; chờ 2–3 giây, F5.
2. Kiểm tra hồ sơ `alice`: About me bị đổi, Friends có **Samy**, Brief Description chứa payload.
3. Đăng xuất, đăng nhập `boby / seedboby`; mở `http://www.seed-server.com:8080/profile/alice`
   (không mở hồ sơ samy) → `boby` bị lây → tự lan.

## 4. Xác minh DB

```powershell
docker exec mysql-10.9.0.6 mysql -useed -pdees elgg_seed -e "SELECT entity_guid,name,LEFT(value,60) AS v,access_id FROM elgg_annotations WHERE name LIKE 'profile:%' ORDER BY entity_guid,name; SELECT guid_one,guid_two FROM elgg_entity_relationships WHERE relationship='friend';"
```

Kỳ vọng: annotation `profile:briefdescription` của 56/57 chứa `<script src="...worm.js">`,
`profile:description` = “Tài khoản này đã bị Hack bởi 23001913”, quan hệ `friend` 56→59, 57→59.

## 5. Khôi phục

```powershell
python experiments\worm_seed\tools\reset.py
python experiments\worm_seed\tools\seed.py
```

`reset.py` đặt Brief Description/About me về rỗng và xóa quan hệ bạn bè với `samy`.
Không xóa volume. Muốn reset cả DB, dừng compose rồi xóa thư mục `mysql_data` của lab SEED
(bind mount, `docker compose down -v` **không** xóa).

## 6. Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| `elgg.js` trả 500, worm không chạy | File `ajax.js` trong `image_www/elgg/` không phải JS thật; lấy từ image gốc rồi rebuild |
| `worm.js` 200 nhưng không có hiệu ứng | Chờ 2–3 s rồi F5; Console xem `window.__wormLab.status`; đảm bảo server 8000 còn chạy |
| Không thấy `worm.js` trong Network | Chưa `seed.py`; server 8000 tắt; đang mở sai hồ sơ nguồn |
| Trang hiện dữ liệu cũ | Ctrl+F5; xóa cache Elgg: `docker exec elgg-10.9.0.5 sh -c "rm -rf /var/elgg-data/caches/stash"` rồi `docker restart elgg-10.9.0.5` |
| `localhost:8000` không tải được | Payload dùng `127.0.0.1` (không dùng `localhost`) để tránh IPv6 `::1` |
| Chrome/Edge báo `ERR_BLOCKED_BY_CLIENT` với cổng 80 | AV/filter trên máy chặn hostname + cổng 80. Lab này đã publish cổng **8080** để tránh; nếu vẫn lỗi, thêm exception `www.seed-server.com` trong AV hoặc tạm tắt Web Shield khi quay. `curl`/Python vẫn truy cập được nên đây không phải lỗi lab |
| Port 8080 bận | Tắt dịch vụ đang giữ port 8080 (`netstat -ano | findstr :8080`); hoặc đổi cổng trong `docker-compose.yml` + `settings.php` (`wwwroot`) rồi rebuild `elgg` |

## 7. Quan hệ với phần còn lại của dự án

- `attacks/` vẫn là bản gốc để truy nguồn, không bị sửa.
- `experiments/worm_live/` là bản cho lab riêng `elgg-lab.test:8081`.
- Module này là bản adapt cho lab SEED, dùng đúng tài khoản/GUID của SEED.
