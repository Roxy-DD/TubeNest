# TubeNest · YouTube 订阅文件夹

[![CI](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml/badge.svg)](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Roxy-DD/TubeNest)](https://github.com/Roxy-DD/TubeNest/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](extension/manifest.json)

TubeNest 是一个**本地优先**的 Chrome Manifest V3 扩展，把 YouTube 左侧的订阅列表变成可嵌套的订阅文件夹。它会自动读取当前账号的真实订阅，支持手动整理、规则分类、OpenAI 兼容接口分类、MCP 外部 AI 整理，以及 JSON 导入导出。

订阅、文件夹、设置和 API Key 只保存在浏览器本地，不经过任何 TubeNest 服务器。

## 界面预览

| YouTube 侧边栏 | 整理中心 |
| --- | --- |
| ![TubeNest 在 YouTube 侧边栏中的效果](previews/youtube-real.png) | ![TubeNest 整理中心](previews/manager.png) |

图标在浅色/深色背景和 16–128px 各尺寸下的预览见 [`previews/icon-preview.png`](previews/icon-preview.png)。

## 功能特性

- **真实 YouTube 侧边栏集成**：TubeNest 直接挂载在 YouTube 原生 `ytd-guide-renderer` 内部，隐藏原生导航子节点并以正常文档流渲染，与原生侧边栏同宽同顶，不使用 fixed 覆盖层。扩展会自动展开原生订阅列表并读取全部频道。
- **原生订阅行样式**：24px 圆形真实频道头像、完整频道名称、单行省略、40px 行高和悬浮背景；频道链接带 `title`，名称被省略时鼠标悬浮可查看完整名称。对尚未滚动到、`<img>` 还未懒加载的频道，会从 YouTube 原生 `yt-icon` 的 `thumbnails` 元数据补齐头像地址。
- **嵌套文件夹**：内置 5 个顶层分类和 13 个子文件夹。整理中心支持新建（可选父文件夹）、重命名、删除（子文件夹一起处理，频道回退到父级）。
- **频道整理**：通过文件夹选择器移动频道，支持搜索、按未分类/已锁定筛选和锁定频道；侧边栏内也可直接移动频道。
- **自动分类**：首次同步时使用内置关键词规则进行本地分类，规则无法判断的进入「未分类」。
- **AI 整理（双模式）**：整理中心的「AI 整理」同时提供「API Key 直连」和「MCP 外部 AI」。前者在扩展内调用 OpenAI 兼容接口；后者让 Claude Code、Cursor、Windsurf 等支持 MCP 的 AI IDE 直接读取并整理频道，无需在扩展里填写 API Key。
- **API Key 直连**：配置任意 OpenAI 兼容的 `/chat/completions` 接口、模型和 API Key。AI 只提出 `tubenest/plan` 方案，确认后才写入；人工锁定的频道不会被移动。
- **MCP 实时整理**：本地 Node MCP 服务通过 `127.0.0.1` 回环桥接与扩展通信。外部 AI 可读取文件夹树和候选频道、创建文件夹、移动频道、提交分类方案；方案由扩展校验后应用，可撤销。
- **外部 AI 任务包**：导出 `tubenest/ai-task` JSON 交给任意 AI 处理，再导入返回的 `tubenest/plan` JSON，导入前会显示方案预览。
- **备份与恢复**：导出/导入 `tubenest/library` JSON，导入时可选择合并或替换。
- **撤销**：应用 AI 方案、删除文件夹、导入备份后，可在提示条中撤销上一次操作。
- **本地优先与隐私**：订阅、文件夹和设置保存在 `chrome.storage.local`。API Key 仅由 background service worker 读取，整理中心和内容脚本都不会收到已保存的 Key。
- **YouTube 风格界面**：沿用 YouTube 的 Roboto/系统字体、白底与 `#0f0f0f` 深色主题、圆形头像、胶囊按钮和蓝色交互按钮。
- **性能优化**：侧边栏使用 DOM 变更观察与局部节点复用，不再每 2 秒全量扫描；整理中心按操作局部更新、搜索防抖，并在大列表时自动窗口化渲染；Service Worker 缓存状态、MCP 桥接仅在状态变化时上传完整数据（详见[性能基准](#性能基准)）。

## 快速开始

### 环境要求

- Chrome 或 Edge（支持 Manifest V3）
- Node.js 22+（仅运行 MCP 服务、测试或本地预览时需要；扩展本身无需构建）

### 获取代码

```bash
git clone https://github.com/Roxy-DD/TubeNest.git
cd TubeNest
```

### 加载扩展

1. 打开 Chrome / Edge 的扩展管理页：
   - Chrome：`chrome://extensions`
   - Edge：`edge://extensions`
2. 打开右上角「开发者模式」。
3. 点击「加载未打包的扩展程序」/「加载解压的扩展」，选择本仓库的 [`extension`](extension) 目录。
4. 扩展图标或 `chrome://extensions` 详情页都可以打开整理中心。

也可以直接下载打包好的扩展：进入 [GitHub Releases](https://github.com/Roxy-DD/TubeNest/releases/latest) 下载最新版本的 `tubenest-v<版本>.zip`，解压后加载其中的目录。仓库源码不存放预打包 zip，所有发布包都由 GitHub Actions 在各版本测试通过后自动构建并附加到 Release。MCP 服务是独立的 Node 文件，不在扩展 zip 内，见下文。

### 打包与安装 CRX（可选）

> [!WARNING]
> **Windows / macOS 上的 Chrome 和 Edge 默认禁止安装非应用商店来源的 CRX。** 直接双击或把 `.crx` 拖入扩展管理页通常都会被浏览器拒绝，这不是安装包损坏，而是浏览器的安装策略限制。面向普通 Windows 用户，请使用下面的「加载未打包的扩展程序」方式（解压 Release 中的 zip 后加载），或把扩展上架 Chrome Web Store / 通过企业策略部署。CRX 仅适合允许离线安装的 Linux Chrome、由管理员策略管理的设备，或用于后续上架流程。

发布到 GitHub Releases 的 `tubenest-v<版本>.crx` 由 GitHub Actions 使用项目私钥签名（CRX3），供允许离线安装 CRX 的环境使用。通过受支持的 CRX 方式安装后，Chrome 会把扩展文件复制到自己的配置目录，之后源码目录、zip 和 crx 下载文件都可以删除，不再依赖本地路径；MCP 服务是独立的 Node 文件，仍需自行保留。

本地打包（需要本机安装 Chrome 或 Edge，可用 `CHROME_PATH` 指定路径）：

```bash
npm run build:crx
```

脚本 [`scripts/pack-crx.mjs`](scripts/pack-crx.mjs) 会调用浏览器的 `--pack-extension` 生成：

- `dist/tubenest-v<version>.crx`：可安装的 CRX3 包；
- `dist/tubenest.pem`：签名私钥，已被 `.gitignore` 忽略，**不要提交或泄露**。后续版本必须复用同一把私钥，扩展 ID 才会保持不变，CRX 升级时才能读取原有的 `chrome.storage.local` 数据。

CI 中如需自动构建 CRX 并附加到 Release，请在仓库 Settings → Secrets and variables → Actions 添加名为 `TUBENEST_CRX_KEY` 的 secret，内容为 `dist/tubenest.pem` 的 Base64 文本（或完整的 PEM 文本）。未配置该 secret 时，Actions 只构建 zip，跳过 CRX 步骤。

通过 CRX 安装的扩展使用与私钥绑定的独立扩展 ID `ajhmiachejgihiboglphkgefpjcnalhg`，和未打包安装的 ID 不同；切换安装方式前请先在整理中心导出备份，安装后再导入恢复。在 Windows 上若确需以 CRX 方式安装，需要由管理员配置 `ExtensionInstallSources` / `ExtensionInstallAllowlist`（Chrome 或 Edge 的企业策略）后再拖入 CRX，普通个人用户不建议为此修改浏览器策略。

### 首次使用

安装并启用后，打开任意 YouTube 页面即可自动生效，不需要任何 URL 参数：

```text
https://www.youtube.com/
```

首次打开时扩展会：

1. 自动展开 YouTube 原生订阅列表；
2. 读取全部订阅频道并写入 `chrome.storage.local`；
3. 用内置规则分类，其余进入「未分类」。

## 使用指南

### YouTube 侧边栏

同一标签页内继续通过 YouTube 的 SPA 导航到首页、订阅、频道或视频页时，TubeNest 面板会保留。需要停用时：

- 点击面板右上角的关闭按钮恢复原生侧边栏；
- 或打开 `?tubenest=0` 在当前标签页会话停用，`?tubenest=1` 重新启用。重新加载页面后默认再次启用。

[`extension/activation.js`](extension/activation.js) 会在 `document_start` 记录可选的停用/启用参数，避免 YouTube 改写地址栏后丢失状态。

### 整理中心

点击面板里的「打开整理中心」按钮，或点击工具栏的扩展图标。若整理中心已经打开，会激活并刷新已有页面，不会重复新建标签页。

- 左侧切换全部频道、未分类和各文件夹；
- 搜索框按频道名、handle、文件夹路径过滤；
- 点击频道行的文件夹路径可移动到其他文件夹；
- 右侧锁头可锁定/解除锁定频道；
- 选中某个文件夹后可重命名或删除；
- 顶栏「导入 / 导出」处理备份、AI 任务包与分类方案。

### AI 整理：API Key 或 MCP 外部 AI

点击左侧「AI 整理」，弹窗顶部有两个标签页，可随时切换：

- **API Key 直连**：扩展内填写接口并分析；
- **MCP 外部 AI**：连接本机 MCP 桥接，由 AI IDE 整理。

未配置 API Key 且 MCP 已启用时，默认进入 MCP 标签；已保存 API Key 时默认进入 API Key 标签。顶栏的「MCP」按钮是 MCP 标签的快捷入口。

#### 方式一：API Key 直连

1. 在「API Key 直连」标签填写接口地址（如 `https://api.openai.com/v1`、`http://localhost:11434/v1`）、模型名称和 API Key；
2. 点击保存，浏览器会请求访问该接口地址的权限；
3. 点击「测试连接」验证 `/models`；
4. 点击「开始分析」，查看方案后点击「应用」。

API Key 只保存在 `chrome.storage.local` 中，由 background service worker 读取；整理中心和内容脚本都不会收到已保存的 Key。更换接口地址会清除旧 Key。

#### 方式二：MCP 外部 AI

1. 在终端或由 AI IDE 启动 MCP 服务：

   ```bash
   node mcp-server/server.mjs
   ```

   服务同时在本机 `http://127.0.0.1:3737` 开启 HTTP 桥接，仅监听回环地址。通常 AI IDE 会作为 MCP 客户端自动启动它，不需要另开终端。

2. 在整理中心打开「AI 整理」→「MCP 外部 AI」，填写本机 `mcp-server/server.mjs` 的绝对路径到「MCP 服务路径」，勾选「启用本地 MCP 桥接」，点击「保存并连接」。连接成功后状态显示「已连接」。这个路径只保存在当前浏览器的扩展存储中，用于生成下面的 MCP 配置。
3. 在 AI IDE 的 MCP 配置中加入 TubeNest。整理中心的 MCP 标签会根据你填写的路径生成可直接复制的配置 JSON，并带「复制配置」按钮；未填写路径时使用占位符：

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

    如果 IDE 启动时找不到 `node`，把 `command` 改成 Node 可执行文件的绝对路径，例如 `C:\\Program Files\\nodejs\\node.exe` 或 `/usr/local/bin/node`。

4. 在 AI IDE 里直接说「整理我的 YouTube 订阅」。外部 AI 会先读取候选频道与已有文件夹，再提交分类方案。

MCP 模式无需 API Key，不保存外部模型凭据；模型调用和计费由你配置的 AI IDE 负责。扩展必须保持启用并打开 YouTube 或整理中心页面，桥接才会同步状态。若 `3737` 端口被占用，可用环境变量 `TUBENEST_MCP_PORT` 换端口，并在扩展的 MCP 标签填写相同地址。

MCP 工具：

| 工具 | 作用 |
| --- | --- |
| `tubenest_bridge_status` | 检查桥接连接状态 |
| `tubenest_get_library_state` | 读取文件夹树、频道归属、锁定状态和统计 |
| `tubenest_get_candidates` | 读取 `tubenest/ai-task`：候选频道、已有文件夹和方案格式 |
| `tubenest_submit_plan` | 校验并提交 `tubenest/plan`，通过扩展应用；锁定频道跳过，可在整理中心撤销 |
| `tubenest_create_folder` | 新建文件夹，可指定父文件夹 |
| `tubenest_move_channel` | 移动单个频道，`folderId: null` 表示移到未分类 |

> `tubenest_submit_plan` 会在校验通过后直接应用到扩展，不弹出额外的扩展内确认框；如果希望先人工审核，请在 AI IDE 的对话中确认方案，或使用 API Key / 任务包流程中的方案预览。

### 外部 AI 任务包格式

导出 `tubenest/ai-task` 后，把 JSON 交给 AI，并要求它只返回以下格式：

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

- `newFolders` 可省略；`parentId` 可以是已有文件夹 ID、`null`（顶层）或另一个 `newFolders` 的 `tempId`。
- `assignments` 只能引用任务包 `candidates` 中的频道；锁定频道会被跳过。
- 导入时严格校验格式、文件夹引用、循环引用和频道 ID。

### 备份、恢复与撤销

- 在整理中心顶栏点击「导出」→「备份 JSON」，得到 `tubenest/library` 文件，包含完整文件夹结构和频道归属；
- 导入备份时可选择「合并」或「替换」；
- 应用 AI 方案、删除文件夹、导入备份后，提示条中会提供「撤销」按钮，可恢复上一次操作前的状态。

## 数据与隐私

- 所有订阅、文件夹、设置与 API Key 都保存在当前浏览器配置的 `chrome.storage.local` 中，不会上传到 TubeNest 自己的服务器；
- 使用 API Key 直连时，只有 background service worker 会向你在设置中填写的接口地址发送请求，整理中心和内容脚本无法读取已保存的 Key；
- 使用 MCP 模式时，桥接仅监听 `127.0.0.1` 回环地址，模型调用由你配置的 AI IDE 负责；
- 导出备份、任务包和分类方案均为普通 JSON 文件，请自行妥善保管。

## 项目结构

| 路径 | 作用 |
| --- | --- |
| [`extension/manifest.json`](extension/manifest.json) | Manifest V3 声明、权限、内容脚本与 Service Worker |
| [`extension/activation.js`](extension/activation.js) | 默认自动启用；`document_start` 记录可选的 `?tubenest=0/1` 标签页会话开关 |
| [`extension/shared.js`](extension/shared.js) | 默认文件夹、规则分类、文件夹树、方案校验、导入导出等纯逻辑 |
| [`extension/background.js`](extension/background.js) | Service Worker：本地状态存储、所有写操作、AI API 请求、撤销、MCP 桥接长轮询 |
| [`extension/content.js`](extension/content.js) / [`content.css`](extension/content.css) | YouTube 侧边栏注入、真实订阅读取、文件夹展开、移动弹窗与样式 |
| [`extension/manager.html`](extension/manager.html) / [`manager.js`](extension/manager.js) / [`manager.css`](extension/manager.css) | 整理中心、AI 双模式设置、MCP 桥接设置、导入导出预览 |
| [`mcp-server/server.mjs`](mcp-server/server.mjs) | 零依赖 Node MCP stdio 服务与本机 HTTP 桥接 |
| [`scripts/e2e-extension.mjs`](scripts/e2e-extension.mjs) | 加载未打包扩展的浏览器 E2E，覆盖真实 `youtube.com` 注入与 MCP 全链路 |
| [`scripts/benchmark-performance.mjs`](scripts/benchmark-performance.mjs) | 共享逻辑热路径性能基准（174 / 1000 / 5000 频道） |
| [`scripts/pack-crx.mjs`](scripts/pack-crx.mjs) | 用本机 Chrome/Edge 生成 CRX3 安装包与签名私钥 |
| [`scripts/generate-icons.py`](scripts/generate-icons.py) | 用 Pillow + numpy 生成 16/48/128 图标与明暗背景预览 |
| [`scripts/inspect-youtube.mjs`](scripts/inspect-youtube.mjs) | 开发诊断：在独立 Chrome 中检查真实 YouTube DOM 结构 |
| [`tests/`](tests) | 共享逻辑、background AI 流程与 MCP 协议/桥接单元测试 |
| [`previews/`](previews) | 真实扩展界面与图标预览截图 |
| [`demo/`](demo) | 早期静态交互原型，仍可通过本地 HTTP 服务预览 |
| [`.github/workflows/`](.github/workflows) | GitHub Actions：单元测试、浏览器 E2E、自动打包并按版本发布 Release |
| [`LICENSE`](LICENSE) | GNU Affero General Public License v3.0 |

## 测试与持续集成

需要 Node.js 22+。单元测试不需要浏览器：

```bash
npm test
# 等价于
node --test tests/shared.test.mjs tests/background.test.mjs tests/mcp.test.mjs
```

单元测试覆盖：默认嵌套文件夹、规则分类与系统频道过滤、重复同步保留人工归属、文件夹 CRUD、分类方案校验、导入导出、AI 任务包候选筛选、后台 AI 请求与错误处理、整理中心页面复用，以及 MCP stdio 协议和本地桥接全流程。

浏览器 E2E 需要本机安装 Chrome 或 Edge。脚本会在临时配置中加载扩展、打开真实 `youtube.com`，并验证整理中心、侧边栏注入、AI 双模式弹窗和 MCP 桥接：

```bash
npm run test:e2e
# 或一次运行全部
npm run test:all
```

在 Windows 上若本机 Chrome 是品牌版且忽略了 `--load-extension`，脚本会优先寻找已安装的 Edge；也可以通过 `CHROME_PATH` 指定 Chrome for Testing / Chromium。E2E 覆盖：扩展页面加载、后台同步、嵌套文件夹新建、频道移动、锁定、方案预览与应用、撤销、真实 YouTube 侧边栏注入与移动频道、AI 整理双标签、MCP stdio 握手、桥接连接、读取候选、提交方案并写入扩展存储；截图输出在 [`previews/`](previews)。

### GitHub Actions

[`.github/workflows/ci.yml`](.github/workflows/ci.yml)（**CI & Release**）在 push 到 `main`、Pull Request 和手动触发时运行，分为四个阶段：

1. **Unit**：在 Ubuntu 与 Windows 上使用 Node 22 运行单元测试；
2. **Browser E2E**：在 Ubuntu 上使用 Chrome for Testing 打开真实 `youtube.com` 运行扩展 E2E；
3. **Package**：全部测试通过后，从 `extension/` 构建 `tubenest-v<version>.zip`，作为 workflow artifact `tubenest-extension` 上传（构建产物只存在于 Actions 运行记录中，不提交进仓库）；如果仓库配置了 `TUBENEST_CRX_KEY` secret，还会同时构建签名的 `tubenest-v<version>.crx` 并上传为 `tubenest-crx` artifact；
4. **Publish GitHub Release**：仅对 `main` 的 push 执行。读取 `package.json` 的 `version`，若同名标签 `v<version>` 尚未发布，就自动创建标签与 GitHub Release，并把 zip（以及已配置密钥时的 crx）附加为 Release 资产，用户可直接在 [Releases](https://github.com/Roxy-DD/TubeNest/releases) 页面下载，无需登录 GitHub。

**如何发新版本**：修改 `package.json` 中的 `version`（例如 `1.0.0` → `1.0.1`）并 push 到 `main`。Action 会自动打标签 `v1.0.1`、生成更新说明并发布新 Release；如果版本号未变而 Release 已存在，发布步骤会给出提示并跳过，不会覆盖已发布的版本。也可以在 Actions 页面手动点击「Run workflow」重新运行整条流水线。

## 性能基准

运行 `node scripts/benchmark-performance.mjs` 可复测不同订阅规模下共享逻辑的平均耗时（Node 22，单位 ms，数值越小越好）：

| 规模 | 指标 | 优化前 | 优化后 | 提升 |
| --- | --- | ---: | ---: | ---: |
| 174 频道 | `normalizeState` | 1.353 ms | 0.214 ms | ~6.3× |
| 174 频道 | `syncChannels`（无变化） | 0.913 ms | 0.293 ms | ~3.1× |
| 174 频道 | `moveChannel`（单频道移动） | 0.858 ms | 0.004 ms | ~200× |
| 174 频道 | `folderCount` × 全部文件夹 | 0.590 ms | 0.004 ms | ~140× |
| 1000 频道 | `normalizeState` | 49.97 ms | 1.813 ms | ~27.6× |
| 1000 频道 | `syncChannels`（无变化） | 5.327 ms | 1.256 ms | ~4.2× |
| 5000 频道 | `normalizeState` | 1573.4 ms | 6.786 ms | ~232× |
| 5000 频道 | `syncChannels`（无变化） | 25.72 ms | 6.957 ms | ~3.7× |
| 5000 频道 | `moveChannel`（单频道移动） | 19.51 ms | 1.433 ms | ~13.6× |
| 5000 频道 | `folderCount` × 全部文件夹 | 43.21 ms | 0.001 ms | >10000× |

主要优化点：

- **共享层**：文件夹索引、路径与计数预计算并缓存；`normalizeState` 去掉 O(N²) 的 `Object.keys().length`；单频道移动、锁定、重命名等改为浅拷贝并跳过无变化写盘。
- **YouTube 侧边栏**：去掉 2 秒固定轮询，改为 `MutationObserver` + 页面可见性 + SPA 导航事件触发；复用频道行、文件夹节点和 SVG 模板，仅对变化的节点做局部更新；头像图片启用 `loading="lazy"` 与 `decoding="async"`。
- **整理中心**：搜索输入 120ms 防抖，锁定/移动仅更新受影响行，主题切换仅更新主题属性与按钮图标，侧边栏和内容区分离刷新；频道超过 240 个时自动切换窗口化渲染，只挂载可视窗口附近的 DOM 行。
- **后台与 MCP**：Service Worker 内存缓存归一化状态，减少重复读取与整库深拷贝；MCP 桥接引入状态版本号，心跳仅在状态变化时上传完整状态，空心跳只刷新连接活跃时间。

## 已验证与已知边界

- 已在真实登录态 Chrome 中打开普通 `https://www.youtube.com/` 验证：无需 `?tubenest=1` 参数即可自动挂载在 `ytd-guide-renderer` 内部，原生导航子节点被隐藏，无重复侧边栏堆叠；自动展开原生订阅列表并读取全部真实订阅频道，频道名称与头像均正常显示。
- 已通过本地 MCP 服务对真实订阅库执行完整分类并核对结果，整理中心可实时显示新结构；MCP 标签显示的配置 JSON 可一键复制。
- 已在真实 Chrome 中验证「AI 整理」弹窗的 API Key 直连与 MCP 外部 AI 双标签、MCP 连接状态以及「保存并连接」；扩展重新加载后无 manifest 警告。
- AI 接口调用链路通过单元测试中的 mock OpenAI 兼容接口验证，未使用真实账号的 API Key 向外部模型发起请求。MCP 链路通过单元测试与浏览器 E2E 验证：stdio 协议、长轮询、读取候选、提交方案并写入扩展存储。
- 订阅读取依赖 YouTube 当前 DOM（`ytd-guide-renderer` 与原生订阅列表），YouTube 改版后可能需要更新选择器；自动展开可能受账号语言、地区和 A/B 实验影响。
- 未实现官方 YouTube Data API / OAuth、拖拽排序和多账号隔离。MCP 模式需要支持 MCP 的 AI IDE 与本机 Node；扩展本身不内置模型，也不代管外部 IDE 的登录或 API Key。
- 浏览器 E2E 会访问真实 `youtube.com`，CI 中可能受网络或 YouTube 页面调整影响；若仅需快速验证核心逻辑，可先运行 `npm test`。

## 支持作者

TubeNest 是免费开源项目，如果它帮到了你，欢迎通过 [爱发电](https://ifdian.net/a/Roxy-DD) 自愿赞助作者。赞助仅用于支持项目的持续维护与更新，不附带付费功能或专属权益。

整理中心顶栏提供了「支持作者」入口，点击会在新标签页打开爱发电主页；按钮右侧的「×」可永久关闭该入口，关闭状态只保存在当前浏览器本地，不会上传或同步。

## 贡献与反馈

欢迎提交 Issue 或 Pull Request：

- 问题反馈：[https://github.com/Roxy-DD/TubeNest/issues](https://github.com/Roxy-DD/TubeNest/issues)
- 提交代码前请先运行 `npm test`；涉及界面或注入逻辑的改动请同时运行 `npm run test:e2e`。

## 许可证

本项目采用 [GNU Affero General Public License v3.0](LICENSE)（AGPL-3.0）发布。你可以在遵守许可证条款的前提下使用、修改和分发本项目；如果你修改了本项目并通过网络向用户提供其功能，需要按照 AGPL-3.0 的要求提供对应的源代码。
