#!/usr/bin/env node
/**
 * TubeNest MCP server
 *
 * 在 AI IDE / MCP 客户端中通过 stdio 启动：
 *   node mcp-server/server.mjs
 *
 * 同时在本机 127.0.0.1:3737 提供 HTTP 桥接，供 Chrome 扩展后台长轮询。
 * 仅监听回环地址，不暴露到局域网或公网。
 */

import http from "node:http";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import readline from "node:readline";

const require = createRequire(import.meta.url);
const Core = require("../extension/shared.js");
const PORT = Number(process.env.TUBENEST_MCP_PORT || 3737);
const HOST = "127.0.0.1";
const POLL_TIMEOUT_MS = Number(process.env.TUBENEST_MCP_POLL_TIMEOUT_MS || 20000);
const COMMAND_TIMEOUT_MS = 20000;

let lastState = null;
let lastSyncAt = 0;
let lastStateRevision = 0;
const pendingCommands = [];
const pollWaiters = new Set();
const pendingResults = new Map();

function log(...args) {
  console.error("[tubenest-mcp]", ...args);
}

function normalizeIncomingState(raw) {
  try {
    return Core.normalizeState(raw);
  } catch {
    return null;
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 8 * 1024 * 1024) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = chunks.join("");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("请求体不是有效 JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function drainCommands() {
  return pendingCommands.splice(0, pendingCommands.length);
}

function enqueueCommand(type, payload) {
  return new Promise((resolve, reject) => {
    if (!lastState || Date.now() - lastSyncAt > 45000) {
      reject(new Error("TubeNest 扩展未连接：请在 Chrome 中启用 MCP 桥接，并打开 YouTube 或整理中心页面"));
      return;
    }
    const id = crypto.randomUUID();
    const timer = setTimeout(() => {
      pendingResults.delete(id);
      reject(new Error("等待 TubeNest 扩展执行超时"));
    }, COMMAND_TIMEOUT_MS);
    pendingResults.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });
    const command = { id, type, payload };
    const waiter = pollWaiters.values().next().value;
    if (waiter) {
      pollWaiters.delete(waiter);
      waiter([command]);
    } else {
      pendingCommands.push(command);
    }
  });
}

function resolveResult(result) {
  if (!result || typeof result.id !== "string") return;
  const pending = pendingResults.get(result.id);
  if (!pending) return;
  pendingResults.delete(result.id);
  pending.resolve(result);
}

const httpServer = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${HOST}:${PORT}`);
    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(res, 200, {
        ok: true,
        name: "tubenest-mcp",
        connected: Boolean(lastState) && Date.now() - lastSyncAt < 30000,
        lastSyncAt: lastSyncAt || null,
        pendingCommands: pendingCommands.length,
        pendingResults: pendingResults.size,
        revision: lastStateRevision,
        port: PORT,
      });
      return;
    }
    if (req.method === "POST" && url.pathname === "/bridge/sync") {
      const body = await readJsonBody(req);
      if (body.state) {
        const normalized = normalizeIncomingState(body.state);
        if (normalized) {
          lastState = normalized;
          lastStateRevision = typeof body.revision === "number" ? body.revision : lastStateRevision + 1;
        }
      }
      // 状态未变化时仅刷新连接活跃时间，不重新归一化状态。
      if (lastState) lastSyncAt = Date.now();
      for (const result of Array.isArray(body.results) ? body.results : []) resolveResult(result);
      const immediate = drainCommands();
      if (immediate.length) {
        sendJson(res, 200, { ok: true, commands: immediate, needState: !lastState, syncedRevision: lastStateRevision });
        return;
      }
      // 先发送响应头，让扩展立即知道桥接已连接；响应体在命令到达或超时后发送。
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.flushHeaders();
      let finished = false;
      const finish = (commands) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        pollWaiters.delete(waiter);
        if (!res.writableEnded) res.end(JSON.stringify({ ok: true, commands, needState: !lastState, syncedRevision: lastStateRevision }));
      };
      const waiter = (commands) => finish(commands);
      const timer = setTimeout(() => finish([]), POLL_TIMEOUT_MS);
      pollWaiters.add(waiter);
      res.on("close", () => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        pollWaiters.delete(waiter);
      });
      return;
    }
    sendJson(res, 404, { ok: false, error: "not found" });
  } catch (err) {
    sendJson(res, 400, { ok: false, error: err?.message || String(err) });
  }
});

function waitForState(timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    if (lastState) {
      resolve(lastState);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      if (lastState) {
        clearInterval(timer);
        resolve(lastState);
      } else if (Date.now() - start >= timeoutMs) {
        clearInterval(timer);
        reject(new Error("TubeNest 扩展尚未同步状态：请在 Chrome 中启用 MCP 桥接，并打开 YouTube 或整理中心页面"));
      }
    }, 150);
  });
}

function folderSummary(state) {
  const index = Core.getFolderIndex(state.folders);
  const libIndex = Core.getLibraryIndex(state);
  return state.folders.map((folder) => ({
    id: folder.id,
    name: folder.name,
    parentId: folder.parentId || null,
    path: index.pathText.get(folder.id) || folder.name,
    count: libIndex.counts.get(folder.id) || 0,
  }));
}

function stateSummary(state) {
  const channels = Object.values(state.channels);
  const index = Core.getFolderIndex(state.folders);
  return {
    folders: folderSummary(state),
    channels: channels.map((channel) => ({
      id: channel.id,
      name: channel.name,
      handle: channel.handle || "",
      folderId: channel.folderId || null,
      folderPath: channel.folderId ? index.pathText.get(channel.folderId) || null : null,
      locked: Boolean(channel.locked),
      source: channel.source || "none",
    })),
    summary: {
      folderCount: state.folders.length,
      channelCount: channels.length,
      unclassifiedCount: channels.filter((c) => !c.folderId).length,
      lockedCount: channels.filter((c) => c.locked).length,
    },
  };
}

const TOOLS = [
  {
    name: "tubenest_bridge_status",
    description: "检查 TubeNest Chrome 扩展与本地 MCP 桥接是否已连接。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "tubenest_get_library_state",
    description: "读取 TubeNest 当前的文件夹树、全部频道归属、锁定状态和统计摘要。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "tubenest_get_candidates",
    description: "读取 AI 分类任务：已有文件夹树、未分类且未锁定的候选频道、全部频道列表，以及需要返回的 tubenest/plan 格式。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "tubenest_submit_plan",
    description: "提交 tubenest/plan 分类方案。方案会先校验，再应用到 Chrome 扩展；人工锁定的频道会被跳过，应用后可在扩展中撤销。",
    inputSchema: {
      type: "object",
      properties: {
        plan: {
          type: "object",
          description: "tubenest/plan v1 JSON，包含 newFolders 和 assignments。",
        },
      },
      required: ["plan"],
      additionalProperties: false,
    },
  },
  {
    name: "tubenest_create_folder",
    description: "在 TubeNest 中新建一个文件夹，可指定父文件夹 ID。",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "文件夹名称" },
        parentId: { type: ["string", "null"], description: "父文件夹 ID；null 表示顶层" },
      },
      required: ["name"],
      additionalProperties: false,
    },
  },
  {
    name: "tubenest_move_channel",
    description: "把单个频道移动到指定文件夹；folderId 为 null 时移动到未分类。",
    inputSchema: {
      type: "object",
      properties: {
        channelId: { type: "string", description: "频道 ID，例如 /@handle 或 /channel/UC..." },
        folderId: { type: ["string", "null"], description: "目标文件夹 ID 或 null" },
      },
      required: ["channelId", "folderId"],
      additionalProperties: false,
    },
  },
];

async function callTool(name, args = {}) {
  if (name === "tubenest_bridge_status") {
    return {
      connected: Boolean(lastState) && Date.now() - lastSyncAt < 30000,
      lastSyncAt: lastSyncAt || null,
      pendingCommands: pendingCommands.length,
      port: PORT,
    };
  }
  if (name === "tubenest_get_library_state") {
    const state = await waitForState();
    return stateSummary(state);
  }
  if (name === "tubenest_get_candidates") {
    const state = await waitForState();
    return Core.buildAiTask(state);
  }
  if (name === "tubenest_submit_plan") {
    const state = await waitForState();
    const plan = args?.plan;
    const validation = Core.validatePlan(state, plan);
    if (!validation.ok) throw new Error(validation.error);
    const result = await enqueueCommand("applyPlan", { plan });
    if (!result.ok) throw new Error(result.error || "应用分类方案失败");
    const summary = Core.summarizePlan(state, plan);
    return {
      ok: true,
      applied: result.applied ?? 0,
      createdFolders: result.createdFolders ?? 0,
      skippedLocked: result.skippedLocked ?? 0,
      summary: summary.ok ? summary : undefined,
    };
  }
  if (name === "tubenest_create_folder") {
    await waitForState();
    const result = await enqueueCommand("createFolder", {
      name: args?.name,
      parentId: args?.parentId ?? null,
    });
    if (!result.ok) throw new Error(result.error || "新建文件夹失败");
    return { ok: true, folder: result.folder };
  }
  if (name === "tubenest_move_channel") {
    await waitForState();
    const result = await enqueueCommand("moveChannel", {
      channelId: args?.channelId,
      folderId: args?.folderId ?? null,
    });
    if (!result.ok) throw new Error(result.error || "移动频道失败");
    return { ok: true };
  }
  throw new Error(`未知工具：${name}`);
}

function sendRpcResponse(id, result) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

function sendRpcError(id, code, message) {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } })}\n`);
}

async function handleRpc(message) {
  if (!message || message.jsonrpc !== "2.0" || typeof message.method !== "string") return;
  const { id, method, params } = message;
  if (method === "notifications/initialized" || method === "notifications/cancelled") return;
  if (method === "initialize") {
    sendRpcResponse(id, {
      protocolVersion: params?.protocolVersion || "2024-11-05",
      capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "tubenest", version: "1.6.1" },
      instructions: "TubeNest 读取和管理 YouTube 订阅文件夹。先调用 tubenest_get_candidates 获取候选频道和已有文件夹，再用 IDE 的模型生成 tubenest/plan，最后调用 tubenest_submit_plan 提交。",
    });
    return;
  }
  if (method === "ping") {
    sendRpcResponse(id, {});
    return;
  }
  if (method === "tools/list") {
    sendRpcResponse(id, { tools: TOOLS });
    return;
  }
  if (method === "tools/call") {
    const name = params?.name;
    try {
      const result = await callTool(name, params?.arguments || {});
      sendRpcResponse(id, {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      });
    } catch (err) {
      sendRpcResponse(id, {
        content: [{ type: "text", text: err?.message || String(err) }],
        isError: true,
      });
    }
    return;
  }
  if (method === "resources/list") {
    sendRpcResponse(id, { resources: [] });
    return;
  }
  if (method === "prompts/list") {
    sendRpcResponse(id, { prompts: [] });
    return;
  }
  if (id !== undefined) sendRpcError(id, -32601, `Method not found: ${method}`);
}

async function start() {
  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(PORT, HOST, () => {
      httpServer.off("error", reject);
      resolve();
    });
  });
  log(`bridge listening on http://${HOST}:${PORT}`);
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      sendRpcError(null, -32700, "Parse error");
      return;
    }
    handleRpc(message).catch((err) => {
      log("rpc error", err?.message || err);
      if (message && message.id !== undefined) sendRpcError(message.id, -32603, err?.message || String(err));
    });
  });
  rl.on("close", () => {
    httpServer.close();
    for (const pending of pendingResults.values()) pending.reject(new Error("MCP server closed"));
    pendingResults.clear();
    for (const waiter of pollWaiters) waiter([]);
    pollWaiters.clear();
    setTimeout(() => process.exit(0), 50);
  });
}

start().catch((err) => {
  if (err?.code === "EADDRINUSE") {
    log(`port ${PORT} is already in use. Another TubeNest MCP server may be running.`);
  } else {
    log("failed to start:", err?.message || err);
  }
  process.exit(1);
});
