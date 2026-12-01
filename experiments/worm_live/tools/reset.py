#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Khôi phục hồ sơ lab về trạng thái ban đầu (không xóa volume, không reset DB).

Với từng tài khoản: đặt lại Brief Description theo giá trị seed, xóa About me,
và (với nạn nhân) xóa quan hệ bạn bè với tài khoản tấn công.

    python experiments/worm_live/tools/reset.py
    python experiments/worm_live/tools/reset.py --only student_two
"""

import argparse
import sys

import lab_config as cfg


def reset_account(account):
    username = account["username"]
    s = cfg.session()
    cfg.login(s, username)

    context = cfg.profile_edit_context(s, username)
    if context is None:
        cfg.fail("Không mở được trang sửa hồ sơ của %s." % username)

    brief = cfg.SEED_BRIEF.get(username, "")
    cfg.submit_profile(s, context, brief, "")

    if account["guid"] != cfg.ATTACKER_GUID:
        # Token có thể đã đổi sau action trước; lấy context mới rồi mới xóa bạn.
        context = cfg.profile_edit_context(s, username)
        cfg.remove_friend(s, context, cfg.ATTACKER_GUID)

    html = cfg.fetch_profile(s, username)
    clean = cfg.PAYLOAD not in html and cfg.WORM_URL not in html and cfg.HACK_MSG not in html
    print("[%s] %-12s Brief Description = %r" % ("+" if clean else "-", username, brief))
    return clean


def main():
    parser = argparse.ArgumentParser(description="Khôi phục hồ sơ lab sau demo worm.")
    parser.add_argument("--only", choices=[a["username"] for a in cfg.ACCOUNTS],
                        help="chỉ khôi phục một tài khoản")
    args = parser.parse_args()

    print("[=] Lab: %s" % cfg.BASE_URL)
    accounts = [a for a in cfg.ACCOUNTS if not args.only or a["username"] == args.only]

    all_ok = True
    for account in accounts:
        all_ok = reset_account(account) and all_ok

    print()
    if all_ok:
        print("[+] Đã khôi phục xong. Chạy verify.py để đối chiếu.")
        return 0
    print("[-] Còn hồ sơ chưa sạch — kiểm tra cache/trình duyệt hoặc chạy lại.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
