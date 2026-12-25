import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const extensionDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "extension");

function createHarness(fetchImpl) {
  const store = {};
  const listeners = [];
  const calls = [];
  const tabCalls = [];
  const tabs = new Map();
  let nextTabId = 1;
  const stats = { stateGets: 0, stateSets: 0 };
  const chrome = {
    storage: {
      local: {
        async get(keys) {
          const list = Array.isArray(keys) ? keys : [keys];
          if (list.includes("tubenest:state:v1")) stats.stateGets += 1;
          const out = {};
          for (const key of list) if (key in store) out[key] = structuredClone(store[key]);
          return out;
        },
        async set(values) {
          if ("tubenest:state:v1" in values) stats.stateSets += 1;
          Object.assign(store, structuredClone(values));
        },
        async remove(keys) {
          for (const key of Array.isArray(keys) ? keys : [keys]) delete store[key];
        },
      },
      onChanged: { addListener() {} },
    },
    runtime: {
      onMessage: { addListener(fn) { listeners.push(fn); } },
      onInstalled: { addListener() {} },
      onStartup: { addListener() {} },
      getURL(file) { return `chrome-extension://test/${file}`; },
      async getContexts() { return [...tabs.values()].map((tab) => ({ tabId: tab.id, documentUrl: tab.url })); },
    },
    action: { onClicked: { addListener() {} } },
    tabs: {
      async create({ url }) {
        const tab = { id: nextTabId++, url, windowId: 1, active: true };
        tabs.set(tab.id, tab);
        tabCalls.push({ op: "create", url });
        return tab;
      },
      async get(id) {
        const tab = tabs.get(id);
        if (!tab) throw new Error("no tab");
        return tab;
      },
      async update(id, props) {
        const tab = tabs.get(id);
        if (!tab) throw new Error("no tab");
        Object.assign(tab, props);
        tabCalls.push({ op: "update", id, props });
        return tab;
      },
      async reload(id) { tabCalls.push({ op: "reload", id }); },
      async query() { return [...tabs.values()]; },
    },
    windows: { async update(id, props) { tabCalls.push({ op: "windowUpdate", id, props }); } },
  };
  const context = vm.createContext({
    chrome,
    console,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    structuredClone,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return fetchImpl(url, options);
    },
    importScripts: (...files) => {
      for (const file of files) {
        const code = fs.readFileSync(path.join(extensionDir, file), "utf8");
        vm.runInContext(code, context, { filename: file });
      }
    },
  });
  vm.runInContext(fs.readFileSync(path.join(extensionDir, "background.js"), "utf8"), context, { filename: "background.js" });
  const send = (message) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`消息超时：${message.type}`)), 3000);
      listeners[0](message, {}, (response) => {
        clearTimeout(timer);
        resolve(response);
      });
    });
  return { send, store, calls, tabCalls, stats };
}

test("后台消息：同步频道、AI 设置、模型请求、应用方案与撤销", async () => {
  let modelPlan = {
    format: "tubenest/plan",
    version: 1,
    newFolders: [],
    assignments: [{ channelId: "/@mystery", folderId: "ai" }],
  };
  const harness = createHarness(async (url, options) => {
    if (String(url).endsWith("/models")) {
      return {
        ok: true,
        status: 200,
        async json() { return { data: [{ id: "mock-model" }] }; },
        async text() { return JSON.stringify({ data: [{ id: "mock-model" }] }); },
      };
    }
    return {
      ok: true,
      status: 200,
      async json() { return { choices: [{ message: { content: JSON.stringify(modelPlan) } }] }; },
      async text() { return JSON.stringify({ choices: [{ message: { content: JSON.stringify(modelPlan) } }] }); },
    };
  });

  const initial = await harness.send({ type: "getState" });
  assert.equal(initial.ok, true);
  assert.equal(initial.state.folders.length, 0);

  await harness.send({ type: "createFolder", name: "AI 与大模型", parentId: null });
  const createdState = await harness.send({ type: "getState" });
  const aiFolderId = createdState.state.folders[0].id;
  modelPlan = {
    format: "tubenest/plan",
    version: 1,
    newFolders: [],
    assignments: [{ channelId: "/@mystery", folderId: aiFolderId }],
  };

  const synced = await harness.send({
    type: "syncChannels",
    channels: [
      { name: "Andreas Spiess", href: "/@AndreasSpiess" },
      { name: "3Blue1Brown", href: "/@3blue1brown" },
      { name: "某个没见过的频道", href: "/@mystery" },
    ],
  });
  assert.equal(synced.ok, true);
  assert.equal(synced.added, 3);
  assert.equal(synced.state.channels["/@AndreasSpiess"].folderId, null);
  assert.equal(synced.state.channels["/@mystery"].folderId, null);

  const settingsBefore = await harness.send({ type: "getAiSettings" });
  assert.equal(settingsBefore.settings.hasKey, false);
  const saved = await harness.send({
    type: "saveAiSettings",
    baseUrl: "https://mock.example/v1/",
    model: "mock-model",
    apiKey: "sk-test-secret",
  });
  assert.equal(saved.ok, true);
  assert.equal(saved.settings.hasKey, true);
  assert.equal("apiKey" in saved.settings, false);
  assert.equal(harness.store["tubenest:ai-secret:v1"], "sk-test-secret");

  const tested = await harness.send({ type: "testAi" });
  assert.equal(tested.ok, true);
  assert.equal(tested.modelCount, 1);
  const modelCall = harness.calls.find((call) => String(call.url).endsWith("/models"));
  assert.equal(modelCall.options.headers.Authorization, "Bearer sk-test-secret");

  const suggestion = await harness.send({ type: "aiSuggest" });
  assert.equal(suggestion.ok, true);
  assert.equal(suggestion.plan.assignments[0].channelId, "/@mystery");
  const chatCall = harness.calls.find((call) => String(call.url).endsWith("/chat/completions"));
  const body = JSON.parse(chatCall.options.body);
  assert.equal(body.model, "mock-model");
  assert.match(body.messages[1].content, /某个没见过的频道/);
  assert.match(body.messages[1].content, /tubenest\/plan/);

  const applied = await harness.send({ type: "applyPlan", plan: suggestion.plan });
  assert.equal(applied.ok, true);
  assert.equal(applied.applied, 1);
  assert.equal(applied.state.channels["/@mystery"].folderId, aiFolderId);
  assert.equal(applied.state.channels["/@mystery"].source, "ai");

  const undone = await harness.send({ type: "undo" });
  assert.equal(undone.ok, true);
  assert.equal(undone.state.channels["/@mystery"].folderId, null);
  assert.equal(undone.state.channels["/@mystery"].source, "none");

  const changed = await harness.send({
    type: "saveAiSettings",
    baseUrl: "https://another.example/v1",
    model: "mock-model",
    apiKey: "",
  });
  assert.equal(changed.ok, true);
  assert.equal(changed.settings.hasKey, false, "更换接口地址后旧 Key 应被清除");
});

test("后台 AI 返回非法 JSON 时给出明确错误", async () => {
  const harness = createHarness(async () => ({
    ok: true,
    status: 200,
    async text() { return JSON.stringify({ choices: [{ message: { content: "not json" } }] }); },
    async json() { return {}; },
  }));
  await harness.send({
    type: "saveAiSettings",
    baseUrl: "https://mock.example/v1",
    model: "mock-model",
    apiKey: "sk-test",
  });
  await harness.send({
    type: "syncChannels",
    channels: [{ name: "某个没见过的频道", href: "/@mystery" }],
  });
  const res = await harness.send({ type: "aiSuggest" });
  assert.equal(res.ok, false);
  assert.match(res.error, /没有返回可解析的分类方案/);
});

test("openManager 复用并刷新已打开的整理中心页面", async () => {
  const harness = createHarness(async () => ({ ok: true, json: async () => ({}), text: async () => "{}" }));
  const first = await harness.send({ type: "openManager" });
  assert.equal(first.ok, true);
  assert.equal(first.existing, false);
  assert.equal(harness.tabCalls.filter((call) => call.op === "create").length, 1);

  const second = await harness.send({ type: "openManager" });
  assert.equal(second.ok, true);
  assert.equal(second.existing, true);
  assert.equal(harness.tabCalls.filter((call) => call.op === "create").length, 1, "已有整理中心时不再新建标签页");
  assert.equal(harness.tabCalls.filter((call) => call.op === "reload").length, 1, "重新点击时刷新已有整理中心");
  assert.equal(harness.tabCalls.filter((call) => call.op === "update").length, 1, "已有整理中心被激活");
});

test("后台内存状态缓存：重复读取不重复访问存储，无变化同步不写盘", async () => {
  const harness = createHarness(async () => ({ ok: true, json: async () => ({}), text: async () => "{}" }));
  await harness.send({ type: "getState" });
  await harness.send({ type: "getState" });
  await harness.send({ type: "getState" });
  assert.equal(harness.stats.stateGets, 1, "同一 Service Worker 生命周期内仅从存储加载一次状态");
  assert.equal(harness.stats.stateSets, 1, "仅首次初始化时写入默认状态");

  const seed = [{ name: "Andreas Spiess", href: "/@AndreasSpiess" }];
  await harness.send({ type: "syncChannels", channels: seed });
  assert.equal(harness.stats.stateSets, 2, "首次同步写入状态");
  await harness.send({ type: "syncChannels", channels: seed });
  assert.equal(harness.stats.stateSets, 2, "无变化同步跳过写盘");
  await harness.send({ type: "getState" });
  assert.equal(harness.stats.stateGets, 1, "写入后仍复用内存缓存");
});

test("MCP 设置：保存与清除通用的 MCP 服务路径，不写死本机路径", async () => {
  const harness = createHarness(async () => ({ ok: true, json: async () => ({}), text: async () => "{}" }));
  const initial = await harness.send({ type: "getMcpSettings" });
  assert.equal(initial.ok, true);
  assert.equal(initial.settings.entry, "", "默认不包含任何机器相关的 MCP 路径");

  const customEntry = "E:\\Tools\\TubeNest\\mcp-server\\server.mjs";
  const saved = await harness.send({ type: "saveMcpSettings", enabled: true, url: "http://127.0.0.1:3737", entry: customEntry });
  assert.equal(saved.ok, true);
  assert.equal(saved.settings.entry, customEntry);
  assert.equal(harness.store["tubenest:mcp-entry:v1"], customEntry);

  const reloaded = await harness.send({ type: "getMcpSettings" });
  assert.equal(reloaded.settings.entry, customEntry, "MCP 服务路径可跨读取保留");
  assert.equal(reloaded.settings.enabled, true);

  const cleared = await harness.send({ type: "saveMcpSettings", enabled: false, url: "http://127.0.0.1:3737", entry: "" });
  assert.equal(cleared.ok, true);
  assert.equal(cleared.settings.entry, "");
  assert.equal("tubenest:mcp-entry:v1" in harness.store, false, "空路径会被清除");
});

test("多步撤销栈、未保存凭据测试连接与 AI 分批分析", async () => {
  let targetAiId = "ai";
  const harness = createHarness(async (url, options) => {
    if (String(url).endsWith("/models")) {
      return {
        ok: options.headers.Authorization === "Bearer sk-unsaved",
        status: options.headers.Authorization === "Bearer sk-unsaved" ? 200 : 401,
        async json() { return { data: [{ id: "m1" }, { id: "m2" }] }; },
        async text() { return ""; },
      };
    }
    const body = JSON.parse(options.body);
    const matches = [...body.messages[1].content.matchAll(/- channelId=(\/[^\s|]+)/g)].map((m) => m[1]);
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  format: "tubenest/plan",
                  version: 1,
                  newFolders: [],
                  assignments: matches.map((id) => ({ channelId: id, folderId: targetAiId })),
                }),
              },
            },
          ],
        });
      },
      async json() { return {}; },
    };
  });

  // 未保存凭据测试连接
  const tested = await harness.send({ type: "testAi", baseUrl: "https://preview.example/v1", apiKey: "sk-unsaved" });
  assert.equal(tested.ok, true);
  assert.equal(tested.modelCount, 2);

  // 多步撤销栈
  const many = Array.from({ length: 65 }, (_, i) => ({ name: `神秘频道${i}`, href: `/@m${i}` }));
  const devFolder = (await harness.send({ type: "createFolder", name: "编程开发", parentId: null })).folder;
  await harness.send({ type: "syncChannels", channels: many });
  await harness.send({ type: "batchMoveChannels", channelIds: ["/@m0", "/@m1"], folderId: devFolder.id });
  await harness.send({ type: "setLock", channelId: "/@m0", locked: true });
  const status1 = await harness.send({ type: "getUndoStatus" });
  assert.equal(status1.count, 2);
  assert.match(status1.lastLabel, /锁定/);

  const undo1 = await harness.send({ type: "undo" });
  assert.equal(undo1.ok, true);
  assert.equal(undo1.state.channels["/@m0"].locked, false);
  assert.equal(undo1.undoCount, 1);

  const undo2 = await harness.send({ type: "undo" });
  assert.equal(undo2.ok, true);
  assert.equal(undo2.state.channels["/@m0"].folderId, null);
  assert.equal(undo2.undoCount, 0);

  // 65 个未分类频道应自动拆成 2 批请求
  const targetAi = (await harness.send({ type: "createFolder", name: "AI", parentId: null })).folder;
  targetAiId = targetAi.id;
  await harness.send({ type: "saveAiSettings", baseUrl: "https://preview.example/v1", model: "m1", apiKey: "sk-unsaved" });
  const suggest = await harness.send({ type: "aiSuggest" });
  assert.equal(suggest.ok, true);
  assert.equal(suggest.batches, 2);
  assert.equal(suggest.plan.assignments.length, 65);
});

test("自定义规则 CRUD 与 AI 偏好提示词注入", async () => {
  let capturedPrompt = "";
  let designFolderId = "";
  const harness = createHarness(async (_url, options) => {
    const body = JSON.parse(options.body);
    capturedPrompt = body.messages[1].content;
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  format: "tubenest/plan",
                  version: 1,
                  newFolders: [],
                  assignments: [{ channelId: "/@mychan", folderId: designFolderId }],
                }),
              },
            },
          ],
        });
      },
      async json() { return {}; },
    };
  });

  const designFolder = (await harness.send({ type: "createFolder", name: "设计", parentId: null })).folder;
  designFolderId = designFolder.id;
  const savedRules = await harness.send({
    type: "saveCustomRules",
    rules: [{ id: "r1", keyword: "customkw", folderId: designFolder.id }],
  });
  assert.equal(savedRules.ok, true);
  assert.equal(savedRules.rules.length, 1);
  const fetched = await harness.send({ type: "getCustomRules" });
  assert.equal(fetched.rules[0].keyword, "customkw");

  await harness.send({ type: "syncChannels", channels: [{ name: "CustomKW Studio", href: "/@customkw" }, { name: "MyChan", href: "/@mychan" }] });
  const getState = await harness.send({ type: "getState" });
  assert.equal(getState.state.channels["/@customkw"].folderId, designFolder.id);

  await harness.send({ type: "saveAiSettings", baseUrl: "https://preview.example/v1", model: "m1", apiKey: "sk-test" });
  const res = await harness.send({ type: "aiSuggest", channelIds: ["/@mychan"], preference: "最多两层目录" });
  assert.equal(res.ok, true);
  assert.match(capturedPrompt, /最多两层目录/);
});
