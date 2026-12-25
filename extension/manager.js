/* TubeNest 整理中心：真实订阅库、嵌套文件夹、AI 分类与导入导出。 */

(() => {
  "use strict";

  const Core = globalThis.TubeNestCore;
  const I18n = globalThis.TubeNestI18n;
  const t = (key, vars) => (I18n ? I18n.t(key, vars) : key);
  const STATE_KEY = "tubenest:state:v1";
  const MCP_LAST_PLAN_KEY = "tubenest:mcp-last-plan:v1";
  const THEME_KEY = "tubenest-theme";
  const SUPPORT_URL = "https://ifdian.net/a/Roxy-DD";
  const SUPPORT_HIDDEN_KEY = "tubenest-support-hidden";
  const MCP_NODE_COMMAND = "node";
  const MCP_PACKAGE_URL = "https://github.com/Roxy-DD/TubeNest/releases/latest/download/tubenest-mcp.tgz";
  let mcpEntry = "";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_PATHS = {
    layers: ["m12 3 8 4.5-8 4.5-8-4.5L12 3Z", "m4 12 8 4.5 8-4.5", "m4 16.5 8 4.5 8-4.5"],
    subscriptions: ["M4 7h16M4 12h16M4 17h9", "m16 15 4 2-4 2Z"],
    inbox: ["M4 13h4l2 3h4l2-3h4", "M5.5 4h13L20 13v7H4v-7Z"],
    search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z", "m20 20-3.5-3.5"],
    plus: ["M12 5v14M5 12h14"],
    upload: ["M12 21V9", "m7 14 5-5 5 5", "M4 3h16"],
    download: ["M12 3v12", "m7 10 5 5 5-5", "M4 21h16"],
    sparkles: ["m12 3-1.8 5.2L5 10l5.2 1.8L12 17l1.8-5.2L19 10l-5.2-1.8Z", "m19 15-.7 2.3L16 18l2.3.7L19 21l.7-2.3L22 18l-2.3-.7Z"],
    folder: ["M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z"],
    folderOpen: ["M3 7V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1", "M3 9h18l-2 9H5Z"],
    chevronRight: ["m9 6 6 6-6 6"],
    chevronDown: ["m6 9 6 6 6-6"],
    lock: ["M5 11h14v10H5Z", "M8 11V8a4 4 0 0 1 8 0v3"],
    lockOpen: ["M5 11h14v10H5Z", "M8 11V8a4 4 0 0 1 7-2.4"],
    edit: ["M4 20h4l11-11-4-4L4 16Z", "m13.5 6.5 4 4"],
    trash: ["M4 7h16", "M9 7V4h6v3", "m6 7 1 14h10l1-14", "M10 11v6M14 11v6"],
    x: ["M6 6l12 12M18 6 6 18"],
    check: ["m5 12 4 4L19 6"],
    info: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 11v6", "M12 7.5v.01"],
    heart: ["M12 20.3 4.9 13.2a4.8 4.8 0 0 1 0-6.8 4.8 4.8 0 0 1 6.8 0l.3.3.3-.3a4.8 4.8 0 0 1 6.8 0 4.8 4.8 0 0 1 0 6.8Z"],
    sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
    moon: ["M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"],
    undo: ["M9 7 4 12l5 5", "M4 12h10a6 6 0 0 1 6 6v1"],
    folderMove: ["M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M9 13h6", "m12 10 3 3-3 3"],
    downloadTask: ["M12 3v12", "m7 10 5 5 5-5", "M4 21h16"],
    uploadFile: ["M12 21V9", "m7 14 5-5 5 5", "M4 3h16"],
    key: ["M14.5 4a5.5 5.5 0 1 1-4.8 8.2L4 18v2h2v-2h2v-2h2l1.2-1.2A5.5 5.5 0 0 1 14.5 4Z", "M16 8h.01"],
    mcp: ["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "M8 9h8M8 13h8M8 17h4"],
    language: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M3 12h18", "M12 3a14 14 0 0 1 0 18", "M12 3a14 14 0 0 0 0 18"],
    user: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M4 21a8 8 0 0 1 16 0"],
  };

  const ICON_HTML_CACHE = new Map();
  function icon(name, size = 20) {
    const key = `${name}:${size}`;
    let html = ICON_HTML_CACHE.get(key);
    if (!html) {
      const paths = (ICON_PATHS[name] || []).map((d) => `<path d="${d}"/>`).join("");
      html = `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
      ICON_HTML_CACHE.set(key, html);
    }
    return html;
  }

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function send(message) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(response || { ok: false, error: t("emptyResponse") });
        });
      } catch (err) {
        resolve({ ok: false, error: err?.message || String(err) });
      }
    });
  }

  function mcpConfigText(entry = mcpEntry) {
    const server = entry
      ? { command: MCP_NODE_COMMAND, args: [entry] }
      : { command: "npx", args: ["-y", "--allow-remote=all", MCP_PACKAGE_URL] };
    return JSON.stringify(
      {
        mcpServers: {
          tubenest: server,
        },
      },
      null,
      2,
    );
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand("copy");
        area.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  let state = null;
  let customRules = [];
  let undoStatus = { count: 0, lastLabel: "" };
  let mcpLastPlan = null;
  let ui = {
    scope: "all",
    filter: "all",
    sort: "default",
    search: "",
    expanded: new Set(),
    selected: new Set(),
    lastSelectedId: null,
    modal: null,
    toastUndo: false,
  };
  let toastTimer = null;
  let searchTimer = null;
  let supportHidden = false;
  try {
    supportHidden = localStorage.getItem(SUPPORT_HIDDEN_KEY) === "1";
  } catch {}
  const collator = new Intl.Collator("zh-CN");
  const haystackCache = new WeakMap();
  let lastRenderedIdsKey = null;
  let lastRenderedRefs = [];
  const VIRTUAL_THRESHOLD = 120;
  const VIRTUAL_BUCKET = 40;
  const VIRTUAL_OVERSCAN = 12;
  const virtualView = { active: false, list: [], start: -1, end: -1, rowHeight: 0, scrollerBound: false };

  function currentTheme() {
    return document.documentElement.dataset.theme || "light";
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
  }

  function initialTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch {}
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function channelsArray() {
    return Object.values(state.channels).filter((c) => c.subscribed !== false);
  }

  function avatarMarkup(channel, cls = "channel-avatar") {
    if (channel.avatar) {
      return `<span class="${cls}"><img src="${esc(channel.avatar)}" alt="" width="36" height="36" loading="lazy" decoding="async" referrerpolicy="no-referrer"/></span>`;
    }
    return `<span class="${cls} avatar-fallback" aria-hidden="true">${icon("user", cls === "tn-pick-avatar" ? 16 : 18)}</span>`;
  }

  function flattenFolders(parentId = null, depth = 0, out = []) {
    for (const folder of Core.childFolders(state.folders, parentId)) {
      out.push({ folder, depth });
      flattenFolders(folder.id, depth + 1, out);
    }
    return out;
  }

  function libIndex() {
    return Core.getLibraryIndex(state);
  }

  function folderPath(folderId) {
    return Core.folderPathText(state.folders, folderId) || t("unclassified");
  }

  function channelHaystack(channel) {
    let cached = haystackCache.get(channel);
    if (cached && cached.folderId === channel.folderId) return cached.text;
    const path = channel.folderId ? folderPath(channel.folderId) : t("unclassified");
    const text = `${channel.name} ${channel.handle || ""} ${path}`.toLocaleLowerCase("zh-CN");
    haystackCache.set(channel, { folderId: channel.folderId, text });
    return text;
  }

  function visibleChannels() {
    const index = libIndex();
    let list;
    if (ui.scope === "all") list = channelsArray();
    else if (ui.scope === "inbox") list = index.inbox.filter((c) => c.subscribed !== false);
    else list = Core.channelsInFolder(state, ui.scope).filter((c) => c.subscribed !== false);
    if (ui.filter === "inbox") list = list.filter((c) => !c.folderId);
    else if (ui.filter === "locked") list = list.filter((c) => c.locked);
    else if (ui.filter === "rule") list = list.filter((c) => c.source === "rule" && c.folderId);
    else if (ui.filter === "ai") list = list.filter((c) => c.source === "ai" && c.folderId);
    else if (ui.filter === "manual") list = list.filter((c) => c.source === "manual" && c.folderId);
    const query = ui.search.trim().toLocaleLowerCase("zh-CN");
    if (query) list = list.filter((c) => channelHaystack(c).includes(query));
    list = [...list];
    if (ui.sort === "name") {
      list.sort((a, b) => collator.compare(a.name, b.name));
    } else if (ui.sort === "recent") {
      list.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0) || collator.compare(a.name, b.name));
    } else if (ui.scope === "all" && ui.filter === "all" && !query) {
      list.sort((a, b) => {
        if (!!a.folderId !== !!b.folderId) return a.folderId ? 1 : -1;
        return collator.compare(a.name, b.name);
      });
    } else {
      list.sort((a, b) => collator.compare(a.name, b.name));
    }
    return list;
  }

  function renderTopbar() {
    const themeIcon = currentTheme() === "dark" ? "sun" : "moon";
    const langPref = I18n ? I18n.getPreference() : "auto";
    const undoBtn = undoStatus.count
      ? `<button type="button" class="mgr-text-btn" data-action="undo" title="${esc(t("undo"))}：${esc(undoStatus.lastLabel || "")}（${undoStatus.count}）" aria-label="${esc(t("undo"))}">${icon("undo", 17)}<span>${esc(t("undo"))}</span></button>`
      : "";
    return `
      <header class="mgr-topbar">
        <div class="mgr-topbar-left">
          <img class="mgr-logo" src="icons/icon128.png" alt="" width="32" height="32" />
          <span class="mgr-brand-name">TubeNest</span>
        </div>
        <label class="search-field mgr-search">
          ${icon("search", 18)}
          <input id="channel-search" type="search" placeholder="${esc(t("searchPlaceholder"))}" value="${esc(ui.search)}" autocomplete="off" spellcheck="false" aria-label="${esc(t("searchAria"))}" />
        </label>
        <div class="mgr-topbar-actions">
          ${undoBtn}
          <label class="mgr-lang-wrap" title="${esc(t("langTitle"))}">
            ${icon("language", 16)}
            <span class="mgr-lang-label">${esc(t("languageLabel"))}</span>
            <select id="lang-select" class="tn-sort-select tn-lang-select" title="${esc(t("langTitle"))}" aria-label="${esc(t("langTitle"))}">
              <option value="auto" ${langPref === "auto" ? "selected" : ""}>${esc(t("langAuto"))}</option>
              <option value="zh-CN" ${langPref === "zh-CN" ? "selected" : ""}>${esc(t("langZh"))}</option>
              <option value="en" ${langPref === "en" ? "selected" : ""}>${esc(t("langEn"))}</option>
            </select>
          </label>
          ${
            supportHidden
              ? ""
              : `<span class="mgr-support-wrap">
            <a class="mgr-support-btn" href="${SUPPORT_URL}" target="_blank" rel="noopener noreferrer" title="${esc(t("supportAuthor"))}">${icon("heart", 17)}<span>${esc(t("supportAuthor"))}</span></a>
            <button type="button" class="mgr-support-close" data-action="dismiss-support" title="${esc(t("close"))}" aria-label="${esc(t("close"))}">${icon("x", 13)}</button>
          </span>`
          }
          <button type="button" class="mgr-text-btn" data-action="toggle-theme" title="${esc(t("toggleTheme"))}" aria-label="${esc(t("toggleTheme"))}">${icon(themeIcon, 18)}</button>
          <button type="button" class="mgr-text-btn" data-action="open-mcp">${icon("mcp", 18)}<span>MCP</span></button>
          <button type="button" class="mgr-text-btn" data-action="import">${icon("upload", 18)}<span>${esc(t("import"))}</span></button>
          <button type="button" class="mgr-text-btn" data-action="export">${icon("download", 18)}<span>${esc(t("export"))}</span></button>
          <button type="button" class="mgr-solid-btn" data-action="new-folder">${icon("plus", 18)}<span>${esc(t("newFolder"))}</span></button>
        </div>
      </header>`;
  }

  function renderFolderNode(folder, depth) {
    const index = libIndex();
    const fIndex = index.folderIndex;
    const children = fIndex.children.get(folder.id) || [];
    const expanded = children.length > 0 && ui.expanded.has(folder.id);
    const active = ui.scope === folder.id;
    const chevron = children.length
      ? `<button type="button" class="tree-chevron" data-action="toggle-folder" data-folder="${esc(folder.id)}" aria-label="${expanded ? esc(t("collapse")) : esc(t("expand"))} ${esc(folder.name)}" aria-expanded="${expanded}">${icon(expanded ? "chevronDown" : "chevronRight", 16)}</button>`
      : `<span class="tree-chevron is-leaf" aria-hidden="true"></span>`;
    const nested = expanded ? `<div class="tree-children">${children.map((child) => renderFolderNode(child, depth + 1)).join("")}</div>` : "";
    return `
      <div class="tree-node" data-tree-node="${esc(folder.id)}">
        <div class="folder-row ${active ? "is-active" : ""}" style="--depth:${depth}" data-drop-folder="${esc(folder.id)}">
          ${chevron}
          <button type="button" class="folder-main" data-action="select-scope" data-scope="${esc(folder.id)}">
            <span class="folder-glyph">${icon(expanded ? "folderOpen" : "folder", 20)}</span>
            <span class="folder-name">${esc(folder.name)}</span>
            <span class="folder-count">${index.counts.get(folder.id) || 0}</span>
          </button>
        </div>
        ${nested}
      </div>`;
  }

  function renderSidebarInner() {
    const index = libIndex();
    const inboxCount = index.inbox.length;
    const totalCount = channelsArray().length;
    return `
        <button type="button" class="mgr-ai-button" data-action="open-ai">
          ${icon("sparkles", 20)}<span>${esc(t("aiOrganize"))}</span><span class="mgr-ai-count">${inboxCount}</span>
        </button>
        <nav class="mgr-nav" aria-label="${esc(t("libraryAria"))}">
          <button type="button" class="mgr-nav-item ${ui.scope === "all" ? "is-active" : ""}" data-action="select-scope" data-scope="all">
            ${icon("subscriptions", 20)}<span>${esc(t("allChannels"))}</span><span class="mgr-nav-count">${totalCount}</span>
          </button>
          <button type="button" class="mgr-nav-item ${ui.scope === "inbox" ? "is-active" : ""}" data-action="select-scope" data-scope="inbox" data-drop-folder="">
            ${icon("inbox", 20)}<span>${esc(t("unclassified"))}</span><span class="mgr-nav-count ${inboxCount ? "has-items" : ""}">${inboxCount}</span>
          </button>
        </nav>
        <div class="mgr-folder-heading">
          <span>${esc(t("folders"))}</span>
          <button type="button" class="yt-icon-btn small" data-action="new-folder" title="${esc(t("newFolder"))}" aria-label="${esc(t("newFolder"))}">${icon("plus", 18)}</button>
        </div>
        <div class="folder-tree mgr-tree">${Core.topFolders(state.folders).map((folder) => renderFolderNode(folder, 0)).join("")}</div>`;
  }

  function renderSidebar() {
    return `<aside class="mgr-sidebar">${renderSidebarInner()}</aside>`;
  }

  function statusMeta(channel) {
    if (!channel.folderId) return { label: t("unclassified"), cls: "pending" };
    if (channel.locked) return { label: t("locked"), cls: "locked" };
    if (channel.source === "manual") return { label: t("sourceManual"), cls: "manual" };
    if (channel.source === "ai") return { label: "AI", cls: "ai" };
    if (channel.source === "rule") return { label: t("sourceRule"), cls: "manual" };
    return { label: t("sourceManual"), cls: "manual" };
  }

  function renderChannelRow(channel) {
    const folder = channel.folderId ? Core.folderById(state.folders, channel.folderId) : null;
    const path = folder ? folderPath(folder.id) : t("unclassified");
    const status = statusMeta(channel);
    const checked = ui.selected.has(channel.id);
    const channelUrl = `https://www.youtube.com${channel.href || channel.id}`;
    return `
      <div class="channel-row ${checked ? "is-selected" : ""}" data-row-id="${esc(channel.id)}" draggable="true">
        <label class="tn-check-cell" title="${esc(t("selectChannelTitle"))}"><input type="checkbox" class="tn-row-check" data-action="toggle-select" data-channel="${esc(channel.id)}" ${checked ? "checked" : ""} aria-label="${esc(t("selectChannelAria", { name: channel.name }))}" /></label>
        <a class="tn-channel-avatar-link" href="${esc(channelUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(t("openOnYoutube", { name: channel.name }))}">${avatarMarkup(channel)}</a>
        <div class="channel-copy">
          <a class="channel-name tn-channel-link-text" href="${esc(channelUrl)}" target="_blank" rel="noopener noreferrer" title="${esc(channel.name)}">${esc(channel.name)}</a>
          <div class="channel-handle">${esc(channel.handle || channel.href)}</div>
        </div>
        <div class="channel-folder-cell">
          <button type="button" class="folder-cell folder-cell-btn ${folder ? "" : "is-unassigned"}" data-action="move-channel" data-channel="${esc(channel.id)}" title="${esc(t("moveToFolderWithPath", { path }))}">
            ${icon(folder ? "folder" : "inbox", 16)}<span class="folder-path">${esc(path)}</span>${icon("chevronDown", 14)}
          </button>
        </div>
        <div class="channel-status-cell"><span class="status-badge is-${status.cls}">${status.label}</span></div>
        <button type="button" class="lock-button ${channel.locked ? "is-locked" : ""}" data-action="toggle-lock" data-channel="${esc(channel.id)}" title="${esc(channel.locked ? t("unlockChannel") : t("lockChannel"))}" aria-label="${esc(channel.locked ? t("unlockChannel") : t("lockChannel"))} ${esc(channel.name)}">${icon(channel.locked ? "lock" : "lockOpen", 18)}</button>
      </div>`;
  }

  function emptyListMarkup() {
    let title = t("noMatchedTitle");
    let text = t("noMatchedText");
    let cta = "";
    if (!channelsArray().length) {
      title = t("emptyLibraryTitle");
      text = t("emptyLibraryText");
      cta = `<a class="yt-filled-button tn-empty-cta" href="https://www.youtube.com/feed/channels" target="_blank" rel="noopener noreferrer">${esc(t("emptyLibraryCta"))}</a>`;
    } else if (ui.filter === "inbox" && !channelsArray().some((c) => !c.folderId)) {
      title = t("emptyInboxTitle");
      text = "";
    } else if (ui.filter === "locked" && !channelsArray().some((c) => c.locked)) {
      title = t("emptyLockedTitle");
      text = "";
    }
    return `<div class="list-empty"><span class="list-empty-icon">${icon(ui.filter === "inbox" ? "check" : "search", 24)}</span><strong>${title}</strong>${text ? `<span>${esc(text)}</span>` : ""}${cta}</div>`;
  }

  function renderBatchBar() {
    const count = ui.selected.size;
    if (!count) return "";
    return `
      <div class="tn-batch-bar" role="region" aria-label="${esc(t("batchActionsAria"))}">
        <span class="tn-batch-count">${esc(t("batchSelected", { count }))}</span>
        <div class="tn-batch-actions">
          <button type="button" class="mgr-text-btn" data-action="batch-move">${icon("folderMove", 16)}<span>${esc(t("batchMove"))}</span></button>
          <button type="button" class="mgr-text-btn" data-action="batch-ai">${icon("sparkles", 16)}<span>${esc(t("batchAi"))}</span></button>
          <button type="button" class="mgr-text-btn" data-action="batch-lock">${icon("lock", 16)}<span>${esc(t("batchLock"))}</span></button>
          <button type="button" class="mgr-text-btn" data-action="batch-unlock">${icon("lockOpen", 16)}<span>${esc(t("batchUnlock"))}</span></button>
          <button type="button" class="mgr-text-btn" data-action="clear-selection">${icon("x", 16)}<span>${esc(t("clearSelection"))}</span></button>
        </div>
      </div>`;
  }

  function renderMcpNotice() {
    if (!mcpLastPlan) return "";
    return `
      <div class="tn-mcp-banner" role="status">
        <span><strong>${esc(t("mcpAppliedBanner", { applied: mcpLastPlan.applied || 0 }))}</strong></span>
        <div class="tn-mcp-banner-actions">
          ${undoStatus.count ? `<button type="button" class="tn-banner-link" data-action="undo">${esc(t("undo"))}</button>` : ""}
          <button type="button" class="tn-banner-link" data-action="dismiss-mcp-banner">${esc(t("mcpDismiss"))}</button>
        </div>
      </div>`;
  }

  function renderChannelList(list = visibleChannels()) {
    if (!list.length) return emptyListMarkup();
    return list.map(renderChannelRow).join("");
  }

  function virtualSliceMarkup(list, start, end, rowHeight = 65) {
    return (
      `<div class="tn-vspacer" style="height:${Math.round(start * rowHeight)}px" aria-hidden="true"></div>` +
      list.slice(start, end).map(renderChannelRow).join("") +
      `<div class="tn-vspacer" style="height:${Math.round((list.length - end) * rowHeight)}px" aria-hidden="true"></div>`
    );
  }

  function renderContent() {
    const scope = ui.scope;
    const folder = Core.folderById(state.folders, scope);
    const children = folder ? Core.childFolders(state.folders, folder.id) : [];
    const title = scope === "all" ? t("allChannels") : scope === "inbox" ? t("unclassified") : folder?.name || t("allChannels");
    const visible = visibleChannels();
    const allSelected = visible.length > 0 && visible.every((c) => ui.selected.has(c.id));
    const subfolders = children.length
      ? `<div class="subfolder-strip">${children
          .map(
            (child) => `
              <button type="button" class="subfolder-chip" data-action="select-scope" data-scope="${esc(child.id)}">
                ${icon("folder", 18)}<span>${esc(child.name)}</span><span class="subfolder-count">${libIndex().counts.get(child.id) || 0}</span>
              </button>`,
          )
          .join("")}</div>`
      : "";
    const folderActions = folder
      ? `<div class="mgr-page-actions">
           <button type="button" class="mgr-text-btn" data-action="rename-folder" data-id="${esc(folder.id)}">${icon("edit", 16)}<span>${esc(t("edit"))}</span></button>
           <button type="button" class="mgr-text-btn is-danger" data-action="delete-folder" data-id="${esc(folder.id)}">${icon("trash", 16)}<span>${esc(t("delete"))}</span></button>
         </div>`
      : "";
    const useVirtual = visible.length > VIRTUAL_THRESHOLD;
    const initialVirtualEnd = Math.min(visible.length, VIRTUAL_BUCKET + 40 + VIRTUAL_OVERSCAN);
    const listHtml = useVirtual ? virtualSliceMarkup(visible, 0, initialVirtualEnd) : renderChannelList(visible);
    const vsliceAttr = useVirtual ? ` data-vslice="0:${initialVirtualEnd}"` : "";
    const html = `
      ${renderMcpNotice()}
      <div class="mgr-page-head"><div class="mgr-page-title"><h1>${esc(title)}</h1><span id="list-count" class="mgr-count">${esc(t("channelCount", { count: visible.length }))}</span></div>${folderActions}</div>
      ${subfolders}
      <div class="mgr-toolbar">
        <div class="filter-tabs" role="group" aria-label="${esc(t("filterAria"))}">
          <button type="button" class="${ui.filter === "all" ? "is-active" : ""}" data-action="set-filter" data-filter="all">${esc(t("filterAll"))}</button>
          <button type="button" class="${ui.filter === "inbox" ? "is-active" : ""}" data-action="set-filter" data-filter="inbox">${esc(t("unclassified"))}</button>
          <button type="button" class="${ui.filter === "locked" ? "is-active" : ""}" data-action="set-filter" data-filter="locked">${esc(t("locked"))}</button>
          <button type="button" class="${ui.filter === "rule" ? "is-active" : ""}" data-action="set-filter" data-filter="rule">${esc(t("sourceRule"))}</button>
          <button type="button" class="${ui.filter === "ai" ? "is-active" : ""}" data-action="set-filter" data-filter="ai">AI</button>
          <button type="button" class="${ui.filter === "manual" ? "is-active" : ""}" data-action="set-filter" data-filter="manual">${esc(t("sourceManual"))}</button>
        </div>
        <div class="mgr-toolbar-right">
          <button type="button" class="mgr-text-btn" data-action="open-rules" title="${esc(t("rulesManage"))}">${esc(t("rulesManage"))}</button>
          <button type="button" class="mgr-text-btn" data-action="reapply-rules" title="${esc(t("reapplyRules"))}">${esc(t("reapplyRules"))}</button>
          <select id="channel-sort" class="tn-sort-select" aria-label="${esc(t("sortAria"))}">
            <option value="default" ${ui.sort === "default" ? "selected" : ""}>${esc(t("sortDefault"))}</option>
            <option value="name" ${ui.sort === "name" ? "selected" : ""}>${esc(t("sortName"))}</option>
            <option value="recent" ${ui.sort === "recent" ? "selected" : ""}>${esc(t("sortRecent"))}</option>
          </select>
        </div>
      </div>
      ${renderBatchBar()}
      <section class="channel-panel" aria-label="${esc(title)}">
        <div class="channel-table-head">
          <label class="tn-check-cell" title="${esc(t("selectAllTitle"))}"><input type="checkbox" class="tn-select-all" data-action="toggle-select-all" ${allSelected ? "checked" : ""} aria-label="${esc(t("selectAllTitle"))}" /></label>
          <span></span><span>${esc(t("colChannel"))}</span><span>${esc(t("colFolder"))}</span><span>${esc(t("colSource"))}</span><span></span>
        </div>
        <div id="channel-list" class="channel-list"${vsliceAttr}>${listHtml}</div>
      </section>`;
    lastRenderedIdsKey = visible.map((c) => c.id).join("\u0001");
    lastRenderedRefs = visible.slice();
    resetVirtualTracking();
    if (useVirtual) {
      virtualView.active = true;
      virtualView.list = visible;
      virtualView.start = 0;
      virtualView.end = initialVirtualEnd;
      virtualView.rowHeight = 65;
    }
    return html;
  }

  function render() {
    const app = document.getElementById("app");
    app.innerHTML = `
      <div class="manager-shell">
        ${renderTopbar()}
        <div class="mgr-body">
          ${renderSidebar()}
          <section class="mgr-main">
            <div class="mgr-content" id="mgr-content">${renderContent()}</div>
          </section>
        </div>
      </div>`;
    bindListScroller();
    renderModal();
  }

  function renderMainContentOnly() {
    if (searchTimer) {
      clearTimeout(searchTimer);
      searchTimer = null;
    }
    const content = document.getElementById("mgr-content");
    if (content) {
      content.innerHTML = renderContent();
      content.scrollTop = 0;
      bindListScroller();
    }
  }

  function resetVirtualTracking() {
    virtualView.active = false;
    virtualView.list = [];
    virtualView.start = -1;
    virtualView.end = -1;
    virtualView.rowHeight = 0;
  }

  function computeWindowSlice(list, scrollTop, listTop, viewportHeight, rowHeight) {
    const step = Math.max(24, VIRTUAL_BUCKET);
    const total = list.length;
    const firstVisible = Math.max(0, Math.floor((scrollTop - listTop) / rowHeight));
    const visibleCount = Math.max(1, Math.ceil(viewportHeight / rowHeight));
    const bucket = Math.floor(firstVisible / step) * step;
    const start = Math.max(0, bucket - VIRTUAL_OVERSCAN);
    const end = Math.min(total, bucket + step + Math.max(visibleCount, 40) + VIRTUAL_OVERSCAN);
    return { start, end };
  }

  function bindListScroller() {
    const scroller = document.getElementById("mgr-content");
    if (!scroller || scroller.dataset.tnScrollBound === "1") return;
    scroller.dataset.tnScrollBound = "1";
    scroller.addEventListener(
      "scroll",
      () => {
        if (!virtualView.active || virtualView.raf) return;
        virtualView.raf = requestAnimationFrame(() => {
          virtualView.raf = 0;
          updateVirtualWindow();
        });
      },
      { passive: true },
    );
  }

  function updateVirtualWindow(contentDirty = false) {
    if (!virtualView.active) return;
    const scroller = document.getElementById("mgr-content");
    const container = document.getElementById("channel-list");
    if (!scroller || !container) return;
    const list = virtualView.list;
    const rh = virtualView.rowHeight || 65;
    const listTop = container.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    const slice = computeWindowSlice(list, scroller.scrollTop, listTop, scroller.clientHeight || 600, rh);
    const sameSlice =
      slice.start === virtualView.start && slice.end === virtualView.end && container.dataset.vslice === `${slice.start}:${slice.end}`;
    if (sameSlice && !contentDirty) return;
    if (sameSlice && contentDirty) {
      // Update only rows whose channel objects changed, leaving DOM nodes and scroll intact.
      const children = container.children;
      let dirty = false;
      for (let i = slice.start; i < slice.end; i++) {
        const child = children[1 + (i - slice.start)];
        if (child && child.dataset?.rowId === list[i].id && lastRenderedRefs[i] !== list[i]) {
          child.outerHTML = renderChannelRow(list[i]);
          dirty = true;
        }
      }
      if (dirty) lastRenderedRefs = list.slice();
      return;
    }
    const sliceHtml = virtualSliceMarkup(list, slice.start, slice.end, rh);
    container.innerHTML = sliceHtml;
    container.dataset.vslice = `${slice.start}:${slice.end}`;
    virtualView.start = slice.start;
    virtualView.end = slice.end;
    lastRenderedIdsKey = list.map((c) => c.id).join("\u0001");
    lastRenderedRefs = list.slice();
  }

  function updateChannelListDom({ force = false } = {}) {
    const container = document.getElementById("channel-list");
    const countEl = document.getElementById("list-count");
    if (!container) {
      renderMainContentOnly();
      return;
    }
    const list = visibleChannels();
    if (countEl) countEl.textContent = t("channelCount", { count: list.length });
    document.querySelectorAll(".filter-tabs button").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.filter === ui.filter);
    });
    const idsKey = list.map((c) => c.id).join("\u0001");
    if (list.length > VIRTUAL_THRESHOLD) {
      const scroller = document.getElementById("mgr-content");
      const changedStructure = idsKey !== lastRenderedIdsKey || !virtualView.active;
      if (changedStructure || force) {
        container.innerHTML = "";
        container.dataset.vslice = "";
        resetVirtualTracking();
        virtualView.active = true;
        virtualView.list = list;
        virtualView.rowHeight = 65;
        lastRenderedIdsKey = idsKey;
        lastRenderedRefs = list.slice();
        updateVirtualWindow();
      } else {
        virtualView.list = list;
        const dirty = list.some((c, i) => c !== lastRenderedRefs[i]);
        updateVirtualWindow(dirty);
      }
      return;
    }
    resetVirtualTracking();
    if (force || idsKey !== lastRenderedIdsKey) {
      container.innerHTML = renderChannelList(list);
    } else {
      const children = container.children;
      for (let i = 0; i < list.length && i < children.length; i++) {
        if (list[i] !== lastRenderedRefs[i] || children[i]?.dataset?.rowId !== list[i].id) {
          children[i].outerHTML = renderChannelRow(list[i]);
        }
      }
    }
    lastRenderedIdsKey = idsKey;
    lastRenderedRefs = list.slice();
  }

  function updateSidebar() {
    const aside = document.querySelector(".mgr-sidebar");
    if (!aside) return;
    const scrollTop = aside.scrollTop;
    aside.innerHTML = renderSidebarInner();
    aside.scrollTop = scrollTop;
  }

  function refreshLibraryView({ fullContent = false, immediate = false } = {}) {
    if (fullContent || !document.querySelector(".mgr-sidebar") || !document.getElementById("mgr-content")) {
      render();
      return;
    }
    updateSidebar();
    updateChannelListDom();
  }

  let flushScheduled = false;
  let pendingFullContent = false;
  function scheduleLibraryRefresh(fullContent = false) {
    pendingFullContent = pendingFullContent || fullContent;
    if (flushScheduled) return;
    flushScheduled = true;
    const flush = () => {
      flushScheduled = false;
      const needFull = pendingFullContent;
      pendingFullContent = false;
      refreshLibraryView({ fullContent: needFull });
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(flush);
    else setTimeout(flush, 0);
  }

  /* ------------------------------------------------------------------ */
  /* Modal rendering                                                      */
  /* ------------------------------------------------------------------ */

  function modalShell(title, body, footer = "") {
    return `
      <div class="drawer-backdrop is-open" data-modal-backdrop>
        <div class="tn-manager-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <header class="tn-modal-head">
            <h2>${esc(title)}</h2>
            <button type="button" class="drawer-close" data-action="close-modal" aria-label="${esc(t("close"))}">${icon("x", 20)}</button>
          </header>
          <div class="tn-modal-body">${body}</div>
          ${footer ? `<footer class="tn-modal-foot">${footer}</footer>` : ""}
        </div>
      </div>`;
  }

  function renderPlanSummary(plan, actionsHtml) {
    const summary = Core.summarizePlan(state, plan);
    if (!summary.ok) {
      return modalShell(
        t("planPreview"),
        `<div class="tn-modal-error">${esc(summary.error)}</div>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`,
      );
    }
    const newFolders = summary.newFolders.length
      ? `<div class="tn-plan-section"><h3>${esc(t("planNewFolders"))}</h3>${summary.newFolders.map((f) => `<div class="tn-plan-row">${icon("folder", 16)}<span>${esc(f.name)}</span><small>${esc(f.parent)}</small></div>`).join("")}</div>`
      : "";
    const grouped = new Map();
    for (const a of summary.assignments) {
      if (!grouped.has(a.target)) grouped.set(a.target, []);
      grouped.get(a.target).push(a);
    }
    const assignments = grouped.size
      ? `<div class="tn-plan-section"><h3>${esc(t("planAssignments"))}</h3>${[...grouped.entries()]
          .map(
            ([target, items]) => `
              <div class="tn-plan-group">
                <div class="tn-plan-group-head">${icon("folder", 14)}<span>${esc(target)}</span><small>${items.length}</small></div>
                ${items
                  .map(
                    (a) => `<label class="tn-plan-row tn-plan-check-row"><input type="checkbox" class="tn-plan-item-check" data-plan-channel="${esc(a.channelId)}" checked /><span class="tn-plan-channel">${esc(a.channelName)}</span></label>`,
                  )
                  .join("")}
              </div>`,
          )
          .join("")}</div>`
      : "";
    const lockedNote = summary.skippedLocked ? `<div class="tn-plan-note">${esc(t("planLockedNote", { count: summary.skippedLocked }))}</div>` : "";
    return modalShell(t("planPreview"), `${newFolders}${assignments}${lockedNote}`, `${actionsHtml}`);
  }

  function renderModal() {
    const root = document.getElementById("modal-root");
    if (!ui.modal) {
      root.innerHTML = "";
      return;
    }
    const m = ui.modal;
    let html = "";
    if (m.type === "new-folder") {
      const options = flattenFolders()
        .map(({ folder, depth }) => `<option value="${esc(folder.id)}" ${m.parentId === folder.id ? "selected" : ""}>${"　".repeat(depth)}${esc(folder.name)}</option>`)
        .join("");
      html = modalShell(
        esc(t("newFolder")),
        `<label class="tn-field"><span>${esc(t("nameLabel"))}</span><input id="folder-name-input" type="text" maxlength="40" value="${esc(m.name || "")}" placeholder="${esc(t("folderNamePlaceholder"))}" autocomplete="off" /></label>
         <label class="tn-field"><span>${esc(t("parentFolder"))}</span><select id="folder-parent-select"><option value="">${esc(t("topLevel"))}</option>${options}</select></label>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="yt-filled-button" data-action="submit-folder" data-mode="new">${esc(t("create"))}</button>`,
      );
    } else if (m.type === "rename-folder") {
      const folder = Core.folderById(state.folders, m.id);
      const excluded = Core.descendantFolderIds(state.folders, m.id);
      const options = flattenFolders()
        .filter(({ folder: f }) => !excluded.has(f.id))
        .map(({ folder: f, depth }) => `<option value="${esc(f.id)}" ${(m.parentId ?? folder?.parentId ?? "") === f.id ? "selected" : ""}>${"　".repeat(depth)}${esc(f.name)}</option>`)
        .join("");
      html = modalShell(
        esc(t("editFolderTitle")),
        `<label class="tn-field"><span>${esc(t("nameLabel"))}</span><input id="folder-name-input" type="text" maxlength="40" value="${esc(m.name ?? folder?.name ?? "")}" autocomplete="off" /></label>
         <label class="tn-field"><span>${esc(t("parentFolder"))}</span><select id="folder-parent-select"><option value="" ${!(m.parentId ?? folder?.parentId) ? "selected" : ""}>${esc(t("topLevel"))}</option>${options}</select></label>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="yt-filled-button" data-action="submit-folder" data-mode="rename" data-id="${esc(m.id)}">${esc(t("save"))}</button>`,
      );
    } else if (m.type === "rules") {
      const folderOptions = flattenFolders()
        .map(({ folder, depth }) => `<option value="${esc(folder.id)}">${"　".repeat(depth)}${esc(folder.name)}</option>`)
        .join("");
      const ruleRows = customRules.length
        ? customRules
            .map(
              (r) => `<div class="tn-plan-row"><strong>${esc(r.keyword)}</strong>${icon("chevronRight", 14)}<span>${esc(folderPath(r.folderId))}</span><button type="button" class="mgr-text-btn is-danger" data-action="delete-rule" data-id="${esc(r.id)}">${icon("trash", 14)}</button></div>`,
            )
            .join("")
        : `<p class="tn-plan-note">${esc(t("rulesEmpty"))}</p>`;
      html = modalShell(
        t("rulesManage"),
        `<div class="tn-rule-add">
           <input id="rule-keyword-input" type="text" placeholder="${esc(t("ruleKeywordPlaceholder"))}" maxlength="80" />
           <select id="rule-folder-select">${folderOptions}</select>
           <button type="button" class="yt-filled-button" data-action="add-rule">${esc(t("add"))}</button>
         </div>
         <div class="tn-plan-section">${ruleRows}</div>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`,
      );
    } else if (m.type === "batch-move") {
      const count = ui.selected.size;
      const rows = flattenFolders()
        .map(
          ({ folder, depth }) => `
            <button type="button" class="tn-pick-row" data-action="pick-batch-folder" data-folder="${esc(folder.id)}" style="--depth:${depth}">
              ${icon("folder", 18)}<span class="tn-pick-name">${esc(folder.name)}</span><span class="tn-pick-count">${Core.folderCount(state, folder.id)}</span>
            </button>`,
        )
        .join("");
      html = modalShell(
        esc(t("batchMoveTitle", { count })),
        `<div class="tn-pick-list">
           <button type="button" class="tn-pick-row" data-action="pick-batch-folder" data-folder="">${icon("inbox", 18)}<span class="tn-pick-name">${esc(t("unclassified"))}</span></button>
           ${rows}
         </div>`,
      );
    } else if (m.type === "delete-folder") {
      const folder = Core.folderById(state.folders, m.id);
      const fallback = folder?.parentId ? folderPath(folder.parentId) : t("unclassified");
      html = modalShell(
        esc(t("deleteFolderTitle")),
        `<p class="tn-confirm-text">${t("deleteFolderConfirm", { name: esc(folder?.name || ""), fallback: esc(fallback) })}</p>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="yt-danger-button" data-action="confirm-delete-folder" data-id="${esc(m.id)}">${esc(t("delete"))}</button>`,
      );
    } else if (m.type === "move-channel") {
      const channel = state.channels[m.channelId];
      const rows = flattenFolders()
        .map(
          ({ folder, depth }) => `
            <button type="button" class="tn-pick-row ${channel?.folderId === folder.id ? "is-current" : ""}" data-action="pick-folder" data-channel="${esc(m.channelId)}" data-folder="${esc(folder.id)}" style="--depth:${depth}">
              ${icon("folder", 18)}<span class="tn-pick-name">${esc(folder.name)}</span><span class="tn-pick-count">${Core.folderCount(state, folder.id)}</span>
            </button>`,
        )
        .join("");
      html = modalShell(
        esc(t("moveToFolder")),
        `<div class="tn-pick-channel">${channel ? `${avatarMarkup(channel, "tn-pick-avatar")}<span>${esc(channel.name)}</span>` : ""}</div>
         <div class="tn-pick-list">
           <button type="button" class="tn-pick-row ${channel && !channel.folderId ? "is-current" : ""}" data-action="pick-folder" data-channel="${esc(m.channelId)}" data-folder="">${icon("inbox", 18)}<span class="tn-pick-name">${esc(t("unclassified"))}</span></button>
           ${rows}
         </div>`,
      );
    } else if (m.type === "export") {
      html = modalShell(
        esc(t("exportTitle")),
        `<div class="tn-export-options">
           <button type="button" class="tn-export-option" data-action="export-backup">
             <span class="tn-export-icon">${icon("download", 22)}</span>
             <span><strong>${esc(t("backupJsonTitle"))}</strong><small>${esc(t("backupJsonDesc"))}</small></span>
           </button>
           <button type="button" class="tn-export-option" data-action="export-task">
             <span class="tn-export-icon">${icon("downloadTask", 22)}</span>
             <span><strong>${esc(t("aiTaskTitle"))}</strong><small>${esc(t("aiTaskDesc"))}</small></span>
           </button>
         </div>`,
        `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button>`,
      );
    } else if (m.type === "import-plan") {
      html = renderPlanSummary(m.plan, `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="yt-filled-button" data-action="apply-plan">${esc(t("apply"))}</button>`);
    } else if (m.type === "import-library") {
      const validated = Core.validateLibrary(m.data);
      if (!validated.ok) {
        html = modalShell(t("importBackupTitle"), `<div class="tn-modal-error">${esc(validated.error)}</div>`, `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`);
      } else {
        const backupState = validated.state;
        const folderCount = backupState.folders.length;
        const channelCount = Object.keys(backupState.channels).length;
        html = modalShell(
          esc(t("importBackupTitle")),
          `<p class="tn-confirm-text">${esc(t("importSummary", { folders: folderCount, channels: channelCount }))}</p>
           <p class="tn-plan-note">${esc(t("importNote"))}</p>`,
          `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="ghost-button" data-action="apply-import" data-mode="merge">${esc(t("mergeImport"))}</button><button type="button" class="yt-danger-button" data-action="apply-import" data-mode="replace">${esc(t("replaceAllImport"))}</button>`,
        );
      }
    } else if (m.type === "ai") {
      if (m.plan) {
        html = renderPlanSummary(m.plan, `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button><button type="button" class="yt-filled-button" data-action="apply-plan">${esc(t("apply"))}</button>`);
      } else if (m.loading) {
        html = modalShell(
          esc(t("aiOrganize")),
          `<div class="tn-ai-loading"><span class="tn-ai-orb">${icon("sparkles", 22)}</span><span>${esc(t("aiAnalyzing"))}</span></div>`,
        );
      } else {
        const settings = m.settings;
        const mcpSettings = m.mcpSettings;
        const mode = m.mode === "mcp" ? "mcp" : "api";
        const inboxCount = channelsArray().filter((c) => !c.folderId && !c.locked).length;
        const tabs = `<div class="tn-ai-modes" role="tablist" aria-label="${esc(t("aiModesAria"))}">
          <button type="button" class="tn-ai-mode ${mode === "api" ? "is-active" : ""}" data-action="ai-mode" data-mode="api" role="tab" aria-selected="${mode === "api"}">${icon("key", 18)}<span><strong>${esc(t("aiModeApiTitle"))}</strong><small>${esc(t("aiModeApiDesc"))}</small></span></button>
          <button type="button" class="tn-ai-mode ${mode === "mcp" ? "is-active" : ""}" data-action="ai-mode" data-mode="mcp" role="tab" aria-selected="${mode === "mcp"}">${icon("mcp", 18)}<span><strong>${esc(t("aiModeMcpTitle"))}</strong><small>${esc(t("aiModeMcpDesc"))}</small></span></button>
        </div>`;
        const notice = m.notice ? `<div class="tn-modal-notice">${esc(m.notice)}</div>` : "";
        const error = m.error ? `<div class="tn-modal-error">${esc(m.error)}</div>` : "";
        if (mode === "mcp") {
          let body = "";
          if (!mcpSettings) {
            body = `<div class="tn-ai-loading"><span class="tn-ai-orb">${icon("mcp", 20)}</span><span>${esc(t("mcpLoadingSettings"))}</span></div>`;
          } else {
            const status = mcpSettings.connected
              ? `<div class="tn-modal-notice">${esc(t("mcpConnectedNotice"))}</div>`
              : `<div class="tn-mcp-status">${icon("info", 16)}<span>${esc(t("mcpDisconnectedNotice"))}</span></div>`;
            body = `${status}
              <label class="tn-check-row"><input id="mcp-enabled" type="checkbox" ${mcpSettings.enabled ? "checked" : ""}/><span>${esc(t("enableMcpBridge"))}</span></label>
        <label class="tn-field"><span>${esc(t("bridgeAddress"))}</span><input id="mcp-url" type="text" value="${esc(mcpSettings.url)}" placeholder="http://127.0.0.1:3737" spellcheck="false" /></label>
              <details class="tn-mcp-advanced" ${mcpSettings.entry ? "open" : ""}>
                <summary>${esc(t("mcpAdvancedToggle"))}</summary>
                <label class="tn-field"><span>${esc(t("mcpServerPath"))}</span><input id="mcp-entry" type="text" value="${esc(mcpSettings.entry || "")}" placeholder="${t("defaultMcpEntry")}" spellcheck="false" /></label>
                <p class="tn-plan-note">${esc(t("mcpManualPathHint"))}</p>
              </details>
              <div class="tn-ai-actions">
                <button type="button" class="ghost-button" data-action="refresh-mcp">${esc(t("refreshStatus"))}</button>
                <button type="button" class="yt-filled-button" data-action="save-mcp">${esc(t("saveAndConnect"))}</button>
              </div>
              <div class="tn-mcp-guide">
                <strong>${esc(t("mcpGuideTitle"))}</strong>
                <p>${esc(t("mcpGuideP1"))}</p>
                <p>${esc(t("mcpGuideP2"))}</p>
              </div>`;
            body += `<div class="tn-mcp-config">
                <div class="tn-mcp-config-head"><strong>${esc(t("mcpConfigTitle"))}</strong><button type="button" class="tn-copy-btn" data-action="copy-mcp-config">${esc(t("copyConfig"))}</button></div>
                <p class="tn-plan-note">${esc(t("mcpAutoHint"))}</p>
                <pre><code id="mcp-config-code">${esc(mcpConfigText())}</code></pre>
                <p class="tn-plan-note">${t("mcpConfigHint")}</p>
              </div>`;
          }
          html = modalShell(
            esc(t("aiOrganize")),
            `${tabs}${notice}${error}${body}`,
            `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`,
          );
        } else if (!settings) {
          html = modalShell(
            esc(t("aiOrganize")),
            `${tabs}<div class="tn-ai-loading"><span class="tn-ai-orb">${icon("sparkles", 22)}</span><span>${esc(t("loadingSettings"))}</span></div>`,
            `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`,
          );
        } else if (!settings.hasKey || m.showSettings) {
          const draft = m.draft || {};
          const draftBaseUrl = draft.baseUrl !== undefined ? draft.baseUrl : settings?.baseUrl || "https://api.openai.com/v1";
          const draftModel = draft.model !== undefined ? draft.model : settings?.model || "gpt-4o-mini";
          const draftKey = draft.apiKey !== undefined ? draft.apiKey : "";
          html = modalShell(
            esc(t("aiOrganize")),
            `${tabs}${notice}${error}
             <div class="tn-ai-summary">${icon("sparkles", 22)}<div><strong>${esc(t("aiModeApiTitle"))}</strong><span>${esc(t("apiSummaryDesc"))}</span></div></div>
             <label class="tn-field"><span>${esc(t("endpointLabel"))}</span><input id="ai-base-url" type="url" value="${esc(draftBaseUrl)}" placeholder="https://api.openai.com/v1" spellcheck="false" /></label>
             <label class="tn-field"><span>${esc(t("modelLabel"))}</span><input id="ai-model" type="text" value="${esc(draftModel)}" placeholder="${esc(t("modelPlaceholder"))}" spellcheck="false" /></label>
             <label class="tn-field"><span>${esc(t("apiKeyLabel"))}</span><input id="ai-key" type="password" value="${esc(draftKey)}" placeholder="${esc(settings?.hasKey ? t("apiKeySavedPlaceholder") : "sk-...")}" autocomplete="off" spellcheck="false" /></label>
             <div class="tn-ai-actions">
               ${settings.hasKey ? `<button type="button" class="ghost-button is-danger" data-action="clear-ai-key">${esc(t("clearKey"))}</button>` : ""}
               <button type="button" class="ghost-button" data-action="test-ai">${esc(t("testConnection"))}</button>
               <button type="button" class="yt-filled-button" data-action="save-ai">${esc(t("save"))}</button>
             </div>
             ${settings.hasKey && m.showSettings ? `<button type="button" class="tn-link-button" data-action="toggle-ai-settings">${esc(t("backToApi"))}</button>` : ""}`,
            settings.hasKey ? `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>` : `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("cancel"))}</button>`,
          );
        } else {
          html = modalShell(
            esc(t("aiOrganize")),
            `${tabs}${notice}${error}
             <div class="tn-ai-summary">${icon("sparkles", 22)}<div><strong>${esc(m.channelIds?.length ? t("selectedChannels", { count: m.channelIds.length }) : t("unclassifiedChannels", { count: inboxCount }))}</strong><span>${esc(settings.model)} · ${esc(settings.baseUrl)}</span></div></div>
             <label class="tn-field"><span>${esc(t("aiPreferenceLabel"))}</span><input id="ai-preference" type="text" maxlength="300" placeholder="${esc(t("aiPreferencePlaceholder"))}" value="${esc(m.preference || "")}" /></label>
             <div class="tn-ai-actions">
               <button type="button" class="ghost-button" data-action="toggle-ai-settings">${esc(t("settings"))}</button>
               <button type="button" class="yt-filled-button" data-action="run-ai" ${m.channelIds?.length || inboxCount ? "" : "disabled"}>${esc(t("startAnalysis"))}</button>
             </div>
             <button type="button" class="tn-link-button" data-action="export-task-from-ai">${esc(t("exportTaskFromAi"))}</button>`,
            `<button type="button" class="ghost-button" data-action="close-modal">${esc(t("close"))}</button>`,
          );
        }
      }
    }
    root.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* Toast / download                                                     */
  /* ------------------------------------------------------------------ */

  function showToast(message, undo = false) {
    const root = document.getElementById("toast-root");
    clearTimeout(toastTimer);
    root.innerHTML = `<div class="toast"><span class="toast-message">${esc(message)}</span>${undo ? `<button type="button" class="toast-undo" data-action="undo">${esc(t("undo"))}</button>` : ""}</div>`;
    toastTimer = setTimeout(() => {
      root.innerHTML = "";
    }, undo ? 8000 : 3000);
  }

  function download(filename, text) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  /* ------------------------------------------------------------------ */
  /* AI helpers                                                           */
  /* ------------------------------------------------------------------ */

  function originPattern(baseUrl) {
    try {
      const url = new URL(baseUrl);
      if (url.protocol === "https:") return `https://${url.hostname}/*`;
      if (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) return `http://${url.hostname}/*`;
    } catch {}
    return "";
  }

  async function openAiModal(preferredMode = null) {
    ui.modal = { type: "ai", plan: null, settings: null, mcpSettings: null, loading: false, error: null, notice: null, showSettings: false, mode: preferredMode === "mcp" ? "mcp" : "api" };
    renderModal();
    const [res, mcpRes] = await Promise.all([send({ type: "getAiSettings" }), send({ type: "getMcpSettings" })]);
    if (!ui.modal || ui.modal.type !== "ai") return;
    if (res.ok) ui.modal.settings = res.settings;
    else ui.modal.error = res.error || t("loadSettingsFailed");
    if (mcpRes.ok) {
      ui.modal.mcpSettings = mcpRes.settings;
      mcpEntry = mcpRes.settings.entry || "";
    }
    if (!preferredMode) {
      ui.modal.mode = ui.modal.settings?.hasKey ? "api" : ui.modal.mcpSettings?.connected || ui.modal.mcpSettings?.enabled ? "mcp" : "api";
    }
    ui.modal.showSettings = !ui.modal.settings?.hasKey;
    renderModal();
  }

  async function refreshAiMcpSettings(showSaved = false) {
    const modal = ui.modal;
    if (!modal || modal.type !== "ai") return;
    const res = await send({ type: "getMcpSettings" });
    if (ui.modal !== modal) return;
    if (res.ok) {
      modal.mcpSettings = res.settings;
      mcpEntry = res.settings.entry || "";
      if (showSaved) {
        modal.error = null;
        modal.notice = t("mcpSettingsSaved");
      }
    } else {
      modal.error = res.error || t("mcpSettingsReadFailed");
      modal.notice = null;
    }
    renderModal();
  }

  async function saveAiSettingsFromModal() {
    const m = ui.modal;
    if (!m || m.type !== "ai") return;
    const baseUrl = document.getElementById("ai-base-url")?.value.trim() || "";
    const model = document.getElementById("ai-model")?.value.trim() || "";
    const apiKey = document.getElementById("ai-key")?.value.trim() || "";
    m.draft = { baseUrl, model, apiKey };
    const pattern = originPattern(baseUrl);
    if (!pattern) {
      m.error = t("invalidEndpoint");
      m.notice = null;
      renderModal();
      return;
    }
    try {
      let alreadyGranted = false;
      try {
        alreadyGranted = await chrome.permissions.contains({ origins: [pattern] });
      } catch {}
      if (!alreadyGranted) {
        const granted = await chrome.permissions.request({ origins: [pattern] });
        if (!granted) {
          m.error = t("permissionEndpointRequired");
          m.notice = null;
          renderModal();
          return;
        }
      }
    } catch (err) {
      m.error = err?.message || t("permissionEndpointFailed");
      m.notice = null;
      renderModal();
      return;
    }
    const res = await send({ type: "saveAiSettings", baseUrl, model, apiKey });
    if (!res.ok) {
      m.error = res.error || t("saveFailed");
      m.notice = null;
      renderModal();
      return;
    }
    m.settings = res.settings;
    m.draft = null;
    if (!res.settings.hasKey) {
      m.showSettings = true;
      m.error = t("apiKeyRequired");
      m.notice = null;
      renderModal();
      return;
    }
    m.showSettings = false;
    m.error = null;
    m.notice = t("aiSettingsSaved");
    renderModal();
    showToast(t("aiSettingsSaved"));
  }

  async function runAi() {
    if (!ui.modal || ui.modal.type !== "ai") return;
    const prefEl = document.getElementById("ai-preference");
    const preference = prefEl ? prefEl.value.trim() : ui.modal.preference || "";
    ui.modal.preference = preference;
    const channelIds = Array.isArray(ui.modal.channelIds) && ui.modal.channelIds.length ? ui.modal.channelIds : undefined;
    ui.modal.loading = true;
    ui.modal.error = null;
    ui.modal.notice = null;
    renderModal();
    const res = await send({ type: "aiSuggest", channelIds, preference });
    if (!ui.modal || ui.modal.type !== "ai") return;
    ui.modal.loading = false;
    if (res.ok) {
      ui.modal.plan = res.plan;
    } else {
      ui.modal.error = res.error || t("aiAnalysisFailed");
    }
    renderModal();
  }

  /* ------------------------------------------------------------------ */
  /* Event handling                                                       */
  /* ------------------------------------------------------------------ */

  document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.hasAttribute("data-modal-backdrop")) {
      ui.modal = null;
      renderModal();
      return;
    }
    const actionEl = target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;

    if (action === "dismiss-support") {
      supportHidden = true;
      try {
        localStorage.setItem(SUPPORT_HIDDEN_KEY, "1");
      } catch {}
      const wrap = actionEl.closest(".mgr-support-wrap");
      if (wrap) wrap.remove();
      return;
    }
    if (action === "close-modal") {
      ui.modal = null;
      renderModal();
      return;
    }
    if (action === "toggle-theme") {
      applyTheme(currentTheme() === "dark" ? "light" : "dark");
      const themeBtn = document.querySelector('[data-action="toggle-theme"]');
      if (themeBtn) themeBtn.innerHTML = icon(currentTheme() === "dark" ? "sun" : "moon", 18);
      return;
    }
    if (action === "import") {
      document.getElementById("import-file").click();
      return;
    }
    if (action === "export") {
      ui.modal = { type: "export" };
      renderModal();
      return;
    }
    if (action === "new-folder") {
      ui.modal = { type: "new-folder", name: "", parentId: Core.folderById(state.folders, ui.scope) ? ui.scope : "" };
      renderModal();
      setTimeout(() => document.getElementById("folder-name-input")?.focus(), 30);
      return;
    }
    if (action === "rename-folder") {
      const id = actionEl.dataset.id;
      const folder = Core.folderById(state.folders, id);
      if (!folder) return;
      ui.modal = { type: "rename-folder", id, name: folder.name, parentId: folder.parentId || "" };
      renderModal();
      setTimeout(() => document.getElementById("folder-name-input")?.select(), 30);
      return;
    }
    if (action === "toggle-select") {
      const channelId = actionEl.dataset.channel;
      if (!channelId) return;
      const list = visibleChannels();
      if (event.shiftKey && ui.lastSelectedId && ui.lastSelectedId !== channelId) {
        const a = list.findIndex((c) => c.id === ui.lastSelectedId);
        const b = list.findIndex((c) => c.id === channelId);
        if (a !== -1 && b !== -1) {
          const [start, end] = a < b ? [a, b] : [b, a];
          const shouldSelect = actionEl.checked;
          for (let i = start; i <= end; i++) {
            if (shouldSelect) ui.selected.add(list[i].id);
            else ui.selected.delete(list[i].id);
          }
        }
      } else if (actionEl.checked) {
        ui.selected.add(channelId);
      } else {
        ui.selected.delete(channelId);
      }
      ui.lastSelectedId = channelId;
      renderMainContentOnly();
      return;
    }
    if (action === "toggle-select-all") {
      const list = visibleChannels();
      if (actionEl.checked) for (const c of list) ui.selected.add(c.id);
      else for (const c of list) ui.selected.delete(c.id);
      renderMainContentOnly();
      return;
    }
    if (action === "clear-selection") {
      ui.selected.clear();
      ui.lastSelectedId = null;
      renderMainContentOnly();
      return;
    }
    if (action === "open-rules") {
      const res = await send({ type: "getCustomRules" });
      if (res.ok) customRules = res.rules || [];
      ui.modal = { type: "rules" };
      renderModal();
      return;
    }
    if (action === "add-rule") {
      const keyword = document.getElementById("rule-keyword-input")?.value.trim() || "";
      const folderId = document.getElementById("rule-folder-select")?.value || "";
      if (!keyword || !folderId) return showToast(t("ruleInputRequired"));
      const next = [...customRules, { id: `r_${Date.now().toString(36)}`, keyword, folderId }];
      const res = await send({ type: "saveCustomRules", rules: next });
      if (!res.ok) return showToast(res.error || t("ruleSaveFailed"));
      customRules = res.rules;
      renderModal();
      showToast(t("ruleAdded"));
      return;
    }
    if (action === "delete-rule") {
      const id = actionEl.dataset.id;
      const next = customRules.filter((r) => r.id !== id);
      const res = await send({ type: "saveCustomRules", rules: next });
      if (!res.ok) return showToast(res.error || t("ruleDeleteFailed"));
      customRules = res.rules;
      renderModal();
      return;
    }
    if (action === "batch-ai") {
      if (!ui.selected.size) return;
      const ids = [...ui.selected];
      await openAiModal("api");
      if (ui.modal && ui.modal.type === "ai") {
        ui.modal.channelIds = ids;
        renderModal();
      }
      return;
    }
    if (action === "batch-move") {
      if (!ui.selected.size) return;
      ui.modal = { type: "batch-move" };
      renderModal();
      return;
    }
    if (action === "pick-batch-folder") {
      const folderId = actionEl.dataset.folder || null;
      const ids = [...ui.selected];
      const res = await send({ type: "batchMoveChannels", channelIds: ids, folderId });
      if (!res.ok) return showToast(res.error || t("batchMoveFailed"));
      state = res.state;
      ui.selected.clear();
      ui.lastSelectedId = null;
      ui.modal = null;
      renderModal();
      await syncUndoStatus();
      render();
      showToast(t("movedChannelsToast", { count: res.moved || 0 }), Boolean(res.moved));
      return;
    }
    if (action === "batch-lock" || action === "batch-unlock") {
      const locked = action === "batch-lock";
      const ids = [...ui.selected];
      const res = await send({ type: "batchSetLock", channelIds: ids, locked });
      if (!res.ok) return showToast(res.error || t("operationFailed"));
      state = res.state;
      ui.selected.clear();
      ui.lastSelectedId = null;
      await syncUndoStatus();
      render();
      showToast(locked ? t("lockedChannelsToast", { count: res.changed || 0 }) : t("unlockedChannelsToast", { count: res.changed || 0 }), Boolean(res.changed));
      return;
    }
    if (action === "reapply-rules") {
      const res = await send({ type: "reapplyRules" });
      if (!res.ok) return showToast(res.error || t("ruleApplyFailed"));
      state = res.state;
      await syncUndoStatus();
      render();
      showToast(res.matched ? t("ruleMatchedToast", { count: res.matched }) : t("ruleNoMatch"), Boolean(res.matched));
      return;
    }
    if (action === "dismiss-mcp-banner") {
      mcpLastPlan = null;
      await send({ type: "clearMcpLastPlan" });
      renderMainContentOnly();
      return;
    }
    if (action === "delete-folder") {
      ui.modal = { type: "delete-folder", id: actionEl.dataset.id };
      renderModal();
      return;
    }
    if (action === "open-ai") {
      openAiModal();
      return;
    }
    if (action === "open-mcp") {
      await openAiModal("mcp");
      return;
    }
    if (action === "ai-mode") {
      if (!ui.modal || ui.modal.type !== "ai") return;
      ui.modal.mode = actionEl.dataset.mode === "mcp" ? "mcp" : "api";
      ui.modal.error = null;
      ui.modal.notice = null;
      renderModal();
      return;
    }
    if (action === "refresh-mcp") {
      await refreshAiMcpSettings();
      return;
    }
    if (action === "copy-mcp-config") {
      const ok = await copyText(mcpConfigText());
      showToast(ok ? t("mcpConfigCopied") : t("mcpConfigCopyFailed"));
      return;
    }
    if (action === "save-mcp") {
      if (!ui.modal || ui.modal.type !== "ai" || ui.modal.mode !== "mcp") return;
      const enabled = Boolean(document.getElementById("mcp-enabled")?.checked);
      const url = document.getElementById("mcp-url")?.value.trim() || "http://127.0.0.1:3737";
      const entry = document.getElementById("mcp-entry")?.value.trim() || "";
      if (enabled) {
        const pattern = originPattern(url);
        if (!pattern) {
          ui.modal.error = t("mcpUrlInvalid");
          ui.modal.notice = null;
          renderModal();
          return;
        }
        try {
          let alreadyGranted = false;
          try {
            alreadyGranted = await chrome.permissions.contains({ origins: [pattern] });
          } catch {}
          if (!alreadyGranted) {
            const granted = await chrome.permissions.request({ origins: [pattern] });
            if (!granted) {
              ui.modal.error = t("mcpPermissionRequired");
              ui.modal.notice = null;
              renderModal();
              return;
            }
          }
        } catch (err) {
          ui.modal.error = err?.message || t("mcpPermissionFailed");
          ui.modal.notice = null;
          renderModal();
          return;
        }
      }
      const res = await send({ type: "saveMcpSettings", enabled, url, entry });
      if (!ui.modal || ui.modal.type !== "ai" || ui.modal.mode !== "mcp") return;
      if (!res.ok) {
        ui.modal.error = res.error || t("saveFailed");
        ui.modal.notice = null;
        renderModal();
        return;
      }
      ui.modal.mcpSettings = res.settings;
      mcpEntry = res.settings.entry || "";
      ui.modal.error = null;
      ui.modal.notice = t("mcpSettingsSaved");
      renderModal();
      showToast(t("mcpSettingsSaved"));
      setTimeout(async () => {
        if (!ui.modal || ui.modal.type !== "ai" || ui.modal.mode !== "mcp") return;
        const latest = await send({ type: "getMcpSettings" });
        if (latest.ok && ui.modal && ui.modal.type === "ai" && ui.modal.mode === "mcp") {
          ui.modal.mcpSettings = latest.settings;
          mcpEntry = latest.settings.entry || "";
          renderModal();
        }
      }, 1800);
      return;
    }
    if (action === "select-scope") {
      const hadModal = Boolean(ui.modal);
      ui.scope = actionEl.dataset.scope || "all";
      ui.modal = null;
      if (ui.scope !== "all" && ui.scope !== "inbox") {
        let parent = Core.folderById(state.folders, ui.scope)?.parentId;
        while (parent) {
          ui.expanded.add(parent);
          parent = Core.folderById(state.folders, parent)?.parentId;
        }
      }
      if (hadModal) renderModal();
      updateSidebar();
      renderMainContentOnly();
      return;
    }
    if (action === "toggle-folder") {
      const id = actionEl.dataset.folder;
      if (ui.expanded.has(id)) ui.expanded.delete(id);
      else ui.expanded.add(id);
      updateSidebar();
      return;
    }
    if (action === "set-filter") {
      ui.filter = actionEl.dataset.filter || "all";
      updateChannelListDom();
      return;
    }
    if (action === "move-channel") {
      ui.modal = { type: "move-channel", channelId: actionEl.dataset.channel };
      renderModal();
      return;
    }
    if (action === "toggle-lock") {
      const channel = state.channels[actionEl.dataset.channel];
      if (!channel) return;
      const wasLocked = channel.locked;
      const res = await send({ type: "setLock", channelId: channel.id, locked: !wasLocked });
      if (!res.ok) return showToast(res.error || t("operationFailed"));
      state = res.state;
      refreshLibraryView();
      showToast(wasLocked ? t("unlockedChannelToast", { name: channel.name }) : t("lockedChannelToast", { name: channel.name }));
      return;
    }
    if (action === "submit-folder") {
      const mode = actionEl.dataset.mode;
      const name = document.getElementById("folder-name-input")?.value || "";
      if (mode === "new") {
        const parentId = document.getElementById("folder-parent-select")?.value || null;
        const res = await send({ type: "createFolder", name, parentId });
        if (!res.ok) return showToast(res.error || t("createFailed"));
        state = res.state;
        if (parentId) ui.expanded.add(parentId);
        ui.scope = res.folder.id;
        ui.modal = null;
        renderModal();
        refreshLibraryView({ fullContent: true });
        showToast(t("folderCreatedToast", { name: res.folder.name }));
      } else {
        const folderId = actionEl.dataset.id;
        const parentId = document.getElementById("folder-parent-select")?.value || null;
        const res = await send({ type: "updateFolder", id: folderId, name, parentId });
        if (!res.ok) return showToast(res.error || t("saveFailed"));
        state = res.state;
        if (parentId) ui.expanded.add(parentId);
        ui.modal = null;
        renderModal();
        await syncUndoStatus();
        render();
        showToast(t("folderSavedToast"));
      }
      return;
    }
    if (action === "confirm-delete-folder") {
      const id = actionEl.dataset.id;
      const folder = Core.folderById(state.folders, id);
      const fallback = folder?.parentId || "all";
      const res = await send({ type: "deleteFolder", id });
      if (!res.ok) return showToast(res.error || t("deleteFailed"));
      state = res.state;
      ui.modal = null;
      ui.scope = fallback;
      renderModal();
      refreshLibraryView({ fullContent: true });
      showToast(t("folderDeletedToast"), true);
      return;
    }
    if (action === "pick-folder") {
      const channelId = actionEl.dataset.channel;
      const folderId = actionEl.dataset.folder || null;
      const channel = state.channels[channelId];
      const res = await send({ type: "moveChannel", channelId, folderId });
      if (!res.ok) return showToast(res.error || t("moveFailed"));
      state = res.state;
      ui.modal = null;
      renderModal();
      refreshLibraryView();
      showToast(t("movedChannelToast", { name: channel?.name || "" }));
      return;
    }
    if (action === "export-backup") {
      download(`tubenest-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Core.exportLibrary(state), null, 2));
      ui.modal = null;
      renderModal();
      showToast(t("backupExported"));
      return;
    }
    if (action === "export-task" || action === "export-task-from-ai") {
      download(`tubenest-ai-task-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Core.buildAiTask(state), null, 2));
      ui.modal = null;
      renderModal();
      showToast(t("taskExported"));
      return;
    }
    if (action === "apply-plan") {
      const plan = ui.modal?.plan;
      if (!plan) return;
      const checks = document.querySelectorAll(".tn-plan-item-check");
      let filteredPlan = plan;
      if (checks.length > 0) {
        const keep = new Set();
        checks.forEach((cb) => {
          if (cb.checked && cb.dataset.planChannel) keep.add(cb.dataset.planChannel);
        });
        filteredPlan = {
          ...plan,
          assignments: (plan.assignments || []).filter((a) => keep.has(a.channelId)),
        };
      }
      const res = await send({ type: "applyPlan", plan: filteredPlan });
      if (!res.ok) return showToast(res.error || t("applyFailed"));
      state = res.state;
      ui.modal = null;
      ui.selected.clear();
      const scopeChanged = ui.scope === "inbox";
      if (scopeChanged) ui.scope = "all";
      renderModal();
      await syncUndoStatus();
      render();
      showToast(t("organizedToast", { count: res.applied }), true);
      return;
    }
    if (action === "apply-import") {
      const data = ui.modal?.data;
      const mode = actionEl.dataset.mode === "replace" ? "replace" : "merge";
      if (!data) return;
      const res = await send({ type: "importLibrary", data, mode });
      if (!res.ok) return showToast(res.error || t("importFailed"));
      state = res.state;
      ui.modal = null;
      render();
      showToast(mode === "replace" ? t("importReplaced") : t("importMerged"), true);
      return;
    }
    if (action === "undo") {
      const res = await send({ type: "undo" });
      if (!res.ok) return showToast(res.error || t("undoFailed"));
      state = res.state;
      undoStatus = { count: res.undoCount ?? 0, lastLabel: res.lastUndoLabel || "" };
      mcpLastPlan = null;
      ui.selected.clear();
      render();
      showToast(t("undoneToast", { label: res.undoneLabel || t("lastOperation") }));
      return;
    }
    if (action === "save-ai") {
      await saveAiSettingsFromModal();
      return;
    }
    if (action === "clear-ai-key") {
      if (!ui.modal || ui.modal.type !== "ai") return;
      const baseUrl = document.getElementById("ai-base-url")?.value.trim() || ui.modal.settings?.baseUrl || "https://api.openai.com/v1";
      const model = document.getElementById("ai-model")?.value.trim() || ui.modal.settings?.model || "gpt-4o-mini";
      const res = await send({ type: "saveAiSettings", baseUrl, model, clearKey: true });
      if (!res.ok) {
        ui.modal.error = res.error || t("clearKeyFailed");
        ui.modal.notice = null;
        renderModal();
        return;
      }
      ui.modal.settings = res.settings;
      ui.modal.draft = null;
      ui.modal.showSettings = true;
      ui.modal.error = null;
      ui.modal.notice = t("keyCleared");
      renderModal();
      return;
    }
    if (action === "test-ai") {
      if (!ui.modal || ui.modal.type !== "ai") return;
      const baseUrl = document.getElementById("ai-base-url")?.value.trim() || "";
      const model = document.getElementById("ai-model")?.value.trim() || "";
      const apiKey = document.getElementById("ai-key")?.value.trim() || "";
      ui.modal.draft = { baseUrl, model, apiKey };
      const res = await send({ type: "testAi", baseUrl, apiKey });
      ui.modal.error = res.ok ? null : res.error || t("connectionFailed");
      ui.modal.notice = res.ok ? (res.modelCount !== undefined ? t("connectedModels", { count: res.modelCount }) : t("connectionSuccess")) : null;
      renderModal();
      return;
    }
    if (action === "toggle-ai-settings") {
      if (!ui.modal || ui.modal.type !== "ai") return;
      const baseEl = document.getElementById("ai-base-url");
      if (baseEl) {
        ui.modal.draft = {
          baseUrl: baseEl.value.trim(),
          model: document.getElementById("ai-model")?.value.trim() || "",
          apiKey: document.getElementById("ai-key")?.value.trim() || "",
        };
      }
      ui.modal.showSettings = !ui.modal.showSettings;
      ui.modal.error = null;
      ui.modal.notice = null;
      renderModal();
      return;
    }
    if (action === "run-ai") {
      await runAi();
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === "channel-search") {
      ui.search = target.value;
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = null;
      }
      if (!ui.search) {
        updateChannelListDom();
      } else {
        searchTimer = setTimeout(() => {
          searchTimer = null;
          updateChannelListDom();
        }, 120);
      }
    }
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.id === "channel-sort") {
      ui.sort = target.value || "default";
      updateChannelListDom();
      return;
    }
    if (target instanceof HTMLSelectElement && target.id === "lang-select" && I18n) {
      I18n.setPreference(target.value);
      render();
    }
  });

  let draggedChannelId = null;
  document.addEventListener("dragstart", (event) => {
    const row = event.target instanceof Element ? event.target.closest(".channel-row[data-row-id]") : null;
    if (!row) return;
    draggedChannelId = row.dataset.rowId;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", draggedChannelId);
    }
  });
  document.addEventListener("dragover", (event) => {
    if (!draggedChannelId) return;
    const drop = event.target instanceof Element ? event.target.closest("[data-drop-folder]") : null;
    if (!drop) return;
    event.preventDefault();
    if (!drop.classList.contains("is-drop-target")) drop.classList.add("is-drop-target");
  });
  document.addEventListener("dragleave", (event) => {
    const drop = event.target instanceof Element ? event.target.closest("[data-drop-folder]") : null;
    if (drop) drop.classList.remove("is-drop-target");
  });
  document.addEventListener("drop", async (event) => {
    const drop = event.target instanceof Element ? event.target.closest("[data-drop-folder]") : null;
    document.querySelectorAll(".is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
    if (!drop || !draggedChannelId) {
      draggedChannelId = null;
      return;
    }
    event.preventDefault();
    const channelId = draggedChannelId;
    draggedChannelId = null;
    const folderId = drop.getAttribute("data-drop-folder") || null;
    const ids = ui.selected.has(channelId) && ui.selected.size > 1 ? [...ui.selected] : [channelId];
    const res =
      ids.length > 1
        ? await send({ type: "batchMoveChannels", channelIds: ids, folderId })
        : await send({ type: "moveChannel", channelId, folderId });
    if (!res.ok) return showToast(res.error || t("moveFailed"));
    state = res.state;
    if (ids.length > 1) ui.selected.clear();
    await syncUndoStatus();
    render();
    showToast(ids.length > 1 ? t("movedChannelsToast", { count: res.moved || 0 }) : t("movedChannelToast", { name: state.channels[channelId]?.name || "" }), true);
  });
  document.addEventListener("dragend", () => {
    draggedChannelId = null;
    document.querySelectorAll(".is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && ui.modal) {
      ui.modal = null;
      renderModal();
      return;
    }
    if (event.key === "Enter" && ui.modal && (ui.modal.type === "new-folder" || ui.modal.type === "rename-folder")) {
      const active = document.activeElement;
      if (active && active.id === "folder-name-input") {
        event.preventDefault();
        document.querySelector('[data-action="submit-folder"]')?.click();
      }
      return;
    }
    const isInput = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement;
    if ((event.key === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !isInput && !ui.modal)) {
      event.preventDefault();
      const input = document.getElementById("channel-search");
      if (input) {
        input.focus();
        input.select();
      }
    }
  });

  document.getElementById("import-file").addEventListener("change", async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.format === "tubenest/plan") ui.modal = { type: "import-plan", plan: raw };
      else if (raw?.format === "tubenest/library") ui.modal = { type: "import-library", data: raw };
      else {
        showToast(t("unrecognizedFile"));
        return;
      }
      renderModal();
    } catch {
      showToast(t("invalidJsonImport"));
    }
  });

  async function syncUndoStatus() {
    const res = await send({ type: "getUndoStatus" });
    if (res.ok) undoStatus = { count: res.count || 0, lastLabel: res.lastLabel || "" };
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes[MCP_LAST_PLAN_KEY]) {
      mcpLastPlan = changes[MCP_LAST_PLAN_KEY].newValue || null;
      scheduleLibraryRefresh(true);
    }
    if (changes[STATE_KEY]?.newValue) {
      state = changes[STATE_KEY].newValue;
      syncUndoStatus().then(() => scheduleLibraryRefresh());
    }
  });

  async function init() {
    applyTheme(initialTheme());
    const [res, undoRes, rulesRes, mcpPlanData] = await Promise.all([
      send({ type: "getState" }),
      send({ type: "getUndoStatus" }),
      send({ type: "getCustomRules" }),
      chrome.storage.local.get(MCP_LAST_PLAN_KEY).catch(() => ({})),
      I18n ? I18n.syncFromStorage() : Promise.resolve(),
    ]);
    if (!res.ok) {
      document.getElementById("app").innerHTML = `<div class="list-empty"><strong>${esc(t("libraryReadFailed"))}</strong><span>${esc(res.error || "")}</span></div>`;
      return;
    }
    state = res.state;
    if (undoRes.ok) undoStatus = { count: undoRes.count || 0, lastLabel: undoRes.lastLabel || "" };
    if (rulesRes.ok && Array.isArray(rulesRes.rules)) customRules = rulesRes.rules;
    if (mcpPlanData && mcpPlanData[MCP_LAST_PLAN_KEY]) mcpLastPlan = mcpPlanData[MCP_LAST_PLAN_KEY];
    for (const folder of Core.topFolders(state.folders)) ui.expanded.add(folder.id);
    render();
  }

  init();
})();
