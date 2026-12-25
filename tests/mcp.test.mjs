import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import readline from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const Core = require("../extension/shared.js");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("MCP stdio 协议与本地桥接：读取候选、提交方案并同步到扩展状态", async () => {
  const port = 9700 + Math.floor(Math.random() * 150);
  const child = spawn(process.execPath, [path.join(root, "mcp-server", "server.mjs")], {
    env: { ...process.env, TUBENEST_MCP_PORT: String(port), TUBENEST_MCP_POLL_TIMEOUT_MS: "600" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  const stderr = [];
  child.stderr.on("data", (chunk) => stderr.push(chunk.toString()));
  const rl = readline.createInterface({ input: child.stdout });
  let nextId = 1;
  const pending = new Map();
  rl.on("line", (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const rpc = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });

  let state = Core.normalizeState({ folders: Core.DEFAULT_FOLDERS, channels: {} });
  state = Core.syncChannels(state, [
    { name: "Andreas Spiess", href: "/@AndreasSpiess" },
    { name: "3Blue1Brown", href: "/@3blue1brown" },
    { name: "某个没见过的频道", href: "/@mystery" },
  ]).state;
  state = Core.reapplyRules(state).state;
  let abortController = null;
  let polling = true;
  let loopPromise = null;
  let syncCount = 0;
  let statePayloadCount = 0;

  async function extensionLoop() {
    while (polling) {
      const controller = new AbortController();
      abortController = controller;
      try {
        syncCount += 1;
        const needState = syncCount === 1 || state.updatedAt !== lastSentUpdatedAt;
        const body = { results: extensionResults.splice(0) };
        if (needState) {
          body.state = state;
          body.revision = syncCount;
          lastSentUpdatedAt = state.updatedAt;
          statePayloadCount += 1;
        }
        const res = await fetch(`http://127.0.0.1:${port}/bridge/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const data = await res.json();
        if (data?.needState) lastSentUpdatedAt = null;
        if (data?.syncedRevision !== undefined) lastAckedRevision = data.syncedRevision;
        for (const command of data.commands || []) {
          if (command.type === "applyPlan") {
            const applied = Core.applyPlan(state, command.payload.plan);
            if (applied.ok) state = applied.state;
            const { state: _state, ...rest } = applied;
            extensionResults.push({ id: command.id, ...rest });
          } else {
            extensionResults.push({ id: command.id, ok: false, error: "unsupported test command" });
          }
        }
      } catch (err) {
        if (!polling) break;
        await sleep(50);
      }
    }
  }
  const extensionResults = [];
  let lastSentUpdatedAt = null;
  let lastAckedRevision = 0;

  try {
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
        if (health.ok) {
          ready = true;
          break;
        }
      } catch {}
      await sleep(100);
    }
    assert.equal(ready, true, `MCP 服务未启动：${stderr.join("")}`);

    const init = await rpc("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    assert.equal(init.serverInfo.name, "tubenest");
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

    const listed = await rpc("tools/list");
    const names = listed.tools.map((tool) => tool.name);
    assert.ok(names.includes("tubenest_get_candidates"));
    assert.ok(names.includes("tubenest_submit_plan"));
    assert.ok(names.includes("tubenest_get_library_state"));

    const status0 = await rpc("tools/call", { name: "tubenest_bridge_status", arguments: {} });
    assert.equal(JSON.parse(status0.content[0].text).connected, false);

    loopPromise = extensionLoop();
    await sleep(250);
    const candidates = await rpc("tools/call", { name: "tubenest_get_candidates", arguments: {} });
    const task = JSON.parse(candidates.content[0].text);
    assert.equal(task.format, "tubenest/ai-task");
    assert.deepEqual(task.candidates, ["/@mystery"]);
    assert.ok(task.folders.some((folder) => folder.id === "hardware" && folder.path === "科技与数码 / 硬件与评测"));

    const plan = {
      format: "tubenest/plan",
      version: 1,
      newFolders: [{ tempId: "n1", name: "我的收藏", parentId: "tech" }],
      assignments: [{ channelId: "/@mystery", folderId: "n1" }],
    };
    const submitted = await rpc("tools/call", { name: "tubenest_submit_plan", arguments: { plan } });
    assert.ok(!submitted.isError, submitted.content?.[0]?.text);
    const result = JSON.parse(submitted.content[0].text);
    assert.equal(result.ok, true);
    assert.equal(result.applied, 1);
    assert.equal(result.createdFolders, 1);
    assert.ok(state.folders.some((folder) => folder.name === "我的收藏" && folder.parentId === "tech"));
    assert.ok(state.channels["/@mystery"].folderId);
    assert.equal(state.channels["/@mystery"].source, "ai");

    const after = await rpc("tools/call", { name: "tubenest_get_library_state", arguments: {} });
    const library = JSON.parse(after.content[0].text);
    assert.equal(library.summary.channelCount, 3);
    assert.equal(library.summary.unclassifiedCount, 0);
    assert.ok(library.channels.find((c) => c.id === "/@mystery").folderPath.includes("我的收藏"));

    const status1 = await rpc("tools/call", { name: "tubenest_bridge_status", arguments: {} });
    assert.equal(JSON.parse(status1.content[0].text).connected, true);
    for (let i = 0; i < 220 && syncCount < 3; i++) await sleep(100);
    assert.ok(syncCount >= 3, `MCP 长轮询至少进行了 3 次心跳（实际 ${syncCount}）`);
    assert.ok(statePayloadCount < syncCount, `增量同步避免每次心跳上传完整状态（${statePayloadCount}/${syncCount}）`);
    assert.ok(lastAckedRevision >= 1, "服务端确认已同步状态版本");

    polling = false;
    abortController?.abort();
    await loopPromise?.catch(() => {});
  } finally {
    polling = false;
    abortController?.abort();
    rl.close();
    child.stdin.end();
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill();
        resolve();
      }, 1500);
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
});
