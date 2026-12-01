#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Khôi phục hồ sơ SEED về trạng thái sạch (không xóa volume).

Đặt Brief Description và About me về rỗng, xóa quan hệ bạn bè với samy.
Chỉ chạy trong lab SEED cục bộ.
"""

import re
import sys

import requests

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

BASE = "http://www.seed-server.com:8080"
ATTACKER_GUID = 59
ACCOUNTS = [
    ("samy", "seedsamy"),
    ("alice", "seedalice"),
    ("boby", "seedboby"),
    ("charlie", "seedcharlie"),
]


def hidden(html, name):
    match = re.search(r'name="%s"[^>]*value="([^"]*)"' % re.escape(name), html)
    return match.group(1) if match else None


def session():
    value = requests.Session()
    value.headers["User-Agent"] = "seed-xss-worm-lab/1.0"
    return value


def login(s, username, password):
    r = s.get(BASE + "/login", timeout=15)
    r.raise_for_status()
    ts = hidden(r.text, "__elgg_ts")
    token = hidden(r.text, "__elgg_token")
    s.post(
        BASE + "/action/login",
        data={
            "__elgg_ts": ts,
            "__elgg_token": token,
            "username": username,
            "password": password,
            "persistent": "1",
        },
        timeout=15,
    ).raise_for_status()


def edit_context(s, username):
    r = s.get(BASE + "/profile/%s/edit" % username, timeout=15)
    r.raise_for_status()
    return hidden(r.text, "__elgg_ts"), hidden(r.text, "__elgg_token"), hidden(r.text, "guid")


def reset_account(username, password):
    s = session()
    login(s, username, password)
    ts, token, guid = edit_context(s, username)
    if not (ts and token and guid):
        print("[-] %-8s không lấy được token/guid" % username)
        return False

    s.post(
        BASE + "/action/profile/edit",
        data={
            "guid": guid,
            "briefdescription": "",
            "accesslevel[briefdescription]": "2",
            "description": "",
            "accesslevel[description]": "2",
            "__elgg_ts": ts,
            "__elgg_token": token,
        },
        timeout=15,
    ).raise_for_status()

    if username != "samy":
        ts, token, _ = edit_context(s, username)
        s.get(
            "%s/action/friends/remove?friend=%s&__elgg_ts=%s&__elgg_token=%s"
            % (BASE, ATTACKER_GUID, ts, token),
            timeout=15,
        ).raise_for_status()

    html = s.get(BASE + "/profile/%s" % username, timeout=15).text
    clean = "worm.js" not in html and "Hack bởi" not in html
    print("[%s] %-8s đã khôi phục" % ("+" if clean else "-", username))
    return clean


def main():
    ok = True
    for username, password in ACCOUNTS:
        ok = reset_account(username, password) and ok
    print()
    if ok:
        print("[+] Đã khôi phục. Chạy seed.py để cài lại payload cho samy.")
        return 0
    print("[-] Còn hồ sơ chưa sạch; kiểm tra cache hoặc chạy lại.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
