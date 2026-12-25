# 贡献指南

感谢你对 **TubeNest** 的关注与贡献！本项目是一个零构建、本地优先的 Chrome Manifest V3 扩展。

## 开发环境

- **Node.js 22+**（用于运行检查、单元测试、MCP 服务和打包脚本）
- **Chrome 或 Edge**（用于加载未打包扩展和运行 E2E 测试）

## 常用命令

```bash
# 校验 package/manifest/MCP 版本一致、manifest 引用文件、locale、i18n key 对齐与 JS/MJS 语法
npm run check

# 运行单元测试（共享逻辑、后台 Service Worker、MCP 桥接）
npm test

# 运行浏览器 E2E 测试（会打开真实 youtube.com）
npm run test:e2e

# 运行全部检查与测试
npm run test:all

# 运行热路径性能基准
npm run bench

# 在真实 Chrome/Edge 中测量整理中心首屏、DOM、搜索与筛选
npm run bench:browser

# 生成 npx 可直接从 GitHub Release 执行的 MCP 服务 npm tarball
npm run pack:mcp

# 本地打包 CRX（需要本机安装 Chrome/Edge）
npm run build:crx
```

## 目录约定

- `extension/`：Chrome MV3 扩展本体，无构建步骤，直接加载运行。
  - `shared.js`：纯函数核心逻辑（文件夹树、规则分类、方案校验、批量操作、导入导出）。
  - `background.js`：Service Worker，负责本地状态存储、撤销栈、AI 请求与 MCP 桥接长轮询。
  - `content.js` / `content.css`：YouTube 原生侧边栏注入。
  - `manager.html` / `manager.js` / `manager.css`：整理中心界面。
  - `i18n.js` / `_locales/`：中英文文案；修改 UI 文案时请同步更新 `zh-CN` 与 `en` 两组 key，`npm run check` 会校验对齐。
- `mcp-server/server.mjs`：零依赖 Node MCP stdio 服务与 `127.0.0.1` HTTP 桥接。
- `tests/`：基于 `node:test` 的单元测试。
- `scripts/`：检查、性能基准、E2E、图标生成和 CRX 打包脚本。

## 提交与 PR 规范

1. **保持本地优先与隐私边界**：不要把 API Key 暴露给 content script 或 manager 页面；不要引入外部统计或第三方远程请求。
2. **代码风格**：遵循 [`.editorconfig`](.editorconfig)（UTF-8、LF 换行、2 空格缩进）。
3. **版本一致**：发版时同时更新 `package.json`、`extension/manifest.json` 与 `mcp-server/server.mjs` 的 `serverInfo.version`，并在 [`CHANGELOG.md`](CHANGELOG.md) 中补充变更记录。
4. **测试通过**：提交 PR 前请确认 `npm run check` 和 `npm test` 均通过；涉及 UI、侧边栏注入或 MCP 协议的改动请附带 `npm run test:e2e` 验证结果或截图，涉及性能的改动请对比 `npm run bench` / `npm run bench:browser`。
5. **Commit 信息**：建议使用清晰简短的祈使句描述变更目的。

## 发布流程

推送到 `main` 分支后，[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 会自动执行：

1. **check**：版本一致性、manifest 引用文件、locale、i18n key 对齐、全量语法检查与共享逻辑基准冒烟
2. **unit**：Ubuntu 与 Windows 双平台 Node 22 单元测试
3. **e2e**：Ubuntu Chrome for Testing 真实 YouTube E2E 与浏览器性能基准
4. **package**：构建扩展 `.zip`、MCP 服务 `tubenest-mcp.tgz`（含固定版本 tarball；若配置 `TUBENEST_CRX_KEY` secret 则同时签出 `.crx`）并生成 `SHA256SUMS.txt`
5. **release**：当 `v<version>` 标签尚不存在时自动发布 GitHub Release 并附带校验和文件
