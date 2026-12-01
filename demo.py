#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Lệnh nhanh cho demo SEED.

    python demo.py status   # kiểm tra lab, worm server, hồ sơ samy
    python demo.py serve    # copy worm.js và chạy web server :8000
    python demo.py db       # xem annotation + quan hệ friend
    python demo.py reset    # khôi phục hồ sơ (không xóa Docker)
    python demo.py seed     # (tùy chọn) tự cài payload vào samy
"""

import argparse
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

PROJECT = Path(__file__).resolve().parent
PARENT = PROJECT.parent
SEED_LAB = PARENT / "seed-server-lab"
SERVE_DIR = PARENT / "seed-demo" / "serve"
WORM_SOURCE = PROJECT / "experiments" / "worm_seed" / "worm_payload" / "worm.js"
BASE_URL = "http://www.seed-server.com:8080"
WORM_URL = "http://127.0.0.1:8000/worm.js"

SQL = (
    "SELECT entity_guid,name,LEFT(value,60) AS v,access_id "
    "FROM elgg_annotations WHERE name LIKE 'profile:%' "
    "ORDER BY entity_guid,name; "
    "SELECT guid_one,guid_two FROM elgg_entity_relationships "
    "WHERE relationship='friend';"
)


def http_code(url):
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            return response.status
    except Exception:
        return 0


def fetch(url):
    try:
        with urllib.request.urlopen(url, timeout=5) as response:
            return response.read().decode("utf-8", errors="replace")
    except Exception:
        return ""


def status():
    if not SEED_LAB.is_dir():
        sys.exit(f"[-] Không thấy lab SEED tại: {SEED_LAB}")

    print("--- Docker ---")
    result = subprocess.run(
        ["docker", "compose", "ps"],
        cwd=SEED_LAB,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    print(result.stdout.rstrip())
    if result.returncode != 0 and result.stderr.strip():
        print(result.stderr.strip(), file=sys.stderr)

    seed = http_code(BASE_URL + "/")
    worm = http_code(WORM_URL)
    samy = "có payload" if "worm.js" in fetch(BASE_URL + "/profile/samy") else "sạch"
    serve_files = list(SERVE_DIR.glob("*")) if SERVE_DIR.is_dir() else []

    print()
    print(f"seed  = {seed:3d}   (mong đợi 200)")
    print(f"worm  = {worm:3d}   (mong đợi 200 khi server đang chạy)")
    print(f"samy  = {samy}")
    print(f"serve = {len(serve_files)} file")


def serve():
    if not WORM_SOURCE.is_file():
        sys.exit(f"[-] Không thấy worm.js nguồn tại: {WORM_SOURCE}")

    SERVE_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(WORM_SOURCE, SERVE_DIR / "worm.js")
    print(f"[+] Đã copy worm.js vào: {SERVE_DIR}")
    print("[+] Đang chạy web server tại http://127.0.0.1:8000/ (Ctrl+C để dừng)")
    subprocess.run(
        [sys.executable, "-m", "http.server", "8000", "--bind", "127.0.0.1"],
        cwd=SERVE_DIR,
        check=False,
    )


def db():
    result = subprocess.run(
        ["docker", "exec", "mysql-10.9.0.6", "mysql", "-useed", "-pdees", "elgg_seed", "-e", SQL],
        capture_output=True,
        text=True,
    )
    if result.stdout.strip():
        print(result.stdout.rstrip())
    else:
        print("(không có hàng nào)")
    if result.returncode != 0:
        sys.exit(result.stderr.strip() or "[-] Không truy vấn được MySQL.")


def run_tool(name):
    script = PROJECT / "experiments" / "worm_seed" / "tools" / name
    if not script.is_file():
        sys.exit(f"[-] Không thấy tool: {script}")
    return subprocess.run([sys.executable, str(script)], check=False).returncode


def main():
    parser = argparse.ArgumentParser(description="Lệnh nhanh cho demo SEED.")
    parser.add_argument(
        "action",
        nargs="?",
        default="status",
        choices=["status", "serve", "db", "reset", "seed"],
    )
    args = parser.parse_args()

    if args.action == "status":
        status()
    elif args.action == "serve":
        serve()
    elif args.action == "db":
        db()
    elif args.action == "reset":
        sys.exit(run_tool("reset.py"))
    elif args.action == "seed":
        sys.exit(run_tool("seed.py"))


if __name__ == "__main__":
    main()
