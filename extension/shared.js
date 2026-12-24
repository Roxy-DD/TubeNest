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

  function classifyChannel(channel) {
    const haystack = `${channel?.name || ""} ${channel?.handle || ""}`;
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

  function topFolders(folders) {
    return folders.filter((f) => !f.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  }

  function childFolders(folders, parentId) {
    return folders.filter((f) => f.parentId === parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  }

  function folderById(folders, id) {
    return folders.find((f) => f.id === id) || null;
  }

  function folderPath(folders, id) {
    const path = [];
    const seen = new Set();
    let current = folderById(folders, id);
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parentId ? folderById(folders, current.parentId) : null;
    }
    return path;
  }

  function folderPathNames(folders, id) {
    return folderPath(folders, id).map((f) => f.name);
  }

  function descendantFolderIds(folders, id) {
    const ids = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const folder of folders) {
        if (folder.parentId && ids.has(folder.parentId) && !ids.has(folder.id)) {
          ids.add(folder.id);
          changed = true;
        }
      }
    }
    return ids;
  }

  function channelsInFolder(state, folderId) {
    const ids = descendantFolderIds(state.folders, folderId);
    return Object.values(state.channels).filter((channel) => channel.folderId && ids.has(channel.folderId));
  }

  function folderCount(state, folderId) {
    return channelsInFolder(state, folderId).length;
  }

  function normalizeState(raw) {
    const base = raw && typeof raw === "object" ? raw : {};
    const sourceFolders = Array.isArray(base.folders) ? base.folders : DEFAULT_FOLDERS;
    const folders = [];
    const ids = new Set();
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
        createdAt: Number.isFinite(folder.createdAt) ? folder.createdAt : now(),
      });
    }
    if (folders.length === 0) {
      const ts = now();
      for (const folder of DEFAULT_FOLDERS) {
        folders.push({ ...folder, createdAt: ts });
        ids.add(folder.id);
      }
    }
    // Clear dangling parents and cycles.
    for (const folder of folders) {
      if (folder.parentId && (!ids.has(folder.parentId) || folder.parentId === folder.id)) folder.parentId = null;
    }
    for (const folder of folders) {
      const seen = new Set([folder.id]);
      let current = folder.parentId ? folderById(folders, folder.parentId) : null;
      while (current) {
        if (seen.has(current.id)) {
          folder.parentId = null;
          break;
        }
        seen.add(current.id);
        current = current.parentId ? folderById(folders, current.parentId) : null;
      }
    }
    const channels = {};
    const rawChannels = base.channels && typeof base.channels === "object" ? Object.values(base.channels) : [];
    for (const channel of rawChannels) {
      if (Object.keys(channels).length >= MAX_CHANNELS) break;
      if (!channel || typeof channel !== "object") continue;
      const id = safeId(channel.id, 160);
      const name = cleanName(channel.name, 100);
      if (!id || !name || channels[id]) continue;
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
        addedAt: Number.isFinite(channel.addedAt) ? channel.addedAt : now(),
        updatedAt: Number.isFinite(channel.updatedAt) ? channel.updatedAt : now(),
      };
    }
    return {
      version: 1,
      folders,
      channels,
      updatedAt: Number.isFinite(base.updatedAt) ? base.updatedAt : now(),
    };
  }

  function syncChannels(state, observedRaw) {
    const observed = sanitizeObservedChannels(observedRaw);
    if (observed.length === 0) return { state: clone(state), added: 0, updated: 0 };
    const next = clone(state);
    let added = 0;
    let updated = 0;
    const ts = now();
    for (const item of observed) {
      const existing = next.channels[item.id];
      if (existing) {
        if (
          existing.name !== item.name ||
          existing.handle !== item.handle ||
          existing.avatar !== item.avatar ||
          existing.href !== item.href ||
          existing.subscribed !== true
        ) {
          existing.name = item.name;
          existing.handle = item.handle;
          existing.avatar = item.avatar;
          existing.href = item.href;
          existing.subscribed = true;
          existing.updatedAt = ts;
          updated += 1;
        }
      } else {
        const folderId = classifyChannel(item);
        next.channels[item.id] = {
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
    if (added || updated) next.updatedAt = ts;
    return { state: next, added, updated };
  }

  function nextFolderId(state) {
    let id;
    do {
      id = `f_${now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    } while (state.folders.some((f) => f.id === id));
    return id;
  }

  function createFolder(state, name, parentId = null) {
    const next = clone(state);
    const clean = cleanName(name, 40);
    if (!clean) return { ok: false, error: "文件夹名称不能为空" };
    if (next.folders.length >= MAX_FOLDERS) return { ok: false, error: "文件夹数量已达上限" };
    if (parentId && !folderById(next.folders, parentId)) return { ok: false, error: "父文件夹不存在" };
    const siblings = next.folders.filter((f) => (f.parentId || null) === (parentId || null));
    const folder = {
      id: nextFolderId(next),
      name: clean,
      parentId: parentId || null,
      order: siblings.reduce((max, f) => Math.max(max, f.order ?? 0), 0) + 1,
      createdAt: now(),
    };
    next.folders.push(folder);
    next.updatedAt = now();
    return { ok: true, state: next, folder };
  }

  function renameFolder(state, id, name) {
    const next = clone(state);
    const folder = folderById(next.folders, id);
    if (!folder) return { ok: false, error: "文件夹不存在" };
    const clean = cleanName(name, 40);
    if (!clean) return { ok: false, error: "文件夹名称不能为空" };
    folder.name = clean;
    next.updatedAt = now();
    return { ok: true, state: next };
  }

  function deleteFolder(state, id) {
    const next = clone(state);
    const target = folderById(next.folders, id);
    if (!target) return { ok: false, error: "文件夹不存在" };
    const removedIds = descendantFolderIds(next.folders, id);
    const fallback = target.parentId || null;
    const ts = now();
    let moved = 0;
    for (const channel of Object.values(next.channels)) {
      if (channel.folderId && removedIds.has(channel.folderId)) {
        channel.folderId = fallback;
        channel.source = fallback ? "manual" : "none";
        channel.updatedAt = ts;
        moved += 1;
      }
    }
    next.folders = next.folders.filter((f) => !removedIds.has(f.id));
    next.updatedAt = ts;
    return { ok: true, state: next, removedFolders: removedIds.size, movedChannels: moved };
  }

  function moveChannel(state, channelId, folderId) {
    const next = clone(state);
    const channel = next.channels[channelId];
    if (!channel) return { ok: false, error: "频道不存在" };
    if (folderId && !folderById(next.folders, folderId)) return { ok: false, error: "目标文件夹不存在" };
    channel.folderId = folderId || null;
    channel.source = folderId ? "manual" : "none";
    channel.updatedAt = now();
    next.updatedAt = now();
    return { ok: true, state: next };
  }

  function setLock(state, channelId, locked) {
    const next = clone(state);
    const channel = next.channels[channelId];
    if (!channel) return { ok: false, error: "频道不存在" };
    channel.locked = Boolean(locked);
    if (channel.locked && (channel.source === "rule" || channel.source === "ai" || channel.source === "none")) channel.source = "manual";
    channel.updatedAt = now();
    next.updatedAt = now();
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
        path: folderPathNames(state.folders, folder.id).join(" / "),
      })),
      candidates,
      channels: Object.values(state.channels).map((channel) => ({
        id: channel.id,
        name: channel.name,
        handle: channel.handle || "",
        folderId: channel.folderId || null,
        folderPath: channel.folderId ? folderPathNames(state.folders, channel.folderId).join(" / ") : null,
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
    const next = clone(state);
    const idMap = new Map();
    const ts = now();
    let order = next.folders.reduce((max, f) => Math.max(max, f.order ?? 0), 0);
    for (const folder of validated.plan.newFolders) {
      idMap.set(folder.tempId, nextFolderId(next));
    }
    for (const folder of validated.plan.newFolders) {
      const id = idMap.get(folder.tempId);
      const parentId = folder.parentId ? idMap.get(folder.parentId) || folder.parentId : null;
      next.folders.push({ id, name: folder.name, parentId: parentId || null, order: ++order, createdAt: ts });
    }
    let applied = 0;
    for (const assignment of validated.plan.assignments) {
      const channel = next.channels[assignment.channelId];
      if (!channel || channel.locked) continue;
      const targetId = assignment.folderId === null ? null : idMap.get(assignment.folderId) || assignment.folderId;
      if (targetId && !folderById(next.folders, targetId)) continue;
      channel.folderId = targetId;
      channel.source = targetId ? "ai" : "none";
      channel.updatedAt = ts;
      applied += 1;
    }
    next.updatedAt = ts;
    return {
      ok: true,
      state: normalizeState(next),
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
    createFolder,
    renameFolder,
    deleteFolder,
    moveChannel,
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
