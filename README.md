# TubeNest · YouTube 订阅文件夹

**简体中文** · [English](README.en.md)

[![CI & Release](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml/badge.svg)](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Roxy-DD/TubeNest)](https://github.com/Roxy-DD/TubeNest/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](extension/manifest.json)

**TubeNest** 是一个**零构建、本地优先**的 Chrome / Edge Manifest V3 扩展。它直接挂载在 YouTube 原生左侧导航栏内部，将订阅列表组织成可嵌套的文件夹，支持侧边栏即时搜索、整理中心批量管理、本地规则分类、AI 双模式（API Key 直连 / MCP 外部 AI）、多步撤销以及 JSON 备份恢复。

所有订阅、文件夹、设置和 API Key 仅保存在浏览器本地（`chrome.storage.local`），不经过任何 TubeNest 服务器。

## 界面预览

| YouTube 侧边栏 | 整理中心 |
| --- | --- |
| ![TubeNest 在 YouTube 侧边栏中的效果](previews/youtube-real.png) | ![TubeNest 整理中心](previews/manager.png) |

图标在浅色/深色背景与 16–128px 各尺寸下的预览见 [`previews/icon-preview.png`](previews/icon-preview.png)。

## 核心功能

### YouTube 原生侧边栏集成
- **真实 DOM 挂载**：注入到 `ytd-guide-renderer` 内部，隐藏原生导航子节点并以正常文档流渲染，支持浅色 / `#0f0f0f` 深色主题。
- **自动读取与头像补齐**：自动展开原生订阅列表并提取全部频道；对懒加载尚未渲染的 `<img>`，从 `yt-icon` 的 `thumbnails` 元数据补齐头像。
- **即时筛选与状态记忆**：顶部内置本地频道搜索框；高亮当前正在浏览的频道；文件夹展开/折叠状态自动持久化；点击「全部订阅」可一键展开或折叠全部文件夹。
- **快捷移动与安全恢复**：侧边栏内可直接移动频道（超过 6 个文件夹时自动出现搜索框）；按 `Escape` 仅关闭弹窗不会误隐藏面板；点击右上角 `×` 恢复原生侧边栏后，左上角会保留悬浮恢复按钮（`TubeNest`），一键切回无需刷新。

### 整理中心
- **嵌套文件夹管理**：内置 5 个顶层分类和 13 个子文件夹；支持新建、重命名、**修改父文件夹**（防循环引用）和删除（频道自动回退至父级或未分类）。
- **批量操作**：每行支持多选框、**Shift 连选**、表头全选，搭配浮动操作栏一键批量移动、批量锁定或解锁。
- **多维筛选与排序**：支持按状态与来源筛选（`全部 / 未分类 / 已锁定 / 规则 / AI / 人工`），按 `默认 / 名称 / 最近新增` 排序；频道头像和名称可直接点击跳转至 YouTube 主页。
- **本地规则重跑**：随时点击「规则分类」，对未分类且未锁定的频道重新应用内置关键词规则。
- **多步撤销栈**：后台保留最近 **10 步**带操作描述的撤销记录，顶栏提供常驻撤销按钮。
- **键盘快捷键**：`/` 或 `Ctrl+K` 快速聚焦搜索框；新建/编辑文件夹弹窗支持 `Enter` 提交、`Esc` 关闭。
- **空状态引导与导入导出**：支持 `tubenest/library` 备份 JSON（合并 / 替换）与 `tubenest/ai-task` 任务包。

### AI 整理（双模式）
整理中心的「AI 整理」同时支持 **API Key 直连** 和 **MCP 外部 AI**，均可随时切换：
- **API Key 直连**：兼容任意 OpenAI `/chat/completions` 接口与模型（含本机 Ollama 等 `localhost` 地址）。
  - 支持在**保存前**直接用表单中的接口地址和 Key「测试连接」；
  - 提供「清除 Key」按钮，随时移除本地保存的凭据；
  - 大量未分类频道时自动按 **60 个/批**分批请求并合并方案，避免触发输出截断；
  - 所有方案均先经严格校验与预览，人工锁定的频道不会被修改。
- **MCP 外部 AI**：通过零依赖本地 Node 服务（`127.0.0.1:3737` 回环桥接）连接 Claude Code、Cursor、Windsurf 等 AI IDE，无需在扩展内填写 API Key。方案应用后整理中心会显示轻量横幅提示并支持一键撤销。

## 快速开始

### 环境要求

- Chrome 或 Edge（支持 Manifest V3）
- Node.js 22+（仅运行 MCP 服务、校验、测试或打包时需要；扩展本身无需构建）

### 安装扩展

**方式一：下载 Release（推荐）**

前往 [GitHub Releases](https://github.com/Roxy-DD/TubeNest/releases/latest) 下载 `tubenest-v<version>.zip`（可选核对 `SHA256SUMS.txt`），解压后：

1. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）；
2. 开启右上角「开发者模式」；
3. 点击「加载未打包的扩展程序」，选择解压后的扩展目录。

**方式二：从源码加载**

```bash
git clone https://github.com/Roxy-DD/TubeNest.git
cd TubeNest
```

在扩展管理页开启「开发者模式」，加载仓库中的 [`extension`](extension) 目录即可。

> [!WARNING]
> **关于 CRX 安装包**：Windows / macOS 上的 Chrome 与 Edge 默认禁止安装非应用商店来源的 CRX，直接拖入会被浏览器策略拒绝。个人用户请使用上面的「加载未打包的扩展程序」方式。`npm run build:crx` 生成的签名包仅适合允许离线安装的 Linux Chrome、企业策略托管设备或后续上架流程（本地签名私钥 `dist/tubenest.pem` 已被 `.gitignore` 忽略，请勿提交）。

### 首次使用

安装启用后打开 `https://www.youtube.com/` 即可自动生效，扩展会自动展开原生订阅列表、同步全部频道并用内置规则初筛，无法判断的进入「未分类」。

- **临时停用**：点击面板右上角 `×` 可切换回原生侧边栏，点击左上角 `TubeNest` 悬浮按钮即可恢复；
- **URL 会话开关**：打开 `?tubenest=0` 可在当前标签页会话停用，`?tubenest=1` 重新启用。

## 使用 AI 整理

### 方式一：API Key 直连
1. 点击整理中心左侧「AI 整理」→「API Key 直连」；
2. 填写接口地址（如 `https://api.openai.com/v1`、`http://localhost:11434/v1`）、模型名称与 API Key；
3. 可先点击「测试连接」验证连通性，再点击「保存」（浏览器会请求该域名的访问权限）；
4. 点击「开始分析」，确认预览方案后点击「应用」。

### 方式二：MCP 外部 AI
1. 在整理中心打开「AI 整理」→「MCP 外部 AI」，填写本机 `mcp-server/server.mjs` 的绝对路径到「MCP 服务路径」，勾选「启用本地 MCP 桥接」并点击「保存并连接」；
2. 复制页面自动生成的 MCP JSON 配置，加入 Claude Code / Cursor / Windsurf 等 AI IDE：

```json
{
  "mcpServers": {
    "tubenest": {
      "command": "node",
      "args": ["C:\\path\\to\\TubeNest\\mcp-server\\server.mjs"]
    }
  }
}
```

   若 IDE 找不到 `node`，将 `command` 替换为 Node 可执行文件的绝对路径。默认端口 `3737` 若被占用，可通过环境变量 `TUBENEST_MCP_PORT` 修改并在扩展设置中填写相同地址。
3. 在 AI IDE 中直接说「整理我的 YouTube 订阅」。

可用 MCP 工具：

| 工具 | 作用 |
| --- | --- |
| `tubenest_bridge_status` | 检查桥接连接状态 |
| `tubenest_get_library_state` | 读取文件夹树、频道归属、锁定状态和统计摘要 |
| `tubenest_get_candidates` | 读取 `tubenest/ai-task`（候选频道、已有文件夹与方案格式） |
| `tubenest_submit_plan` | 校验并提交 `tubenest/plan`，自动应用并记录到撤销栈 |
| `tubenest_create_folder` | 新建文件夹，可指定父文件夹 |
| `tubenest_move_channel` | 移动单个频道（`folderId: null` 表示未分类） |

> `tubenest_submit_plan` 校验通过后会直接应用到扩展；应用后整理中心会显示提示横幅并支持一键撤销。若希望先审阅方案，可在 AI IDE 对话中确认，或使用 API Key / 离线任务包预览流程。

### 离线任务包格式（`tubenest/plan`）

导出 `tubenest/ai-task` 后交给任意 AI，要求其仅返回以下 JSON：

```json
{
  "format": "tubenest/plan",
  "version": 1,
  "newFolders": [
    { "tempId": "n1", "name": "新文件夹名称", "parentId": "tech" }
  ],
  "assignments": [
    { "channelId": "/@example", "folderId": "n1" }
  ]
}
```

## 项目结构

```text
TubeNest/
├── extension/                 # Chrome MV3 扩展本体（零构建直接加载）
│   ├── manifest.json          # MV3 声明、权限、脚本入口
│   ├── activation.js          # document_start 记录可选 ?tubenest=0/1 开关
│   ├── shared.js              # 纯逻辑：默认文件夹、规则、批量操作、方案校验、导入导出
│   ├── background.js          # Service Worker：状态缓存、多步撤销栈、AI 分批请求、MCP 长轮询
│   ├── content.js / .css      # YouTube 侧边栏注入、搜索、状态持久化与恢复按钮
│   ├── manager.html/.js/.css  # 整理中心、批量操作、AI 双模式弹窗、筛选排序与预览
│   └── icons/                 # 16 / 48 / 128px 扩展图标
├── mcp-server/
│   └── server.mjs             # 零依赖 Node MCP stdio 服务与 127.0.0.1 HTTP 桥接
├── tests/                     # node:test 单元测试（shared / background / mcp）
├── scripts/
│   ├── check.mjs              # 跨平台版本号一致性与全量 JS/MJS 语法检查
│   ├── e2e-extension.mjs      # 真实 youtube.com 浏览器 E2E 测试
│   ├── benchmark-performance.mjs  # 共享逻辑热路径性能基准
│   ├── pack-crx.mjs           # CRX3 签名打包脚本
│   ├── generate-icons.py      # 图标生成脚本（Pillow + numpy）
│   └── inspect-youtube.mjs    # 开发诊断：检查真实 YouTube DOM 结构
├── previews/                  # 扩展界面与图标预览截图
├── demo/                      # 早期静态交互原型
├── .github/
│   ├── workflows/ci.yml       # CI & Release 自动化流水线
│   ├── ISSUE_TEMPLATE/        # Issue 模板
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── FUNDING.yml
├── .editorconfig              # 统一编码与缩进规范
├── .gitattributes             # 跨平台 LF 换行规范
├── CHANGELOG.md               # 版本变更日志
├── CONTRIBUTING.md            # 贡献指南与开发流程
├── package.json
└── LICENSE                    # AGPL-3.0
```

## 开发、测试与 CI/CD

```bash
npm run check      # 校验版本号一致 + 全量 JS/MJS 语法检查
npm test           # 运行单元测试（shared / background / mcp）
npm run test:e2e   # 运行浏览器 E2E（访问真实 youtube.com）
npm run test:all   # 依次运行 check、unit、e2e
npm run bench      # 运行 174 / 1000 / 5000 频道性能基准
npm run build:crx  # 本地打包签名 CRX3（需本机 Chrome / Edge）
```

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) 在 push 到 `main`、PR 和手动触发时运行（纯文档与预览图变更通过 `paths-ignore` 自动跳过）：

1. **check**：执行 `npm run check`（版本号一致性 + 语法检查）；
2. **unit**：在 Ubuntu 与 Windows 上运行 Node 22 单元测试；
3. **e2e**：在 Ubuntu Chrome for Testing 上运行真实 YouTube 扩展 E2E（仅在失败或 push 到 `main` 时上传截图）；
4. **package**：打包 `tubenest-v<version>.zip`（配置 `TUBENEST_CRX_KEY` secret 时同时签出 `.crx`），生成 `SHA256SUMS.txt` 并写入运行摘要；
5. **release**：仅对 `main` 的 push 执行，当 `v<version>` 标签尚不存在时自动发布 GitHub Release 并附加全部产物与校验和。

## 性能基准

运行 `npm run bench` 可复测不同订阅规模下共享逻辑的平均耗时（Node 22，单位 ms）：

| 规模 | 指标 | 优化前 | 优化后 | 提升 |
| --- | --- | ---: | ---: | ---: |
| 174 频道 | `normalizeState` | 1.353 ms | 0.214 ms | ~6.3× |
| 174 频道 | `syncChannels`（无变化） | 0.913 ms | 0.293 ms | ~3.1× |
| 174 频道 | `moveChannel` | 0.858 ms | 0.004 ms | ~200× |
| 174 频道 | `folderCount` × 全部文件夹 | 0.590 ms | 0.004 ms | ~140× |
| 1000 频道 | `normalizeState` | 49.97 ms | 1.813 ms | ~27.6× |
| 5000 频道 | `normalizeState` | 1573.4 ms | 6.786 ms | ~232× |
| 5000 频道 | `folderCount` × 全部文件夹 | 43.21 ms | 0.001 ms | >10000× |

## 数据与隐私

- 订阅、文件夹、设置与 API Key 均保存在当前浏览器的 `chrome.storage.local`；
- API Key 仅由 background service worker 读取，不会暴露给整理中心或内容脚本；更换接口地址会自动清除旧 Key；
- MCP 桥接仅监听 `127.0.0.1` 回环地址，模型调用和计费由你配置的 AI IDE 负责。

## 已知边界

- 订阅读取依赖 YouTube 当前 DOM（`ytd-guide-renderer` 与原生订阅列表），YouTube 大改版后可能需要更新选择器。
- 尚未实现官方 YouTube Data API / OAuth、拖拽排序、多账号隔离以及多语言（i18n）。
- 主动取消订阅的频道目前不会自动删除（避免懒加载读取不全导致误删）。

## 支持作者与贡献

- 贡献流程与代码规范请见 [CONTRIBUTING.md](CONTRIBUTING.md)，版本记录请见 [CHANGELOG.md](CHANGELOG.md)。
- 问题反馈：[GitHub Issues](https://github.com/Roxy-DD/TubeNest/issues)。
- 如果 TubeNest 帮到了你，欢迎通过 [爱发电](https://ifdian.net/a/Roxy-DD) 自愿赞助（可在整理中心顶栏点击「×」永久隐藏入口）。

## 许可证

本项目采用 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）发布。
