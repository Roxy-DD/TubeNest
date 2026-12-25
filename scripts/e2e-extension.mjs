/* 扩展 E2E：独立 Chrome + 加载未打包扩展 + 真实 youtube.com 页面冒烟。 */
import { spawn } from "node:child_process";
import http from "node:http";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionDir = path.join(root, "extension");
const previewDir = path.join(root, "previews");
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
const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), "tubenest-e2e-"));
const port = 9500 + Math.floor(Math.random() * 200);

await fs.mkdir(previewDir, { recursive: true });
let mcpChild = null;
let mockAiServer = null;
const mockAi = { requests: [], modelAuth: [] };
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
const exceptions = [];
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
const waitFor = async (expression, label, timeout = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression)) return true;
    await sleep(200);
  }
  throw new Error(`等待超时：${label}`);
};
const assert = (condition, message) => {
  if (!condition) throw new Error(`断言失败：${message}`);
  console.log(`  ✓ ${message}`);
};
const screenshot = async (name) => {
  const res = await rpc("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false });
  await fs.writeFile(path.join(previewDir, name), Buffer.from(res.data, "base64"));
  console.log(`  · 截图 previews/${name}`);
};
const navigate = async (url) => {
  await rpc("Page.navigate", { url });
  await sleep(400);
};
const mouseClick = async (selector, modifiers = 0) => {
  const point = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  if (!point) throw new Error(`找不到可点击元素：${selector}`);
  const base = { x: Math.round(point.x), y: Math.round(point.y), button: "left", modifiers };
  await rpc("Input.dispatchMouseEvent", { ...base, type: "mousePressed", clickCount: 1 });
  await rpc("Input.dispatchMouseEvent", { ...base, type: "mouseReleased", clickCount: 1 });
};
const getState = () => evaluate("chrome.runtime.sendMessage({type:'getState'})");

try {
  const aiPort = 9770 + Math.floor(Math.random() * 100);
  mockAiServer = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const url = new URL(req.url || "/", `http://127.0.0.1:${aiPort}`);
      if (req.method === "GET" && url.pathname === "/v1/models") {
        mockAi.modelAuth.push(req.headers.authorization || "");
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ data: [{ id: "mock-model" }] }));
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
        let body = {};
        try {
          body = JSON.parse(raw || "{}");
        } catch {}
        mockAi.requests.push({ body, auth: req.headers.authorization || "" });
        const plan = {
          format: "tubenest/plan",
          version: 1,
          newFolders: [],
          assignments: [
            { channelId: "/@3blue1brown", folderId: "life" },
            { channelId: "/@aimerSMEJ", folderId: "dev" },
          ],
        };
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(plan) } }] }));
        return;
      }
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end("{}");
    });
  });
  await new Promise((resolve) => mockAiServer.listen(aiPort, "127.0.0.1", resolve));

  let extensionId = "";
  let pageTarget = null;
  let swTargets = [];
  for (let i = 0; i < 80; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      swTargets = targets.filter((t) => t.type === "service_worker" && t.url.startsWith("chrome-extension://"));
      const page = targets.find((t) => t.type === "page");
      if (page) pageTarget = page;
      if (pageTarget && swTargets.length) break;
    } catch {}
    await sleep(200);
  }
  if (!pageTarget) throw new Error("找不到 Chrome 页面目标");
  console.log("service workers:", swTargets.map((t) => t.url).join(", "));
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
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
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      exceptions.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text || "unknown");
    }
  });
  await rpc("Page.enable");
  await rpc("Runtime.enable");
  await rpc("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  console.log("\n[1] 整理中心页面与后台存储");
  let candidateIds = [];
  for (let round = 0; round < 40 && !extensionId; round++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      swTargets = targets.filter((t) => t.type === "service_worker" && t.url.startsWith("chrome-extension://"));
    } catch {}
    candidateIds = [...new Set(swTargets.map((t) => t.url.split("/")[2]))];
    for (const candidate of candidateIds) {
      await navigate(`chrome-extension://${candidate}/manager.html`);
      await sleep(500);
      const isOurs = await evaluate("document.title.includes('TubeNest') && Boolean(document.querySelector('#app'))");
      if (isOurs) {
        extensionId = candidate;
        break;
      }
    }
    if (!extensionId) await sleep(500);
  }
  if (!extensionId) throw new Error(`未找到 TubeNest 扩展页面，候选 ID：${candidateIds.join(", ")}`);
  console.log(`扩展已加载：${extensionId}`);
  // 固定 E2E 界面语言为简体中文，避免 Linux Chrome for Testing 默认 en-US 导致中文断言失效。
  await evaluate(`(async () => {
    try { localStorage.setItem('tubenest-locale', 'zh-CN'); } catch {}
    await chrome.storage.local.set({ 'tubenest-locale': 'zh-CN' });
  })()`);
  await navigate(`chrome-extension://${extensionId}/manager.html`);
  await waitFor("document.querySelector('.mgr-page-head h1')?.textContent === '全部频道'", "整理中心首屏");
  const langInfoZh = await evaluate(`JSON.stringify({
    label: document.querySelector('.mgr-lang-label')?.textContent,
    selected: document.querySelector('#lang-select')?.selectedOptions?.[0]?.textContent,
    options: Array.from(document.querySelectorAll('#lang-select option')).map((el) => el.textContent),
  })`);
  assert(Boolean(await evaluate("document.querySelector('#lang-select')")), "整理中心显示语言切换器");
  const zhLang = JSON.parse(langInfoZh);
  assert(zhLang.label === "界面语言", "语言切换器带有明确的「界面语言」可见标签");
  assert(zhLang.selected === "简体中文", "当前生效的语言选项为简体中文");
  assert(zhLang.options.join("|") === "自动（跟随浏览器）|简体中文|English", "语言下拉选项名称清晰可辨");
  assert((await evaluate("document.querySelector('.mgr-brand-name')?.textContent")) === "TubeNest", "整理中心以扩展页面加载");
  const supportInfo = await evaluate(`(() => {
    const link = document.querySelector('.mgr-support-btn');
    const close = document.querySelector('.mgr-support-close');
    return link && close ? { href: link.getAttribute('href'), target: link.getAttribute('target'), rel: link.getAttribute('rel'), text: link.textContent.trim(), closeLabel: close.getAttribute('aria-label') } : null;
  })()`);
  assert(supportInfo && supportInfo.href === "https://ifdian.net/a/Roxy-DD", "整理中心显示支持作者按钮并链接到爱发电主页");
  assert(supportInfo.target === "_blank" && /noopener/.test(supportInfo.rel || ""), "支持作者按钮在新标签页安全打开");
  assert(Boolean(supportInfo.closeLabel), "支持作者按钮带有独立的关闭按钮");
  assert((await evaluate("document.querySelectorAll('.mgr-tree .folder-row').length")) === 0, "初始状态不包含预设文件夹");
  assert((await evaluate("document.querySelectorAll('.channel-row').length")) === 0, "初始频道库为空");
  const freshSync = await evaluate(`chrome.runtime.sendMessage({type:'syncChannels', channels:[{name:'Andreas Spiess', href:'/@AndreasSpiess'}, {name:'某个没见过的频道', href:'/@mystery'}]})`);
  const freshState = await getState();
  assert(freshSync.ok && freshSync.added === 2, "全新安装可直接同步订阅频道");
  assert(Object.keys(freshState.state.channels).every((id) => freshState.state.channels[id].folderId === null), "空文件夹状态下新频道进入未分类而不是被写入无效文件夹 ID");
  assert(freshState.state.folders.length === 0, "全新同步不会自动注入预设文件夹");

  // 导入一组示例文件夹用于测试树形移动、规则分类与 MCP 整理（不影响新用户的空目录默认值）。
  const seedFolders = {
    format: "tubenest/library",
    version: 1,
    folders: [
      { id: "tech", name: "科技与数码", parentId: null, order: 1 },
      { id: "hardware", name: "硬件与评测", parentId: "tech", order: 1 },
      { id: "dev", name: "编程开发", parentId: "tech", order: 2 },
      { id: "ai", name: "AI 与大模型", parentId: "tech", order: 3 },
      { id: "learn", name: "学习与知识", parentId: null, order: 2 },
      { id: "science", name: "科学与自然", parentId: "learn", order: 1 },
      { id: "life", name: "生活与娱乐", parentId: null, order: 3 },
      { id: "music", name: "影音与音乐", parentId: "life", order: 1 },
    ],
    channels: {},
  };
  await evaluate(`chrome.runtime.sendMessage({type:'importLibrary', data:${JSON.stringify(seedFolders)}, mode:'replace'})`);
  await navigate(`chrome-extension://${extensionId}/manager.html`);
  await waitFor("document.querySelectorAll('.mgr-tree .folder-row').length >= 5", "导入测试文件夹后渲染树");

  const seed = [
    { name: "Andreas Spiess", href: "/@AndreasSpiess" },
    { name: "3Blue1Brown", href: "/@3blue1brown" },
    { name: "Aimer Official YouTube Channel", href: "/@aimerSMEJ" },
    { name: "某个没见过的频道", href: "/@mystery" },
    { name: "另一个未分类频道", href: "/@another_mystery" },
  ];
  const syncRes = await evaluate(`chrome.runtime.sendMessage({type:'syncChannels', channels:${JSON.stringify(seed)}})`);
  assert(syncRes.ok && syncRes.added === 5, "后台 syncChannels 写入 5 个测试频道");
  await evaluate("chrome.runtime.sendMessage({type:'reapplyRules'})");
  await waitFor("document.querySelectorAll('.channel-row').length === 5", "整理中心自动刷新频道列表");
  await waitFor("document.querySelector('.mgr-ai-count')?.textContent === '2'", "规则分类后未分类数为 2");

  console.log("\n[2] 文件夹 CRUD 与人工移动/锁定");
  await evaluate("document.querySelector('[data-action=\"new-folder\"]').click()");
  await waitFor("Boolean(document.querySelector('#folder-name-input'))", "新建文件夹弹窗");
  await evaluate(`(() => {
    const input = document.querySelector('#folder-name-input');
    input.value = '我的收藏';
    const select = document.querySelector('#folder-parent-select');
    select.value = 'tech';
    document.querySelector('[data-action="submit-folder"]').click();
  })()`);
  await waitFor("Array.from(document.querySelectorAll('.folder-name')).some(e => e.textContent === '我的收藏')", "新文件夹出现在树中");
  let stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  const customFolder = Object.values(stateRes.state.folders).find((f) => f.name === "我的收藏");
  assert(Boolean(customFolder) && customFolder.parentId === "tech", "新文件夹挂在所选父文件夹下");

  await evaluate("document.querySelector('.mgr-nav-item[data-scope=\"all\"]').click()");
  await waitFor("document.querySelectorAll('.channel-row').length === 5", "返回全部频道列表");
  await evaluate(`(() => {
    const btn = document.querySelector('[data-action="move-channel"][data-channel="/@mystery"]');
    btn.click();
  })()`);
  await waitFor("Boolean(document.querySelector('[data-action=\"pick-folder\"][data-folder=\"ai\"]'))", "移动频道弹窗");
  await evaluate("document.querySelector('[data-action=\"pick-folder\"][data-folder=\"ai\"]').click()");
  await sleep(300);
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.channels["/@mystery"].folderId === "ai", "人工移动频道写入后台状态");
  assert(stateRes.state.channels["/@mystery"].source === "manual", "人工移动来源标记为 manual");

  await evaluate(`document.querySelector('.lock-button[data-channel="/@mystery"]').click()`);
  await sleep(250);
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.channels["/@mystery"].locked === true, "锁定按钮更新 locked 状态");
  await evaluate(`document.querySelector('.lock-button[data-channel="/@mystery"]').click()`);
  await sleep(200);
  await screenshot("manager.png");

  console.log("\n[3] 导入分类方案与撤销");
  const plan = {
    format: "tubenest/plan",
    version: 1,
    newFolders: [{ tempId: "n1", name: "AI 工具", parentId: "tech" }],
    assignments: [{ channelId: "/@mystery", folderId: "ai" }],
  };
  await evaluate(`(() => {
    const input = document.querySelector('#import-file');
    const dt = new DataTransfer();
    dt.items.add(new File([${JSON.stringify(JSON.stringify(plan))}], 'plan.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor("document.querySelector('.tn-modal-head h2')?.textContent === '分类方案'", "导入方案预览弹窗");
  assert((await evaluate("document.querySelectorAll('.tn-plan-row').length")) >= 1, "方案预览展示文件夹/频道变更");
  await evaluate("document.querySelector('[data-action=\"apply-plan\"]').click()");
  await sleep(400);
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.channels["/@mystery"].source === "ai", "应用方案后频道来源为 ai");
  assert((await evaluate("document.querySelector('.toast-undo') !== null")) === true, "应用后提示条提供撤销");
  await evaluate("document.querySelector('.toast-undo').click()");
  await sleep(350);
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.channels["/@mystery"].source === "manual", "撤销恢复应用前状态");

  console.log("\n[3b] 批量选择、拖拽、规则管理与多步撤销");
  const undoInitial = await evaluate("chrome.runtime.sendMessage({type:'getUndoStatus'})");
  assert(undoInitial.ok && undoInitial.count >= 3, `后台记录多步带标签撤销历史（${undoInitial.count} 步）`);
  const undoBeforeBatch = undoInitial.count;
  await mouseClick('.tn-row-check[data-channel="/@AndreasSpiess"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 1", "勾选第一个频道");
  await mouseClick('.tn-row-check[data-channel="/@3blue1brown"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 2", "勾选第二个频道");
  await mouseClick('.tn-row-check[data-channel="/@aimerSMEJ"]', 8);
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 4", "Shift 连选区间频道并保留原有选择");
  assert((await evaluate("document.querySelector('.tn-batch-count')?.textContent")) === "已选 4 个频道", "浮动批量操作栏显示选中数量");
  await evaluate("document.querySelector('[data-action=\"batch-lock\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return ['/@AndreasSpiess','/@3blue1brown','/@aimerSMEJ','/@mystery'].every((id) => r.state.channels[id].locked === true); })()`,
    "批量锁定已选频道",
  );
  await waitFor("document.querySelector('.toast-undo') !== null", "批量操作提示条提供撤销", 5000);
  assert(true, "批量操作提示条提供撤销");
  await evaluate("document.querySelector('.toast-undo').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return ['/@AndreasSpiess','/@3blue1brown','/@aimerSMEJ','/@mystery'].every((id) => r.state.channels[id].locked === false); })()`,
    "撤销批量锁定",
  );
  await sleep(250);

  await mouseClick('.tn-row-check[data-channel="/@AndreasSpiess"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 1", "重新选择第一个频道");
  await mouseClick('.tn-row-check[data-channel="/@3blue1brown"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 2", "重新选择第二个频道");
  await evaluate("document.querySelector('[data-action=\"batch-move\"]').click()");
  await waitFor("document.querySelector('.tn-manager-modal h2')?.textContent.includes('批量移动')", "批量移动弹窗");
  await evaluate("document.querySelector('[data-action=\"pick-batch-folder\"][data-folder=\"dev\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return ['/@AndreasSpiess','/@3blue1brown'].every((id) => r.state.channels[id].folderId === 'dev' && r.state.channels[id].source === 'manual'); })()`,
    "批量移动两个频道到编程开发",
  );
  await evaluate("document.querySelector('.mgr-topbar [data-action=\"undo\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@AndreasSpiess'].folderId === 'hardware' && r.state.channels['/@3blue1brown'].folderId === 'science'; })()`,
    "顶栏撤销按钮恢复批量移动前的归属",
  );
  await sleep(250);

  await evaluate(`(() => {
    const row = document.querySelector('.channel-row[data-row-id="/@another_mystery"]');
    const target = document.querySelector('[data-drop-folder="life"]');
    const dt = new DataTransfer();
    row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    row.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  })()`);
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@another_mystery'].folderId === 'life' && r.state.channels['/@another_mystery'].source === 'manual'; })()`,
    "拖拽频道到左侧文件夹树完成移动",
  );
  assert((await evaluate("document.querySelector('.mgr-topbar [data-action=\"undo\"]') !== null")) === true, "顶栏常驻撤销按钮可见");
  await evaluate("document.querySelector('.mgr-topbar [data-action=\"undo\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@another_mystery'].folderId === null; })()`,
    "撤销拖拽移动",
  );
  await sleep(250);

  await evaluate("document.querySelector('[data-action=\"open-rules\"]').click()");
  await waitFor("document.querySelector('.tn-manager-modal h2')?.textContent === '规则管理'", "规则管理弹窗");
  await evaluate(`(() => {
    const input = document.getElementById('rule-keyword-input');
    input.value = '另一个';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('rule-folder-select').value = 'life';
    document.querySelector('[data-action="add-rule"]').click();
  })()`);
  await waitFor("Array.from(document.querySelectorAll('.tn-manager-modal .tn-plan-row strong')).some((el) => el.textContent === '另一个')", "添加自定义规则");
  const rulesSaved = await evaluate("chrome.runtime.sendMessage({type:'getCustomRules'})");
  assert(rulesSaved.ok && rulesSaved.rules.length === 1 && rulesSaved.rules[0].folderId === "life", "自定义规则写入扩展存储");
  await evaluate("document.querySelector('.tn-manager-modal [data-action=\"close-modal\"]').click()");
  const autoSync = await evaluate(`chrome.runtime.sendMessage({type:'syncChannels', channels:[{name:'另一个自动分类频道', href:'/@another_auto'}]})`);
  const autoState = await getState();
  assert(autoSync.ok && autoSync.added === 1 && autoState.state.channels["/@another_auto"].folderId === "life" && autoState.state.channels["/@another_auto"].source === "rule", "同步新订阅时自定义规则自动归类");
  await evaluate("document.querySelector('[data-action=\"reapply-rules\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@another_mystery'].folderId === 'life' && r.state.channels['/@another_mystery'].source === 'rule'; })()`,
    "规则分类重跑已存在的未分类频道",
  );
  await sleep(250);
  await evaluate("document.querySelector('.mgr-topbar [data-action=\"undo\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@another_mystery'].folderId === null; })()`,
    "撤销规则分类结果",
  );
  await sleep(250);
  await evaluate("document.querySelector('[data-action=\"open-rules\"]').click()");
  await waitFor("document.querySelector('.tn-manager-modal h2')?.textContent === '规则管理'", "再次打开规则管理弹窗");
  await evaluate("document.querySelector('[data-action=\"delete-rule\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getCustomRules'}); return r.ok && r.rules.length === 0; })()`,
    "删除自定义规则",
  );
  await evaluate("document.querySelector('.tn-manager-modal [data-action=\"close-modal\"]').click()");

  await evaluate("document.querySelector('[data-action=\"set-filter\"][data-filter=\"manual\"]').click()");
  await waitFor("document.querySelectorAll('.channel-row').length === 1", "按来源筛选人工频道");
  assert((await evaluate("document.querySelector('.channel-row')?.dataset.rowId")) === "/@mystery", "来源筛选结果正确");
  await evaluate("document.querySelector('[data-action=\"set-filter\"][data-filter=\"all\"]').click()");
  const sortedNames = await evaluate(`(() => {
    const sel = document.getElementById('channel-sort');
    sel.value = 'name';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return Array.from(document.querySelectorAll('.channel-row .channel-name')).map((el) => el.textContent);
  })()`);
  assert(JSON.stringify(sortedNames) === JSON.stringify([...sortedNames].sort((a, b) => a.localeCompare(b, "zh-CN"))), "按名称排序生效");
  await evaluate(`(() => {
    const sel = document.getElementById('channel-sort');
    sel.value = 'default';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await sleep(200);

  console.log("\n[4] 真实 youtube.com 页面注入");
  let injected = false;
  let lastError = null;
  for (let attempt = 0; attempt < 3 && !injected; attempt++) {
    await navigate("https://www.youtube.com/");
    try {
      await waitFor("document.querySelector('#tubenest-panel .tn-title')?.textContent === '订阅文件夹'", "TubeNest 面板注入真实 YouTube", 16000);
      injected = true;
    } catch (err) {
      lastError = err;
      await sleep(800);
    }
  }
  if (!injected) throw lastError || new Error("TubeNest 面板没有注入真实 YouTube");
  await waitFor("document.querySelectorAll('#tubenest-panel .tn-channel').length >= 2", "TubeNest 侧边栏读取后台频道状态", 10000);
  await sleep(800);
  const panelInfo = await evaluate(`(() => {
    const p = document.querySelector('#tubenest-panel');
    const r = p.getBoundingClientRect();
    const guide = p.parentElement;
    const gr = guide.getBoundingClientRect();
    const nativeSections = guide.querySelector('#sections');
    return { w: r.width, h: r.height, top: r.top, guideW: gr.width, guideTop: gr.top, parent: guide.tagName, position: getComputedStyle(p).position, nativeHidden: nativeSections ? getComputedStyle(nativeSections).display === 'none' : null, title: p.querySelector('.tn-title')?.textContent, channels: p.querySelectorAll('.tn-channel').length, folderRows: p.querySelectorAll('.tn-folder-row').length };
  })()`);
  assert(panelInfo.title === "订阅文件夹", "真实 YouTube 上显示扩展侧边栏");
  assert(panelInfo.w >= 200 && panelInfo.h > 300 && panelInfo.top >= 0, "注入面板尺寸与位置有效");
  assert(panelInfo.parent === "YTD-GUIDE-RENDERER", "TubeNest 实际挂载在 ytd-guide-renderer 内部");
  assert(panelInfo.position === "static", "侧边栏内容处于正常文档流而非 fixed 覆盖层");
  assert(panelInfo.nativeHidden === true, "原生侧边栏内容被隐藏，不与 TubeNest 堆叠");
  assert(Math.abs(panelInfo.w - panelInfo.guideW) <= 2 && Math.abs(panelInfo.top - panelInfo.guideTop) <= 2, "TubeNest 与原生侧边栏同宽同顶");
  assert(panelInfo.folderRows >= 5, "真实 YouTube 上渲染嵌套文件夹树");
  await evaluate(`(() => {
    const input = document.querySelector('.tn-sidebar-search-input');
    input.value = 'Andreas';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor("document.querySelectorAll('.tn-search-results .tn-channel').length === 1", "侧边栏本地搜索过滤频道", 5000);
  assert((await evaluate("document.querySelector('.tn-search-results .tn-channel-name')?.textContent"))?.includes("Andreas"), "侧边栏搜索结果显示匹配频道");
  await evaluate(`(() => {
    const input = document.querySelector('.tn-sidebar-search-input');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor("document.querySelectorAll('.tn-tree .tn-folder-row').length >= 5", "清空搜索恢复文件夹树");

  await evaluate("document.querySelector('[data-tn-node=\"tech\"] [data-tn-toggle=\"tech\"]').click()");
  await sleep(350);
  assert((await evaluate("document.querySelector('[data-tn-node=\"tech\"] [data-tn-toggle=\"tech\"]')?.getAttribute('aria-expanded')")) === "false", "侧边栏可折叠文件夹");
  await navigate("https://www.youtube.com/");
  await waitFor("document.querySelector('#tubenest-panel .tn-title')?.textContent === '订阅文件夹'", "重新加载 YouTube 后恢复面板", 16000);
  await waitFor("document.querySelectorAll('#tubenest-panel .tn-channel').length >= 2", "重新加载后读取频道状态", 10000);
  assert((await evaluate("document.querySelector('#tubenest-panel')?.parentElement?.tagName === 'YTD-GUIDE-RENDERER' && document.querySelector('#tubenest-panel')?.parentElement?.classList.contains('tubenest-active')")) === true, "重新加载后仍挂载在原生 ytd-guide-renderer 内");
  assert((await evaluate("document.querySelector('[data-tn-node=\"tech\"] [data-tn-toggle=\"tech\"]')?.getAttribute('aria-expanded')")) === "false", "重新加载后保持折叠状态");
  await evaluate("document.querySelector('[data-tn-node=\"tech\"] [data-tn-toggle=\"tech\"]').click()");
  await waitFor("document.querySelector('[data-tn-node=\"tech\"] [data-tn-toggle=\"tech\"]')?.getAttribute('aria-expanded') === 'true'", "重新展开科技与数码文件夹");

  await evaluate("document.querySelector('.tn-move-btn[data-tn-move=\"/@3blue1brown\"]').click()");
  await waitFor("Boolean(document.querySelector('.tn-modal'))", "打开移动弹窗");
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await waitFor("!document.querySelector('.tn-modal')", "Escape 关闭移动弹窗");
  assert((await evaluate("document.querySelector('#tubenest-panel')?.parentElement?.classList.contains('tubenest-active')")) === true, "Escape 不再误隐藏整个侧边栏");

  await evaluate("document.querySelector('[data-tn-action=\"restore\"]').click()");
  await waitFor("Boolean(document.querySelector('#tubenest-fab'))", "隐藏面板后显示 TubeNest 恢复按钮");
  assert((await evaluate("document.querySelector('#tubenest-panel')?.parentElement?.classList.contains('tubenest-active')")) === false, "恢复原生侧边栏后隐藏 TubeNest 面板");
  await evaluate("document.querySelector('#tubenest-fab').click()");
  await waitFor("!document.querySelector('#tubenest-fab') && document.querySelector('#tubenest-panel')?.parentElement?.classList.contains('tubenest-active')", "点击恢复按钮切回 TubeNest 面板");

  await evaluate("document.querySelector('.tn-move-btn[data-tn-move=\"/@AndreasSpiess\"]').click()");
  await waitFor("Boolean(document.querySelector('.tn-modal-search-input')) && Boolean(document.querySelector('.tn-quick-folder-input'))", "文件夹超过 6 个时移动弹窗出现搜索框和快速新建");
  await evaluate(`(() => {
    const input = document.querySelector('.tn-modal-search-input');
    input.value = '编程';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor("document.querySelectorAll('.tn-modal-list .tn-target-row').length === 1 && document.querySelector('.tn-modal-list .tn-target-name')?.textContent.includes('编程开发')", "移动弹窗搜索过滤文件夹", 5000);
  await evaluate(`(() => {
    const input = document.querySelector('.tn-quick-folder-input');
    input.value = '速建文件夹';
    document.querySelector('.tn-quick-folder-btn').click();
  })()`);
  await waitFor("!document.querySelector('.tn-modal') && document.querySelector('#tubenest-panel')?.textContent.includes('速建文件夹')", "侧边栏显示快速新建的文件夹");
  const tooltipInfo = await evaluate(`(() => {
    const links = Array.from(document.querySelectorAll('#tubenest-panel .tn-channel-link'));
    return { count: links.length, allTitled: links.length > 0 && links.every((a) => a.getAttribute('title') === a.querySelector('.tn-channel-name')?.textContent) };
  })()`);
  assert(tooltipInfo.allTitled, "侧边栏频道链接带有完整名称悬浮提示");
  await evaluate("document.querySelector('[data-tn-action=\"toggle-inbox\"]').click()");
  await sleep(200);
  assert((await evaluate("document.querySelectorAll('.tn-inbox-list .tn-channel').length")) === 1, "侧边栏未分类展开显示 1 个频道");
  await evaluate("document.querySelector('.tn-move-btn[data-tn-move=\"/@mystery\"]').click()");
  await waitFor("Boolean(document.querySelector('.tn-modal'))", "真实 YouTube 上的移动弹窗");
  await evaluate("document.querySelector('.tn-modal [data-tn-target=\"dev\"]').click()");
  await sleep(400);
  const devCountText = await evaluate(`Array.from(document.querySelectorAll('#tubenest-panel .tn-folder-main')).find(b => b.textContent.includes('编程开发'))?.textContent || ''`);
  assert(devCountText.includes("1"), "在真实 YouTube 侧边栏移动频道后编程开发计数变为 1");
  await screenshot("youtube-real.png");
  await navigate(`chrome-extension://${extensionId}/manager.html`);
  await waitFor("Boolean(document.querySelector('.mgr-page-head h1'))", "返回整理中心验证持久化");
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.channels["/@mystery"].folderId === "dev", "真实 YouTube 操作已写入扩展存储");
  const quickFolder = stateRes.state.folders.find((folder) => folder.name === "速建文件夹");
  assert(Boolean(quickFolder) && stateRes.state.channels["/@AndreasSpiess"].folderId === quickFolder.id, "侧边栏就地创建文件夹并移入频道已持久化");

  console.log("\n[5] MCP 服务与扩展后台桥接");
  const mcpPort = 9750 + Math.floor(Math.random() * 150);
  mcpChild = spawn(process.execPath, [path.join(root, "mcp-server", "server.mjs")], {
    env: { ...process.env, TUBENEST_MCP_PORT: String(mcpPort) },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const mcpStderr = [];
  mcpChild.stderr.on("data", (chunk) => mcpStderr.push(chunk.toString()));
  const mcpRl = readline.createInterface({ input: mcpChild.stdout });
  let mcpNextId = 1;
  const mcpPending = new Map();
  mcpRl.on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message.id !== undefined && mcpPending.has(message.id)) {
      const { resolve, reject } = mcpPending.get(message.id);
      mcpPending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const mcpRpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = mcpNextId++;
      mcpPending.set(id, { resolve, reject });
      mcpChild.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  let mcpReady = false;
  for (let i = 0; i < 80; i++) {
    try {
      const health = await (await fetch(`http://127.0.0.1:${mcpPort}/health`)).json();
      if (health.ok) {
        mcpReady = true;
        break;
      }
    } catch {}
    await sleep(100);
  }
  if (!mcpReady) throw new Error(`MCP 服务未启动：${mcpStderr.join("")}`);
  const mcpInit = await mcpRpc("initialize", { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "e2e", version: "1" } });
  assert(mcpInit.serverInfo.name === "tubenest", "MCP initialize 握手成功");
  mcpChild.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  const mcpTools = await mcpRpc("tools/list");
  assert(mcpTools.tools.some((tool) => tool.name === "tubenest_get_candidates") && mcpTools.tools.some((tool) => tool.name === "tubenest_submit_plan"), "MCP tools/list 暴露分类工具");

  await evaluate("document.querySelector('[data-action=\"open-ai\"]').click()");
  await waitFor("document.querySelectorAll('.tn-ai-mode').length === 2", "AI 整理弹窗提供两种方式");
  assert((await evaluate("Array.from(document.querySelectorAll('.tn-ai-mode strong')).map(e => e.textContent).join('|')")) === "API Key 直连|MCP 外部 AI", "AI 整理同时提供 API Key 直连与 MCP 外部 AI");
  await waitFor("Boolean(document.querySelector('#ai-base-url'))", "未配置 API Key 时显示直连表单");
  await evaluate("document.querySelector('[data-action=\"ai-mode\"][data-mode=\"mcp\"]').click()");
  await waitFor("Boolean(document.querySelector('#mcp-enabled')) && Boolean(document.querySelector('.tn-mcp-guide'))", "切换到 MCP 外部 AI 设置");
  assert((await evaluate("document.querySelector('.tn-ai-mode.is-active')?.dataset.mode")) === "mcp", "MCP 标签高亮并显示桥接配置");
  const mcpConfigText = await evaluate("document.querySelector('#mcp-config-code')?.textContent || ''");
  const mcpDefaultConfig = JSON.parse(mcpConfigText);
  assert(mcpDefaultConfig.mcpServers?.tubenest?.command === "npx" && mcpDefaultConfig.mcpServers.tubenest.args?.join("|") === "-y|--allow-remote=all|https://github.com/Roxy-DD/TubeNest/releases/latest/download/tubenest-mcp.tgz", "MCP 默认配置使用 npx 从 GitHub Release 自动获取，无需本地路径");
  assert(!mcpConfigText.includes("mcp-server/server.mjs") && !mcpConfigText.includes("D:\\\\work") && !mcpConfigText.includes("youtuberlister"), "MCP 默认配置不包含本机硬编码路径或本地文件名");
  assert((await evaluate("document.querySelector('.tn-mcp-advanced')?.open === false && document.querySelector('.tn-mcp-advanced summary')?.textContent.includes('高级')")) === true, "本地 server.mjs 路径默认折叠在高级选项里");
  const customMcpEntry = "C:\\Tools\\TubeNest\\mcp-server\\server.mjs";
  const savedEntry = await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:false, url:'http://127.0.0.1:3737', entry:${JSON.stringify(customMcpEntry)}})`);
  assert(savedEntry.ok && savedEntry.settings.entry === customMcpEntry, "MCP 服务路径可保存到扩展设置");
  await evaluate("document.querySelector('[data-action=\"refresh-mcp\"]').click()");
  await waitFor(
    `(() => { try { return JSON.parse(document.querySelector('#mcp-config-code').textContent).mcpServers.tubenest.args[0] === ${JSON.stringify(customMcpEntry)}; } catch { return false; } })()`,
    "MCP 配置代码使用用户填写的通用服务路径",
  );
  assert((await evaluate("document.querySelector('#mcp-entry')?.value")) === customMcpEntry, "MCP 设置表单回显已保存的服务路径");
  assert((await evaluate("JSON.parse(document.querySelector('#mcp-config-code').textContent).mcpServers.tubenest.command")) === "node" && (await evaluate("document.querySelector('.tn-mcp-advanced')?.open")) === true, "手动本地路径作为高级兜底自动展开并使用 node 启动");
  await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:false, url:'http://127.0.0.1:3737', entry:''})`);
  await evaluate("document.querySelector('[data-action=\"refresh-mcp\"]').click()");
  await waitFor(
    `(() => { try { const c = JSON.parse(document.querySelector('#mcp-config-code').textContent).mcpServers.tubenest; return c.command === 'npx' && c.args.includes('--allow-remote=all') && c.args.at(-1).endsWith('/releases/latest/download/tubenest-mcp.tgz') && document.querySelector('.tn-mcp-advanced')?.open === false; } catch { return false; } })()`,
    "清空手动路径后恢复 npx 默认配置",
  );
  await evaluate("document.querySelector('[data-action=\"close-modal\"]').click()");

  const enabledMcp = await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:true, url:'http://127.0.0.1:${mcpPort}'})`);
  assert(enabledMcp.ok && enabledMcp.settings.enabled === true, "扩展后台启用 MCP 桥接");
  let bridgeConnected = false;
  for (let i = 0; i < 80; i++) {
    const health = await (await fetch(`http://127.0.0.1:${mcpPort}/health`)).json();
    if (health.connected) {
      bridgeConnected = true;
      break;
    }
    await sleep(200);
  }
  assert(bridgeConnected, "扩展后台成功连接本地 MCP 桥接并同步状态");
  await evaluate("document.querySelector('[data-action=\"open-ai\"]').click()");
  await waitFor("document.querySelector('.tn-ai-mode.is-active')?.dataset.mode === 'mcp' && Boolean(document.querySelector('#mcp-enabled')) && document.querySelector('.tn-modal-notice')?.textContent.includes('已连接')", "MCP 已连接时 AI 整理默认进入外部 AI 并显示连接状态");
  assert((await evaluate("document.querySelector('#mcp-enabled')?.checked")) === true, "AI 整理中的 MCP 桥接处于启用状态");
  await evaluate("document.querySelector('[data-action=\"close-modal\"]').click()");
  const mcpCandidates = await mcpRpc("tools/call", { name: "tubenest_get_candidates", arguments: {} });
  const mcpTask = JSON.parse(mcpCandidates.content[0].text);
  assert(mcpTask.format === "tubenest/ai-task" && mcpTask.candidates.includes("/@another_mystery"), "MCP get_candidates 返回真实扩展的未分类频道");
  const mcpPlan = {
    format: "tubenest/plan",
    version: 1,
    newFolders: [{ tempId: "mcp1", name: "MCP 收藏", parentId: "tech" }],
    assignments: [{ channelId: "/@another_mystery", folderId: "mcp1" }],
  };
  const mcpSubmitted = await mcpRpc("tools/call", { name: "tubenest_submit_plan", arguments: { plan: mcpPlan } });
  assert(!mcpSubmitted.isError, mcpSubmitted.content?.[0]?.text || "MCP submit_plan 成功");
  const mcpResult = JSON.parse(mcpSubmitted.content[0].text);
  assert(mcpResult.ok && mcpResult.applied === 1 && mcpResult.createdFolders === 1, "MCP submit_plan 通过扩展后台应用方案");
  await sleep(300);
  stateRes = await evaluate("chrome.runtime.sendMessage({type:'getState'})");
  assert(stateRes.state.folders.some((folder) => folder.name === "MCP 收藏" && folder.parentId === "tech"), "MCP 新建文件夹写入扩展存储");
  assert(stateRes.state.channels["/@another_mystery"].folderId === stateRes.state.folders.find((f) => f.name === "MCP 收藏").id, "MCP 分类结果写入扩展存储");
  await waitFor("Boolean(document.querySelector('.tn-mcp-banner')) && document.querySelector('.tn-mcp-banner')?.textContent.includes('MCP 已应用分类方案')", "MCP 应用后整理中心显示提示横幅");
  assert((await evaluate("Boolean(document.querySelector('.tn-mcp-banner [data-action=\"undo\"]'))")) === true, "MCP 提示横幅提供撤销按钮");
  await evaluate("document.querySelector('.tn-mcp-banner [data-action=\"undo\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@another_mystery'].folderId === null && !r.state.folders.some((f) => f.name === 'MCP 收藏') && !document.querySelector('.tn-mcp-banner'); })()`,
    "撤销 MCP 应用并清除过期横幅",
  );
  await sleep(250);
  await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:false, url:'http://127.0.0.1:${mcpPort}'})`);

  console.log("\n[5b] API Key 直连：测试未保存凭据、批量 AI、偏好与分组逐项预览");
  await evaluate("document.querySelector('[data-action=\"open-ai\"]').click()");
  await waitFor("document.querySelectorAll('.tn-ai-mode').length === 2", "打开 AI 整理弹窗");
  await evaluate("document.querySelector('[data-action=\"ai-mode\"][data-mode=\"api\"]').click()");
  await waitFor("Boolean(document.querySelector('#ai-base-url')) && Boolean(document.querySelector('#ai-key'))", "API Key 直连表单");
  await evaluate(`(() => {
    document.getElementById('ai-base-url').value = 'http://127.0.0.1:${aiPort}/v1';
    document.getElementById('ai-model').value = 'mock-model';
    document.getElementById('ai-key').value = 'sk-e2e-test';
    document.querySelector('[data-action="test-ai"]').click();
  })()`);
  await waitFor("document.querySelector('.tn-modal-notice')?.textContent.includes('连接成功')", "测试未保存的 API 地址与 Key", 8000);
  assert(mockAi.modelAuth.includes("Bearer sk-e2e-test"), "测试连接使用表单中尚未保存的 Key");
  const draftAfterTest = await evaluate(`JSON.stringify({ base: document.getElementById('ai-base-url')?.value, model: document.getElementById('ai-model')?.value, key: document.getElementById('ai-key')?.value })`);
  assert(draftAfterTest.includes(`127.0.0.1:${aiPort}/v1`) && draftAfterTest.includes("mock-model") && draftAfterTest.includes("sk-e2e-test"), "测试连接后保留尚未保存的表单内容");
  await evaluate("document.querySelector('[data-action=\"save-ai\"]').click()");
  await waitFor("Boolean(document.querySelector('#ai-preference'))", "保存 AI 设置进入分析界面", 8000);
  await evaluate("document.querySelector('.tn-manager-modal [data-action=\"close-modal\"]').click()");
  await waitFor("!document.querySelector('.tn-manager-modal')", "关闭 AI 弹窗");
  await mouseClick('.tn-row-check[data-channel="/@3blue1brown"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 1", "选择第一个 AI 候选频道");
  await mouseClick('.tn-row-check[data-channel="/@aimerSMEJ"]');
  await waitFor("document.querySelectorAll('.channel-row.is-selected').length === 2", "选择第二个 AI 候选频道");
  await evaluate("document.querySelector('[data-action=\"batch-ai\"]').click()");
  await waitFor("Boolean(document.querySelector('#ai-preference')) && document.querySelector('.tn-ai-summary')?.textContent.includes('2 个已选频道')", "批量 AI 整理仅作用于已选频道", 8000);
  const preferenceText = "按主题整理，最多两层";
  await evaluate(`(() => {
    const input = document.getElementById('ai-preference');
    input.value = ${JSON.stringify(preferenceText)};
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-action="run-ai"]').click();
  })()`);
  await waitFor("document.querySelectorAll('.tn-plan-group').length === 2 && document.querySelectorAll('.tn-plan-item-check').length === 2", "AI 方案按目标文件夹分组预览", 10000);
  assert(mockAi.requests.length === 1 && mockAi.requests[0].auth === "Bearer sk-e2e-test", "AI 分析请求使用已保存的 Key");
  assert(String(mockAi.requests[0]?.body?.messages?.[1]?.content || "").includes(preferenceText), "AI 请求包含用户填写的整理偏好");
  await evaluate(`document.querySelector('.tn-plan-item-check[data-plan-channel="/@aimerSMEJ"]').click()`);
  await evaluate("document.querySelector('[data-action=\"apply-plan\"]').click()");
  await waitFor(
    `(async () => { const r = await chrome.runtime.sendMessage({type:'getState'}); return r.state.channels['/@3blue1brown'].folderId === 'life' && r.state.channels['/@3blue1brown'].source === 'ai' && r.state.channels['/@aimerSMEJ'].folderId === 'music' && r.state.channels['/@aimerSMEJ'].source === 'rule'; })()`,
    "应用 AI 方案时只应用未取消勾选的频道",
    8000,
  );
  await evaluate("document.querySelector('[data-action=\"open-ai\"]').click()");
  await waitFor("Boolean(document.querySelector('[data-action=\"toggle-ai-settings\"]'))", "打开已保存 Key 的 AI 整理弹窗");
  await evaluate("document.querySelector('[data-action=\"toggle-ai-settings\"]').click()");
  await waitFor("Boolean(document.querySelector('[data-action=\"clear-ai-key\"]'))", "显示清除 Key 按钮");
  await evaluate("document.querySelector('[data-action=\"clear-ai-key\"]').click()");
  await waitFor("(async () => { const r = await chrome.runtime.sendMessage({type:'getAiSettings'}); return r.ok && r.settings.hasKey === false; })()", "清除本地保存的 API Key");
  await evaluate("document.querySelector('.tn-manager-modal [data-action=\"close-modal\"]').click()");
  await sleep(250);

  console.log("\n[6] 大列表窗口化渲染与搜索防抖");
  const beforeBulk = await getState();
  const totalAfterBulk = Object.keys(beforeBulk.state.channels).length + 300;
  const bulk = Array.from({ length: 300 }, (_, i) => ({
    name: `性能测试频道 ${String(i).padStart(3, "0")}`,
    href: `/@perf_${i}`,
  }));
  const bulkRes = await evaluate(`chrome.runtime.sendMessage({type:'syncChannels', channels:${JSON.stringify(bulk)}})`);
  assert(bulkRes.ok && bulkRes.added === 300, "批量同步 300 个频道用于大列表验证");
  await waitFor(`document.getElementById('list-count')?.textContent.includes('${totalAfterBulk} 个频道')`, "整理中心更新大列表统计", 10000);
  await sleep(300);
  const virtualInfo = await evaluate(`(() => {
    const list = document.getElementById('channel-list');
    return { rows: list.querySelectorAll('.channel-row').length, spacers: list.querySelectorAll('.tn-vspacer').length, total: document.getElementById('list-count')?.textContent };
  })()`);
  assert(virtualInfo.rows > 0 && virtualInfo.rows < 150 && virtualInfo.spacers === 2, `大列表仅渲染可视窗口（${virtualInfo.rows}/${totalAfterBulk} 行）`);
  await evaluate(`(() => {
    const input = document.getElementById('channel-search');
    input.value = '性能测试频道 299';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor("document.querySelectorAll('.channel-row').length === 1", "防抖搜索过滤出单个频道", 5000);
  assert((await evaluate("document.querySelector('.channel-row .channel-name')?.textContent")) === "性能测试频道 299", "搜索结果正确");

  console.log("\n[7] 支持作者按钮可关闭且状态持久化");
  await evaluate("document.querySelector('[data-action=\"dismiss-support\"]').click()");
  await sleep(200);
  assert((await evaluate("Boolean(document.querySelector('.mgr-support-wrap'))")) === false, "点击关闭后隐藏支持作者按钮");
  await navigate(`chrome-extension://${extensionId}/manager.html`);
  await waitFor("Boolean(document.querySelector('.mgr-page-head h1'))", "重新打开整理中心");
  await sleep(300);
  assert((await evaluate("Boolean(document.querySelector('.mgr-support-wrap'))")) === false, "重新打开整理中心后仍保持关闭状态");

  console.log("\n[8] 界面语言切换（English）与真实 YouTube 英文界面");
  await evaluate(`(() => {
    const sel = document.getElementById('lang-select');
    sel.value = 'en';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor("document.querySelector('.mgr-page-head h1')?.textContent === 'All channels'", "整理中心切换到英文界面", 5000);
  const langInfoEn = await evaluate(`JSON.stringify({ label: document.querySelector('.mgr-lang-label')?.textContent, selected: document.querySelector('#lang-select')?.selectedOptions?.[0]?.textContent })`);
  const enLang = JSON.parse(langInfoEn);
  assert(enLang.label === "Language" && enLang.selected === "English", "语言标签与选项随界面语言切换为英文");
  const enLabels = await evaluate(`JSON.stringify({
    ai: document.querySelector('.mgr-ai-button span')?.textContent,
    filters: Array.from(document.querySelectorAll('.filter-tabs button')).map((el) => el.textContent.trim()),
    toolbar: Array.from(document.querySelectorAll('.mgr-toolbar-right .mgr-text-btn')).map((el) => el.textContent.trim()),
    columns: Array.from(document.querySelectorAll('.channel-table-head > span')).map((el) => el.textContent.trim()).filter(Boolean),
    lockTitle: document.querySelector('.lock-button')?.title,
    rowStatus: document.querySelector('.channel-status-cell .status-badge')?.textContent,
    searchPlaceholder: document.getElementById('channel-search')?.placeholder,
  })`);
  const labels = JSON.parse(enLabels);
  assert(labels.ai === "AI Sort" && labels.searchPlaceholder.includes("Search channels"), "整理中心主要按钮与搜索框已英文化");
  assert(labels.filters.join("|") === "All|Unclassified|Locked|Rule|AI|Manual", "来源筛选标签全部英文化");
  assert(labels.toolbar.join("|") === "Custom rules|Run rules", "规则工具栏已英文化");
  assert(labels.columns.join("|") === "Channel|Folder|Source" && labels.lockTitle === "Lock channel" && labels.rowStatus === "Unclassified", "表头、状态与频道操作提示已英文化");
  await evaluate("document.querySelector('[data-action=\"export\"]').click()");
  await waitFor("document.querySelector('.tn-manager-modal h2')?.textContent === 'Export'", "导出弹窗英文化");
  const exportLabels = await evaluate(`JSON.stringify(Array.from(document.querySelectorAll('.tn-export-option strong')).map((el) => el.textContent))`);
  assert(exportLabels.includes("Backup JSON") && exportLabels.includes("AI task package"), "导出弹窗选项英文化");
  await evaluate("document.querySelector('.tn-manager-modal [data-action=\"close-modal\"]').click()");
  await navigate("https://www.youtube.com/");
  await waitFor("document.querySelector('#tubenest-panel .tn-title')?.textContent === 'Folders'", "真实 YouTube 侧边栏切换到英文界面", 16000);
  const sidebarEn = await evaluate(`JSON.stringify({
    placeholder: document.querySelector('.tn-sidebar-search-input')?.placeholder,
    all: document.querySelector('[data-tn-action="expand-all"] .tn-scope-name')?.textContent,
    inbox: document.querySelector('[data-tn-action="toggle-inbox"] .tn-scope-name')?.textContent,
    moveTitle: document.querySelector('.tn-move-btn')?.title,
  })`);
  const sidebarLabels = JSON.parse(sidebarEn);
  assert(sidebarLabels.placeholder === "Filter channels…" && sidebarLabels.all === "All subscriptions" && sidebarLabels.inbox === "Unclassified" && sidebarLabels.moveTitle === "Move to folder", "YouTube 侧边栏静态标签已英文化");
  assert((await evaluate("Boolean(document.querySelector('#tubenest-panel')) && document.querySelector('#tubenest-panel')?.parentElement?.classList.contains('tubenest-active')")) === true, "英文界面下侧边栏仍正常挂载");

  assert(exceptions.length === 0, `无未捕获页面异常${exceptions.length ? `：${exceptions.join(" | ")}` : ""}`);
  console.log(`\nE2E 通过：${extensionId}`);
} catch (error) {
  console.error(`\n${error.stack || error}`);
  if (exceptions.length) console.error(`页面异常：${exceptions.join(" | ")}`);
  process.exitCode = 1;
} finally {
  try {
    await rpc("Browser.close");
  } catch {}
  await sleep(250);
  if (!chrome.killed) chrome.kill();
  if (mcpChild && !mcpChild.killed) {
    mcpChild.stdin.end();
    setTimeout(() => mcpChild?.kill(), 300);
  }
  try {
    mockAiServer?.close();
  } catch {}
  await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  ws?.close();
}
