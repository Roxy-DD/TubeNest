/* TubeNest content script：默认在所有 YouTube 页面注入嵌套订阅文件夹；?tubenest=0 可停用当前标签页会话。 */

(() => {
  "use strict";

  const DISABLED_KEY = "tubenest:disabled";
  const STATE_KEY = "tubenest:state:v1";
  const EXPANDED_KEY = "tubenest:sidebar-expanded:v1";
  const LOCALE_KEY = "tubenest-locale";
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
  const I18n = globalThis.TubeNestI18n;
  const t = (key, vars) => (I18n ? I18n.t(key, vars) : key);
  if (!Core) return;

  const state = {
    library: Core.createInitialState(),
    expanded: new Set(),
    showInbox: false,
    hidden: false,
    search: "",
    moveSearch: "",
    lastSignature: "",
    moveChannelId: null,
    pendingSync: false,
  };
  let fabEl = null;
  let saveExpandedTimer = null;
  let triedExpandNative = false;
  let expandedInitialized = false;
  let panelDom = null;
  let cachedGuideEl = null;
  let observedGuideEl = null;
  let nativeObserver = null;
  let nativeDebounceTimer = null;
  let panelRenderRaf = 0;
  let resizeRaf = 0;
  let refreshInFlight = null;
  let refreshAgain = false;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const iconTemplates = new Map();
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
    search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z", "m20 20-3.5-3.5"],
  };

  function icon(name, size = 20) {
    const key = `${name}:${size}`;
    let tpl = iconTemplates.get(key);
    if (tpl) return tpl.cloneNode(true);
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
    iconTemplates.set(key, svg);
    return svg.cloneNode(true);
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
    const actual = document.querySelector("ytd-guide-renderer");
    const candidates = [];
    if (actual) candidates.push(actual);
    if (cachedGuideEl?.isConnected && cachedGuideEl.tagName === "YTD-GUIDE-RENDERER") candidates.push(cachedGuideEl);
    candidates.push(document.querySelector("#guide"), document.querySelector("ytd-mini-guide-renderer"));
    const seen = new Set();
    for (const el of candidates) {
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const rect = el.getBoundingClientRect();
      if (rect.width >= 150 && rect.height >= 200) {
        if (el.tagName === "YTD-GUIDE-RENDERER") cachedGuideEl = el;
        return el;
      }
    }
    return null;
  }

  function nativeGuideElement() {
    const actual = document.querySelector("ytd-guide-renderer");
    if (actual) {
      cachedGuideEl = actual;
      return actual;
    }
    if (cachedGuideEl?.isConnected && cachedGuideEl.tagName === "YTD-GUIDE-RENDERER") return cachedGuideEl;
    return document.getElementById("guide");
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
    const root = nativeGuideElement() || guideRoot();
    if (!root) return [];
    const seen = new Set();
    const out = [];
    for (const a of root.querySelectorAll('a[href^="/@"], a[href^="/channel/"]')) {
      if (a.closest("#tubenest-panel")) continue;
      const href = a.getAttribute("href") || "";
      if (!href || seen.has(href)) continue;
      seen.add(href);
      out.push(channelFromGuideAnchor(a));
    }
    return out;
  }

  function findNativeExpanders(root) {
    const seen = new Set();
    const out = [];
    // Primary: YouTube's semantic collapsible entry expander (language-agnostic, works even while hidden).
    for (const el of root.querySelectorAll("ytd-guide-collapsible-entry-renderer #expander-item")) {
      if (el.closest("#tubenest-panel") || seen.has(el)) continue;
      const host = el.closest("ytd-guide-collapsible-entry-renderer");
      if (host && host.hasAttribute("expanded")) continue;
      seen.add(el);
      out.push(el);
    }
    if (out.length) return out;
    // Fallback: text matching across common locales including "Show N more" / "显示其余 N 项".
    const candidates = root.querySelectorAll('button, [role="button"], tp-yt-paper-item, a#endpoint');
    for (const el of candidates) {
      if (el.closest("#tubenest-panel") || seen.has(el)) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (/^(展开|展开更多|显示更多|显示其余\s*\d+\s*项|Show\s+more|Show\s+\d+\s+more|Show\s+all)$/i.test(text)) {
        seen.add(el);
        out.push(el);
      }
    }
    return out;
  }

  function maybeExpandNativeSubscriptions() {
    if (triedExpandNative) return false;
    const root = nativeGuideElement() || guideRoot();
    if (!root) return false;
    const expanders = findNativeExpanders(root);
    if (!expanders.length) return false;
    triedExpandNative = true;
    for (const expander of expanders) {
      const clickTarget = expander.querySelector("a#endpoint, tp-yt-paper-item, button") || expander;
      try {
        clickTarget.click();
      } catch {}
    }
    return true;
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

  const channelRowCache = new Map();
  const folderNodeCache = new Map();

  function avatarNode(channel) {
    if (channel.avatar) {
      return h(
        "span",
        { class: "tn-avatar" },
        h("img", { src: channel.avatar, alt: "", width: "24", height: "24", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" }),
      );
    }
    return h("span", { class: "tn-avatar tn-avatar-fallback", "aria-hidden": "true" }, icon("user", 16));
  }

  let activeChannelPathCache = "";

  function currentChannelPath() {
    const raw = location.pathname.replace(/\/+$/, "");
    const match = /^\/(@[^/?#]+|channel\/UC[\w-]+)/.exec(raw);
    return match ? match[0] : "";
  }

  function renderChannel(channel, depth = null) {
    const depthStyle = depth !== null ? `--depth:${depth}` : "";
    const isCurrent = activeChannelPathCache === channel.href;
    const sig = `${channel.name}\u0000${channel.href}\u0000${channel.avatar || ""}\u0000${channel.locked ? 1 : 0}\u0000${isCurrent ? 1 : 0}\u0000${depthStyle}`;
    const cached = channelRowCache.get(channel.id);
    if (cached && cached.sig === sig) return cached.el;
    const el = h(
      "div",
      { class: `tn-channel ${channel.locked ? "is-locked" : ""} ${isCurrent ? "is-current" : ""}`, "data-tn-channel": channel.id, ...(depthStyle ? { style: depthStyle } : {}) },
      h("a", { class: "tn-channel-link", href: channel.href, title: channel.name }, avatarNode(channel), h("span", { class: "tn-channel-name", text: channel.name })),
      channel.locked ? h("span", { class: "tn-lock", title: t("locked") }, icon("lock", 13)) : null,
      h(
        "button",
        { type: "button", class: "tn-move-btn", "data-tn-move": channel.id, title: t("moveToFolder"), "aria-label": t("moveChannelAria", { name: channel.name }) },
        icon("folderMove", 16),
      ),
    );
    channelRowCache.set(channel.id, { el, sig });
    return el;
  }

  function reconcileChildren(container, nodes) {
    const current = container.childNodes;
    let same = current.length === nodes.length;
    if (same) {
      for (let i = 0; i < nodes.length; i++) {
        if (current[i] !== nodes[i]) {
          same = false;
          break;
        }
      }
    }
    if (same) return;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const ref = container.childNodes[i] || null;
      if (ref !== node) container.insertBefore(node, ref);
    }
    while (container.childNodes.length > nodes.length) container.removeChild(container.lastChild);
  }

  function ensureFolderCacheEntry(folder) {
    let entry = folderNodeCache.get(folder.id);
    if (entry) return entry;
    const chevronSlot = h("span", { class: "tn-chevron-slot" });
    const glyphSlot = h("span", { class: "tn-folder-glyph" });
    const nameEl = h("span", { class: "tn-folder-name" });
    const countEl = h("span", { class: "tn-count" });
    const mainBtn = h("button", { type: "button", class: "tn-folder-main", "data-tn-folder": folder.id }, glyphSlot, nameEl, countEl);
    const rowEl = h("div", { class: "tn-folder-row", "data-tn-node": folder.id }, chevronSlot, mainBtn);
    const el = h("div", { class: "tn-node" }, rowEl);
    entry = { el, rowEl, mainBtn, chevronSlot, glyphSlot, nameEl, countEl, childrenEl: null, hasItems: null, expanded: null, glyphOpen: null, folderName: null, depth: null };
    folderNodeCache.set(folder.id, entry);
    return entry;
  }

  function renderFolderNode(folder, depth, libIndex) {
    const fIndex = libIndex.folderIndex;
    const children = fIndex.children.get(folder.id) || [];
    const directAll = libIndex.direct.get(folder.id) || [];
    const direct = directAll.filter((c) => c.subscribed !== false);
    const hasItems = children.length > 0 || direct.length > 0;
    const expanded = hasItems && state.expanded.has(folder.id);
    const count = libIndex.counts.get(folder.id) || 0;
    const entry = ensureFolderCacheEntry(folder);

    if (entry.depth !== depth) {
      entry.depth = depth;
      entry.rowEl.style.cssText = `--depth:${depth}`;
    }
    if (entry.hasItems !== hasItems) {
      entry.hasItems = hasItems;
      entry.chevronSlot.replaceChildren(
        hasItems
          ? h("button", { type: "button", class: "tn-chevron", "data-tn-toggle": folder.id }, icon(expanded ? "chevronDown" : "chevronRight", 16))
          : h("span", { class: "tn-chevron is-leaf", "aria-hidden": "true" }),
      );
      entry.expanded = null;
    }
    if (entry.expanded !== expanded || entry.folderName !== folder.name) {
      entry.expanded = expanded;
      entry.folderName = folder.name;
      const chevronBtn = entry.chevronSlot.firstElementChild;
      if (chevronBtn && chevronBtn.hasAttribute("data-tn-toggle")) {
        chevronBtn.setAttribute("aria-label", `${t(expanded ? "collapse" : "expand")} ${folder.name}`);
        chevronBtn.setAttribute("aria-expanded", String(expanded));
        chevronBtn.replaceChildren(icon(expanded ? "chevronDown" : "chevronRight", 16));
      }
    }
    if (entry.glyphOpen !== expanded) {
      entry.glyphOpen = expanded;
      entry.glyphSlot.replaceChildren(icon(expanded ? "folderOpen" : "folder", 20));
    }
    if (entry.mainBtn.title !== folder.name) entry.mainBtn.title = folder.name;
    if (entry.nameEl.textContent !== folder.name) entry.nameEl.textContent = folder.name;
    const countText = String(count);
    if (entry.countEl.textContent !== countText) entry.countEl.textContent = countText;

    if (expanded) {
      if (!entry.childrenEl) entry.childrenEl = h("div", { class: "tn-children" });
      const desired = [];
      for (const child of children) desired.push(renderFolderNode(child, depth + 1, libIndex));
      for (const channel of direct) desired.push(renderChannel(channel, depth + 1));
      reconcileChildren(entry.childrenEl, desired);
      if (entry.childrenEl.parentNode !== entry.el) entry.el.appendChild(entry.childrenEl);
    } else if (entry.childrenEl && entry.childrenEl.parentNode === entry.el) {
      entry.el.removeChild(entry.childrenEl);
    }
    return entry.el;
  }

  function saveExpandedState() {
    if (saveExpandedTimer) clearTimeout(saveExpandedTimer);
    saveExpandedTimer = setTimeout(() => {
      saveExpandedTimer = null;
      try {
        chrome.storage.local.set({ [EXPANDED_KEY]: [...state.expanded] });
      } catch {}
    }, 150);
  }

  async function loadExpandedState() {
    try {
      const data = await chrome.storage.local.get(EXPANDED_KEY);
      if (Array.isArray(data[EXPANDED_KEY])) {
        state.expanded = new Set(data[EXPANDED_KEY].filter((id) => typeof id === "string"));
        expandedInitialized = true;
      }
    } catch {}
  }

  function ensureInitialExpanded() {
    if (expandedInitialized) return;
    expandedInitialized = true;
    const libIndex = Core.getLibraryIndex(state.library);
    for (const folder of state.library.folders) {
      if ((libIndex.counts.get(folder.id) || 0) > 0) state.expanded.add(folder.id);
    }
  }

  function navItem(href, iconName, label) {
    return h("a", { class: "tn-nav-item", href }, icon(iconName, 22), h("span", { text: label }));
  }

  function ensurePanelShell(panel) {
    if (panelDom && panelDom.shell === panel) return;
    const topNav = h(
      "nav",
      { class: "tn-nav" },
      navItem("/", "home", t("navHome")),
      navItem("/shorts", "shorts", t("navShorts")),
      navItem("/feed/subscriptions", "subscriptions", t("navSubs")),
    );
    const divider1 = h("div", { class: "tn-divider" });
    const head = h(
      "div",
      { class: "tn-head" },
      h("span", { class: "tn-title", text: t("sidebarTitle") }),
      h(
        "div",
        { class: "tn-head-actions" },
        h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "refresh", title: location.pathname.startsWith("/feed/channels") ? t("fullSync") : t("refresh"), "aria-label": t("refresh") }, icon("refresh", 18)),
        h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "open-manager", title: t("openManager"), "aria-label": t("openManager") }, icon("openInNew", 18)),
        h("button", { type: "button", class: "tn-icon-btn", "data-tn-action": "restore", title: t("restoreNative"), "aria-label": t("restoreNative") }, icon("x", 18)),
      ),
    );
    const searchInput = h("input", {
      type: "search",
      class: "tn-sidebar-search-input",
      placeholder: t("searchSidebarPlaceholder"),
      autocomplete: "off",
      spellcheck: "false",
      "aria-label": t("searchSidebarAria"),
    });
    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      renderPanel();
    });
    const searchWrap = h("div", { class: "tn-sidebar-search" }, icon("search", 15), searchInput);
    const totalCountEl = h("span", { class: "tn-count" });
    const allBtn = h("button", { type: "button", class: "tn-scope-row", "data-tn-action": "expand-all", title: t("allSubscriptionsTitle") }, icon("layers", 20), h("span", { class: "tn-scope-name", text: t("allSubscriptions") }), totalCountEl);
    const inboxCountEl = h("span", { class: "tn-count" });
    const inboxBtn = h("button", { type: "button", class: "tn-scope-row", "data-tn-action": "toggle-inbox" }, icon("inbox", 20), h("span", { class: "tn-scope-name", text: t("unclassified") }), inboxCountEl);
    const inboxList = h("div", { class: "tn-inbox-list" });
    const searchResults = h("div", { class: "tn-inbox-list tn-search-results" });
    const tree = h("div", { class: "tn-tree" });
    const empty = h("div", { class: "tn-empty", text: t("emptySubs") });
    const divider2 = h("div", { class: "tn-divider" });
    const bottomNav = h(
      "nav",
      { class: "tn-nav" },
      navItem("/feed/you", "user", t("navYou")),
      navItem("/feed/history", "clock", t("navHistory")),
      navItem("/playlist?list=WL", "playSquare", t("navWatchLater")),
      navItem("/playlist?list=LL", "thumbsUp", t("navLiked")),
    );
    panelDom = {
      shell: panel,
      staticNodes: [topNav, divider1, head, searchWrap, allBtn, inboxBtn],
      tailNodes: [divider2, bottomNav],
      searchInput,
      searchResults,
      totalCountEl,
      inboxCountEl,
      inboxBtn,
      inboxList,
      tree,
      empty,
    };
    panel.replaceChildren(topNav, divider1, head, searchWrap, allBtn, inboxBtn, tree, divider2, bottomNav);
  }

  function renderPanel() {
    const panel = document.getElementById("tubenest-panel");
    if (!panel) return;
    ensurePanelShell(panel);
    activeChannelPathCache = currentChannelPath();
    const libIndex = Core.getLibraryIndex(state.library);
    const channels = [];
    for (const c of Object.values(state.library.channels)) {
      if (c.subscribed !== false) channels.push(c);
    }
    const inbox = [];
    for (const c of channels) if (!c.folderId) inbox.push(c);

    const totalText = String(channels.length);
    if (panelDom.totalCountEl.textContent !== totalText) panelDom.totalCountEl.textContent = totalText;
    const inboxText = String(inbox.length);
    if (panelDom.inboxCountEl.textContent !== inboxText) panelDom.inboxCountEl.textContent = inboxText;
    panelDom.inboxCountEl.classList.toggle("has-items", inbox.length > 0);
    panelDom.inboxBtn.classList.toggle("is-active", state.showInbox);

    const desired = [...panelDom.staticNodes];
    const query = state.search.trim().toLowerCase();
    if (query) {
      const matched = channels.filter((c) => {
        const path = c.folderId ? Core.folderPathText(state.library.folders, c.folderId) : t("unclassified");
        return `${c.name} ${c.handle || ""} ${path}`.toLowerCase().includes(query);
      });
      if (matched.length) {
        reconcileChildren(panelDom.searchResults, matched.map((c) => renderChannel(c, null)));
      } else {
        panelDom.searchResults.replaceChildren(h("div", { class: "tn-empty", text: t("noMatchedSubs") }));
      }
      desired.push(panelDom.searchResults);
    } else {
      if (state.showInbox) {
        const inboxNodes = inbox.map((c) => renderChannel(c, null));
        reconcileChildren(panelDom.inboxList, inboxNodes);
        desired.push(panelDom.inboxList);
      }
      desired.push(panelDom.tree);
      const treeNodes = Core.topFolders(state.library.folders).map((folder) => renderFolderNode(folder, 0, libIndex));
      reconcileChildren(panelDom.tree, treeNodes);
      if (channels.length === 0) desired.push(panelDom.empty);
    }
    desired.push(...panelDom.tailNodes);
    reconcileChildren(panelDom.shell, desired);

    // Prune caches for channels/folders that no longer exist.
    const channelIds = new Set(Object.keys(state.library.channels));
    for (const id of channelRowCache.keys()) {
      if (!channelIds.has(id)) channelRowCache.delete(id);
    }
    const folderIds = new Set(state.library.folders.map((f) => f.id));
    for (const id of folderNodeCache.keys()) {
      if (!folderIds.has(id)) folderNodeCache.delete(id);
    }
  }

  function schedulePanelRender() {
    if (panelRenderRaf) return;
    const run = () => {
      panelRenderRaf = 0;
      renderPanel();
      if (state.moveChannelId) renderMoveDialog();
    };
    if (typeof requestAnimationFrame === "function") panelRenderRaf = requestAnimationFrame(run);
    else panelRenderRaf = setTimeout(run, 16);
  }

  function applyLibrary(next, { immediate = false } = {}) {
    if (!next || next === state.library) return false;
    state.library = next;
    ensureInitialExpanded();
    if (immediate) {
      renderPanel();
      if (state.moveChannelId) renderMoveDialog();
    } else {
      schedulePanelRender();
    }
    return true;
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
    const allFolders = flattenFolders(state.library.folders);
    const q = state.moveSearch.trim().toLowerCase();
    const list = h("div", { class: "tn-modal-list" });
    if (!q || t("unclassified").toLowerCase().includes(q)) {
      list.appendChild(
        h(
          "button",
          { type: "button", class: `tn-target-row ${!channel.folderId ? "is-current" : ""}`, "data-tn-target": "" },
          h("span", { class: "tn-folder-glyph" }, icon("inbox", 20)),
          h("span", { class: "tn-target-name", text: t("unclassified") }),
        ),
      );
    }
    for (const { folder, depth } of allFolders) {
      if (q && !Core.folderPathText(state.library.folders, folder.id).toLowerCase().includes(q)) continue;
      list.appendChild(
        h(
          "button",
          {
            type: "button",
            class: `tn-target-row ${channel.folderId === folder.id ? "is-current" : ""}`,
            "data-tn-target": folder.id,
            style: `--depth:${q ? 0 : depth}`,
          },
          h("span", { class: "tn-folder-glyph" }, icon("folder", 20)),
          h("span", { class: "tn-target-name", text: q ? Core.folderPathText(state.library.folders, folder.id) : folder.name }),
          h("span", { class: "tn-count", text: String(Core.folderCount(state.library, folder.id)) }),
        ),
      );
    }
    let searchNode = null;
    if (allFolders.length > 6) {
      const input = h("input", {
        type: "search",
        class: "tn-modal-search-input",
        placeholder: t("searchFolders"),
        value: state.moveSearch,
        autocomplete: "off",
      });
      input.addEventListener("input", () => {
        state.moveSearch = input.value;
        const pos = input.selectionStart ?? input.value.length;
        renderMoveDialog();
        const nextInput = document.querySelector(".tn-modal-search-input");
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
      searchNode = h("div", { class: "tn-modal-search" }, icon("search", 15), input);
    }
    const quickInput = h("input", {
      type: "text",
      class: "tn-quick-folder-input",
      placeholder: t("quickCreatePlaceholder"),
      maxlength: "40",
      autocomplete: "off",
    });
    const quickBtn = h("button", { type: "button", class: "tn-quick-folder-btn", text: t("createAndMove") });
    const doQuickCreate = async () => {
      const name = quickInput.value.trim();
      if (!name || !state.moveChannelId) return;
      const channelId = state.moveChannelId;
      const created = await send({ type: "createFolder", name, parentId: null });
      if (!created.ok || !created.folder) return;
      const moved = await send({ type: "moveChannel", channelId, folderId: created.folder.id });
      if (moved.ok && moved.state) {
        state.expanded.add(created.folder.id);
        saveExpandedState();
        closeMoveDialog();
        applyLibrary(moved.state, { immediate: true });
      }
    };
    quickBtn.addEventListener("click", doQuickCreate);
    quickInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        doQuickCreate();
      }
    });
    const quickCreateRow = h("div", { class: "tn-quick-folder" }, quickInput, quickBtn);
    const modal = h(
      "div",
      { class: "tn-modal", role: "dialog", "aria-modal": "true", "aria-label": t("moveToFolder") },
      h(
        "div",
        { class: "tn-modal-head" },
        h("span", { class: "tn-modal-title", text: t("moveToFolder") }),
        h("button", { type: "button", class: "tn-icon-btn", "data-tn-modal-close": "", title: t("close"), "aria-label": t("close") }, icon("x", 18)),
      ),
      h("div", { class: "tn-modal-channel" }, avatarNode(channel), h("span", { class: "tn-modal-channel-name", text: channel.name, title: channel.name })),
      searchNode,
      list,
      quickCreateRow,
    );
    const backdrop = h("div", { class: "tn-modal-backdrop", "data-tn-modal-backdrop": "" }, modal);
    root.replaceChildren(backdrop);
  }

  function closeMoveDialog() {
    state.moveChannelId = null;
    state.moveSearch = "";
    const root = document.getElementById("tubenest-modal-root");
    if (root) root.replaceChildren();
  }

  async function moveChannelTo(folderId) {
    const channelId = state.moveChannelId;
    if (!channelId) return;
    const res = await send({ type: "moveChannel", channelId, folderId: folderId || null });
    if (res.ok && res.state) {
      closeMoveDialog();
      applyLibrary(res.state, { immediate: true });
    }
  }

  function expandAllWithItems() {
    const libIndex = Core.getLibraryIndex(state.library);
    for (const folder of state.library.folders) {
      if ((libIndex.counts.get(folder.id) || 0) > 0) state.expanded.add(folder.id);
    }
  }

  function handlePanelClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const moveBtn = target.closest("[data-tn-move]");
    if (moveBtn) {
      state.moveChannelId = moveBtn.getAttribute("data-tn-move");
      renderMoveDialog();
      return;
    }
    const toggle = target.closest("[data-tn-toggle]");
    const folder = toggle ? null : target.closest("[data-tn-folder]");
    const folderId = toggle ? toggle.getAttribute("data-tn-toggle") : folder ? folder.getAttribute("data-tn-folder") : null;
    if (folderId) {
      if (state.expanded.has(folderId)) state.expanded.delete(folderId);
      else state.expanded.add(folderId);
      saveExpandedState();
      renderPanel();
      return;
    }
    const action = target.closest("[data-tn-action]")?.getAttribute("data-tn-action");
    if (action === "restore") {
      state.hidden = true;
      if (nativeDebounceTimer) {
        clearTimeout(nativeDebounceTimer);
        nativeDebounceTimer = null;
      }
      syncPanel();
      return;
    }
    if (action === "refresh") {
      refreshChannels(true);
      return;
    }
    if (action === "open-manager") {
      send({ type: "openManager" }).then((res) => {
        if (!res.ok) window.open(chrome.runtime.getURL("manager.html"), "_blank", "noopener");
      });
      return;
    }
    if (action === "toggle-inbox") {
      state.showInbox = !state.showInbox;
      renderPanel();
      return;
    }
    if (action === "expand-all") {
      const libIndex = Core.getLibraryIndex(state.library);
      const nonEmpty = state.library.folders.filter((f) => (libIndex.counts.get(f.id) || 0) > 0);
      const allExpanded = nonEmpty.length > 0 && nonEmpty.every((f) => state.expanded.has(f.id));
      if (allExpanded) {
        state.expanded.clear();
        state.showInbox = false;
      } else {
        expandAllWithItems();
        state.showInbox = true;
      }
      saveExpandedState();
      renderPanel();
    }
  }

  function syncFab() {
    if (state.hidden) {
      if (!fabEl) {
        fabEl = h(
          "button",
          { id: "tubenest-fab", type: "button", title: t("fabTitle"), "aria-label": t("fabTitle") },
          icon("folder", 16),
          h("span", { text: "TubeNest" }),
        );
        fabEl.addEventListener("click", () => {
          state.hidden = false;
          syncPanel();
          if (state.pendingSync) {
            state.pendingSync = false;
            refreshChannels(false);
          }
        });
      }
      if (!fabEl.isConnected && document.body) document.body.appendChild(fabEl);
    } else if (fabEl && fabEl.isConnected) {
      fabEl.remove();
    }
  }

  function syncPanel() {
    syncFab();
    // Only mount inside the real native guide renderer; the outer #guide drawer
    // can exist before ytd-guide-renderer is upgraded and would bypass our CSS/observers.
    const guide = document.querySelector("ytd-guide-renderer");
    let panel = document.getElementById("tubenest-panel");
    if (!guide) return;
    if (state.hidden) {
      if (guide.classList.contains("tubenest-active")) guide.classList.remove("tubenest-active");
      if (panel && panel.style.display !== "none") panel.style.display = "none";
      return;
    }
    if (!panel) {
      panel = h("div", { id: "tubenest-panel", role: "navigation", "aria-label": t("sidebarTitle") });
      panel.addEventListener("click", handlePanelClick);
      guide.appendChild(panel);
      renderPanel();
    } else if (panel.parentElement !== guide) {
      guide.appendChild(panel);
    }
    if (panel.style.display) panel.style.display = "";
    if (!guide.classList.contains("tubenest-active")) guide.classList.add("tubenest-active");
  }

  async function runRefreshOnce(forceSync) {
    const expandedNow = maybeExpandNativeSubscriptions();
    if (expandedNow) await new Promise((resolve) => setTimeout(resolve, 650));
    ensureNativeObserver();
    let raw = extractFromGuide();
    let isChannelsPageFull = false;
    if (location.pathname.startsWith("/feed/channels")) {
      const fromPage = extractFromChannelsPage();
      if (fromPage.length > 0 && (raw.length === 0 || forceSync)) {
        raw = fromPage;
        isChannelsPageFull = Boolean(forceSync);
      }
    }
    const observed = Core.sanitizeObservedChannels(raw);
    const signature = observed.map((c) => `${c.id}\t${c.name}\t${c.avatar}`).join("|");
    if (signature !== state.lastSignature || (forceSync && observed.length > 0)) {
      const res = await send({ type: "syncChannels", channels: observed, fullSync: isChannelsPageFull });
      if (res.ok && res.state) {
        state.lastSignature = signature;
        applyLibrary(res.state);
      }
    }
    syncPanel();
  }

  function refreshChannels(forceSync = false) {
    if (state.hidden || (!forceSync && document.visibilityState === "hidden")) {
      state.pendingSync = true;
      return Promise.resolve();
    }
    if (refreshInFlight) {
      if (forceSync) refreshAgain = true;
      return refreshInFlight;
    }
    refreshInFlight = (async () => {
      try {
        await runRefreshOnce(forceSync);
        while (refreshAgain) {
          refreshAgain = false;
          await runRefreshOnce(false);
        }
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  }

  function scheduleNativeRefresh(delay = 400) {
    if (state.hidden || document.visibilityState === "hidden") {
      state.pendingSync = true;
      return;
    }
    if (nativeDebounceTimer) clearTimeout(nativeDebounceTimer);
    nativeDebounceTimer = setTimeout(() => {
      nativeDebounceTimer = null;
      refreshChannels(false);
    }, delay);
  }

  function ensureNativeObserver() {
    if (typeof MutationObserver !== "function") return;
    const guide = document.querySelector("ytd-guide-renderer") || document.getElementById("guide");
    if (!guide) return;
    if (nativeObserver && observedGuideEl === guide) return;
    if (!nativeObserver) nativeObserver = new MutationObserver(onNativeMutations);
    else nativeObserver.disconnect();
    observedGuideEl = guide;
    nativeObserver.observe(guide, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "srcset", "disable-upgrade"],
    });
  }

  function onNativeMutations(records) {
    const guide = observedGuideEl;
    if (!guide || state.hidden || document.visibilityState === "hidden") return;
    for (const record of records) {
      const t = record.target;
      if (!t || !guide.contains(t)) continue;
      const el = t.nodeType === 1 ? t : t.parentElement;
      if (el && el.closest("#tubenest-panel, #tubenest-modal-root")) continue;
      scheduleNativeRefresh(400);
      return;
    }
  }

  function waitForNativeGuide(maxMs = 12000) {
    const found = () => {
      const root = document.querySelector("ytd-guide-renderer");
      return Boolean(root && root.querySelector('a[href^="/@"], a[href^="/channel/"]'));
    };
    if (found()) return Promise.resolve(true);
    if (typeof MutationObserver !== "function") return Promise.resolve(false);
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        observer.disconnect();
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), maxMs);
      const observer = new MutationObserver(() => {
        if (document.querySelector("ytd-guide-renderer") && found()) finish(true);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    });
  }

  async function init() {
    const [res] = await Promise.all([send({ type: "getState" }), loadExpandedState(), I18n ? I18n.syncFromStorage() : Promise.resolve()]);
    if (res.ok && res.state) state.library = res.state;
    ensureInitialExpanded();
    syncPanel();
    await waitForNativeGuide();
    await refreshChannels(true);
    syncPanel();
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
    if (areaName !== "local") return;
    if (changes[LOCALE_KEY] && I18n) {
      I18n.syncFromStorage().then(() => {
        panelDom = null;
        const panel = document.getElementById("tubenest-panel");
        if (panel) {
          ensurePanelShell(panel);
          renderPanel();
        }
        if (state.moveChannelId) renderMoveDialog();
      });
    }
    if (changes[STATE_KEY]?.newValue) {
      applyLibrary(changes[STATE_KEY].newValue);
    }
  });

  window.addEventListener("yt-navigate-finish", () => {
    setTimeout(() => {
      if (state.hidden) return;
      syncPanel();
      renderPanel();
      refreshChannels(false);
    }, 350);
  });
  window.addEventListener(
    "resize",
    () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        syncPanel();
      });
    },
    { passive: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.pendingSync && !state.hidden) {
      state.pendingSync = false;
      refreshChannels(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (state.moveChannelId) {
      closeMoveDialog();
    }
  });

  init();
})();
