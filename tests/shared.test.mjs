import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Core = require("../extension/shared.js");

function withDefaultFolders() {
  return Core.normalizeState({ folders: Core.DEFAULT_FOLDERS, channels: {} });
}

function withChannels() {
  let state = withDefaultFolders();
  const result = Core.syncChannels(state, [
    { name: "Andreas Spiess", href: "/@AndreasSpiess", avatar: "https://example.com/a.jpg" },
    { name: "3Blue1Brown", href: "/@3blue1brown" },
    { name: "Aimer Official YouTube Channel", href: "/@aimerSMEJ" },
    { name: "某个没见过的频道", href: "/@mystery" },
    { name: "系统音乐", href: "/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ" },
    { name: "直播", href: "/channel/UC4R8DWoMoI7CAwX8_LjQHig" },
  ]);
  return Core.reapplyRules(result.state).state;
}

test("初始状态不包含预设文件夹，默认文件夹模板仍可供规则测试使用", () => {
  const fresh = Core.createInitialState();
  assert.equal(fresh.folders.length, 0);
  const normalizedEmpty = Core.normalizeState({ folders: [], channels: {} });
  assert.equal(normalizedEmpty.folders.length, 0);
  const freshSynced = Core.syncChannels(fresh, [{ name: "Andreas Spiess", href: "/@AndreasSpiess" }]);
  assert.equal(freshSynced.state.channels["/@AndreasSpiess"].folderId, null);
  assert.equal(freshSynced.state.channels["/@AndreasSpiess"].source, "none");

  const state = withDefaultFolders();
  assert.equal(Core.topFolders(state.folders).length, 5);
  assert.equal(Core.childFolders(state.folders, "tech").length, 3);
  assert.deepEqual(Core.folderPathNames(state.folders, "hardware"), ["科技与数码", "硬件与评测"]);
  assert.equal(Core.folderCount(state, "tech"), 0);
});

test("规则分类和系统频道过滤", () => {
  const state = withChannels();
  assert.equal(state.channels["/@AndreasSpiess"].folderId, "hardware");
  assert.equal(state.channels["/@3blue1brown"].folderId, "science");
  assert.equal(state.channels["/@aimerSMEJ"].folderId, "music");
  assert.equal(state.channels["/@mystery"].folderId, null);
  assert.equal(state.channels["/@mystery"].source, "none");
  assert.equal(state.channels["/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ"], undefined);
  assert.equal(state.channels["/channel/UC4R8DWoMoI7CAwX8_LjQHig"], undefined);
  assert.equal(Object.keys(state.channels).length, 4);
});

test("重复同步保留人工归属和锁定状态", () => {
  let state = withChannels();
  state = Core.moveChannel(state, "/@mystery", "ai").state;
  state = Core.setLock(state, "/@mystery", true).state;
  assert.equal(state.channels["/@mystery"].locked, true);
  assert.equal(state.channels["/@mystery"].source, "manual");
  const again = Core.syncChannels(state, [
    { name: "某个没见过的频道（改名）", href: "/@mystery" },
    { name: "3Blue1Brown", href: "/@3blue1brown" },
  ]);
  assert.equal(again.added, 0);
  assert.equal(again.state.channels["/@mystery"].folderId, "ai");
  assert.equal(again.state.channels["/@mystery"].locked, true);
  assert.equal(again.state.channels["/@mystery"].name, "某个没见过的频道（改名）");
  assert.equal(again.state.channels["/@3blue1brown"].folderId, "science");
});

test("新建、重命名、删除嵌套文件夹", () => {
  let state = withChannels();
  const created = Core.createFolder(state, "工具链", "hardware");
  assert.equal(created.ok, true);
  state = created.state;
  assert.equal(Core.folderPathNames(state.folders, created.folder.id).join(" / "), "科技与数码 / 硬件与评测 / 工具链");
  state = Core.renameFolder(state, created.folder.id, "开发工具").state;
  assert.equal(Core.folderById(state.folders, created.folder.id).name, "开发工具");
  state = Core.moveChannel(state, "/@mystery", created.folder.id).state;
  assert.equal(Core.folderCount(state, "tech"), 2);
  const deleted = Core.deleteFolder(state, "hardware");
  assert.equal(deleted.ok, true);
  assert.equal(Core.folderById(deleted.state.folders, "hardware"), null);
  assert.equal(Core.folderById(deleted.state.folders, created.folder.id), null);
  assert.equal(deleted.state.channels["/@AndreasSpiess"].folderId, "tech");
  assert.equal(deleted.state.channels["/@mystery"].folderId, "tech");
  assert.equal(Core.folderCount(deleted.state, "tech"), 2);
});

test("分类方案校验：嵌套新文件夹、锁定频道跳过、错误路径", () => {
  let state = withChannels();
  state = Core.setLock(state, "/@AndreasSpiess", true).state;
  const plan = {
    format: "tubenest/plan",
    version: 1,
    newFolders: [
      { tempId: "parent", name: "独立开发者", parentId: "tech" },
      { tempId: "child", name: "工具与效率", parentId: "parent" },
    ],
    assignments: [
      { channelId: "/@mystery", folderId: "child" },
      { channelId: "/@AndreasSpiess", folderId: "child" },
    ],
  };
  const result = Core.applyPlan(state, plan);
  assert.equal(result.ok, true);
  assert.equal(result.applied, 1);
  assert.equal(result.createdFolders, 2);
  assert.equal(result.skippedLocked, 1);
  const mystery = result.state.channels["/@mystery"];
  assert.equal(mystery.source, "ai");
  assert.equal(mystery.locked, false);
  assert.deepEqual(Core.folderPathNames(result.state.folders, mystery.folderId), ["科技与数码", "独立开发者", "工具与效率"]);
  assert.equal(Core.folderCount(result.state, "tech"), 2);
  assert.equal(Core.folderCount(result.state, "hardware"), 1);

  const bad = Core.applyPlan(state, {
    format: "tubenest/plan",
    version: 1,
    newFolders: [],
    assignments: [{ channelId: "/@mystery", folderId: "missing-folder" }],
  });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /目标文件夹不存在/);
});

test("分类方案拒绝循环引用和无效频道", () => {
  const state = withChannels();
  const cycle = Core.validatePlan(state, {
    format: "tubenest/plan",
    version: 1,
    newFolders: [
      { tempId: "a", name: "A", parentId: "b" },
      { tempId: "b", name: "B", parentId: "a" },
    ],
    assignments: [],
  });
  assert.equal(cycle.ok, false);
  assert.match(cycle.error, /循环引用/);

  const badChannel = Core.validatePlan(state, {
    format: "tubenest/plan",
    version: 1,
    assignments: [{ channelId: "/@nope", folderId: "tech" }],
  });
  assert.equal(badChannel.ok, false);
  assert.match(badChannel.error, /频道不存在/);
});

test("导出与导入：合并保留现有归属，替换恢复完整状态", () => {
  const state = withChannels();
  const backup = Core.exportLibrary(state);
  assert.equal(backup.format, "tubenest/library");
  assert.equal(backup.channels["/@AndreasSpiess"].folderId, "hardware");

  const edited = Core.moveChannel(state, "/@AndreasSpiess", "dev").state;
  const merged = Core.mergeLibrary(edited, backup, "merge");
  assert.equal(merged.ok, true);
  assert.equal(merged.state.channels["/@AndreasSpiess"].folderId, "dev");

  const replaced = Core.mergeLibrary(edited, backup, "replace");
  assert.equal(replaced.ok, true);
  assert.equal(replaced.state.channels["/@AndreasSpiess"].folderId, "hardware");
  const invalid = Core.mergeLibrary(edited, { format: "other" }, "merge");
  assert.equal(invalid.ok, false);
});

test("AI 任务包只把未分类且未锁定的频道列为候选", () => {
  let state = withChannels();
  state = Core.setLock(state, "/@3blue1brown", true).state;
  const task = Core.buildAiTask(state);
  assert.equal(task.format, "tubenest/ai-task");
  assert.deepEqual(task.candidates, ["/@mystery"]);
  assert.ok(task.folders.some((f) => f.id === "hardware" && f.path === "科技与数码 / 硬件与评测"));
  assert.equal(task.channels.find((c) => c.id === "/@3blue1brown").locked, true);
  assert.equal(task.planFormat.format, "tubenest/plan");
});

test("updateFolder 支持移动父级并拒绝循环移动", () => {
  let state = withChannels();
  const moved = Core.updateFolder(state, "hardware", { name: "硬件实验室", parentId: "learn" });
  assert.equal(moved.ok, true);
  assert.deepEqual(Core.folderPathNames(moved.state.folders, "hardware"), ["学习与知识", "硬件实验室"]);

  const toRoot = Core.updateFolder(moved.state, "hardware", { parentId: null });
  assert.equal(toRoot.ok, true);
  assert.deepEqual(Core.folderPathNames(toRoot.state.folders, "hardware"), ["硬件实验室"]);

  const child = Core.createFolder(state, "子目录", "hardware").state;
  const childId = child.folders.find((f) => f.name === "子目录").id;
  const cycle = Core.updateFolder(child, "hardware", { parentId: childId });
  assert.equal(cycle.ok, false);
  assert.match(cycle.error, /不能把文件夹移动到自身或子文件夹下/);
});

test("batchMoveChannels、batchSetLock 与 reapplyRules", () => {
  let state = withChannels();
  const moved = Core.batchMoveChannels(state, ["/@mystery", "/@3blue1brown"], "dev");
  assert.equal(moved.ok, true);
  assert.equal(moved.moved, 2);
  assert.equal(moved.state.channels["/@mystery"].folderId, "dev");
  assert.equal(moved.state.channels["/@3blue1brown"].folderId, "dev");

  const locked = Core.batchSetLock(moved.state, ["/@mystery", "/@3blue1brown"], true);
  assert.equal(locked.ok, true);
  assert.equal(locked.changed, 2);
  assert.equal(locked.state.channels["/@mystery"].locked, true);
  assert.equal(locked.state.channels["/@3blue1brown"].locked, true);

  let uncat = Core.moveChannel(state, "/@3blue1brown", null).state;
  const reapplied = Core.reapplyRules(uncat);
  assert.equal(reapplied.ok, true);
  assert.equal(reapplied.matched, 1);
  assert.equal(reapplied.state.channels["/@3blue1brown"].folderId, "science");
  assert.equal(reapplied.state.channels["/@3blue1brown"].source, "rule");
});

test("自定义关键词规则优先于内置规则，fullSync 标记已取关频道", () => {
  let state = withDefaultFolders();
  const customRules = [{ id: "r1", keyword: "mystery", folderId: "startups" }];
  const synced = Core.syncChannels(
    state,
    [
      { name: "Mystery Lab", href: "/@mystery" },
      { name: "3Blue1Brown", href: "/@3blue1brown" },
    ],
    { customRules },
  );
  assert.equal(synced.state.channels["/@mystery"].folderId, "startups");
  assert.equal(synced.state.channels["/@mystery"].source, "rule");

  const full = Core.syncChannels(synced.state, [{ name: "3Blue1Brown", href: "/@3blue1brown" }], { fullSync: true });
  assert.equal(full.unsubscribed, 1);
  assert.equal(full.state.channels["/@mystery"].subscribed, false);
  assert.equal(full.state.channels["/@3blue1brown"].subscribed, true);
});
