/* TubeNest 交互原型：界面、状态流转与模拟交互。数据与基础工具在 core.js。 */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function thumbHeadline(channel) {
  const parts = String(channel.latest || "")
    .split(/[：:，,？?！!。]/)
    .map((part) => part.trim())
    .filter(Boolean);
  const first = parts[0] || channel.name;
  return first.length > 13 ? first.slice(0, 13) : first;
}

function folderGlyph(folder, expanded = false) {
  return icon(expanded ? "folderOpen" : "folder", 20);
}

function activeTopFolder() {
  if (state.scope === "all" || state.scope === "inbox" || state.scope.startsWith("channel:")) return null;
  const path = folderPath(state.scope);
  return path[0]?.id || null;
}

/* ------------------------------------------------------------------ */
/* Folder tree                                                          */
/* ------------------------------------------------------------------ */

function renderFolderNode(folder, depth, context) {
  const expandedSet = context === "yt" ? state.expandedYt : state.expandedMgr;
  const children = childFolders(folder.id);
  const directChannels = context === "yt" ? channels.filter((channel) => channel.folderId === folder.id) : [];
  const expandable = children.length > 0 || directChannels.length > 0;
  const expanded = expandable && expandedSet.has(folder.id);
  const active = state.scope === folder.id;
  const count = rollupCount(folder.id);
  const chevron = expandable
    ? `<button type="button" class="tree-chevron" data-action="toggle-folder" data-folder="${esc(folder.id)}" data-context="${context}" aria-label="${expanded ? "折叠" : "展开"} ${esc(folder.name)}" aria-expanded="${expanded}">${icon(expanded ? "chevronDown" : "chevronRight", 16)}</button>`
    : `<span class="tree-chevron is-leaf" aria-hidden="true"></span>`;

  let nested = "";
  if (expanded) {
    const childMarkup = children.map((child) => renderFolderNode(child, depth + 1, context)).join("");
    const channelMarkup = directChannels
      .map((channel) => {
        const isChannelActive = state.scope === `channel:${channel.id}`;
        return `
          <button type="button" class="channel-tree-row ${isChannelActive ? "is-active" : ""}" style="--depth:${depth + 1}" data-action="select-scope" data-scope="channel:${esc(channel.id)}">
            <span class="mini-avatar" style="background:${channelGradient(channel)}">${esc(channelInitial(channel))}</span>
            <span class="channel-tree-name">${esc(channel.name)}</span>
            ${channel.locked ? `<span class="tree-lock" title="已锁定">${icon("lock", 12)}</span>` : ""}
          </button>`;
      })
      .join("");
    nested = `<div class="tree-children">${childMarkup}${channelMarkup}</div>`;
  }

  return `
    <div class="tree-node">
      <div class="folder-row ${active ? "is-active" : ""}" style="--depth:${depth}">
        ${chevron}
        <button type="button" class="folder-main" data-action="select-scope" data-scope="${esc(folder.id)}">
          <span class="folder-glyph">${folderGlyph(folder, expanded)}</span>
          <span class="folder-name">${esc(folder.name)}</span>
          <span class="folder-count">${count}</span>
        </button>
      </div>
      ${nested}
    </div>`;
}

function renderFolderTree(context) {
  return topFolders()
    .map((folder) => renderFolderNode(folder, 0, context))
    .join("");
}

/* ------------------------------------------------------------------ */
/* YouTube surface                                                      */
/* ------------------------------------------------------------------ */

function renderYoutubeHeader() {
  return `
    <header class="yt-header">
      <div class="yt-header-left">
        <span class="yt-icon-btn" aria-hidden="true">${icon("menu", 22)}</span>
        <span class="yt-logo" aria-label="YouTube">
          <span class="yt-logo-mark"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" fill="currentColor"/></svg></span>
          <span class="yt-logo-word">YouTube</span>
        </span>
      </div>
      <div class="yt-search-area" aria-hidden="true">
        <div class="yt-search">
          <span class="yt-search-placeholder">搜索</span>
          <span class="yt-search-btn">${icon("search", 20)}</span>
        </div>
        <span class="yt-icon-btn yt-mic">${icon("mic", 20)}</span>
      </div>
      <div class="yt-header-right">
        <span class="yt-icon-btn">${icon("create", 22)}</span>
        <span class="yt-icon-btn">${icon("bell", 22)}</span>
        <span class="yt-user-avatar">我</span>
      </div>
    </header>`;
}

function renderYoutubeSidebar() {
  const inboxCount = inboxChannels().length;
  return `
    <aside class="yt-sidebar" aria-label="YouTube 侧边栏">
      <nav class="yt-nav">
        <span class="yt-nav-item">${icon("home", 22)}<span>首页</span></span>
        <span class="yt-nav-item">${icon("shorts", 22)}<span>Shorts</span></span>
        <span class="yt-nav-item is-active">${icon("subscriptions", 22)}<span>订阅</span></span>
      </nav>
      <div class="sidebar-divider"></div>

      <section class="ext-panel" aria-label="订阅文件夹">
        <div class="ext-head">
          <span class="ext-title">订阅文件夹</span>
          <div class="ext-head-actions">
            <button type="button" class="yt-icon-btn small" data-action="new-folder" title="新建文件夹" aria-label="新建文件夹">${icon("plus", 18)}</button>
            <button type="button" class="yt-icon-btn small" data-action="open-ai" title="AI 整理" aria-label="AI 整理">${icon("sparkles", 18)}</button>
            <button type="button" class="yt-icon-btn small" data-action="switch-view" data-view="manager" title="打开整理中心" aria-label="打开整理中心">${icon("sliders", 18)}</button>
          </div>
        </div>

        <div class="ext-quick-links">
          <button type="button" class="ext-scope-row ${state.scope === "all" ? "is-active" : ""}" data-action="select-scope" data-scope="all">
            ${icon("subscriptions", 20)}<span class="ext-scope-name">全部订阅</span><span class="ext-scope-count">${channels.length}</span>
          </button>
          <button type="button" class="ext-scope-row ${state.scope === "inbox" ? "is-active" : ""}" data-action="select-scope" data-scope="inbox">
            ${icon("inbox", 20)}<span class="ext-scope-name">未分类</span><span class="ext-scope-count ${inboxCount ? "has-items" : ""}">${inboxCount}</span>
          </button>
        </div>

        <div class="folder-tree yt-tree">${renderFolderTree("yt")}</div>
      </section>

      <div class="sidebar-divider"></div>
      <nav class="yt-nav yt-nav-muted">
        <span class="yt-nav-item">${icon("user", 22)}<span>您</span></span>
        <span class="yt-nav-item">${icon("clock", 22)}<span>历史记录</span></span>
        <span class="yt-nav-item">${icon("playSquare", 22)}<span>稍后观看</span></span>
        <span class="yt-nav-item">${icon("thumbsUp", 22)}<span>赞过的视频</span></span>
      </nav>
    </aside>`;
}

function renderChips() {
  const activeTop = activeTopFolder();
  const inboxCount = inboxChannels().length;
  const isChannel = state.scope.startsWith("channel:");
  const chip = (scope, label) => {
    const active = !isChannel && ((scope === "all" && state.scope === "all") || (scope === "inbox" && state.scope === "inbox") || (scope === activeTop && !!activeTop));
    return `<button type="button" class="yt-chip ${active ? "is-active" : ""}" data-action="select-scope" data-scope="${esc(scope)}">${esc(label)}</button>`;
  };
  const folderChips = topFolders().map((folder) => chip(folder.id, folder.name)).join("");
  const aiChip = inboxCount
    ? `<button type="button" class="yt-chip is-ai" data-action="open-ai">${icon("sparkles", 16)}<span>AI 整理</span><span class="chip-count">${inboxCount}</span></button>`
    : "";
  return `
    <div class="yt-chips-wrap">
      <div class="yt-chips">
        ${chip("all", "全部")}
        ${chip("inbox", "未分类")}
        ${folderChips}
        ${aiChip}
      </div>
    </div>`;
}

function renderChannelHead(channel) {
  return `
    <div class="yt-channel-head">
      <span class="channel-big-avatar" style="background:${channelGradient(channel)}">${esc(channelInitial(channel))}</span>
      <div class="yt-channel-copy">
        <h1>${esc(channel.name)}</h1>
        <p>${esc(channel.handle)}</p>
      </div>
    </div>`;
}

function renderVideoCard(channel) {
  const headline = thumbHeadline(channel);
  return `
    <article class="video-card">
      <button type="button" class="video-thumb" style="background:${channelGradient(channel)}" data-action="select-scope" data-scope="channel:${esc(channel.id)}" aria-label="${esc(channel.latest)}">
        <span class="thumb-text">${esc(headline)}</span>
        <span class="thumb-duration">${esc(channel.duration)}</span>
      </button>
      <div class="video-info">
        <span class="video-avatar" style="background:${channelGradient(channel)}">${esc(channelInitial(channel))}</span>
        <div class="video-text">
          <button type="button" class="video-title" data-action="select-scope" data-scope="channel:${esc(channel.id)}">${esc(channel.latest)}</button>
          <button type="button" class="video-channel" data-action="select-scope" data-scope="channel:${esc(channel.id)}">${esc(channel.name)}</button>
          <div class="video-meta"><span>${esc(channel.views)} 次观看</span><span>·</span><span>${esc(channel.time)}</span></div>
        </div>
      </div>
    </article>`;
}

function renderYoutubeMain() {
  const scoped = scopeChannels(state.scope);
  const isAll = state.scope === "all";
  const displayed = isAll ? scoped.slice(0, 9) : scoped;
  const channel = state.scope.startsWith("channel:") ? channelById(state.scope.slice("channel:".length)) : null;

  let content = "";
  if (channel) content += renderChannelHead(channel);
  if (displayed.length) {
    content += `<div class="yt-grid">${displayed.map(renderVideoCard).join("")}</div>`;
  } else {
    const emptyTitle = state.scope === "inbox" ? "没有未分类频道" : "暂无频道";
    content += `<div class="yt-empty"><span class="yt-empty-icon">${icon(state.scope === "inbox" ? "check" : "folder", 28)}</span><p>${emptyTitle}</p></div>`;
  }

  return `
    <main class="yt-main" aria-label="YouTube 内容区">
      ${renderChips()}
      <div class="yt-content">${content}</div>
    </main>`;
}

function renderYoutubeScreen() {
  const screen = $("#screen-youtube");
  screen.innerHTML = `
    <div class="yt-shell">
      ${renderYoutubeHeader()}
      <div class="yt-body">
        ${renderYoutubeSidebar()}
        ${renderYoutubeMain()}
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Manager surface                                                      */
/* ------------------------------------------------------------------ */

function renderManagerTopbar() {
  return `
    <header class="mgr-topbar">
      <div class="mgr-topbar-left">
        <span class="mgr-logo">${icon("layers", 18)}</span>
        <span class="mgr-brand-name">TubeNest</span>
      </div>
      <label class="search-field mgr-search">
        ${icon("search", 18)}
        <input id="channel-search" type="search" placeholder="搜索频道" value="${esc(state.search)}" autocomplete="off" spellcheck="false" aria-label="搜索频道" />
      </label>
      <div class="mgr-topbar-actions">
        <button type="button" class="mgr-text-btn" data-action="import">${icon("upload", 18)}<span>导入</span></button>
        <button type="button" class="mgr-text-btn" data-action="export">${icon("download", 18)}<span>导出</span></button>
        <button type="button" class="mgr-solid-btn" data-action="new-folder">${icon("plus", 18)}<span>新建文件夹</span></button>
      </div>
    </header>`;
}

function renderManagerSidebar() {
  const inboxCount = inboxChannels().length;
  return `
    <aside class="mgr-sidebar">
      <button type="button" class="mgr-ai-button" data-action="open-ai">
        ${icon("sparkles", 20)}<span>AI 整理</span><span class="mgr-ai-count">${inboxCount}</span>
      </button>

      <nav class="mgr-nav" aria-label="频道库">
        <button type="button" class="mgr-nav-item ${state.scope === "all" ? "is-active" : ""}" data-action="select-scope" data-scope="all">
          ${icon("subscriptions", 20)}<span>全部频道</span><span class="mgr-nav-count">${channels.length}</span>
        </button>
        <button type="button" class="mgr-nav-item ${state.scope === "inbox" ? "is-active" : ""}" data-action="select-scope" data-scope="inbox">
          ${icon("inbox", 20)}<span>未分类</span><span class="mgr-nav-count inbox ${inboxCount ? "has-items" : ""}">${inboxCount}</span>
        </button>
      </nav>

      <div class="mgr-folder-heading">
        <span>文件夹</span>
        <button type="button" class="yt-icon-btn small" data-action="new-folder" title="新建文件夹" aria-label="新建文件夹">${icon("plus", 18)}</button>
      </div>
      <div class="folder-tree mgr-tree">${renderFolderTree("mgr")}</div>
    </aside>`;
}

function statusMeta(channel) {
  if (!channel.folderId) return { label: "未分类", cls: "pending" };
  if (channel.locked) return { label: "已锁定", cls: "locked" };
  if (channel.source === "manual") return { label: "人工", cls: "manual" };
  return { label: "AI", cls: "ai" };
}

function matchesSearch(channel, query) {
  if (!query) return true;
  const haystack = [
    channel.name,
    channel.handle,
    channel.desc,
    channel.latest,
    channel.folderId ? pathLabel(channel.folderId) : "未分类",
  ]
    .join(" ")
    .toLocaleLowerCase("zh-CN");
  return haystack.includes(query);
}

function visibleManagerChannels() {
  let list = scopeChannels(state.scope === "all" || state.scope === "inbox" || folderById(state.scope) ? state.scope : "all");
  if (state.mgrFilter === "inbox") list = list.filter((channel) => !channel.folderId);
  if (state.mgrFilter === "locked") list = list.filter((channel) => channel.locked);
  const query = state.search.trim().toLocaleLowerCase("zh-CN");
  list = list.filter((channel) => matchesSearch(channel, query));
  if (state.scope === "all" && state.mgrFilter === "all" && !query) {
    list = [...list].sort((a, b) => {
      if (!!a.folderId === !!b.folderId) return channels.indexOf(a) - channels.indexOf(b);
      return a.folderId ? 1 : -1;
    });
  }
  return list;
}

function renderChannelRow(channel) {
  const folder = channel.folderId ? folderById(channel.folderId) : null;
  const path = folder ? folderPath(folder.id) : [];
  const folderCell = folder
    ? `<span class="folder-cell">${icon("folder", 16)}<span class="folder-path">${esc(path.map((item) => item.name).join(" / "))}</span></span>`
    : `<span class="folder-cell is-unassigned">${icon("inbox", 16)}<span>未分类</span></span>`;
  const status = statusMeta(channel);

  return `
    <div class="channel-row">
      <span class="channel-avatar" style="background:${channelGradient(channel)}">${esc(channelInitial(channel))}</span>
      <div class="channel-copy">
        <div class="channel-name">${esc(channel.name)}</div>
        <div class="channel-handle">${esc(channel.handle)}</div>
      </div>
      <div class="channel-folder-cell">${folderCell}</div>
      <div class="channel-status-cell"><span class="status-badge is-${status.cls}">${status.label}</span></div>
      <button type="button" class="lock-button ${channel.locked ? "is-locked" : ""}" data-action="toggle-lock" data-channel="${esc(channel.id)}" title="${channel.locked ? "解除锁定" : "锁定频道"}" aria-label="${channel.locked ? "解除锁定" : "锁定频道"} ${esc(channel.name)}">${icon(channel.locked ? "lock" : "lockOpen", 18)}</button>
    </div>`;
}

function renderChannelList() {
  const list = visibleManagerChannels();
  if (!list.length) {
    let title = "没有匹配的频道";
    let text = "换个关键词试试";
    if (!channels.length) {
      title = "频道库为空";
      text = "导入数据后重试";
    } else if (state.mgrFilter === "inbox" && inboxChannels().length === 0) {
      title = "没有未分类频道";
      text = "";
    } else if (state.mgrFilter === "locked" && lockedCount() === 0) {
      title = "没有锁定的频道";
      text = "";
    }
    return `
      <div class="list-empty">
        <span class="list-empty-icon">${icon(state.mgrFilter === "inbox" ? "check" : "search", 24)}</span>
        <strong>${title}</strong>
        ${text ? `<span>${text}</span>` : ""}
      </div>`;
  }
  return list.map(renderChannelRow).join("");
}

function renderManagerContent() {
  const scope = state.scope;
  const isAll = scope === "all";
  const isInbox = scope === "inbox";
  const folder = folderById(scope);
  const children = folder ? childFolders(folder.id) : [];
  const title = isAll ? "全部频道" : isInbox ? "未分类" : folder?.name || "全部频道";
  const visible = visibleManagerChannels();

  const subfolders = children.length
    ? `
      <div class="subfolder-strip">
        ${children
          .map(
            (child) => `
              <button type="button" class="subfolder-chip" data-action="select-scope" data-scope="${esc(child.id)}">
                ${icon("folder", 18)}<span>${esc(child.name)}</span><span class="subfolder-count">${rollupCount(child.id)}</span>
              </button>`,
          )
          .join("")}
      </div>`
    : "";

  return `
    <div class="mgr-page-head">
      <h1>${esc(title)}</h1>
      <span id="list-count" class="mgr-count">${visible.length} 个频道</span>
    </div>
    ${subfolders}
    <div class="mgr-toolbar">
      <div class="filter-tabs" role="group" aria-label="筛选频道">
        <button type="button" class="${state.mgrFilter === "all" ? "is-active" : ""}" data-action="set-filter" data-filter="all">全部</button>
        <button type="button" class="${state.mgrFilter === "inbox" ? "is-active" : ""}" data-action="set-filter" data-filter="inbox">未分类</button>
        <button type="button" class="${state.mgrFilter === "locked" ? "is-active" : ""}" data-action="set-filter" data-filter="locked">已锁定</button>
      </div>
    </div>
    <section class="channel-panel" aria-label="${esc(title)}">
      <div class="channel-table-head"><span></span><span>频道</span><span>文件夹</span><span>来源</span><span></span></div>
      <div id="channel-list" class="channel-list">${renderChannelList()}</div>
    </section>`;
}

function renderManagerScreen() {
  const screen = $("#screen-manager");
  screen.innerHTML = `
    <div class="manager-shell">
      ${renderManagerTopbar()}
      <div class="mgr-body">
        ${renderManagerSidebar()}
        <section class="mgr-main">
          <div class="mgr-content" id="mgr-content">${renderManagerContent()}</div>
        </section>
      </div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* AI review dialog                                                     */
/* ------------------------------------------------------------------ */

function drawerShell(content) {
  return `
    <div class="drawer-backdrop" data-action="close-drawer">
      <div class="ai-drawer" role="dialog" aria-modal="true" aria-label="AI 整理">
        <header class="drawer-head">
          <h2>AI 整理</h2>
          <button type="button" class="drawer-close" data-action="close-drawer" aria-label="关闭">${icon("x", 20)}</button>
        </header>
        ${content}
      </div>
    </div>`;
}

function renderDrawerScanning(inbox) {
  return drawerShell(`
    <div class="drawer-body scanning-body">
      <div class="scan-line"><span class="scan-orb">${icon("sparkles", 18)}</span><span>正在分析 ${inbox.length} 个频道…</span></div>
      ${inbox
        .map(
          () => `
            <div class="skeleton-item">
              <span class="skeleton-avatar"></span>
              <div><span class="skeleton-line w-40"></span><span class="skeleton-line w-70"></span></div>
            </div>`,
        )
        .join("")}
    </div>`);
}

function renderDrawerReady(inbox) {
  const groups = new Map();
  for (const channel of inbox) {
    const target = folderById(channel.suggestion?.folderId);
    if (!target) continue;
    if (!groups.has(target.id)) groups.set(target.id, { target, items: [] });
    groups.get(target.id).items.push(channel);
  }
  if (!groups.size) {
    return drawerShell(`
      <div class="drawer-body drawer-empty">
        <span class="drawer-empty-icon">${icon("info", 26)}</span>
        <h3>暂无建议</h3>
        <button type="button" class="yt-filled-button" data-action="close-drawer">关闭</button>
      </div>`);
  }

  const selectedCount = inbox.filter((channel) => state.checked.has(channel.id)).length;
  const groupsMarkup = [...groups.values()]
    .map(({ target, items }) => {
      const path = folderPath(target.id);
      const parentNames = path.slice(0, -1).map((item) => item.name).join(" / ");
      const itemsMarkup = items
        .map((channel) => {
          const checked = state.checked.has(channel.id);
          const confidence = Math.round((channel.suggestion?.confidence || 0.8) * 100);
          return `
            <label class="ai-item ${checked ? "is-checked" : ""}">
              <input type="checkbox" data-suggestion-toggle="${esc(channel.id)}" ${checked ? "checked" : ""} />
              <span class="ai-avatar" style="background:${channelGradient(channel)}">${esc(channelInitial(channel))}</span>
              <span class="ai-item-copy">
                <span class="ai-item-name">${esc(channel.name)}<small>${esc(channel.handle)}</small></span>
                <span class="ai-item-reason">${esc(channel.suggestion?.reason || "内容主题相近")}</span>
              </span>
              <span class="ai-confidence">${confidence}%</span>
            </label>`;
        })
        .join("");
      return `
        <div class="ai-group">
          <div class="ai-group-head">
            <span class="ai-group-dest">${icon("folder", 18)}<span>${parentNames ? `${esc(parentNames)} / ` : ""}<strong>${esc(target.name)}</strong></span></span>
            <span class="ai-group-count">${items.length}</span>
          </div>
          ${itemsMarkup}
        </div>`;
    })
    .join("");

  return drawerShell(`
    <div class="drawer-body">
      <div class="drawer-subtitle">${inbox.length} 个未分类频道</div>
      <div class="suggestion-list">${groupsMarkup}</div>
    </div>
    <footer class="drawer-foot">
      <span class="drawer-selected" data-selected-count>已选 ${selectedCount} 个</span>
      <div class="drawer-foot-actions">
        <button type="button" class="yt-text-button" data-action="close-drawer">取消</button>
        <button type="button" class="yt-filled-button" data-action="apply-ai" ${selectedCount ? "" : "disabled"}>
          <span data-apply-label>应用 (${selectedCount})</span>
        </button>
      </div>
    </footer>`);
}

function renderDrawerEmpty() {
  return drawerShell(`
    <div class="drawer-body drawer-empty">
      <span class="drawer-empty-icon">${icon("check", 28)}</span>
      <h3>没有未分类频道</h3>
      <button type="button" class="yt-filled-button" data-action="close-drawer">完成</button>
    </div>`);
}

function renderDrawer() {
  const root = $("#drawer-root");
  if (!state.drawerOpen) {
    root.innerHTML = "";
    return;
  }
  const inbox = inboxChannels();
  let content = "";
  if (!inbox.length) content = renderDrawerEmpty();
  else if (state.drawerPhase === "scanning") content = renderDrawerScanning(inbox);
  else content = renderDrawerReady(inbox);
  root.innerHTML = content;
  requestAnimationFrame(() => root.querySelector(".drawer-backdrop")?.classList.add("is-open"));
}

function openAiDrawer(options = {}) {
  clearTimeout(aiScanTimer);
  state.drawerOpen = true;
  const inbox = inboxChannels();
  const actionable = inbox.filter((channel) => folderById(channel.suggestion?.folderId));
  state.checked = new Set(actionable.map((channel) => channel.id));
  if (!inbox.length) {
    state.drawerPhase = "empty";
    renderDrawer();
    return;
  }
  if (options.skipScan) {
    state.drawerPhase = "ready";
    renderDrawer();
    return;
  }
  state.drawerPhase = "scanning";
  renderDrawer();
  aiScanTimer = setTimeout(() => {
    if (!state.drawerOpen || state.drawerPhase !== "scanning") return;
    state.drawerPhase = "ready";
    renderDrawer();
  }, 1050);
}

function closeAiDrawer() {
  clearTimeout(aiScanTimer);
  state.drawerOpen = false;
  state.drawerPhase = "idle";
  renderDrawer();
}

function updateDrawerSelectionUi() {
  const inbox = inboxChannels();
  const selected = inbox.filter((channel) => state.checked.has(channel.id)).length;
  const countNode = $("[data-selected-count]");
  const labelNode = $("[data-apply-label]");
  const applyButton = $('[data-action="apply-ai"]');
  if (countNode) countNode.textContent = `已选 ${selected} 个`;
  if (labelNode) labelNode.textContent = `应用 (${selected})`;
  if (applyButton) applyButton.disabled = selected === 0;
}

function applyAiSuggestions() {
  const targets = inboxChannels().filter((channel) => state.checked.has(channel.id));
  if (!targets.length) return;
  const backup = targets.map((channel) => ({
    id: channel.id,
    folderId: channel.folderId,
    source: channel.source,
    locked: channel.locked,
  }));
  for (const channel of targets) {
    const targetFolder = channel.suggestion?.folderId;
    if (!targetFolder || !folderById(targetFolder)) continue;
    channel.folderId = targetFolder;
    channel.source = "ai";
    channel.locked = false;
  }
  state.lastApplied = { backup, count: targets.length };
  state.drawerOpen = false;
  state.drawerPhase = "idle";
  state.checked.clear();
  if (state.scope === "inbox") state.scope = "all";
  renderAll();
  showToast(`已整理 ${targets.length} 个频道`, { undo: true });
}

function undoLastApply() {
  if (!state.lastApplied) return;
  for (const record of state.lastApplied.backup) {
    const channel = channelById(record.id);
    if (!channel) continue;
    channel.folderId = record.folderId;
    channel.source = record.source;
    channel.locked = record.locked;
  }
  const count = state.lastApplied.count;
  state.lastApplied = null;
  renderAll();
  showToast(`已撤销，${count} 个频道回到未分类`);
}

/* ------------------------------------------------------------------ */
/* Toast, export / import, new folder                                   */
/* ------------------------------------------------------------------ */

function showToast(message, options = {}) {
  const root = $("#toast-root");
  clearTimeout(toastTimer);
  root.innerHTML = `
    <div class="toast">
      <span class="toast-message">${esc(message)}</span>
      ${options.undo ? `<button type="button" class="toast-undo" data-action="undo-ai">撤销</button>` : ""}
    </div>`;
  toastTimer = setTimeout(() => {
    root.innerHTML = "";
  }, options.undo ? 8000 : 2800);
}

function exportLibrary() {
  const payload = {
    schema: "tubenest.demo/v1",
    exportedAt: new Date().toISOString(),
    folders,
    channels,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "tubenest-demo-library.json";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast("已导出 JSON");
}

async function importLibrary(file) {
  try {
    const text = await file.text();
    const payload = JSON.parse(text);
    if (payload?.schema !== "tubenest.demo/v1" || !Array.isArray(payload.folders) || !Array.isArray(payload.channels)) {
      throw new Error("invalid-format");
    }
    const cleanFolders = payload.folders
      .filter((folder) => folder && typeof folder.id === "string" && typeof folder.name === "string")
      .map((folder, index) => ({
        id: folder.id,
        name: folder.name,
        parentId: typeof folder.parentId === "string" ? folder.parentId : null,
        icon: typeof folder.icon === "string" ? folder.icon.slice(0, 8) : "📁",
        tone: safeTone(folder.tone),
        order: Number.isFinite(folder.order) ? folder.order : index + 1,
        desc: typeof folder.desc === "string" ? folder.desc : "",
      }));
    const folderIds = new Set(cleanFolders.map((folder) => folder.id));
    const cleanChannels = payload.channels
      .filter((channel) => channel && typeof channel.id === "string" && typeof channel.name === "string")
      .map((channel) => ({
        id: channel.id,
        name: channel.name,
        handle: typeof channel.handle === "string" ? channel.handle : "",
        desc: typeof channel.desc === "string" ? channel.desc : "",
        folderId: channel.folderId && folderIds.has(channel.folderId) ? channel.folderId : null,
        latest: typeof channel.latest === "string" ? channel.latest : "最新视频",
        time: typeof channel.time === "string" ? channel.time : "刚刚",
        duration: typeof channel.duration === "string" ? channel.duration : "00:00",
        views: typeof channel.views === "string" ? channel.views : "0",
        source: ["ai", "manual", "none"].includes(channel.source) ? channel.source : channel.folderId ? "ai" : "none",
        locked: Boolean(channel.locked),
        suggestion: channel.suggestion && typeof channel.suggestion.folderId === "string" ? channel.suggestion : undefined,
      }));
    if (!cleanFolders.length) throw new Error("empty-folders");
    folders.splice(0, folders.length, ...cleanFolders);
    channels.splice(0, channels.length, ...cleanChannels);
    state.scope = "all";
    state.mgrFilter = "all";
    state.search = "";
    state.expandedYt = new Set(["tech", "ai"].filter((id) => folderIds.has(id)));
    state.expandedMgr = new Set(topFolders().map((folder) => folder.id));
    state.lastApplied = null;
    closeAiDrawer();
    renderAll();
    showToast(`已导入 ${channels.length} 个频道`);
  } catch {
    showToast("导入失败");
  }
}

function createFolder() {
  const input = window.prompt("新文件夹名称", "新文件夹");
  if (input === null) return;
  const name = input.trim().slice(0, 24);
  if (!name) return;
  const id = `custom-${Date.now()}`;
  folders.push({
    id,
    name,
    parentId: null,
    icon: "📁",
    tone: "coral",
    order: topFolders().length + 1,
    desc: "",
  });
  state.expandedMgr.add(id);
  state.scope = id;
  renderAll();
  showToast(`已新建「${name}」`);
}

/* ------------------------------------------------------------------ */
/* Render orchestration and events                                      */
/* ------------------------------------------------------------------ */

function renderThemeUi() {
  document.documentElement.dataset.theme = state.theme;
  const holder = $("[data-theme-icon]");
  if (holder) holder.innerHTML = icon(state.theme === "dark" ? "sun" : "moon", 18);
}

function renderDemoTabs() {
  $$(".demo-tab").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === state.view);
  });
  $("#screen-youtube").classList.toggle("is-hidden", state.view !== "youtube");
  $("#screen-manager").classList.toggle("is-hidden", state.view !== "manager");
}

function renderAll() {
  renderThemeUi();
  renderDemoTabs();
  if (state.view === "youtube") renderYoutubeScreen();
  else renderManagerScreen();
  renderDrawer();
}

function refreshManagerContent() {
  const content = $("#mgr-content");
  if (content) content.innerHTML = renderManagerContent();
}

function updateManagerList() {
  const listNode = $("#channel-list");
  const countNode = $("#list-count");
  if (!listNode) return;
  listNode.innerHTML = renderChannelList();
  if (countNode) countNode.textContent = `${visibleManagerChannels().length} 个频道`;
}

function selectScope(scope) {
  state.scope = scope;
  revealScope(scope);
  renderAll();
}

function switchView(view) {
  if (!["youtube", "manager"].includes(view)) return;
  closeAiDrawer();
  state.view = view;
  if (view === "manager" && state.scope.startsWith("channel:")) state.scope = "all";
  renderAll();
  if (view === "manager") {
    const content = $("#mgr-content");
    if (content) content.scrollTop = 0;
  }
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;
  const actionEl = target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === "close-drawer") {
    if (actionEl.classList.contains("drawer-backdrop") && target !== actionEl) return;
    closeAiDrawer();
    return;
  }
  if (action === "switch-view") {
    switchView(actionEl.dataset.view);
    return;
  }
  if (action === "toggle-theme") {
    state.theme = state.theme === "dark" ? "light" : "dark";
    renderThemeUi();
    return;
  }
  if (action === "select-scope") {
    selectScope(actionEl.dataset.scope || "all");
    return;
  }
  if (action === "toggle-folder") {
    event.stopPropagation();
    const folderId = actionEl.dataset.folder;
    const context = actionEl.dataset.context === "yt" ? "yt" : "mgr";
    const set = context === "yt" ? state.expandedYt : state.expandedMgr;
    if (set.has(folderId)) set.delete(folderId);
    else set.add(folderId);
    renderAll();
    return;
  }
  if (action === "open-ai") {
    openAiDrawer();
    return;
  }
  if (action === "apply-ai") {
    applyAiSuggestions();
    return;
  }
  if (action === "undo-ai") {
    undoLastApply();
    return;
  }
  if (action === "toggle-lock") {
    const channel = channelById(actionEl.dataset.channel);
    if (!channel) return;
    channel.locked = !channel.locked;
    if (channel.locked && channel.source === "ai") channel.source = "manual";
    renderAll();
    showToast(channel.locked ? `已锁定「${channel.name}」` : `已取消锁定「${channel.name}」`);
    return;
  }
  if (action === "set-filter") {
    state.mgrFilter = actionEl.dataset.filter || "all";
    refreshManagerContent();
    return;
  }
  if (action === "new-folder") {
    createFolder();
    return;
  }
  if (action === "export") {
    exportLibrary();
    return;
  }
  if (action === "import") {
    $("#import-file").click();
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (target.matches("[data-suggestion-toggle]")) {
    const id = target.dataset.suggestionToggle;
    if (target.checked) state.checked.add(id);
    else state.checked.delete(id);
    target.closest(".ai-item")?.classList.toggle("is-checked", target.checked);
    updateDrawerSelectionUi();
    return;
  }
  if (target.id === "import-file" && target.files?.[0]) {
    const file = target.files[0];
    importLibrary(file).finally(() => {
      target.value = "";
    });
  }
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.id === "channel-search") {
    state.search = target.value;
    updateManagerList();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.drawerOpen) closeAiDrawer();
});

function initFromUrl() {
  if (requestedScope && (requestedScope === "all" || requestedScope === "inbox" || folderById(requestedScope) || requestedScope.startsWith("channel:"))) {
    state.scope = requestedScope;
    revealScope(state.scope);
  }
  if (requestedView === "manager" && state.scope.startsWith("channel:")) state.scope = "all";
  const drawerParam = initialParams.get("ai");
  if (drawerParam === "ready" || drawerParam === "scanning") {
    state.drawerOpen = true;
    const inbox = inboxChannels();
    const actionable = inbox.filter((channel) => folderById(channel.suggestion?.folderId));
    state.checked = new Set(actionable.map((channel) => channel.id));
    state.drawerPhase = drawerParam === "ready" || !inbox.length ? (inbox.length ? "ready" : "empty") : "scanning";
  }
  renderAll();
  if (state.drawerOpen && state.drawerPhase === "scanning") {
    aiScanTimer = setTimeout(() => {
      if (!state.drawerOpen || state.drawerPhase !== "scanning") return;
      state.drawerPhase = "ready";
      renderDrawer();
    }, 1050);
  }
}

initFromUrl();
