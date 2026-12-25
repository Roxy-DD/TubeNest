/* 扩展 E2E：独立 Chrome + 加载未打包扩展 + 真实 youtube.com 页面冒烟。 */
import { spawn } from "node:child_process";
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

try {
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
  const candidateIds = [...new Set(swTargets.map((t) => t.url.split("/")[2]))];
  for (const candidate of candidateIds) {
    await navigate(`chrome-extension://${candidate}/manager.html`);
    await sleep(700);
    const isOurs = await evaluate("document.title.includes('TubeNest') && Boolean(document.querySelector('#app'))");
    if (isOurs) {
      extensionId = candidate;
      break;
    }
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
  assert((await evaluate("Boolean(document.querySelector('#lang-select'))")) === true, "整理中心显示语言切换器");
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
  assert(mcpConfigText.includes('"mcpServers"') && mcpConfigText.includes('"tubenest"') && mcpConfigText.includes("mcp-server") && mcpConfigText.includes("server.mjs"), "MCP 标签提供可直接复制的配置代码");
  assert(!mcpConfigText.includes("D:\\\\work") && !mcpConfigText.includes("youtuberlister"), "MCP 默认配置不包含任何本机硬编码路径");
  const customMcpEntry = "C:\\Tools\\TubeNest\\mcp-server\\server.mjs";
  const savedEntry = await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:false, url:'http://127.0.0.1:3737', entry:${JSON.stringify(customMcpEntry)}})`);
  assert(savedEntry.ok && savedEntry.settings.entry === customMcpEntry, "MCP 服务路径可保存到扩展设置");
  await evaluate("document.querySelector('[data-action=\"refresh-mcp\"]').click()");
  await waitFor(
    `(() => { try { return JSON.parse(document.querySelector('#mcp-config-code').textContent).mcpServers.tubenest.args[0] === ${JSON.stringify(customMcpEntry)}; } catch { return false; } })()`,
    "MCP 配置代码使用用户填写的通用服务路径",
  );
  assert((await evaluate("document.querySelector('#mcp-entry')?.value")) === customMcpEntry, "MCP 设置表单回显已保存的服务路径");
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
  await evaluate(`chrome.runtime.sendMessage({type:'saveMcpSettings', enabled:false, url:'http://127.0.0.1:${mcpPort}'})`);

  console.log("\n[6] 大列表窗口化渲染与搜索防抖");
  const bulk = Array.from({ length: 300 }, (_, i) => ({
    name: `性能测试频道 ${String(i).padStart(3, "0")}`,
    href: `/@perf_${i}`,
  }));
  const bulkRes = await evaluate(`chrome.runtime.sendMessage({type:'syncChannels', channels:${JSON.stringify(bulk)}})`);
  assert(bulkRes.ok && bulkRes.added === 300, "批量同步 300 个频道用于大列表验证");
  await waitFor("document.getElementById('list-count')?.textContent.includes('305 个频道')", "整理中心更新大列表统计", 10000);
  await sleep(300);
  const virtualInfo = await evaluate(`(() => {
    const list = document.getElementById('channel-list');
    return { rows: list.querySelectorAll('.channel-row').length, spacers: list.querySelectorAll('.tn-vspacer').length, total: document.getElementById('list-count')?.textContent };
  })()`);
  assert(virtualInfo.rows > 0 && virtualInfo.rows < 150 && virtualInfo.spacers === 2, `大列表仅渲染可视窗口（${virtualInfo.rows}/305 行）`);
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
  await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  ws?.close();
}
