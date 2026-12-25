/* 浏览器端性能基准：真实 Chrome/Edge + 加载扩展，测量整理中心初始渲染、DOM 规模、搜索与筛选耗时。
 * 用法：node scripts/benchmark-browser.mjs   （可选 CHROME_PATH 指定浏览器）
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const Core = require("../extension/shared.js");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionDir = path.join(root, "extension");
const chromePath =
  process.env.CHROME_PATH ||
  [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((candidate) => existsSync(candidate)) ||
  "google-chrome";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), "tubenest-bench-"));
const port = 9300 + Math.floor(Math.random() * 150);

function makeLibrary(n) {
  const folders = Core.normalizeState({ folders: Core.DEFAULT_FOLDERS, channels: {} }).folders;
  const leaves = folders.filter((folder) => folder.parentId);
  const channels = {};
  const ts = Date.now();
  for (let i = 0; i < n; i++) {
    const id = `/@bench_${i}`;
    channels[id] = {
      id,
      name: `Benchmark Channel ${String(i).padStart(4, "0")} 订阅频道`,
      href: id,
      handle: `@bench_${i}`,
      avatar: "https://yt3.ggpht.com/example-avatar=s88-c-k-c0x00ffffff-no-rj",
      folderId: i % 6 === 0 ? null : leaves[i % leaves.length].id,
      locked: i % 23 === 0,
      source: i % 6 === 0 ? "none" : i % 3 === 0 ? "ai" : "rule",
      subscribed: true,
      addedAt: ts + i,
      updatedAt: ts + i,
    };
  }
  return { format: "tubenest/library", version: 1, folders, channels };
}

const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--lang=zh-CN",
    ...(process.env.CI ? ["--no-sandbox"] : []),
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1440,900",
    `--disable-extensions-except=${extensionDir}`,
    `--load-extension=${extensionDir}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let ws;
let nextId = 1;
const pending = new Map();
const rpc = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${JSON.stringify(msg.error)}`)) : resolve(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const res = await rpc("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || "evaluate failed");
  return res.result?.value;
};
const waitFor = async (expression, label, timeout = 20000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      if (await evaluate(expression)) return true;
    } catch {}
    await sleep(50);
  }
  throw new Error(`等待超时：${label}`);
};
const navigate = async (url) => {
  await rpc("Page.navigate", { url });
  await sleep(200);
};
const measureOnce = async (expression) => {
  return evaluate(`new Promise((resolve) => {
    const container = document.getElementById('channel-list');
    let done = false;
    const finish = (extra = {}) => {
      if (done) return;
      done = true;
      observer?.disconnect();
      resolve({ ms: performance.now() - start, rows: container.querySelectorAll('.channel-row').length, ...extra });
    };
    let start = 0;
    const observer = new MutationObserver(() => { if (start) setTimeout(() => finish(), 0); });
    observer.observe(container, { childList: true, subtree: false });
    start = performance.now();
    ${expression}
    setTimeout(() => finish({ timeout: true }), 3000);
  })`);
};

const rows = [];
try {
  let target = null;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === "page");
      if (target) break;
    } catch {}
    await sleep(200);
  }
  if (!target) throw new Error("Chrome 页面目标未就绪");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const handler = pending.get(msg.id);
      pending.delete(msg.id);
      handler(msg);
    }
  });
  await rpc("Page.enable");
  await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  let extensionId = "";
  for (let round = 0; round < 50 && !extensionId; round++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const candidates = [...new Set(targets.filter((t) => t.type === "service_worker" && t.url.startsWith("chrome-extension://")).map((t) => t.url.split("/")[2]))];
      for (const candidate of candidates) {
        await navigate(`chrome-extension://${candidate}/manager.html`);
        await sleep(350);
        if (await evaluate("document.title.includes('TubeNest') && Boolean(document.querySelector('#app'))")) {
          extensionId = candidate;
          break;
        }
      }
    } catch {}
    if (!extensionId) await sleep(400);
  }
  if (!extensionId) throw new Error("未找到 TubeNest 扩展页面");

  for (const n of [174, 1000, 5000]) {
    const library = makeLibrary(n);
    const imported = await evaluate(`chrome.runtime.sendMessage({type:'importLibrary', data:${JSON.stringify(library)}, mode:'replace'})`);
    if (!imported?.ok) throw new Error(`导入基准数据失败：${JSON.stringify(imported).slice(0, 300)}`);
    const t0 = performance.now();
    await navigate(`chrome-extension://${extensionId}/manager.html`);
    await waitFor(`document.querySelectorAll('.channel-row').length > 0 && document.getElementById('list-count')?.textContent.includes('${n}')`, `整理中心渲染 ${n} 频道`, 20000);
    await sleep(120);
    const loadMs = performance.now() - t0;
    const info = await evaluate(`JSON.stringify({ domNodes: document.querySelectorAll('*').length, renderedRows: document.querySelectorAll('.channel-row').length, totalRows: document.getElementById('list-count')?.textContent })`);
    const dom = JSON.parse(info);
    const search = await measureOnce(`
      const input = document.getElementById('channel-search');
      input.value = 'Benchmark Channel ${String(n - 1).padStart(4, "0")}';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    `);
    await evaluate(`document.getElementById('channel-search').value = ''; document.getElementById('channel-search').dispatchEvent(new Event('input', { bubbles: true }));`);
    await waitFor(`document.getElementById('list-count')?.textContent.includes('${n}') && document.querySelectorAll('.channel-row').length > 0`, "清空搜索恢复列表");
    await sleep(80);
    const filter = await measureOnce(`document.querySelector('[data-action="set-filter"][data-filter="locked"]').click();`);
    rows.push({ channels: n, loadMs: Math.round(loadMs), domNodes: dom.domNodes, renderedRows: dom.renderedRows, searchMs: Number(search.ms.toFixed(1)), searchRows: search.rows, filterMs: Number(filter.ms.toFixed(1)), filterRows: filter.rows, timeout: Boolean(search.timeout || filter.timeout) });
  }
  console.log("| 频道数 | 页面加载/首屏(ms) | DOM 节点数 | 实际渲染行 | 搜索(ms) | 结果行 | 筛选(ms) | 结果行 |");
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const r of rows) console.log(`| ${r.channels} | ${r.loadMs} | ${r.domNodes} | ${r.renderedRows} | ${r.searchMs} | ${r.searchRows} | ${r.filterMs} | ${r.filterRows} |`);
} catch (error) {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
} finally {
  try {
    await rpc("Browser.close");
  } catch {}
  await sleep(250);
  if (!chrome.killed) chrome.kill();
  await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  ws?.close();
}
