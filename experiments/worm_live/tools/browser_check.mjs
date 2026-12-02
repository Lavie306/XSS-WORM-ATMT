#!/usr/bin/env node
/*
 * browser_check.mjs — kiểm chứng end-to-end bằng Chrome headless (CDP).
 *
 * Không cần npm/puppeteer: dùng Chrome có sẵn trên máy + Node >= 22.
 * Script tự đăng nhập từng nạn nhân, mở hồ sơ nguồn, bắt request worm.js,
 * rồi kiểm tra About me / Brief Description / quan hệ bạn bè.
 *
 * Chỉ dùng trong lab cục bộ. Ví dụ:
 *   $env:LAB_PASSWORD = "<mật khẩu lab>"
 *   node experiments/worm_live/tools/browser_check.mjs
 *
 * Biến môi trường:
 *   CHROME_PATH  đường dẫn chrome.exe (mặc định: Chrome trên Windows)
 *   LAB_URL      mặc định http://elgg-lab.test:8081
 */

import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = (process.env.LAB_URL || "http://elgg-lab.test:8081").replace(/\/+$/, "");
const PASSWORD = process.env.LAB_PASSWORD;
const DEBUG_PORT = Number(process.env.CDP_PORT || 9333);

const WORM_JS = readFileSync(new URL("../worm_payload/worm.js", import.meta.url), "utf8");
const ATTACKER_GUID = Number(/var\s+ATTACKER_GUID\s*=\s*(\d+)/.exec(WORM_JS)?.[1]);

// Đọc HACK_MSG trực tiếp từ worm.js: hỗ trợ cả chuỗi cố định và dạng nối với MSV.
function readHackMsg(source) {
  const literal = /var\s+HACK_MSG\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/.exec(source);
  if (literal) return literal[1].replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  const concat = /var\s+HACK_MSG\s*=\s*"([^"]*)"\s*\+\s*MSV\s*;/.exec(source);
  const msv = /var\s+MSV\s*=\s*"([^"]+)"/.exec(source);
  if (concat && msv) return concat[1] + msv[1];
  throw new Error("Không đọc được HACK_MSG trong worm.js");
}
const HACK = readHackMsg(WORM_JS);
const ATTACKER_USER = "student_one";

const VICTIMS = [
  { username: "student_two", guid: 57, source: "student_one" },
  { username: "reviewer", guid: 58, source: "student_two" },
];

if (!PASSWORD) {
  console.error("[-] Thiếu LAB_PASSWORD (mật khẩu của bốn tài khoản không-admin).");
  process.exit(2);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function launchChrome() {
  const userDataDir = mkdtempSync(join(tmpdir(), "dsh-worm-chrome-"));
  const child = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--host-resolver-rules=MAP elgg-lab.test 127.0.0.1",
    "about:blank",
  ], { stdio: "ignore" });
  return { child, userDataDir };
}

async function waitForChrome() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (response.ok) return;
    } catch {
      // Chrome chưa mở cổng CDP.
    }
    await sleep(250);
  }
  throw new Error("Chrome không mở được cổng CDP.");
}

class Cdp {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.handlers = new Set();
    this.socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
        return;
      }
      for (const handler of this.handlers) handler(message);
    };
  }

  async open() {
    if (this.socket.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.socket.onopen = resolve;
      this.socket.onerror = reject;
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(handler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  waitEvent(method, timeout = 20000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Hết thời gian chờ ${method}`));
      }, timeout);
      const off = this.on((message) => {
        if (message.method !== method) return;
        clearTimeout(timer);
        off();
        resolve(message.params);
      });
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || "Runtime.evaluate lỗi");
    }
    return result.result.value;
  }
}

async function main() {
  const { child, userDataDir } = launchChrome();
  let cdp;
  try {
    await waitForChrome();
    const targets = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`).then((r) => r.json());
    const page = targets.find((target) => target.type === "page");
    if (!page) throw new Error("Không tìm thấy tab Chrome để điều khiển.");

    cdp = new Cdp(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

    const wormResponses = [];
    cdp.on((message) => {
      if (message.method !== "Network.responseReceived") return;
      const response = message.params.response;
      if (!response.url.includes("/worm.js")) return;
      wormResponses.push({ url: response.url, status: response.status });
    });

    async function navigate(url) {
      const loaded = cdp.waitEvent("Page.loadEventFired");
      await cdp.send("Page.navigate", { url });
      await loaded;
      await sleep(600);
    }

    async function login(username, guid) {
      await cdp.send("Network.clearBrowserCookies");
      await navigate(`${BASE}/login`);
      const submitted = await cdp.evaluate(`(function () {
        var user = document.querySelector('[name=username]');
        var pass = document.querySelector('[name=password]');
        if (!user || !pass) return 'no-form';
        user.value = ${JSON.stringify(username)};
        pass.value = ${JSON.stringify(PASSWORD)};
        var form = user.form || document.querySelector('form');
        if (!form) return 'no-form';
        form.submit();
        return 'submitted';
      })()`);
      if (submitted !== "submitted") throw new Error(`Không thấy form login cho ${username}`);
      await sleep(2500);
      const sessionGuid = await cdp.evaluate(`(function () {
        try {
          return (typeof elgg !== 'undefined' && elgg.session && elgg.session.user)
            ? Number(elgg.session.user.guid) : null;
        } catch (error) { return null; }
      })()`);
      if (sessionGuid !== guid) {
        throw new Error(`Đăng nhập ${username} thất bại (session guid = ${sessionGuid})`);
      }
    }

    const results = [];
    for (const victim of VICTIMS) {
      await login(victim.username, victim.guid);
      wormResponses.length = 0;

      // Mở hồ sơ nguồn: worm.js phải được tải từ 127.0.0.1:8000.
      await navigate(`${BASE}/profile/${victim.source}`);
      const deadline = Date.now() + 8000;
      while (wormResponses.length === 0 && Date.now() < deadline) await sleep(250);
      await sleep(4000); // chờ 2 action XHR hoàn tất

      // Đọc trạng thái hồ sơ nạn nhân.
      await navigate(`${BASE}/profile/${victim.username}`);
      const state = await cdp.evaluate(`(function () {
        var html = document.documentElement.innerHTML;
        var text = document.body.innerText;
        return {
          aboutMeHacked: text.indexOf(${JSON.stringify(HACK)}) !== -1,
          briefHasPayload: html.indexOf('worm.js') !== -1,
        };
      })()`);

      await navigate(`${BASE}/friends/${victim.username}`);
      const friendsText = await cdp.evaluate("document.body.innerText");

      results.push({
        username: victim.username,
        sourceProfile: victim.source,
        wormLoaded: wormResponses.some((response) => response.status === 200),
        wormResponses: [...wormResponses],
        aboutMeHacked: state.aboutMeHacked,
        briefHasPayload: state.briefHasPayload,
        friendOfAttacker: friendsText.includes("Student One") ||
          friendsText.includes(`/profile/${ATTACKER_USER}`) ||
          friendsText.includes("student_one"),
      });
    }

    const ok = results.every((result) =>
      result.wormLoaded && result.aboutMeHacked && result.briefHasPayload && result.friendOfAttacker);

    console.log(JSON.stringify({ ok, attackerGuid: ATTACKER_GUID, results }, null, 2));
    return ok ? 0 : 1;
  } finally {
    try { cdp?.socket?.close(); } catch { /* ignore */ }
    try { spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" }); } catch { /* ignore */ }
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error("[-]", error.message);
    process.exit(1);
  });
