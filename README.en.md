# TubeNest · YouTube Subscription Folders

[中文文档](README.md) · **English**

[![CI & Release](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml/badge.svg)](https://github.com/Roxy-DD/TubeNest/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Roxy-DD/TubeNest)](https://github.com/Roxy-DD/TubeNest/releases/latest)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](extension/manifest.json)

**TubeNest** is a **zero-build, local-first** Chrome / Edge Manifest V3 extension that transforms YouTube's native sidebar into nested subscription folders. It supports instant sidebar search, drag-and-drop & batch organization, custom keyword rules, dual-mode AI sorting (OpenAI-compatible API Key or local MCP server), multi-step undo, i18n (`zh-CN` / `en`), and JSON backup/restore.

All subscriptions, folders, rules, settings, and API keys stay in `chrome.storage.local` on your device—nothing is sent to any TubeNest server.

> **Fresh installs start with an empty folder list.** New channels land in **Unclassified** until you create folders and add custom keyword rules, use AI sorting to create folders, or import an existing backup. Existing installations and imported backups keep their folders unchanged.

## Preview

| YouTube Sidebar | Manager |
| --- | --- |
| ![TubeNest in the YouTube sidebar](previews/youtube-real.png) | ![TubeNest Manager](previews/manager.png) |

Icon previews across light/dark backgrounds and 16–128px sizes are available in [`previews/icon-preview.png`](previews/icon-preview.png).

## Features

- **Native YouTube Sidebar Integration**: Mounts directly inside `ytd-guide-renderer` (light & dark themes), auto-expands subscriptions, fills lazy-loaded avatars from `thumbnails` metadata, persists expand/collapse state, highlights the active channel, and provides instant filtering.
- **Safe Hide & Restore**: Pressing `Escape` only closes modals (never hides the sidebar). Clicking `×` restores the native sidebar while showing a floating `TubeNest` pill to bring it right back.
- **Quick Create & Searchable Move Dialog**: Filter folders inside the move dialog and create a new folder + move the channel in one step.
- **Full Sync on `/feed/channels`**: Explicitly detect and mark unsubscribed channels without risking accidental deletion from partial lazy-loaded sidebar reads.
- **Manager Power Tools**: Multi-select checkboxes (with Shift-range & Select All), drag-and-drop channels onto sidebar folders (single or multi-selected), batch move / lock / unlock / **AI Sort**, edit folder parent, source filters (`Rule / AI / Manual`), sorting (`Default / Name / Recently added`), clickable channel links, and keyboard shortcuts (`/` or `Ctrl+K`, `Enter` to submit).
- **Custom Keyword Rules**: Add or remove your own keyword → folder rules and re-run them on unlocked unclassified channels anytime.
- **Multi-step Undo Stack**: Up to 10 labeled undo steps with a persistent topbar Undo button.
- **Dual-mode AI Sorting**:
  - **Direct API Key**: OpenAI-compatible `/chat/completions` (including local Ollama), test connection before saving, Clear Key button, optional natural-language preference prompt, automatic chunking (60 channels/batch), and **grouped plan preview with per-item checkboxes**.
  - **External AI via MCP**: Zero-dependency local Node stdio server + `127.0.0.1:3737` loopback bridge for Claude Code, Cursor, Windsurf, etc., with a post-apply banner and one-click undo.
- **Internationalization (i18n)**: Chrome MV3 `_locales` (`zh_CN` & `en`), 208 aligned message keys, and a live language switcher (`Auto / 中文 / EN`) in the Manager topbar covering Manager dialogs/toasts and sidebar labels. Low-level validation/Service Worker error messages remain in Chinese.

## Quick Start

1. Download `tubenest-v<version>.zip` from [GitHub Releases](https://github.com/Roxy-DD/TubeNest/releases/latest) (or clone the repo and use `extension/`).
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder (or `extension/`).
4. Visit `https://www.youtube.com/` — TubeNest activates automatically.

> On Windows/macOS, Chrome & Edge block dragging non-store `.crx` files by policy. Please use **Load unpacked** for personal installs.

## MCP Integration

The extension package (zip / CRX) contains only the browser extension; Chrome's sandbox does not allow extensions to spawn Node processes. The MCP server is published as `tubenest-mcp.tgz` in the same GitHub Release and fetched automatically by `npx` — no manual download, no npm account, and no local folder path. You only need Node.js 22+ (with `npx`) installed.

Open **AI Organize → MCP External AI**, enable the local bridge, and copy the generated config:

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

`--allow-remote=all` explicitly permits remote tarball URLs on npm 12+ (also works on npm 10/11). Pin a release by replacing the URL with `https://github.com/Roxy-DD/TubeNest/releases/download/vX.Y.Z/tubenest-mcp.tgz`. For offline or custom local builds, expand **Advanced: use a local server.mjs instead** in the MCP tab to switch back to `node <absolute-path>`.

## Development

Requires Node.js 22+:

```bash
npm run check      # Version parity + JS/MJS syntax checks
npm test           # Unit tests (shared / background / mcp)
npm run test:e2e   # Browser E2E against live youtube.com
npm run test:all   # Run check + unit + e2e
npm run bench      # Performance benchmark (174 / 1000 / 5000 channels)
npm run bench:browser  # Real Chrome/Edge benchmark: manager first paint, DOM, search and filters
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md) for guidelines and release history.

## License

[AGPL-3.0](LICENSE)
