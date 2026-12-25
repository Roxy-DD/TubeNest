/* TubeNest lightweight i18n helper (zh-CN / en, defaults to browser locale). */
(function (global) {
  "use strict";

  const LOCALE_KEY = "tubenest-locale";

  const MESSAGES = {
    "zh-CN": {
      appTitle: "TubeNest",
      sidebarTitle: "订阅文件夹",
      searchSidebarPlaceholder: "筛选订阅频道…",
      searchSidebarAria: "筛选订阅频道",
      allSubscriptions: "全部订阅",
      allSubscriptionsTitle: "点击展开或折叠全部文件夹",
      unclassified: "未分类",
      emptySubs: "未检测到订阅频道",
      noMatchedSubs: "没有匹配的订阅频道",
      navHome: "首页",
      navShorts: "Shorts",
      navSubs: "订阅",
      navYou: "您",
      navHistory: "历史记录",
      navWatchLater: "稍后观看",
      navLiked: "赞过的视频",
      refresh: "重新扫描",
      fullSync: "完整同步（检测取关）",
      openManager: "打开整理中心",
      restoreNative: "恢复原生侧边栏",
      fabTitle: "打开 TubeNest 订阅文件夹",
      moveToFolder: "移动到文件夹",
      searchFolders: "搜索文件夹…",
      quickCreateFolder: "新建文件夹并移入",
      quickCreatePlaceholder: "新文件夹名称",
      createAndMove: "创建并移入",
      locked: "已锁定",
      expand: "展开",
      collapse: "折叠",
      close: "关闭",
      searchPlaceholder: "搜索频道（/ 或 Ctrl+K）",
      searchAria: "搜索频道",
      undo: "撤销",
      supportAuthor: "支持作者",
      toggleTheme: "切换明暗主题",
      langAuto: "自动",
      langZh: "中文",
      langEn: "EN",
      langTitle: "切换界面语言",
      import: "导入",
      export: "导出",
      newFolder: "新建文件夹",
      aiOrganize: "AI 整理",
      allChannels: "全部频道",
      folders: "文件夹",
      rules: "规则",
      rulesManage: "规则管理",
      sourceRule: "规则",
      sourceAi: "AI",
      sourceManual: "人工",
      filterAll: "全部",
      sortDefault: "默认排序",
      sortName: "按名称",
      sortRecent: "最近新增",
      reapplyRules: "规则分类",
      edit: "编辑",
      delete: "删除",
      cancel: "取消",
      save: "保存",
      create: "创建",
      apply: "应用",
      batchSelected: "已选 {count} 个频道",
      batchMove: "移动到…",
      batchAi: "AI 整理",
      batchLock: "锁定",
      batchUnlock: "解锁",
      clearSelection: "取消",
      colChannel: "频道",
      colFolder: "文件夹",
      colSource: "来源",
      emptyLibraryTitle: "频道库为空",
      emptyLibraryText: "打开 YouTube 并启用 TubeNest 后会自动同步订阅",
      emptyLibraryCta: "打开 YouTube 同步订阅",
      noMatchedTitle: "没有匹配的频道",
      noMatchedText: "换个关键词或筛选条件试试",
      aiPreferenceLabel: "可选整理偏好",
      aiPreferencePlaceholder: "例如：最多两层目录、按中英文或主题分类、尽量复用现有文件夹",
      planPreview: "分类方案",
      planNewFolders: "新建文件夹",
      planAssignments: "频道归属（可取消勾选跳过的项目）",
      planApplySelected: "应用所选（{count}）",
      mcpAppliedBanner: "MCP 已应用分类方案：整理 {applied} 个频道",
      mcpDismiss: "知道了",
    },
    en: {
      appTitle: "TubeNest",
      sidebarTitle: "Folders",
      searchSidebarPlaceholder: "Filter channels…",
      searchSidebarAria: "Filter subscribed channels",
      allSubscriptions: "All subscriptions",
      allSubscriptionsTitle: "Click to expand or collapse all folders",
      unclassified: "Unclassified",
      emptySubs: "No subscriptions detected",
      noMatchedSubs: "No matching channels",
      navHome: "Home",
      navShorts: "Shorts",
      navSubs: "Subscriptions",
      navYou: "You",
      navHistory: "History",
      navWatchLater: "Watch later",
      navLiked: "Liked videos",
      refresh: "Rescan",
      fullSync: "Full sync (detect unsubscribed)",
      openManager: "Open manager",
      restoreNative: "Restore native sidebar",
      fabTitle: "Open TubeNest folders",
      moveToFolder: "Move to folder",
      searchFolders: "Search folders…",
      quickCreateFolder: "New folder & move",
      quickCreatePlaceholder: "New folder name",
      createAndMove: "Create & move",
      locked: "Locked",
      expand: "Expand",
      collapse: "Collapse",
      close: "Close",
      searchPlaceholder: "Search channels (/ or Ctrl+K)",
      searchAria: "Search channels",
      undo: "Undo",
      supportAuthor: "Support",
      toggleTheme: "Toggle theme",
      langAuto: "Auto",
      langZh: "中文",
      langEn: "EN",
      langTitle: "Switch language",
      import: "Import",
      export: "Export",
      newFolder: "New folder",
      aiOrganize: "AI Sort",
      allChannels: "All channels",
      folders: "Folders",
      rules: "Rules",
      rulesManage: "Custom rules",
      sourceRule: "Rule",
      sourceAi: "AI",
      sourceManual: "Manual",
      filterAll: "All",
      sortDefault: "Default",
      sortName: "Name",
      sortRecent: "Recently added",
      reapplyRules: "Run rules",
      edit: "Edit",
      delete: "Delete",
      cancel: "Cancel",
      save: "Save",
      create: "Create",
      apply: "Apply",
      batchSelected: "{count} selected",
      batchMove: "Move to…",
      batchAi: "AI Sort",
      batchLock: "Lock",
      batchUnlock: "Unlock",
      clearSelection: "Clear",
      colChannel: "Channel",
      colFolder: "Folder",
      colSource: "Source",
      emptyLibraryTitle: "Library is empty",
      emptyLibraryText: "Open YouTube with TubeNest enabled to sync subscriptions",
      emptyLibraryCta: "Open YouTube to sync",
      noMatchedTitle: "No matching channels",
      noMatchedText: "Try a different keyword or filter",
      aiPreferenceLabel: "Optional instructions",
      aiPreferencePlaceholder: "e.g. max 2 levels deep, group by topic/language, reuse existing folders",
      planPreview: "Classification plan",
      planNewFolders: "New folders",
      planAssignments: "Assignments (uncheck to skip)",
      planApplySelected: "Apply selected ({count})",
      mcpAppliedBanner: "MCP applied plan: {applied} channels organized",
      mcpDismiss: "Dismiss",
    },
  };

  let cachedPref = null;
  let cachedDetected = null;

  function detectLocale() {
    if (cachedDetected) return cachedDetected;
    try {
      const uiLang =
        (typeof chrome !== "undefined" && chrome.i18n?.getUILanguage && chrome.i18n.getUILanguage()) ||
        (typeof navigator !== "undefined" ? navigator.language : "zh-CN");
      cachedDetected = /^zh/i.test(uiLang) ? "zh-CN" : "en";
    } catch {
      cachedDetected = "zh-CN";
    }
    return cachedDetected;
  }

  function getPreference() {
    if (cachedPref) return cachedPref;
    try {
      const saved = localStorage.getItem(LOCALE_KEY);
      if (saved === "zh-CN" || saved === "en" || saved === "auto") {
        cachedPref = saved;
        return cachedPref;
      }
    } catch {}
    return "auto";
  }

  function setPreference(pref) {
    const valid = pref === "zh-CN" || pref === "en" ? pref : "auto";
    cachedPref = valid;
    try {
      localStorage.setItem(LOCALE_KEY, valid);
    } catch {}
    try {
      chrome.storage?.local?.set({ [LOCALE_KEY]: valid });
    } catch {}
    return valid;
  }

  function getLocale() {
    const pref = getPreference();
    return pref === "auto" ? detectLocale() : pref;
  }

  async function syncFromStorage() {
    try {
      const data = await chrome.storage?.local?.get(LOCALE_KEY);
      const saved = data?.[LOCALE_KEY];
      if (saved === "zh-CN" || saved === "en" || saved === "auto") {
        cachedPref = saved;
      }
    } catch {}
    return getLocale();
  }

  function t(key, vars = null) {
    const locale = getLocale();
    const table = MESSAGES[locale] || MESSAGES["zh-CN"];
    let text = table[key] ?? MESSAGES["zh-CN"][key] ?? key;
    if (vars && typeof vars === "object") {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{${k}}`, String(v));
      }
    }
    return text;
  }

  const api = { LOCALE_KEY, MESSAGES, detectLocale, getPreference, setPreference, getLocale, syncFromStorage, t };
  global.TubeNestI18n = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
