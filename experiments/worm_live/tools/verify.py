#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Kiểm tra trạng thái lây nhiễm của các hồ sơ trong lab.

Kiểm tra qua HTTP (mặc định) và tùy chọn qua MySQL trong container.

    python experiments/worm_live/tools/verify.py
    python experiments/worm_live/tools/verify.py --db
"""

import argparse
import subprocess
import sys

import lab_config as cfg

DB_QUERY = (
    "SELECT entity_guid, name, LEFT(value, 70) AS value, access_id "
    "FROM elgg_annotations WHERE name LIKE 'profile:%' "
    "AND entity_guid IN (49,56,57,58,59) ORDER BY entity_guid, name; "
    "SELECT guid_one, guid_two FROM elgg_entity_relationships "
    "WHERE relationship='friend' ORDER BY guid_one, guid_two;"
)


def check_http(s):
    print("%-12s %-18s %-18s %-18s" % ("Tài khoản", "Brief = payload", "About me bị đổi", "Kết bạn attacker"))
    print("-" * 70)

    infected = 0
    for account in cfg.ACCOUNTS:
        username = account["username"]
        profile_html = cfg.fetch_profile(s, username)
        has_payload = cfg.PAYLOAD in profile_html or cfg.WORM_URL in profile_html
        has_hack = cfg.HACK_MSG in profile_html

        is_attacker = account["guid"] == cfg.ATTACKER_GUID
        if is_attacker:
            friend_ok = "-"
        else:
            friends_html = cfg.fetch_friends(s, username)
            friend_ok = "CÓ" if "/profile/%s" % cfg.ATTACKER["username"] in friends_html else "KHÔNG"
            if has_payload and has_hack and friend_ok == "CÓ":
                infected += 1

        print("%-12s %-18s %-18s %-18s" % (
            username,
            "CÓ" if has_payload else "KHÔNG",
            "CÓ" if has_hack else "KHÔNG",
            friend_ok,
        ))

    return infected


def check_db():
    print("\n[=] Dữ liệu thô trong MySQL (container xss-lab-db):")
    # SQL đi qua stdin để không phụ thuộc quoting của shell/Windows.
    command = [
        "docker", "exec", "-i", "xss-lab-db", "sh", "-c",
        'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" -N -B',
    ]
    result = subprocess.run(command, input=DB_QUERY.encode("utf-8"), capture_output=True)
    if result.returncode != 0:
        print("[-] Không truy vấn được DB (container đang chạy?).")
        message = result.stderr.decode("utf-8", errors="replace").strip()
        if message:
            print(message)
        return False
    # Dữ liệu seed có thể chứa byte không phải UTF-8; chỉ cần hiển thị an toàn.
    output = result.stdout.decode("utf-8", errors="replace").strip()
    print(output or "(không có hàng nào)")
    return True


def main():
    parser = argparse.ArgumentParser(description="Kiểm tra trạng thái lây nhiễm của worm trong lab.")
    parser.add_argument("--db", action="store_true", help="in thêm dữ liệu thô từ MySQL")
    args = parser.parse_args()

    print("[=] Lab      : %s" % cfg.BASE_URL)
    print("[=] Attacker : %s (GUID %s)" % (cfg.ATTACKER["username"], cfg.ATTACKER_GUID))
    print("[=] Payload  : %s" % cfg.PAYLOAD)

    s = cfg.session()
    infected = check_http(s)

    if args.db:
        check_db()

    total = len(cfg.VICTIMS)
    print()
    if infected == total:
        print("[+] Toàn bộ %d nạn nhân trong kịch bản đã bị lây." % total)
    elif infected:
        print("[=] Đã lây %d/%d nạn nhân; các tài khoản còn lại là tùy chọn của kịch bản." % (infected, total))
    else:
        print("[=] Chưa có nạn nhân nào bị lây (bình thường trước demo hoặc sau reset).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
