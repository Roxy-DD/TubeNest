/**
 * 可选验证脚本：用本机 Chrome 无头模式跑一遍核心交互，并重新生成 demo/previews 下的截图。
 * 运行：node demo/scripts/verify-demo.mjs
 * 如 Chrome 不在默认位置，可设置环境变量 CHROME_PATH。
 */
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const demoDir = path.resolve(scriptDir, "..");
const previewDir = path.join(demoDir, "previews");
const demoUrl = pathToFileURL(path.join(demoDir, "index.html")).href;
const chromePath =
  process.env.CHROME_PATH ||
  (process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : process.platform === "darwin"
      ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
      : "google-chrome");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

await fs.mkdir(previewDir, { recursive: true });
const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), "tubenest-cdp-"));
const port = 9300 + Math.floor(Math.random() * 300);
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: "ignore" },
);

let ws;
let nextId = 1;
const pending = new Map();
const pageErrors = [];
let passed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(`断言失败：${message}`);
  passed += 1;
  process.stdout.write(`  ✓ ${message}\n`);
}

async function waitForTarget() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(150);
  }
  throw new Error("Chrome 调试端口没有就绪");
}

function rpc(method, params = {}) {
  const id = nextId;
  nextId += 1;
  return new Promise((resolve, reject) => {
    pending.set(id, (message) => {
      if (message.error) reject(new Error(`${method}: ${JSON.stringify(message.error)}`));
      else resolve(message.result);
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await rpc("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(`页面脚本错误：${result.exceptionDetails.text || result.exceptionDetails.exception?.description}`);
  }
  return result.result?.value;
}

async function navigate(query) {
  const url = `${demoUrl}?${query}`;
  await rpc("Page.navigate", { url });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const ready = await evaluate("document.readyState === 'complete' && Boolean(document.querySelector('.demo-bar'))");
    if (ready) break;
    await sleep(80);
  }
  await sleep(280);
}

async function screenshot(fileName) {
  const result = await rpc("Page.captureScreenshot", {
    format: "png",
    fromSurface: true,
    captureBeyondViewport: false,
  });
  const target = path.join(previewDir, fileName);
  await fs.writeFile(target, Buffer.from(result.data, "base64"));
  process.stdout.write(`  · 截图 ${path.relative(demoDir, target)}\n`);
}

async function click(selector) {
  const clicked = await evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    element.click();
    return true;
  })()`);
  if (!clicked) throw new Error(`找不到可点击元素：${selector}`);
  await sleep(120);
}

try {
  const wsUrl = await waitForTarget();
  ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const handler = pending.get(message.id);
      pending.delete(message.id);
      handler?.(message);
      return;
    }
    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;
      pageErrors.push(details.exception?.description || details.text || "Unknown exception");
    }
  });

  await rpc("Page.enable");
  await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  process.stdout.write("\n[1] YouTube 侧边栏视图\n");
  await navigate("view=youtube");
  assert(
    (await evaluate("document.querySelector('.yt-logo-word')?.textContent")) === "YouTube",
    "页面顶部渲染 YouTube 风格页眉",
  );
  assert(
    (await evaluate("document.querySelectorAll('.yt-tree .folder-row').length")) >= 5,
    "扩展面板渲染了嵌套文件夹树",
  );
  assert(
    (await evaluate("document.querySelectorAll('.channel-tree-row').length")) === 4,
    "「AI 与大模型」默认展开并显示 4 个频道",
  );
  assert(
    (await evaluate("document.querySelectorAll('.video-card').length")) === 9,
    "全部订阅首屏展示 9 个最新更新卡片",
  );
  assert(
    (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")) === true,
    "1440×900 下没有页面级横向溢出",
  );
  await screenshot("preview-youtube.png");

  await click('.yt-tree [data-action="select-scope"][data-scope="dev"]');
  assert(
    (await evaluate("document.querySelector('.yt-chip.is-active')?.textContent?.trim()")) === "科技与数码",
    "点击子文件夹后顶部筛选 chip 高亮所属顶层分类",
  );
  assert(
    (await evaluate("document.querySelectorAll('.video-card').length")) === 3,
    "父级筛选只展示该文件夹及其子文件夹内的频道更新",
  );
  await click('.ext-scope-row[data-action="select-scope"][data-scope="all"]');
  await click(".yt-chip.is-ai");
  await sleep(120);
  assert(
    (await evaluate("Boolean(document.querySelector('.scanning-body'))")) === true,
    "点击 AI 整理后先显示分析中的过渡状态",
  );
  await sleep(1150);
  assert(
    (await evaluate("document.querySelectorAll('.ai-item').length")) === 3,
    "模拟分析完成后给出 3 条按目标文件夹分组的建议",
  );
  await click(".drawer-close");
  assert((await evaluate("Boolean(document.querySelector('.ai-drawer'))")) === false, "关闭抽屉后不保留遮挡层");

  process.stdout.write("\n[2] 整理中心视图\n");
  await navigate("view=manager");
  assert(
    (await evaluate("document.querySelector('.mgr-content h1')?.textContent")) === "全部频道",
    "整理中心首屏为全部频道",
  );
  assert(
    (await evaluate("document.querySelectorAll('.channel-row').length")) === 33,
    "频道列表包含全部 33 个模拟频道",
  );
  assert(
    (await evaluate("document.querySelector('#list-count')?.textContent")) === "33 个频道",
    "页面标题旁显示频道总数",
  );
  await screenshot("preview-manager.png");

  await click('.mgr-tree [data-action="select-scope"][data-scope="tech"]');
  assert(
    (await evaluate("document.querySelector('.mgr-content h1')?.textContent")) === "科技与数码",
    "点击分类进入该文件夹",
  );
  assert(
    (await evaluate("document.querySelectorAll('.subfolder-chip').length")) === 3,
    "父级文件夹展示 3 个子文件夹入口",
  );
  assert(
    (await evaluate("document.querySelectorAll('.channel-row').length")) === 10,
    "父级文件夹频道列表包含子文件夹内的 10 个频道",
  );
  await click('.mgr-nav-item[data-scope="all"]');

  await evaluate(`(() => {
    const input = document.querySelector('#channel-search');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'Rust');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(120);
  assert(
    (await evaluate("document.querySelectorAll('.channel-row').length")) === 1,
    "搜索频道名可即时过滤列表",
  );
  await evaluate(`(() => {
    const input = document.querySelector('#channel-search');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(100);
  await click('[data-action="set-filter"][data-filter="locked"]');
  assert(
    (await evaluate("document.querySelectorAll('.channel-row').length")) === 2,
    "「已锁定」筛选只显示 2 个被人工锁定的频道",
  );
  await click('[data-action="set-filter"][data-filter="all"]');

  const lockBefore = await evaluate("document.querySelectorAll('.lock-button.is-locked').length");
  await click('.lock-button[data-channel="silicon_roam"]');
  const lockAfter = await evaluate("document.querySelectorAll('.lock-button.is-locked').length");
  assert(lockAfter === lockBefore + 1, "点击锁头可保护频道不被自动整理移动");
  await click('.lock-button[data-channel="silicon_roam"]');

  process.stdout.write("\n[3] AI 建议审核与撤销\n");
  await click(".mgr-ai-button");
  await sleep(1220);
  assert(
    (await evaluate("document.querySelectorAll('.ai-item').length")) === 3,
    "整理中心的 AI 抽屉给出 3 条建议",
  );
  await screenshot("preview-ai-review.png");

  await evaluate(`(() => {
    const checkbox = document.querySelector('[data-suggestion-toggle]');
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(80);
  assert(
    (await evaluate("document.querySelector('[data-apply-label]')?.textContent")) === "应用 (2)",
    "取消勾选后应用按钮数量同步变为 2",
  );
  await evaluate(`(() => {
    const checkbox = document.querySelector('[data-suggestion-toggle]');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(80);
  await click('[data-action="apply-ai"]');
  await sleep(180);
  assert(
    (await evaluate("document.querySelector('.toast')?.innerText.includes('已整理 3 个频道')")) === true,
    "应用后提示已整理 3 个频道",
  );
  assert(
    (await evaluate("document.querySelector('.mgr-nav-item[data-scope=\"inbox\"] .mgr-nav-count')?.textContent")) === "0",
    "应用后未分类数量变为 0",
  );
  assert(
    (await evaluate("document.querySelectorAll('.lock-button.is-locked').length")) >= 2,
    "人工锁定的频道仍然保留",
  );
  await click(".toast-undo");
  await sleep(160);
  assert(
    (await evaluate("document.querySelector('.mgr-nav-item[data-scope=\"inbox\"] .mgr-nav-count')?.textContent")) === "3",
    "点击撤销后 3 个频道回到未分类",
  );

  process.stdout.write("\n[4] 暗色主题与小屏宽度\n");
  await navigate("view=manager&ai=ready&theme=dark");
  assert(
    (await evaluate("document.documentElement.dataset.theme")) === "dark",
    "暗色主题可以通过 URL 参数直接预览",
  );
  assert(
    (await evaluate("document.querySelectorAll('.ai-item').length")) === 3,
    "暗色主题下 AI 审核抽屉正常渲染",
  );
  await screenshot("preview-ai-dark.png");

  await rpc("Emulation.setDeviceMetricsOverride", {
    width: 1366,
    height: 768,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate("view=youtube");
  assert(
    (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")) === true,
    "1366×768 下 YouTube 视图没有页面级横向溢出",
  );
  await navigate("view=manager");
  assert(
    (await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")) === true,
    "1366×768 下整理中心没有页面级横向溢出",
  );

  assert(pageErrors.length === 0, `运行期间没有未捕获的页面异常${pageErrors.length ? `：${pageErrors.join(" | ")}` : ""}`);
  process.stdout.write(`\n全部通过：${passed} 项断言。\n`);
} catch (error) {
  process.stderr.write(`\n${error.stack || error}\n`);
  process.exitCode = 1;
} finally {
  try {
    await rpc("Browser.close");
  } catch {
    // Browser may already be closing.
  }
  await sleep(200);
  if (!chrome.killed) chrome.kill();
  await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  ws?.close();
}
