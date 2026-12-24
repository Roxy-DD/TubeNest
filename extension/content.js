/* TubeNest content script：默认在所有 YouTube 页面注入嵌套订阅文件夹；?tubenest=0 可停用当前标签页会话。 */

(() => {
  "use strict";

  const DISABLED_KEY = "tubenest:disabled";
  const STATE_KEY = "tubenest:state:v1";
  const params = new URLSearchParams(location.search);
  if (params.has("tubenest")) {
    sessionStorage.removeItem("tubenest:enabled");
    if (params.get("tubenest") === "0") sessionStorage.setItem(DISABLED_KEY, "1");
    else sessionStorage.removeItem(DISABLED_KEY);
  }
  if (sessionStorage.getItem(DISABLED_KEY) === "1") return;
  if (window.top !== window.self) return;
  if (document.getElementById("tubenest-panel")) return;

  const Core = globalThis.TubeNestCore;
  if (!Core) return;

  const state = {
    library: Core.createInitialState(),
    expanded: new Set(),
    showInbox: false,
    hidden: false,
    lastSignature: "",
    moveChannelId: null,
  };
  let triedExpandNative = false;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_PATHS = {
    home: ["M4 10.5 12 4l8 6.5V20H4Z", "M9.5 20v-6h5v6"],
    shorts: ["M5 7a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z", "m10.2 8.5 5 3.5-5 3.5Z"],
    subscriptions: ["M4 7h16M4 12h16M4 17h9", "m16 15 4 2-4 2Z"],
    user: ["M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M4 21a8 8 0 0 1 16 0"],
    clock: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v5l3 2"],
    playSquare: ["M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z", "m10 8.5 6 3.5-6 3.5Z"],
    thumbsUp: ["M7 10v11H4V10Z", "M7 10l4-7c1.5 0 2.5 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"],
    folder: ["M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z"],
    folderOpen: ["M3 7V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1", "M3 9h18l-2 9H5Z"],
    folderMove: ["M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z", "M9 13h6", "m12 10 3 3-3 3"],
    chevronRight: ["m9 6 6 6-6 6"],
    chevronDown: ["m6 9 6 6 6-6"],
    layers: ["m12 3 8 4.5-8 4.5-8-4.5L12 3Z", "m4 12 8 4.5 8-4.5", "m4 16.5 8 4.5 8-4.5"],
    inbox: ["M4 13h4l2 3h4l2-3h4", "M5.5 4h13L20 13v7H4v-7Z"],
    refresh: ["M20 11a8 8 0 0 0-14.6-3L4 10", "M4 4v6h6", "M4 13a8 8 0 0 0 14.6 3L20 14", "M20 20v-6h-6"],
    openInNew: ["M14 4h6v6", "M20 4l-9 9", "M10 6H4v14h14v-6"],
    x: ["M6 6l12 12M18 6 6 18"],
    lock: ["M5 11h14v10H5Z", "M8 11V8a4 4 0 0 1 8 0v3"],
  };

  function icon(name, size = 20) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "tn-icon");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ICON_PATHS[name] || []) {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", d);
      svg.appendChild(path);
    }
    return svg;
  }

  function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") el.className = String(value);
      else if (key === "text") el.textContent = String(value);
      else if (key === "style") el.setAttribute("style", String(value));
      else if (value === true) el.setAttribute(key, "");
      else el.setAttribute(key, String(value));
    }
    const append = (items) => {
      for (const child of items) {
        if (child === null || child === undefined || child === false) continue;
        if (Array.isArray(child)) append(child);
        else if (child instanceof Node) el.appendChild(child);
        else el.appendChild(document.createTextNode(String(child)));
      }
    };
    append(children);
    return el;
  }

  function send(message) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (response) => {
        if (settled) return;
        settled = true;
        resolve(response || { ok: false, error: "空响应" });
      };
      try {
        const maybePromise = chrome.runtime.sendMessage(message, (response) => {
          if (chrome.runtime.lastError) {
            finish({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          finish(response);
        });
        if (maybePromise && typeof maybePromise.then === "function") {
          maybePromise.then(finish, (err) => finish({ ok: false, error: err?.message || String(err) }));
        }
      } catch (err) {
        finish({ ok: false, error: err?.message || String(err) });
      }
    });
  }

  function guideRoot() {
    const candidates = [
      document.querySelector("ytd-guide-renderer"),
      document.querySelector("#guide"),
      document.querySelector("ytd-mini-guide-renderer"),
    ];
    for (const el of candidates) {
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width >= 150 && rect.height >= 200) return el;
    }
    return null;
  }

  function normalizedImageUrl(img) {
    if (!img) return "";
    const candidates = [img.currentSrc, img.src, img.getAttribute("src"), img.getAttribute("data-src")];
    const srcset = img.getAttribute("srcset");
    if (srcset) candidates.push(...srcset.split(",").map((part) => part.trim().split(/\s+/)[0]));
    for (let candidate of candidates) {
      if (!candidate) continue;
      if (candidate.startsWith("//")) candidate = `https:${candidate}`;
      if (/^https:\/\//.test(candidate)) return candidate;
    }
    return "";
  }

  function avatarFromThumbnailMetadata(a, entry) {
    const icons = [a.querySelector("yt-icon[disable-upgrade]"), entry.querySelector("yt-icon[disable-upgrade]")];
    for (const iconEl of icons) {
      const raw = iconEl?.getAttribute("disable-upgrade");
      if (!raw) continue;
      try {
        const data = JSON.parse(raw);
        const thumbnails = data?.thumbnails || data?.thumbnail?.thumbnails || [];
        for (const thumb of thumbnails) {
          let url = typeof thumb?.url === "string" ? thumb.url : "";
          if (url.startsWith("//")) url = `https:${url}`;
          if (/^https:\/\//.test(url)) return url;
        }
      } catch {}
    }
    return "";
  }

  function channelFromGuideAnchor(a) {
    const entry = a.closest("ytd-guide-entry-renderer") || a;
    const title = a.querySelector("yt-formatted-string#text") || entry.querySelector("yt-formatted-string#text") || a.querySelector("yt-formatted-string");
    let name = (title?.textContent || a.getAttribute("title") || "").replace(/\s+/g, " ").trim();
    if (!name) name = (a.innerText || "").split("\n").map((line) => line.trim()).find(Boolean) || "";
    const img = a.querySelector("yt-img-shadow#avatar img, yt-img-shadow img, img") || entry.querySelector("yt-img-shadow#avatar img, yt-img-shadow img, img");
    let avatar = normalizedImageUrl(img);
    if (!avatar) avatar = avatarFromThumbnailMetadata(a, entry);
    return { name, href: a.getAttribute("href") || "", avatar };
  }

  function extractFromGuide() {
    const root = guideRoot();
    if (!root) return [];
    return Array.from(root.querySelectorAll('a[href^="/@"], a[href^="/channel/"]')).map(channelFromGuideAnchor);
  }

  function maybeExpandNativeSubscriptions() {
    if (triedExpandNative) return false;
    const root = guideRoot();
    if (!root) return false;
    const candidates = Array.from(root.querySelectorAll('button, [role="button"], tp-yt-paper-item, ytd-guide-entry-renderer'));
    const expander = candidates.find((el) => {
      const text = (el.innerText || "").trim();
      return /^(展开|展开更多|显示更多|Show more|Show all)$/i.test(text) && el.getClientRects().length > 0;
    });
    if (expander) {
      triedExpandNative = true;
      expander.click();
      return true;
    }
    return false;
  }

  function extractFromChannelsPage() {
    return Array.from(document.querySelectorAll("ytd-channel-renderer")).map((item) => {
      const a = item.querySelector('a#main-link, a[href^="/@"], a[href^="/channel/"]');
      const name = item.querySelector("#channel-name yt-formatted-string, #channel-name #text, yt-formatted-string#text")?.textContent?.trim() || "";
      return { name, href: a?.getAttribute("href") || "", avatar: normalizedImageUrl(item.querySelector("yt-img-shadow#avatar img, yt-img-shadow img, img")) };
    });
  }

  function subscribedChannels() {
    return Object.values(state.library.channels).filter((c) => c.subscribed !== false);
  }

  function avatarNode(channel) {
    if (channel.avatar) {
      return h("span", { class: "tn-avatar" }, h("img", { src: channel.avatar, alt: "", referrerpolicy: "no-referrer" }));
    }
    return h("span", { class: "tn-avatar tn-avatar-fallback", "aria-hidden": "true" }, icon("user", 16));
  }

  function renderChannel(channel, depth = null) {
    const attrs = { class: `tn-channel ${channel.locked ? "is-locked" : ""}`, "data-tn-channel": channel.id };
    if (depth !== null) attrs.style = `--depth:${depth}`;
    return h(
      "div",
      attrs,
      h("a", { class: "tn-channel-link", href: channel.href, title: channel.name }, avatarNode(channel), h("span", { class: "tn-channel-name", text: channel.name })),
      channel.locked ? h("span", { class: "tn-lock", title: "已锁定" }, icon("lock", 13)) : null,
      h(
        "button",
        { type: "button", class: "tn-move-btn", "data-tn-move": channel.id, title: "移动到文件夹", "aria-label": `移动 ${channel.name}` },
        icon("folderMove", 16),
      ),
    );
  }

  function renderFolderNode(folder, depth) {
    const lib = state.library;
    const children = Core.childFolders(lib.folders, folder.id);
    const direct = Object.values(lib.channels).filter((c) => c.folderId === folder.id && c.subscribed !== false);
    const hasItems = children.length > 0 || direct.length > 0;
    const expanded = hasItems && state.expanded.has(folder.id);
    const count = Core.folderCount(lib, folder.id);
    const chevron = hasItems
      ? h(
          "button",
          {
            type: "button",
            class: "tn-chevron",
            "data-tn-toggle": folder.id,
            "aria-label": `${expanded ? "折叠" : "展开"} ${folder.name}`,
            "aria-expanded": String(expanded),
          },
          icon(expanded ? "chevronDown" : "chevronRight", 16),
        )
      : h("span", { class: "tn-chevron is-leaf", "aria-hidden": "true" });
    const row = h(
      "div",
      { class: "tn-folder-row", style: `--depth:${depth}` },
      chevron,
      h(
        "button",
        { type: "button", class: "tn-folder-main", "data-tn-folder": folder.id, title: folder.name },
        h("span", { class: "tn-folder-glyph" }, icon(expanded ? "folderOpen" : "folder", 20)),
        h("span", { class: "tn-folder-name", text: folder.name }),
        h("span", { class: "tn-count", text: String(count) }),
      ),
    );
    const node = h("div", { class: "tn-node" }, row);
    if (expanded) {
      const nested = h("div", { class: "tn-children" });
      for (const child of children) nested.appendChild(renderFolderNode(child, depth + 1));
      for (const channel of direct) nested.appendChild(renderChannel(channel, depth + 1));
      node.appendChild(nested);
    }
    return node;
  }

  function ensureExpandedForChannels() {
    for (const folder of state.library.folders) {
      if (Core.folderCount(state.library, folder.id) > 0) state.expanded.add(folder.id);
    }
  }

  function navItem(href, iconName, label) {
    return h("a", { class: "tn-nav-item", href }, icon(iconName, 22), h("span", { text: label }));
  }

  function renderPanel() {
    const panel = document.getElementById("tubenest-panel");
    if (!panel) return;
    const lib = state.library;
    const channels = subscribedChannels();
    const inbox = channels.filter((c) => !c.folderId);
    const fragment = document.createDocumentFragment();
    fragment.appendChild(
      h(
        "nav",
        { class: "tn-nav" },
        navItem("/", "home", "首页"),
        navItem("/shorts", "shorts", "Shorts"),
        navItem("/feed/subscriptions", "subscriptions", "订阅"),
      ),
    );
    fragment.appendChild(h("div", { class: "tn-divider" }));
    fragment.appendChild(
      h(
        "div",
        { class: "tn-head" },
        h("span", { class: "tn-title", text: "订阅文件夹" }),
        h(
          "div",
          { class: "tn-head-actions" },
          h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "refresh", title: "重新扫描", "aria-label": "重新扫描" }, icon("refresh", 18)),
          h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "open-manager", title: "打开整理中心", "aria-label": "打开整理中心" }, icon("openInNew", 18)),
          h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "restore", title: "恢复原生侧边栏", "aria-label": "恢复原生侧边栏" }, icon("x", 18)),
        ),
      ),
    );
    fragment.appendChild(
      h(
        "button",
        { type: "button", class: "tn-scope-row", "data-tn-action": "expand-all" },
        icon("layers", 20),
        h("span", { class: "tn-scope-name", text: "全部订阅" }),
        h("span", { class: "tn-count", text: String(channels.length) }),
      ),
    );
    fragment.appendChild(
      h(
        "button",
        { type: "button", class: `tn-scope-row ${state.showInbox ? "is-active" : ""}`, "data-tn-action": "toggle-inbox" },
        icon("inbox", 20),
        h("span", { class: "tn-scope-name", text: "未分类" }),
        h("span", { class: `tn-count ${inbox.length ? "has-items" : ""}`, text: String(inbox.length) }),
      ),
    );
    if (state.showInbox) {
      const list = h("div", { class: "tn-inbox-list" });
      for (const channel of inbox) list.appendChild(renderChannel(channel));
      fragment.appendChild(list);
    }
    const tree = h("div", { class: "tn-tree" });
    for (const folder of Core.topFolders(lib.folders)) tree.appendChild(renderFolderNode(folder, 0));
    fragment.appendChild(tree);
    if (channels.length === 0) fragment.appendChild(h("div", { class: "tn-empty", text: "未检测到订阅频道" }));
    fragment.appendChild(h("div", { class: "tn-divider" }));
    fragment.appendChild(
      h(
        "nav",
        { class: "tn-nav" },
        navItem("/feed/you", "user", "您"),
        navItem("/feed/history", "clock", "历史记录"),
        navItem("/playlist?list=WL", "playSquare", "稍后观看"),
        navItem("/playlist?list=LL", "thumbsUp", "赞过的视频"),
      ),
    );
    panel.replaceChildren(fragment);
  }

  function flattenFolders(folders, parentId = null, depth = 0, out = []) {
    for (const folder of Core.childFolders(folders, parentId)) {
      out.push({ folder, depth });
      flattenFolders(folders, folder.id, depth + 1, out);
    }
    return out;
  }

  function ensureModalRoot() {
    let root = document.getElementById("tubenest-modal-root");
    if (!root) {
      root = h("div", { id: "tubenest-modal-root" });
      document.body.appendChild(root);
    }
    return root;
  }

  function renderMoveDialog() {
    const root = ensureModalRoot();
    if (!state.moveChannelId) {
      root.replaceChildren();
      return;
    }
    const channel = state.library.channels[state.moveChannelId];
    if (!channel) {
      state.moveChannelId = null;
      root.replaceChildren();
      return;
    }
    const list = h("div", { class: "tn-modal-list" });
    list.appendChild(
      h(
        "button",
        { type: "button", class: `tn-target-row ${!channel.folderId ? "is-current" : ""}`, "data-tn-target": "" },
        h("span", { class: "tn-folder-glyph" }, icon("inbox", 20)),
        h("span", { class: "tn-target-name", text: "未分类" }),
      ),
    );
    for (const { folder, depth } of flattenFolders(state.library.folders)) {
      list.appendChild(
        h(
          "button",
          {
            type: "button",
            class: `tn-target-row ${channel.folderId === folder.id ? "is-current" : ""}`,
            "data-tn-target": folder.id,
            style: `--depth:${depth}`,
          },
          h("span", { class: "tn-folder-glyph" }, icon("folder", 20)),
          h("span", { class: "tn-target-name", text: folder.name }),
          h("span", { class: "tn-count", text: String(Core.folderCount(state.library, folder.id)) }),
        ),
      );
    }
    const modal = h(
      "div",
      { class: "tn-modal", role: "dialog", "aria-modal": "true", "aria-label": "移动到文件夹" },
      h(
        "div",
        { class: "tn-modal-head" },
        h("span", { class: "tn-modal-title", text: "移动到文件夹" }),
        h("button", { type: "button", class: "tn-icon-btn", "data-tn-modal-close": "", title: "关闭", "aria-label": "关闭" }, icon("x", 18)),
      ),
      h("div", { class: "tn-modal-channel" }, avatarNode(channel), h("span", { class: "tn-modal-channel-name", text: channel.name, title: channel.name })),
      list,
    );
    const backdrop = h("div", { class: "tn-modal-backdrop", "data-tn-modal-backdrop": "" }, modal);
    root.replaceChildren(backdrop);
  }

  function closeMoveDialog() {
    state.moveChannelId = null;
    const root = document.getElementById("tubenest-modal-root");
    if (root) root.replaceChildren();
  }

  async function moveChannelTo(folderId) {
    const channelId = state.moveChannelId;
    if (!channelId) return;
    const res = await send({ type: "moveChannel", channelId, folderId: folderId || null });
    if (res.ok && res.state) {
      state.library = res.state;
      closeMoveDialog();
      renderPanel();
    }
  }

  function syncPanel() {
    const guide = document.querySelector("ytd-guide-renderer");
    let panel = document.getElementById("tubenest-panel");
    if (!guide) return;
    if (state.hidden) {
      guide.classList.remove("tubenest-active");
      if (panel) panel.style.display = "none";
      return;
    }
    if (!panel) {
      panel = h("div", { id: "tubenest-panel", role: "navigation", "aria-label": "订阅文件夹" });
      panel.addEventListener("click", async (event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target) return;
        const moveBtn = target.closest("[data-tn-move]");
        if (moveBtn) {
          state.moveChannelId = moveBtn.getAttribute("data-tn-move");
          renderMoveDialog();
          return;
        }
        const toggle = target.closest("[data-tn-toggle]");
        if (toggle) {
          const id = toggle.getAttribute("data-tn-toggle");
          if (state.expanded.has(id)) state.expanded.delete(id);
          else state.expanded.add(id);
          renderPanel();
          return;
        }
        const folder = target.closest("[data-tn-folder]");
        if (folder) {
          const id = folder.getAttribute("data-tn-folder");
          if (state.expanded.has(id)) state.expanded.delete(id);
          else state.expanded.add(id);
          renderPanel();
          return;
        }
        const action = target.closest("[data-tn-action]")?.getAttribute("data-tn-action");
        if (action === "restore") {
          state.hidden = true;
          syncPanel();
          return;
        }
        if (action === "refresh") {
          await refreshChannels(true);
          return;
        }
        if (action === "open-manager") {
          const res = await send({ type: "openManager" });
          if (!res.ok) window.open(chrome.runtime.getURL("manager.html"), "_blank", "noopener");
          return;
        }
        if (action === "toggle-inbox") {
          state.showInbox = !state.showInbox;
          renderPanel();
          return;
        }
        if (action === "expand-all") {
          ensureExpandedForChannels();
          state.showInbox = true;
          renderPanel();
        }
      });
      guide.appendChild(panel);
      renderPanel();
    } else if (panel.parentElement !== guide) {
      guide.appendChild(panel);
    }
    panel.style.display = "";
    guide.classList.add("tubenest-active");
  }

  async function refreshChannels(forceRender = false) {
    const expandedNow = maybeExpandNativeSubscriptions();
    if (expandedNow) await new Promise((resolve) => setTimeout(resolve, 650));
    let raw = extractFromGuide();
    if (raw.length === 0 && location.pathname.startsWith("/feed/channels")) raw = extractFromChannelsPage();
    const observed = Core.sanitizeObservedChannels(raw);
    const signature = observed.map((c) => `${c.id}\t${c.name}\t${c.avatar}`).join("|");
    if (signature !== state.lastSignature || forceRender) {
      const res = await send({ type: "syncChannels", channels: observed });
      if (res.ok && res.state) {
        state.library = res.state;
        state.lastSignature = signature;
        ensureExpandedForChannels();
        renderPanel();
      }
    }
    syncPanel();
  }

  async function waitForNativeGuide(maxMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      const root = guideRoot();
      if (root && root.querySelector('a[href^="/@"], a[href^="/channel/"]')) return true;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return false;
  }

  async function init() {
    const res = await send({ type: "getState" });
    if (res.ok && res.state) state.library = res.state;
    ensureExpandedForChannels();
    await waitForNativeGuide();
    await refreshChannels(true);
  }

  ensureModalRoot().addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.hasAttribute("data-tn-modal-backdrop") || target.closest("[data-tn-modal-close]")) {
      closeMoveDialog();
      return;
    }
    const option = target.closest("[data-tn-target]");
    if (option) moveChannelTo(option.getAttribute("data-tn-target"));
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes[STATE_KEY]?.newValue) return;
    state.library = Core.normalizeState(changes[STATE_KEY].newValue);
    renderPanel();
    if (state.moveChannelId) renderMoveDialog();
  });

  window.addEventListener("yt-navigate-finish", () => setTimeout(() => refreshChannels(true), 300));
  window.addEventListener("resize", syncPanel);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (state.moveChannelId) {
      closeMoveDialog();
      return;
    }
    state.hidden = true;
    syncPanel();
  });

  init();
  setInterval(() => refreshChannels(false), 2000);
})();
