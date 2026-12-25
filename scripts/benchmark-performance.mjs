/* 性能基准：shared.js 核心热路径在不同订阅规模下的耗时。用法：node scripts/benchmark-performance.mjs */
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";

const require = createRequire(import.meta.url);
const Core = require("../extension/shared.js");

function makeState(channelCount) {
  // createInitialState() is intentionally empty for new installs; use the
  // exported default template so the benchmark still exercises nested folders.
  const folders = Core.normalizeState({ folders: Core.DEFAULT_FOLDERS, channels: {} }).folders;
  const leaves = folders.filter((f) => f.parentId);
  const channels = {};
  const ts = Date.now();
  for (let i = 0; i < channelCount; i++) {
    const id = `/@channel${i}`;
    channels[id] = {
      id,
      name: `频道名称示例 Channel Number ${i}`,
      href: id,
      handle: `@channel${i}`,
      avatar: "https://yt3.ggpht.com/example-avatar=s88-c-k-c0x00ffffff-no-rj",
      folderId: i % 5 === 0 ? null : leaves[i % leaves.length].id,
      locked: i % 17 === 0,
      source: "rule",
      subscribed: true,
      addedAt: ts,
      updatedAt: ts,
    };
  }
  return { version: 1, folders, channels, updatedAt: ts };
}

function bench(label, fn, iterations) {
  const warmup = Math.max(3, Math.min(20, Math.floor(iterations / 4)));
  for (let i = 0; i < warmup; i++) fn(i);
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn(i);
  const ms = (performance.now() - start) / iterations;
  return { label, ms };
}

function fmt(ms) {
  if (ms >= 100) return `${ms.toFixed(1)} ms`;
  if (ms >= 10) return `${ms.toFixed(2)} ms`;
  return `${ms.toFixed(3)} ms`;
}

const sizes = [174, 1000, 5000];
console.log("| 规模 | 指标 | 平均耗时 |");
console.log("| --- | --- | ---: |");

for (const n of sizes) {
  const state = makeState(n);
  const kb = Math.round(JSON.stringify(state).length / 1024);
  const iterations = n >= 5000 ? 10 : n >= 1000 ? 30 : 120;
  const rows = [];
  rows.push(bench("normalizeState", () => Core.normalizeState(state), iterations));
  rows.push(bench("syncChannels（无变化）", () => Core.syncChannels(state, Object.values(state.channels)), iterations));
  let moveA = state;
  let moveB = state;
  rows.push(bench("moveChannel（单频道移动）", (i) => {
    const id = `/@channel${i % n}`;
    if (i % 2 === 0) moveA = Core.moveChannel(moveA, id, "hardware").state;
    else moveB = Core.moveChannel(moveB, id, "dev").state;
  }, iterations));
  rows.push(bench("folderCount × 全部文件夹", () => {
    for (const f of state.folders) Core.folderCount(state, f.id);
  }, iterations));
  rows.push(bench("folderPathNames × 全部频道", () => {
    for (const c of Object.values(state.channels)) {
      if (c.folderId) Core.folderPathNames(state.folders, c.folderId);
    }
  }, iterations));
  rows.push(bench("buildAiTask", () => Core.buildAiTask(state), iterations));
  for (const row of rows) {
    console.log(`| ${n}（${kb} KB） | ${row.label} | ${fmt(row.ms)} |`);
  }
}
