#!/usr/bin/env node
/*
 * browser_check.mjs — kiểm chứng end-to-end trên lab SEED (www.seed-server.com).
 *
 * Tự đăng nhập alice → xem hồ sơ samy, rồi boby → xem hồ sơ alice,
 * bắt request worm.js và đọc lại hồ sơ nạn nhân.
 *
 *   node experiments/worm_seed/tools/browser_check.mjs
 *
 * Cần Chrome/Edge và Node >= 22; không cần npm.
 */

import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = (process.env.LAB_URL || "http://www.seed-server.com:8080").replace(/\/+$/, "");
const DEBUG_PORT = Number(process.env.CDP_PORT || 9334);

const WORM_JS = readFileSync(new URL("../worm_payload/worm.js", import.meta.url), "utf8");
const MSV = /var\s+MSV\s*=\s*"([^"]+)"/.exec(WORM_JS)?.[1];
const ATTACKER_GUID = Number(/var\s+ATTACKER_GUID\s*=\s*(\d+)/.exec(WORM_JS)?.[1]);
const HACK = `Tài khoản này đã bị Hack bởi ${MSV}`;
const ATTACKER_USER = "samy";

const VICTIMS = [
  { username: "alice", guid: 56, source: "samy", password: "seedalice" },
  { username: "boby", guid: 57, source: "alice", password: "seedboby" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function launchChrome() {
  const userDataDir = mkdtempSync(join(tmpdir(), "seed-worm-chrome-"));
  const child = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--host-resolver-rules=MAP www.seed-server.com 127.0.0.1",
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

    async function login(username, guid, password) {
      await cdp.send("Network.clearBrowserCookies");
      await navigate(`${BASE}/login`);
      const submitted = await cdp.evaluate(`(function () {
        var user = document.querySelector('[name=username]');
        var pass = document.querySelector('[name=password]');
        if (!user || !pass) return 'no-form';
        user.value = ${JSON.stringify(username)};
        pass.value = ${JSON.stringify(password)};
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
      await login(victim.username, victim.guid, victim.password);
      wormResponses.length = 0;

      await navigate(`${BASE}/profile/${victim.source}`);
      const deadline = Date.now() + 8000;
      while (wormResponses.length === 0 && Date.now() < deadline) await sleep(250);
      await sleep(4000);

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
        friendOfAttacker: /samy/i.test(friendsText) || friendsText.includes("/profile/samy"),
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
