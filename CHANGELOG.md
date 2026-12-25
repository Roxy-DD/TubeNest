# 更新日志

本文件记录 **TubeNest** 的主要版本变更，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

## [1.7.0] - 2026-12-26

### 新增
- **MCP 服务零路径安装（GitHub Release + npx）**：`npm run pack:mcp` 生成标准 npm tarball，随同一个 GitHub Release 发布 `tubenest-mcp.tgz`（latest 固定名）和 `tubenest-mcp-v<version>.tgz`（固定版本）。无需 npm 账号、无需手动下载或填写 `mcp-server/server.mjs` 路径。
- 整理中心「MCP 外部 AI」默认配置改为：
  ```json
  {
    "mcpServers": {
      "tubenest": {
        "command": "npx",
        "args": [
          "-y",
          "--allow-remote=all",
          "https://github.com/Roxy-DD/TubeNest/releases/latest/download/tubenest-mcp.tgz"
        ]
      }
    }
  }
  ```
  `--allow-remote=all` 使配置兼容 npm 12+ 对远程 tarball 的默认限制，并已在 npm 10.9.2 / 11.6.2 / 12.2.3 下实测通过远程 URL 启动 MCP（initialize + tools/list 返回 6 个工具）。
- 本地 `server.mjs` 路径被折叠到「高级：改用本地 server.mjs（可选）」中，仅作为离线/自备构建/旧用户兜底；留空即恢复 `npx` 自动获取。

### 工程
- GitHub Actions `package` 阶段新增 `npm run pack:mcp`，artifactId 为 `tubenest-release-assets`，同时上传扩展 zip/crx、两个 MCP tarball 与包含全部产物的 `SHA256SUMS.txt`；`release` 阶段一并附加到 Release。
- i18n 增加 3 个 key（212 个中英文 key 对齐）；新增 E2E 断言验证 npx 默认配置、无本机路径、高级折叠与手动路径回退/清空恢复。
- README / README.en / CONTRIBUTING 更新：明确 Chrome 扩展包不包含 MCP 服务（浏览器沙箱限制），MCP 服务由 Release tarball + npx 提供；修正之前未说明 MCP 获取方式的文档遗漏。

## [1.6.1] - 2026-12-26

### 改进
- **语言切换器更易理解**：整理中心顶栏的语言下拉框改为带地球图标的「界面语言」/「Language」标签控件，不再只露一个孤立的「自动」；选项改为「自动（跟随浏览器）」「简体中文」「English」，并在窄屏隐藏文字标签、仅保留图标避免顶栏拥挤。
- E2E 增加可见标签、选项文案与英文模式回显断言；中英文 i18n key 继续保持 209 个对齐。

## [1.6.0] - 2026-12-26

### 修复
- **侧边栏挂载竞态**：全新加载或 SPA 重载时，`#guide` 抽屉可能先于 `ytd-guide-renderer` 出现，导致面板误挂到抽屉；现在 `syncPanel` / `waitForNativeGuide` 只认真正的 `ytd-guide-renderer`，避免恢复原生侧边栏失效或样式失效。
- **AI 测试连接丢失草稿**：点击「测试连接」后不再清空尚未保存的接口地址、模型和 API Key，切换设置视图或保存失败时也会保留草稿；已授权的接口地址（如内置权限的本机 `127.0.0.1` / `localhost`）不再重复弹出权限请求，MCP 保存同样复用已授权权限。
- **MCP 横幅状态**：通过顶栏/提示条撤销后清除 `tubenest:mcp-last-plan:v1`，不再显示已失效的「MCP 已应用分类方案」横幅。
- **性能基准脚本**：`scripts/benchmark-performance.mjs` 不再依赖已被移除的默认文件夹初始状态，改用 `DEFAULT_FOLDERS` 模板构造测试夹具。
- **界面语言补全**：`i18n.js` 从 83 个 key 扩展到 208 个；整理中心弹窗、导出/导入、AI/MCP 设置、错误提示、Toast、频道状态与侧边栏操作提示均接入中英文翻译（Service Worker/校验层的错误原文仍为中文）。

### 性能
- **整理中心首屏窗口化**：频道超过 120 个时，初始渲染、作用域切换和重新渲染也使用虚拟窗口（此前仅增量更新走窗口化，首屏仍挂载全部行）。
- 新增真实浏览器性能基准 `npm run bench:browser`（Chrome/Edge + 扩展，174 / 1000 / 5000 频道）。本机实测 5000 频道：首屏加载 2143ms → 365ms，DOM 节点数 111140 → 2424，锁定筛选 110.6ms → 65.6ms；174 频道 DOM 节点数 4163 → 2361。

### 测试与 CI
- 浏览器 E2E 扩展至覆盖：全新空目录策略、多选与 Shift 连选、批量锁定/移动、拖拽移动、自定义规则新增/自动归类/删除、筛选排序、侧边栏搜索/折叠持久化/Escape/隐藏恢复/快速新建、MCP 横幅撤销、API 直连测试连接保留草稿/偏好注入/分组逐项应用/清除 Key、真实 YouTube 重新加载挂载校验、英文界面。
- `npm run check` 增加：MCP serverInfo 版本一致、manifest 引用文件存在、默认 locale 消息存在、i18n 中英文 key 完全对齐。
- CI 的 check job 增加 `npm run bench` 冒烟；E2E job 增加 Chrome for Testing 环境的 `npm run bench:browser`。

### 文档
- 修正 README 中与 v1.5.1 不一致的描述（全新安装不再预设 18 个文件夹、内置规则与自定义规则的实际生效范围、i18n 已实现、拖拽能力说明），补充浏览器性能基准与开发命令。

## [1.5.1] - 2026-12-26

### 修复
- **订阅展开与提取修复**：`content.js` 优先通过 `ytd-guide-collapsible-entry-renderer #expander-item` 语义选择器展开原生订阅列表（不再受 `.tubenest-active` 隐藏导致 `getClientRects().length === 0` 的影响），同时支持 `显示其余 N 项` / `Show N more` 等多语言文案；`extractFromGuide` 跳过 `#tubenest-panel` 自身避免反馈循环。
- **不再强制预设 18 个中文文件夹**：`createInitialState()` 与 `normalizeState()` 不再强制注入 `DEFAULT_FOLDERS`；新安装从干净的空文件夹列表开始，所有新同步频道默认进入「未分类」（仅匹配用户自定义规则时自动归类）。
- **收紧音乐规则误判**：移除 `RULES` 中过于宽泛的 `official` / `官方` 关键词，避免非音乐官方频道被误归入「影音与音乐」。

## [1.5.0] - 2026-12-26

### 新增
- **全球化（i18n）**：新增 Chrome MV3 `_locales`（`zh_CN` / `en`）、轻量运行时 `extension/i18n.js` 与整理中心语言切换器（自动 / 中文 / EN），以及英文文档 `README.en.md`。
- **拖拽移动与快速建目录**：整理中心支持拖拽单个或多选频道到左侧文件夹树；YouTube 侧边栏移动弹窗支持就地「创建并移入」。
- **批量 AI 整理**：浮动操作栏新增「AI 整理」按钮，直接对已选频道发起分析。
- **分组方案预览与 AI 偏好**：AI 预览弹窗按目标文件夹分组并支持逐项取消勾选；API 直连弹窗新增可选整理偏好输入框。
- **自定义关键词规则**：新增「规则管理」弹窗，自定义规则优先于内置规则；同步新订阅与「规则分类」时自动生效。
- **完整同步**：在 `/feed/channels` 页面点击刷新时启用 `fullSync`，自动标记已取关频道为 `subscribed: false`（可撤销）。

### 性能
- `shared.js` 缓存编译后的自定义关键词规则，避免在批量同步时重复执行 `toLowerCase()` 与 `trim()`。
- `content.js` 每次 `renderPanel()` 仅计算一次当前频道路径 `activeChannelPathCache`，避免每行重复正则匹配。
- `i18n.js` 缓存 `detectLocale()` 检测结果；`manager.js` `dragover` 避免重复操作 `classList`。

## [1.4.0] - 2026-12-25

### 新增
- **共享核心能力**：新增 `updateFolder`（支持修改父文件夹并防循环）、`batchMoveChannels`、`batchSetLock`、`reapplyRules`。
- **多步撤销栈**：后台支持最多 10 步带操作标签的撤销历史（兼容旧版单槽位格式），并在整理中心顶栏提供常驻撤销按钮。
- **批量操作**：整理中心支持多选框、Shift 连选、表头全选及浮动操作栏（批量移动、锁定、解锁）。
- **侧边栏本地搜索与恢复**：TubeNest 侧边栏新增频道筛选框、当前浏览频道高亮、折叠状态持久化，以及隐藏后可一键恢复的 `#tubenest-fab` 按钮。
- **侧边栏移动弹窗搜索**：文件夹超过 6 个时自动出现搜索框。
- **整理中心筛选与排序**：新增来源筛选（规则 / AI / 人工）、排序（默认 / 按名称 / 最近新增）和「规则分类」按钮；频道头像与名称支持直达 YouTube。
- **AI 与 MCP 体验升级**：`aiSuggest` 支持 60 频道/批自动分批合并；`testAi` 支持测试尚未保存的接口地址与 Key；设置页增加「清除 Key」按钮；MCP 自动应用方案后显示轻量横幅提示。
- **键盘快捷键**：弹窗支持 `Enter` 提交，整理中心支持 `/` 或 `Ctrl+K` 聚焦搜索框。
- **工程化与 CI/CD**：新增 `.editorconfig`、`.gitattributes`、`CONTRIBUTING.md`、`CHANGELOG.md`、PR/Issue 模板；CI 增加 `check`（版本一致性与语法检查）任务、`paths-ignore` 与 `SHA256SUMS.txt` 发布校验和。

### 修复
- 修复在 YouTube 页面任意位置按 `Escape` 会误隐藏整个 TubeNest 侧边栏的问题（现在仅关闭移动弹窗）。
- 清理 `extension/manager.js` 中重复定义的 `folderPath` 函数。

## [1.3.0]

### 新增
- 支持可配置并持久化的 MCP 服务路径（`server.mjs`）以生成通用配置 JSON。
- 支持通过 `scripts/pack-crx.mjs` 与 GitHub Actions 使用私钥签名构建 CRX3 包。
- 整理中心顶栏增加可永久关闭的「支持作者」（爱发电）入口。
- Service Worker 内存状态缓存与 MCP 增量同步优化。
- 侧边栏 DOM 复用与整理中心大列表窗口化渲染优化。
