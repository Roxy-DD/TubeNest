# 更新日志

本文件记录 **TubeNest** 的主要版本变更，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [Unreleased]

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
