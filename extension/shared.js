/* TubeNest 共享逻辑：默认数据、频道分类规则、文件夹树、AI 任务与方案校验。 */

(function (global) {
  "use strict";

  const DEFAULT_FOLDERS = [
    { id: "tech", name: "科技与数码", parentId: null, order: 1 },
    { id: "hardware", name: "硬件与评测", parentId: "tech", order: 1 },
    { id: "dev", name: "编程开发", parentId: "tech", order: 2 },
    { id: "ai", name: "AI 与大模型", parentId: "tech", order: 3 },
    { id: "learn", name: "学习与知识", parentId: null, order: 2 },
    { id: "science", name: "科学与自然", parentId: "learn", order: 1 },
    { id: "history", name: "历史与人文", parentId: "learn", order: 2 },
    { id: "methods", name: "学习方法", parentId: "learn", order: 3 },
    { id: "life", name: "生活与娱乐", parentId: null, order: 3 },
    { id: "music", name: "影音与音乐", parentId: "life", order: 1 },
    { id: "game", name: "游戏", parentId: "life", order: 2 },
    { id: "lifestyle", name: "生活方式", parentId: "life", order: 3 },
    { id: "create", name: "设计创作", parentId: null, order: 4 },
    { id: "design", name: "视觉与版式", parentId: "create", order: 1 },
    { id: "photo", name: "摄影与光影", parentId: "create", order: 2 },
    { id: "business", name: "新闻与商业", parentId: null, order: 5 },
    { id: "news", name: "新闻与城市", parentId: "business", order: 1 },
    { id: "startups", name: "商业与创业", parentId: "business", order: 2 },
  ];

  const RULES = [
    { folderId: "hardware", re: /(dronebot|andreas\s*spiess|esp32|arduino|raspberry|electronics|hardware|maker|solder|oscilloscope|sdr|电路|电子|硬件|单片机|嵌入式|开发板|拆解|评测|相机|镜头)/i },
    { folderId: "dev", re: /(programming|coding|code|developer|software|algorithm|javascript|typescript|python|rust|java|c\+\+|linux|git|编程|代码|开发|算法|程序员)/i },
    { folderId: "ai", re: /(artificial intelligence|\bai\b|llm|gpt|claude|deep learning|machine learning|neural|大模型|人工智能|机器学习|深度学习)/i },
    { folderId: "science", re: /(3blue1brown|khan academy|crashcourse|science|physics|math|chemistry|biology|astronomy|space|nature|科学|物理|数学|化学|天文|自然)/i },
    { folderId: "history", re: /(history|museum|historical|philosophy|历史|人文|哲学|博物馆)/i },
    { folderId: "methods", re: /(lecture|course|learn|study|education|university|mit|stanford|harvard|课程|学习|教学|大学|讲座|教程)/i },
    { folderId: "music", re: /(official|music|band|singer|song|vocal|aimer|yoasobi|音乐|乐队|歌手|官方|现场|演唱会)/i },
    { folderId: "game", re: /(gaming|gamer|game|playstation|xbox|nintendo|steam|游戏|电竞|主机)/i },
    { folderId: "lifestyle", re: /(cooking|cook|recipe|food|travel|vlog|life|日常|美食|旅行|生活|探店)/i },
    { folderId: "design", re: /(design|illustration|typography|graphic|motion|设计|插画|版式|动效)/i },
    { folderId: "photo", re: /(photography|photo|camera|镜头|摄影|相机)/i },
    { folderId: "news", re: /(news|daily|journal|早报|新闻|周刊|时报|观察)/i },
    { folderId: "startups", re: /(business|startup|finance|invest|money|商业|创业|金融|投资|经济)/i },
  ];

  const SYSTEM_CHANNEL_IDS = new Set([
    "UC-9-kyTW8ZkZNDHQJ6FgpwQ", // 音乐
    "UC4R8DWoMoI7CAwX8_LjQHig", // 直播
  ]);

  const MAX_FOLDERS = 500;
  const MAX_CHANNELS = 5000;
  const MAX_NAME = 80;
  const collator = typeof Intl !== "undefined" ? new Intl.Collator("zh-CN") : null;

  function compareNames(a, b) {
    return collator ? collator.compare(a, b) : String(a).localeCompare(String(b));
  }

  function sortFolders(list) {
    return list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || compareNames(a.name, b.name));
  }

  function now() {
    return Date.now();
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function safeId(value, max = 160) {
    if (typeof value !== "string") return "";
    const s = value.trim();
    if (!s || s.length > max) return "";
    if (["__proto__", "prototype", "constructor"].includes(s)) return "";
    return s;
  }

  function cleanName(value, max = MAX_NAME) {
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  }

  function createInitialState() {
    const ts = now();
    return {
      version: 1,
      folders: DEFAULT_FOLDERS.map((folder) => ({ ...folder, createdAt: ts })),
      channels: {},
      updatedAt: ts,
    };
  }

  const customRuleCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  function compileCustomRules(customRules) {
    if (!Array.isArray(customRules) || !customRules.length) return [];
    if (customRuleCache) {
      const cached = customRuleCache.get(customRules);
      if (cached && cached.count === customRules.length) return cached.items;
    }
    const items = [];
    for (const rule of customRules) {
      if (!rule || !rule.folderId || !rule.keyword) continue;
      const kw = String(rule.keyword).trim().toLowerCase();
      if (kw) items.push({ kw, folderId: rule.folderId });
    }
    if (customRuleCache) customRuleCache.set(customRules, { count: customRules.length, items });
    return items;
  }

  function matchCustomRules(haystack, customRules) {
    const compiled = compileCustomRules(customRules);
    if (!compiled.length) return null;
    const lower = haystack.toLowerCase();
    for (const rule of compiled) {
      if (lower.includes(rule.kw)) return rule.folderId;
    }
    return null;
  }

  function classifyChannel(channel, customRules = null) {
    const haystack = `${channel?.name || ""} ${channel?.handle || ""}`;
    const customMatch = matchCustomRules(haystack, customRules);
    if (customMatch) return customMatch;
    for (const rule of RULES) {
      if (rule.re.test(haystack)) return rule.folderId;
    }
    return null;
  }

  function channelKeyFromHref(href) {
    if (typeof href !== "string") return "";
    const raw = href.trim();
    if (!/^\/(@[^/?#]+|channel\/UC[\w-]+)(?:[/?#]|$)/.test(raw)) return "";
    const key = raw.split(/[?#]/)[0].replace(/\/+$/, "");
    if (key.startsWith("/channel/")) {
      const channelId = key.slice("/channel/".length);
      if (SYSTEM_CHANNEL_IDS.has(channelId)) return "";
    }
    return key;
  }

  function sanitizeObservedChannel(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = channelKeyFromHref(raw.href) || safeId(raw.id);
    if (!id || (!id.startsWith("/@") && !id.startsWith("/channel/UC"))) return null;
    const name = cleanName(raw.name, 100);
    if (!name) return null;
    const avatar = typeof raw.avatar === "string" && /^https:\/\//.test(raw.avatar) ? raw.avatar.slice(0, 1000) : "";
    return {
      id,
      name,
      href: id,
      handle: typeof raw.handle === "string" ? raw.handle.slice(0, 100) : "",
      avatar,
    };
  }

  function sanitizeObservedChannels(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const raw of rawList) {
      const channel = sanitizeObservedChannel(raw);
      if (!channel || seen.has(channel.id)) continue;
      seen.add(channel.id);
      out.push(channel);
      if (out.length >= MAX_CHANNELS) break;
    }
    return out;
  }

  const folderIndexCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  const libraryIndexCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  function getFolderIndex(folders) {
    const list = Array.isArray(folders) ? folders : [];
    if (folderIndexCache) {
      const cached = folderIndexCache.get(list);
      if (cached && cached.count === list.length) return cached;
    }
    const byId = new Map();
    const children = new Map();
    for (const folder of list) {
      if (!folder || !folder.id) continue;
      if (!byId.has(folder.id)) byId.set(folder.id, folder);
      const key = folder.parentId || null;
      let bucket = children.get(key);
      if (!bucket) children.set(key, (bucket = []));
      bucket.push(folder);
    }
    for (const bucket of children.values()) sortFolders(bucket);
    const top = children.get(null) || [];
    // Cache full paths once per folder tree (cycle-safe).
    const pathNames = new Map();
    const pathText = new Map();
    const building = new Set();
    const buildPath = (id) => {
      if (pathNames.has(id)) return pathNames.get(id);
      const folder = byId.get(id);
      if (!folder || building.has(id)) return [];
      building.add(id);
      const parentPath = folder.parentId && byId.has(folder.parentId) ? buildPath(folder.parentId) : [];
      const names = [...parentPath, folder.name];
      building.delete(id);
      pathNames.set(id, names);
      pathText.set(id, names.join(" / "));
      return names;
    };
    for (const folder of list) if (folder?.id) buildPath(folder.id);
    const index = { count: list.length, byId, children, top, pathNames, pathText };
    if (folderIndexCache) folderIndexCache.set(list, index);
    return index;
  }

  function getDescendantsFromIndex(index, folderId) {
    const ids = new Set();
    const stack = [folderId];
    while (stack.length) {
      const current = stack.pop();
      if (ids.has(current)) continue;
      ids.add(current);
      const kids = index.children.get(current);
      if (kids) for (const child of kids) stack.push(child.id);
    }
    return ids;
  }

  function getLibraryIndex(state) {
    if (libraryIndexCache && state && typeof state === "object") {
      const cached = libraryIndexCache.get(state);
      if (cached && cached.folders === state.folders && cached.channels === state.channels) return cached;
    }
    const folderIndex = getFolderIndex(state.folders);
    const counts = new Map();
    const direct = new Map();
    const inbox = [];
    const channels = Object.values(state.channels || {});
    for (const channel of channels) {
      if (!channel?.folderId) inbox.push(channel);
      let bucket = direct.get(channel.folderId || null);
      if (!bucket) direct.set(channel.folderId || null, (bucket = []));
      bucket.push(channel);
      // Increment descendant counts up the ancestor chain (acyclic after normalize).
      let cursor = folderIndex.byId.get(channel.folderId);
      const seen = new Set();
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        counts.set(cursor.id, (counts.get(cursor.id) || 0) + 1);
        cursor = cursor.parentId ? folderIndex.byId.get(cursor.parentId) : null;
      }
    }
    const members = new Map();
    for (const folder of state.folders || []) {
      if (!folder?.id) continue;
      const desc = getDescendantsFromIndex(folderIndex, folder.id);
      const list = [];
      for (const id of desc) {
        const bucket = direct.get(id);
        if (bucket) for (const c of bucket) list.push(c);
      }
      members.set(folder.id, list);
    }
    const libIndex = { folders: state.folders, channels: state.channels, folderIndex, counts, direct, inbox, members };
    if (libraryIndexCache && state && typeof state === "object") libraryIndexCache.set(state, libIndex);
    return libIndex;
  }

  function topFolders(folders) {
    return getFolderIndex(folders).top;
  }

  function childFolders(folders, parentId) {
    return getFolderIndex(folders).children.get(parentId || null) || [];
  }

  function folderById(folders, id) {
    return getFolderIndex(folders).byId.get(id) || null;
  }

  function folderPath(folders, id) {
    const index = getFolderIndex(folders);
    const path = [];
    const seen = new Set();
    let current = index.byId.get(id) || null;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parentId ? index.byId.get(current.parentId) || null : null;
    }
    return path;
  }

  function folderPathNames(folders, id) {
    const cached = getFolderIndex(folders).pathNames.get(id);
    return cached ? cached.slice() : [];
  }

  function folderPathText(folders, id) {
    return getFolderIndex(folders).pathText.get(id) || "";
  }

  function descendantFolderIds(folders, id) {
    return getDescendantsFromIndex(getFolderIndex(folders), id);
  }

  function channelsInFolder(state, folderId) {
    return (getLibraryIndex(state).members.get(folderId) || []).slice();
  }

  function folderCount(state, folderId) {
    return getLibraryIndex(state).counts.get(folderId) || 0;
  }

  function normalizeState(raw) {
    const base = raw && typeof raw === "object" ? raw : {};
    const sourceFolders = Array.isArray(base.folders) ? base.folders : DEFAULT_FOLDERS;
    const folders = [];
    const ids = new Set();
    const folderMap = new Map();
    const ts = now();
    for (const folder of sourceFolders) {
      if (folders.length >= MAX_FOLDERS) break;
      if (!folder || typeof folder !== "object") continue;
      const id = safeId(folder.id, 100);
      const name = cleanName(folder.name, 60);
      if (!id || !name || ids.has(id)) continue;
      ids.add(id);
      folders.push({
        id,
        name,
        parentId: typeof folder.parentId === "string" && folder.parentId ? safeId(folder.parentId, 100) || null : null,
        order: Number.isFinite(folder.order) ? folder.order : folders.length + 1,
        createdAt: Number.isFinite(folder.createdAt) ? folder.createdAt : ts,
      });
      folderMap.set(id, folders[folders.length - 1]);
    }
    if (folders.length === 0) {
      for (const folder of DEFAULT_FOLDERS) {
        const item = { ...folder, createdAt: ts };
        folders.push(item);
        ids.add(folder.id);
        folderMap.set(folder.id, item);
      }
    }
    // Clear dangling parents and cycles.
    for (const folder of folders) {
      if (folder.parentId && (!ids.has(folder.parentId) || folder.parentId === folder.id)) folder.parentId = null;
    }
    for (const folder of folders) {
      const seen = new Set([folder.id]);
      let current = folder.parentId ? folderMap.get(folder.parentId) || null : null;
      while (current) {
        if (seen.has(current.id)) {
          folder.parentId = null;
          break;
        }
        seen.add(current.id);
        current = current.parentId ? folderMap.get(current.parentId) || null : null;
      }
    }
    const channels = {};
    const rawChannels = base.channels && typeof base.channels === "object" ? Object.values(base.channels) : [];
    let channelCount = 0;
    for (const channel of rawChannels) {
      if (channelCount >= MAX_CHANNELS) break;
      if (!channel || typeof channel !== "object") continue;
      const id = safeId(channel.id, 160);
      const name = cleanName(channel.name, 100);
      if (!id || !name || channels[id]) continue;
      channelCount += 1;
      const folderId = typeof channel.folderId === "string" && ids.has(channel.folderId) ? channel.folderId : null;
      channels[id] = {
        id,
        name,
        href: typeof channel.href === "string" && channel.href.startsWith("/") ? channel.href.slice(0, 300) : id,
        handle: typeof channel.handle === "string" ? channel.handle.slice(0, 100) : "",
        avatar: typeof channel.avatar === "string" && /^https:\/\//.test(channel.avatar) ? channel.avatar.slice(0, 1000) : "",
        folderId,
        locked: Boolean(channel.locked),
        source: ["rule", "ai", "manual", "none"].includes(channel.source) ? channel.source : folderId ? "rule" : "none",
        subscribed: channel.subscribed !== false,
        addedAt: Number.isFinite(channel.addedAt) ? channel.addedAt : ts,
        updatedAt: Number.isFinite(channel.updatedAt) ? channel.updatedAt : ts,
      };
    }
    return {
      version: 1,
      folders,
      channels,
      updatedAt: Number.isFinite(base.updatedAt) ? base.updatedAt : now(),
    };
  }

  function syncChannels(state, observedRaw, options = {}) {
    const observed = sanitizeObservedChannels(observedRaw);
    if (observed.length === 0) return { state, added: 0, updated: 0, unsubscribed: 0 };
    const customRules = options.customRules || null;
    const fullSync = Boolean(options.fullSync);
    let added = 0;
    let updated = 0;
    let unsubscribed = 0;
    const ts = now();
    const seenIds = new Set();
    let nextChannels = null;
    for (const item of observed) {
      seenIds.add(item.id);
      const existing = state.channels[item.id];
      if (existing) {
        if (
          existing.name !== item.name ||
          existing.handle !== item.handle ||
          existing.avatar !== item.avatar ||
          existing.href !== item.href ||
          existing.subscribed !== true
        ) {
          if (!nextChannels) nextChannels = { ...state.channels };
          nextChannels[item.id] = {
            ...existing,
            name: item.name,
            handle: item.handle,
            avatar: item.avatar,
            href: item.href,
            subscribed: true,
            updatedAt: ts,
          };
          updated += 1;
        }
      } else {
        const candidateFolder = classifyChannel(item, customRules);
        const folderId = candidateFolder && folderById(state.folders, candidateFolder) ? candidateFolder : null;
        if (!nextChannels) nextChannels = { ...state.channels };
        nextChannels[item.id] = {
          ...item,
          folderId,
          locked: false,
          source: folderId ? "rule" : "none",
          subscribed: true,
          addedAt: ts,
          updatedAt: ts,
        };
        added += 1;
      }
    }
    if (fullSync) {
      for (const existing of Object.values(state.channels)) {
        if (!seenIds.has(existing.id) && existing.subscribed !== false) {
          if (!nextChannels) nextChannels = { ...state.channels };
          nextChannels[existing.id] = { ...existing, subscribed: false, updatedAt: ts };
          unsubscribed += 1;
        }
      }
    }
    if (!added && !updated && !unsubscribed) return { state, added: 0, updated: 0, unsubscribed: 0 };
    const next = { ...state, channels: nextChannels, updatedAt: ts };
    return { state: next, added, updated, unsubscribed };
  }

  function nextFolderId(state) {
    let id;
    do {
      id = `f_${now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    } while (folderById(state.folders, id));
    return id;
  }

  function createFolder(state, name, parentId = null) {
    const clean = cleanName(name, 40);
    if (!clean) return { ok: false, error: "文件夹名称不能为空" };
    if (state.folders.length >= MAX_FOLDERS) return { ok: false, error: "文件夹数量已达上限" };
    if (parentId && !folderById(state.folders, parentId)) return { ok: false, error: "父文件夹不存在" };
    const siblings = childFolders(state.folders, parentId || null);
    const ts = now();
    const folder = {
      id: nextFolderId(state),
      name: clean,
      parentId: parentId || null,
      order: siblings.reduce((max, f) => Math.max(max, f.order ?? 0), 0) + 1,
      createdAt: ts,
    };
    const next = { ...state, folders: [...state.folders, folder], updatedAt: ts };
    return { ok: true, state: next, folder };
  }

  function renameFolder(state, id, name) {
    return updateFolder(state, id, { name });
  }

  function updateFolder(state, id, patch = {}) {
    const folder = folderById(state.folders, id);
    if (!folder) return { ok: false, error: "文件夹不存在" };
    let nextName = folder.name;
    if (patch.name !== undefined) {
      const clean = cleanName(patch.name, 40);
      if (!clean) return { ok: false, error: "文件夹名称不能为空" };
      nextName = clean;
    }
    let nextParentId = folder.parentId || null;
    if (patch.parentId !== undefined) {
      const rawParent = patch.parentId ? safeId(patch.parentId, 100) : null;
      if (rawParent && !folderById(state.folders, rawParent)) return { ok: false, error: "父文件夹不存在" };
      if (rawParent) {
        const descendants = descendantFolderIds(state.folders, id);
        if (descendants.has(rawParent)) return { ok: false, error: "不能把文件夹移动到自身或子文件夹下" };
      }
      nextParentId = rawParent;
    }
    if (folder.name === nextName && (folder.parentId || null) === nextParentId) {
      return { ok: true, state, unchanged: true };
    }
    const ts = now();
    let order = folder.order;
    if ((folder.parentId || null) !== nextParentId) {
      const siblings = childFolders(state.folders, nextParentId);
      order = siblings.reduce((max, f) => Math.max(max, f.order ?? 0), 0) + 1;
    }
    const next = {
      ...state,
      folders: state.folders.map((f) => (f.id === id ? { ...f, name: nextName, parentId: nextParentId, order } : f)),
      updatedAt: ts,
    };
    return { ok: true, state: next };
  }

  function batchMoveChannels(state, channelIds, folderId) {
    if (!Array.isArray(channelIds) || channelIds.length === 0) return { ok: false, error: "请先选择要移动的频道" };
    if (folderId && !folderById(state.folders, folderId)) return { ok: false, error: "目标文件夹不存在" };
    const targetFolderId = folderId || null;
    const source = targetFolderId ? "manual" : "none";
    const ts = now();
    let nextChannels = null;
    let moved = 0;
    const seen = new Set();
    for (const channelId of channelIds) {
      if (seen.has(channelId)) continue;
      seen.add(channelId);
      const channel = state.channels[channelId];
      if (!channel) continue;
      if (channel.folderId === targetFolderId && channel.source === source) continue;
      if (!nextChannels) nextChannels = { ...state.channels };
      nextChannels[channelId] = { ...channel, folderId: targetFolderId, source, updatedAt: ts };
      moved += 1;
    }
    if (!moved) return { ok: true, state, moved: 0, unchanged: true };
    return { ok: true, state: { ...state, channels: nextChannels, updatedAt: ts }, moved };
  }

  function batchSetLock(state, channelIds, locked) {
    if (!Array.isArray(channelIds) || channelIds.length === 0) return { ok: false, error: "请先选择频道" };
    const isLocked = Boolean(locked);
    const ts = now();
    let nextChannels = null;
    let changed = 0;
    const seen = new Set();
    for (const channelId of channelIds) {
      if (seen.has(channelId)) continue;
      seen.add(channelId);
      const channel = state.channels[channelId];
      if (!channel) continue;
      const source =
        isLocked && (channel.source === "rule" || channel.source === "ai" || channel.source === "none") ? "manual" : channel.source;
      if (channel.locked === isLocked && channel.source === source) continue;
      if (!nextChannels) nextChannels = { ...state.channels };
      nextChannels[channelId] = { ...channel, locked: isLocked, source, updatedAt: ts };
      changed += 1;
    }
    if (!changed) return { ok: true, state, changed: 0, unchanged: true };
    return { ok: true, state: { ...state, channels: nextChannels, updatedAt: ts }, changed };
  }

  function reapplyRules(state, customRules = null) {
    const ts = now();
    let nextChannels = null;
    let matched = 0;
    for (const channel of Object.values(state.channels)) {
      if (channel.locked || channel.folderId || channel.subscribed === false) continue;
      const folderId = classifyChannel(channel, customRules);
      if (!folderId || !folderById(state.folders, folderId)) continue;
      if (!nextChannels) nextChannels = { ...state.channels };
      nextChannels[channel.id] = { ...channel, folderId, source: "rule", updatedAt: ts };
      matched += 1;
    }
    if (!matched) return { ok: true, state, matched: 0, unchanged: true };
    return { ok: true, state: { ...state, channels: nextChannels, updatedAt: ts }, matched };
  }

  function deleteFolder(state, id) {
    const target = folderById(state.folders, id);
    if (!target) return { ok: false, error: "文件夹不存在" };
    const removedIds = descendantFolderIds(state.folders, id);
    const fallback = target.parentId || null;
    const ts = now();
    let nextChannels = null;
    let moved = 0;
    for (const channel of Object.values(state.channels)) {
      if (channel.folderId && removedIds.has(channel.folderId)) {
        if (!nextChannels) nextChannels = { ...state.channels };
        nextChannels[channel.id] = { ...channel, folderId: fallback, source: fallback ? "manual" : "none", updatedAt: ts };
        moved += 1;
      }
    }
    const next = {
      ...state,
      folders: state.folders.filter((f) => !removedIds.has(f.id)),
      channels: nextChannels || state.channels,
      updatedAt: ts,
    };
    return { ok: true, state: next, removedFolders: removedIds.size, movedChannels: moved };
  }

  function moveChannel(state, channelId, folderId) {
    const channel = state.channels[channelId];
    if (!channel) return { ok: false, error: "频道不存在" };
    if (folderId && !folderById(state.folders, folderId)) return { ok: false, error: "目标文件夹不存在" };
    const targetFolderId = folderId || null;
    const source = targetFolderId ? "manual" : "none";
    if (channel.folderId === targetFolderId && channel.source === source) return { ok: true, state, unchanged: true };
    const ts = now();
    const next = {
      ...state,
      channels: { ...state.channels, [channelId]: { ...channel, folderId: targetFolderId, source, updatedAt: ts } },
      updatedAt: ts,
    };
    return { ok: true, state: next };
  }

  function setLock(state, channelId, locked) {
    const channel = state.channels[channelId];
    if (!channel) return { ok: false, error: "频道不存在" };
    const isLocked = Boolean(locked);
    const source =
      isLocked && (channel.source === "rule" || channel.source === "ai" || channel.source === "none") ? "manual" : channel.source;
    if (channel.locked === isLocked && channel.source === source) return { ok: true, state, unchanged: true };
    const ts = now();
    const next = {
      ...state,
      channels: { ...state.channels, [channelId]: { ...channel, locked: isLocked, source, updatedAt: ts } },
      updatedAt: ts,
    };
    return { ok: true, state: next };
  }

  function exportLibrary(state) {
    return {
      format: "tubenest/library",
      version: 1,
      exportedAt: new Date().toISOString(),
      folders: clone(state.folders),
      channels: clone(state.channels),
    };
  }

  function validateLibrary(raw) {
    if (!raw || typeof raw !== "object" || raw.format !== "tubenest/library" || raw.version !== 1) {
      return { ok: false, error: "不是有效的 TubeNest 备份文件" };
    }
    if (!Array.isArray(raw.folders) || !raw.channels || typeof raw.channels !== "object") {
      return { ok: false, error: "备份文件缺少 folders 或 channels" };
    }
    return { ok: true, state: normalizeState({ folders: raw.folders, channels: raw.channels }) };
  }

  function mergeLibrary(state, backup, mode = "merge") {
    const validated = validateLibrary(backup);
    if (!validated.ok) return validated;
    if (mode === "replace") {
      return { ok: true, state: validated.state, mode: "replace" };
    }
    const next = clone(state);
    const backupState = validated.state;
    const existingFolderIds = new Set(next.folders.map((f) => f.id));
    for (const folder of backupState.folders) {
      if (existingFolderIds.has(folder.id)) continue;
      next.folders.push({ ...folder });
      existingFolderIds.add(folder.id);
    }
    // Re-normalize parent links after merging folders.
    for (const folder of next.folders) {
      if (folder.parentId && !existingFolderIds.has(folder.parentId)) folder.parentId = null;
    }
    let addedChannels = 0;
    let updatedChannels = 0;
    for (const channel of Object.values(backupState.channels)) {
      const existing = next.channels[channel.id];
      if (!existing) {
        next.channels[channel.id] = { ...channel };
        addedChannels += 1;
      } else {
        if (channel.name && existing.name !== channel.name) existing.name = channel.name;
        if (channel.handle && existing.handle !== channel.handle) existing.handle = channel.handle;
        if (channel.avatar && existing.avatar !== channel.avatar) existing.avatar = channel.avatar;
        if (!existing.folderId && channel.folderId) {
          existing.folderId = channel.folderId;
          existing.source = channel.source || "manual";
        }
        updatedChannels += 1;
      }
    }
    next.updatedAt = now();
    return { ok: true, state: normalizeState(next), mode: "merge", addedChannels, updatedChannels, addedFolders: next.folders.length - state.folders.length };
  }

  function buildAiTask(state) {
    const candidates = Object.values(state.channels)
      .filter((c) => !c.folderId && !c.locked)
      .map((c) => c.id);
    const folderIndex = getFolderIndex(state.folders);
    return {
      format: "tubenest/ai-task",
      version: 1,
      generatedAt: new Date().toISOString(),
      instructions:
        "将 candidates 中的频道归类到最合适的文件夹。优先复用现有文件夹；确实需要新文件夹时写在 newFolders 中。只返回 tubenest/plan 格式的 JSON，不要 markdown，不要解释。不要修改 locked 频道。",
      folders: state.folders.map((folder) => ({
        id: folder.id,
        name: folder.name,
        parentId: folder.parentId || null,
        path: folderIndex.pathText.get(folder.id) || folder.name,
      })),
      candidates,
      channels: Object.values(state.channels).map((channel) => ({
        id: channel.id,
        name: channel.name,
        handle: channel.handle || "",
        folderId: channel.folderId || null,
        folderPath: channel.folderId ? folderIndex.pathText.get(channel.folderId) || null : null,
        locked: Boolean(channel.locked),
      })),
      planFormat: {
        format: "tubenest/plan",
        version: 1,
        newFolders: [{ tempId: "n1", name: "新文件夹名称", parentId: "现有文件夹ID、null 或另一个 tempId" }],
        assignments: [{ channelId: "candidates 中的频道ID", folderId: "现有文件夹ID或 tempId" }],
      },
    };
  }

  function validatePlan(state, raw) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "方案不是有效对象" };
    if (raw.format !== "tubenest/plan" || raw.version !== 1) return { ok: false, error: "方案格式应为 tubenest/plan v1" };
    const errors = [];
    const existingIds = new Set(state.folders.map((f) => f.id));
    const rawNewFolders = raw.newFolders === undefined ? [] : raw.newFolders;
    const rawAssignments = raw.assignments === undefined ? [] : raw.assignments;
    if (!Array.isArray(rawNewFolders)) errors.push("newFolders 必须是数组");
    if (!Array.isArray(rawAssignments)) errors.push("assignments 必须是数组");
    if (errors.length) return { ok: false, error: errors.join("；") };
    if (rawNewFolders.length > 200 || rawAssignments.length > MAX_CHANNELS) return { ok: false, error: "方案条目过多" };
    const newFolders = [];
    const tempIds = new Set();
    for (const item of rawNewFolders) {
      if (!item || typeof item !== "object") {
        errors.push("newFolders 含有无效条目");
        continue;
      }
      const tempId = safeId(item.tempId, 80);
      const name = cleanName(item.name, 40);
      if (!tempId || tempId.startsWith("existing:") || existingIds.has(tempId)) {
        errors.push(`无效的临时文件夹 ID：${String(item.tempId)}`);
        continue;
      }
      if (tempIds.has(tempId)) {
        errors.push(`重复的临时文件夹 ID：${tempId}`);
        continue;
      }
      if (!name) {
        errors.push(`文件夹名称不能为空：${tempId}`);
        continue;
      }
      tempIds.add(tempId);
      newFolders.push({ tempId, name, parentId: item.parentId === null || item.parentId === undefined ? null : safeId(item.parentId, 80) || null });
    }
    const newFolderMap = new Map(newFolders.map((f) => [f.tempId, f]));
    for (const folder of newFolders) {
      if (!folder.parentId) continue;
      if (!existingIds.has(folder.parentId) && !newFolderMap.has(folder.parentId)) {
        errors.push(`新文件夹「${folder.name}」的父级不存在：${folder.parentId}`);
      }
      const seen = new Set([folder.tempId]);
      let current = folder;
      while (current && current.parentId && newFolderMap.has(current.parentId)) {
        if (seen.has(current.parentId)) {
          errors.push(`新文件夹存在循环引用：${folder.name}`);
          break;
        }
        seen.add(current.parentId);
        current = newFolderMap.get(current.parentId);
      }
    }
    const assignments = [];
    const assigned = new Set();
    let skippedLocked = 0;
    for (const item of rawAssignments) {
      if (!item || typeof item !== "object") {
        errors.push("assignments 含有无效条目");
        continue;
      }
      const channelId = safeId(item.channelId, 160);
      const folderId = item.folderId === null ? null : safeId(item.folderId, 80) || "";
      const channel = state.channels[channelId];
      if (!channel) {
        errors.push(`频道不存在：${String(item.channelId)}`);
        continue;
      }
      if (folderId !== null && !existingIds.has(folderId) && !newFolderMap.has(folderId)) {
        errors.push(`目标文件夹不存在：${String(item.folderId)}`);
        continue;
      }
      if (assigned.has(channelId)) continue;
      assigned.add(channelId);
      if (channel.locked) {
        skippedLocked += 1;
        continue;
      }
      assignments.push({ channelId, folderId });
    }
    if (errors.length) return { ok: false, error: errors.slice(0, 8).join("；") };
    if (newFolders.length === 0 && assignments.length === 0) return { ok: false, error: "方案没有可应用的变更" };
    return { ok: true, plan: { format: "tubenest/plan", version: 1, newFolders, assignments }, skippedLocked };
  }

  function applyPlan(state, rawPlan) {
    const validated = validatePlan(state, rawPlan);
    if (!validated.ok) return validated;
    const nextFolders = state.folders.slice();
    let nextChannels = null;
    const idMap = new Map();
    const ts = now();
    let order = nextFolders.reduce((max, f) => Math.max(max, f.order ?? 0), 0);
    const usedIds = new Set(nextFolders.map((f) => f.id));
    const allocId = () => {
      let candidate;
      do {
        candidate = `f_${ts.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      } while (usedIds.has(candidate));
      usedIds.add(candidate);
      return candidate;
    };
    for (const folder of validated.plan.newFolders) {
      idMap.set(folder.tempId, allocId());
    }
    for (const folder of validated.plan.newFolders) {
      const id = idMap.get(folder.tempId);
      const parentId = folder.parentId ? idMap.get(folder.parentId) || folder.parentId : null;
      nextFolders.push({ id, name: folder.name, parentId: parentId || null, order: ++order, createdAt: ts });
    }
    const folderIds = new Set(nextFolders.map((f) => f.id));
    let applied = 0;
    for (const assignment of validated.plan.assignments) {
      const channel = state.channels[assignment.channelId];
      if (!channel || channel.locked) continue;
      const targetId = assignment.folderId === null ? null : idMap.get(assignment.folderId) || assignment.folderId;
      if (targetId && !folderIds.has(targetId)) continue;
      if (channel.folderId === targetId && channel.source === (targetId ? "ai" : "none")) continue;
      if (!nextChannels) nextChannels = { ...state.channels };
      nextChannels[assignment.channelId] = { ...channel, folderId: targetId, source: targetId ? "ai" : "none", updatedAt: ts };
      applied += 1;
    }
    const next = { ...state, folders: nextFolders, channels: nextChannels || state.channels, updatedAt: ts };
    return {
      ok: true,
      state: next,
      applied,
      createdFolders: validated.plan.newFolders.length,
      skippedLocked: validated.skippedLocked,
    };
  }

  function summarizePlan(state, rawPlan) {
    const validated = validatePlan(state, rawPlan);
    if (!validated.ok) return validated;
    const folderName = (id) => {
      if (id === null) return "未分类";
      const temp = validated.plan.newFolders.find((f) => f.tempId === id);
      if (temp) return `新文件夹：${temp.name}`;
      return folderPathNames(state.folders, id).join(" / ") || id;
    };
    return {
      ok: true,
      skippedLocked: validated.skippedLocked,
      newFolders: validated.plan.newFolders.map((f) => ({ name: f.name, parent: f.parentId ? folderName(f.parentId) : "顶层" })),
      assignments: validated.plan.assignments.map((a) => ({
        channelId: a.channelId,
        channelName: state.channels[a.channelId]?.name || a.channelId,
        target: folderName(a.folderId),
      })),
    };
  }

  const api = {
    DEFAULT_FOLDERS,
    RULES,
    createInitialState,
    classifyChannel,
    channelKeyFromHref,
    sanitizeObservedChannels,
    normalizeState,
    syncChannels,
    topFolders,
    childFolders,
    folderById,
    folderPath,
    folderPathNames,
    descendantFolderIds,
    channelsInFolder,
    folderCount,
    getFolderIndex,
    getLibraryIndex,
    folderPathText,
    createFolder,
    renameFolder,
    updateFolder,
    deleteFolder,
    moveChannel,
    batchMoveChannels,
    batchSetLock,
    reapplyRules,
    setLock,
    exportLibrary,
    validateLibrary,
    mergeLibrary,
    buildAiTask,
    validatePlan,
    applyPlan,
    summarizePlan,
    clone,
  };

  global.TubeNestCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
