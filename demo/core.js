/* TubeNest 交互原型：全部数据均为本地模拟，不会访问 YouTube 或任何外部服务。 */

const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20H4Z"/><path d="M9.5 20v-6h5v6"/>',
  shorts: '<rect x="5" y="3" width="14" height="18" rx="4"/><path d="m10.2 8.5 5 3.5-5 3.5Z"/>',
  subscriptions: '<path d="M4 7h16M4 12h16M4 17h9"/><path d="m16 15 4 2-4 2Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7"/>',
  create: '<rect x="3" y="7" width="13" height="12" rx="2"/><path d="m16 11 5-3v10l-5-3Z"/><path d="M9.5 10v6M6.5 13h6"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15Z"/><path d="M10 21h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  play: '<path d="M7 4v16l13-8Z"/>',
  playSquare: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8.5 6 3.5-6 3.5Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  thumbsUp: '<path d="M7 10v11H4V10ZM7 10l4-7c1.5 0 2.5 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/>',
  folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z"/>',
  folderOpen: '<path d="M3 7V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1"/><path d="M3 9h18l-2 9H5Z"/>',
  inbox: '<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5.5 4h13L20 13v7H4v-7Z"/>',
  sparkles: '<path d="m12 3-1.8 5.2L5 10l5.2 1.8L12 17l1.8-5.2L19 10l-5.2-1.8Z"/><path d="m19 15-.7 2.3L16 18l2.3.7L19 21l.7-2.3L22 18l-2.3-.7Z"/>',
  sliders: '<path d="M4 7h10"/><circle cx="17" cy="7" r="2"/><path d="M20 17H10"/><circle cx="7" cy="17" r="2"/>',
  layers: '<path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z"/><path d="m4 12 8 4.5 8-4.5"/><path d="m4 16.5 8 4.5 8-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M4 3h16"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  lockOpen: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7-2.4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>',
  undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="1" fill="currentColor"/>',
  folderPlus: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M12 11v6M9 14h6"/>',
};

function icon(name, size = 18, extraClass = "") {
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const TONE_NAMES = ["coral", "blue", "pink", "purple", "green"];
const safeTone = (tone) => (TONE_NAMES.includes(tone) ? tone : "coral");

const AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #ff9a72, #e64a36)",
  "linear-gradient(135deg, #7ba7ff, #4268cf)",
  "linear-gradient(135deg, #ff9bc2, #cc4f87)",
  "linear-gradient(135deg, #b29aff, #7655d4)",
  "linear-gradient(135deg, #67d5b2, #268d6b)",
  "linear-gradient(135deg, #ffc66d, #dd8b25)",
  "linear-gradient(135deg, #6bd3e6, #248ca5)",
  "linear-gradient(135deg, #f08e8e, #c6465a)",
  "linear-gradient(135deg, #9ed36b, #5a962c)",
  "linear-gradient(135deg, #a8a5ff, #615cc7)",
];

const folders = [
  {
    id: "tech",
    name: "科技与数码",
    parentId: null,
    icon: "💻",
    tone: "coral",
    order: 1,
    desc: "AI、编程与硬件，把复杂的技术讲明白。",
  },
  { id: "ai", name: "AI 与大模型", parentId: "tech", icon: "✨", tone: "coral", order: 1 },
  { id: "dev", name: "编程开发", parentId: "tech", icon: "⌨️", tone: "coral", order: 2 },
  { id: "hardware", name: "硬件与评测", parentId: "tech", icon: "🔧", tone: "coral", order: 3 },

  {
    id: "learn",
    name: "学习与知识",
    parentId: null,
    icon: "📚",
    tone: "blue",
    order: 2,
    desc: "科学、历史与学习方法，留给好奇心的位置。",
  },
  { id: "science", name: "科学与自然", parentId: "learn", icon: "🔭", tone: "blue", order: 1 },
  { id: "history", name: "历史与人文", parentId: "learn", icon: "🏛️", tone: "blue", order: 2 },
  { id: "methods", name: "学习方法", parentId: "learn", icon: "🧠", tone: "blue", order: 3 },

  {
    id: "life",
    name: "生活与娱乐",
    parentId: null,
    icon: "☕",
    tone: "pink",
    order: 3,
    desc: "音乐、游戏与日常，让放松也有自己的角落。",
  },
  { id: "music", name: "影音与音乐", parentId: "life", icon: "🎧", tone: "pink", order: 1 },
  { id: "game", name: "游戏", parentId: "life", icon: "🎮", tone: "pink", order: 2 },
  { id: "lifestyle", name: "生活方式", parentId: "life", icon: "🌿", tone: "pink", order: 3 },

  {
    id: "create",
    name: "设计创作",
    parentId: null,
    icon: "🎨",
    tone: "purple",
    order: 4,
    desc: "设计、动效与摄影，收集看得见的好品味。",
  },
  { id: "design", name: "视觉与版式", parentId: "create", icon: "🖋️", tone: "purple", order: 1 },
  { id: "photo", name: "摄影与光影", parentId: "create", icon: "📷", tone: "purple", order: 2 },

  {
    id: "business",
    name: "新闻与商业",
    parentId: null,
    icon: "📈",
    tone: "green",
    order: 5,
    desc: "新闻、品牌与创业，理解世界怎么运转。",
  },
  { id: "news", name: "新闻与城市", parentId: "business", icon: "📰", tone: "green", order: 1 },
  { id: "startups", name: "商业与创业", parentId: "business", icon: "🚀", tone: "green", order: 2 },
];

const channels = [
  {
    id: "silicon_roam",
    name: "硅基漫游指南",
    handle: "@silicon_roam",
    desc: "用地图和比喻讲清大模型背后的原理与产品。",
    folderId: "ai",
    latest: "RAG 已经过时了吗？三种检索增强方案实测",
    time: "2 小时前",
    duration: "18:24",
    views: "8.6 万",
  },
  {
    id: "model_lab",
    name: "模型观察室",
    handle: "@model_lab",
    desc: "追踪开源模型、评测榜单与推理成本。",
    folderId: "ai",
    latest: "开源模型周报：这一周最值得试的 5 个更新",
    time: "5 小时前",
    duration: "12:07",
    views: "4.2 万",
  },
  {
    id: "xiaomu_ai",
    name: "小木AI笔记",
    handle: "@xiaomu_ai",
    desc: "AI 工具实测与工作流分享。",
    folderId: "ai",
    latest: "我把一周的会议纪要交给了本地 AI",
    time: "昨天",
    duration: "09:16",
    views: "2.8 万",
  },
  {
    id: "prompt_lab",
    name: "Prompt研究所",
    handle: "@prompt_lab",
    desc: "提示词、Agent 设计与上下文工程。",
    folderId: "ai",
    latest: "别只写提示词了：Agent 真正需要的是任务边界",
    time: "1 天前",
    duration: "14:52",
    views: "3.1 万",
  },
  {
    id: "code_notes",
    name: "代码随想",
    handle: "@code_notes",
    desc: "用动画讲数据结构与工程实践。",
    folderId: "dev",
    latest: "为什么你的缓存总是命中不了？",
    time: "3 小时前",
    duration: "09:45",
    views: "1.9 万",
    source: "manual",
    locked: true,
  },
  {
    id: "frontend_night",
    name: "前端夜航",
    handle: "@frontend_night",
    desc: "前端工程、浏览器原理与体验设计。",
    folderId: "dev",
    latest: "从零看懂浏览器渲染管线",
    time: "昨天",
    duration: "22:08",
    views: "3.4 万",
  },
  {
    id: "rust_cabin",
    name: "Rust 小屋",
    handle: "@rust_cabin",
    desc: "Rust 入门、异步与系统编程。",
    folderId: "dev",
    latest: "Pin 到底在钉住什么？一次讲明白",
    time: "2 天前",
    duration: "16:30",
    views: "1.2 万",
  },
  {
    id: "geek_teardown",
    name: "极客拆解",
    handle: "@geek_teardown",
    desc: "手机、电脑与各种硬件的深度拆解。",
    folderId: "hardware",
    latest: "一台 2013 年的路由器，还能怎么用？",
    time: "4 小时前",
    duration: "15:12",
    views: "5.7 万",
  },
  {
    id: "imaging_lab",
    name: "影像研究所",
    handle: "@imaging_lab",
    desc: "相机、镜头与影像技术评测。",
    folderId: "hardware",
    latest: "同价位三支人像镜头，盲测结果有点意外",
    time: "1 天前",
    duration: "11:40",
    views: "3.9 万",
  },
  {
    id: "desk_evolution",
    name: "桌面进化论",
    handle: "@desk_evolution",
    desc: "桌面搭建、效率工具与数字生活。",
    folderId: "hardware",
    latest: "让桌面安静下来的 7 个细节",
    time: "2 天前",
    duration: "07:22",
    views: "2.2 万",
  },

  {
    id: "universe_brief",
    name: "万物简史局",
    handle: "@universe_brief",
    desc: "把复杂的科学讲成好看的故事。",
    folderId: "science",
    latest: "如果太阳突然消失，我们多久才会知道？",
    time: "6 小时前",
    duration: "10:18",
    views: "9.1 万",
  },
  {
    id: "deep_space_obs",
    name: "深空观测站",
    handle: "@deep_space_obs",
    desc: "天文观测、航天任务与星空摄影。",
    folderId: "science",
    latest: "这个周末，用双筒望远镜找一颗彗星",
    time: "昨天",
    duration: "20:45",
    views: "6.3 万",
  },
  {
    id: "brain_bistro",
    name: "脑科学小馆",
    handle: "@brain_bistro",
    desc: "记忆、注意力与大脑的日常运作。",
    folderId: "science",
    latest: "为什么你总记得住歌，却背不下单词？",
    time: "2 天前",
    duration: "08:56",
    views: "4.8 万",
  },
  {
    id: "paper_museum",
    name: "纸上博物馆",
    handle: "@paper_museum",
    desc: "从文物和地图里读历史。",
    folderId: "history",
    latest: "一张 100 年前的地图，藏着城市的秘密",
    time: "1 天前",
    duration: "13:27",
    views: "2.7 万",
  },
  {
    id: "learning_design",
    name: "学习设计室",
    handle: "@learning_design",
    desc: "认知科学驱动的学习方法与工具。",
    folderId: "methods",
    latest: "间隔重复不是复习，而是重新学习",
    time: "7 小时前",
    duration: "09:32",
    views: "1.5 万",
  },
  {
    id: "memory_lab",
    name: "记忆实验室",
    handle: "@memory_lab",
    desc: "记忆技巧、语言学习与刻意练习。",
    folderId: "methods",
    latest: "我用 30 天验证了「主动回忆」这件事",
    time: "3 天前",
    duration: "12:15",
    views: "2.4 万",
  },

  {
    id: "live_in_ears",
    name: "耳机里的现场",
    handle: "@live_in_ears",
    desc: "现场音乐、专辑推荐与声音故事。",
    folderId: "music",
    latest: "这支乐队的现场，为什么比录音室版本更好？",
    time: "5 小时前",
    duration: "11:48",
    views: "3.6 万",
  },
  {
    id: "film_breakdown",
    name: "电影拉片室",
    handle: "@film_breakdown",
    desc: "镜头语言、剪辑与电影幕后。",
    folderId: "music",
    latest: "一场三分钟的对话戏，如何拍出压迫感",
    time: "1 天前",
    duration: "17:05",
    views: "5.1 万",
  },
  {
    id: "vinyl_walk",
    name: "黑胶散步",
    handle: "@vinyl_walk",
    desc: "唱片收藏与城市声音漫游。",
    folderId: "music",
    latest: "雨天适合听的三张老唱片",
    time: "3 天前",
    duration: "06:40",
    views: "1.1 万",
  },
  {
    id: "indie_game_notes",
    name: "独立游戏手记",
    handle: "@indie_game_notes",
    desc: "独立游戏开发与设计复盘。",
    folderId: "game",
    latest: "我们如何用一个人做出 6 小时流程的游戏",
    time: "昨天",
    duration: "18:20",
    views: "2.0 万",
  },
  {
    id: "pixel_archaeology",
    name: "像素考古",
    handle: "@pixel_archaeology",
    desc: "老游戏、游戏史与幕后故事。",
    folderId: "game",
    latest: "这款 1998 年的游戏，藏着最早的开放世界",
    time: "2 天前",
    duration: "14:10",
    views: "3.2 万",
  },
  {
    id: "one_kitchen",
    name: "一人食研究所",
    handle: "@solo_kitchen",
    desc: "简单、好吃、不将就的一人食。",
    folderId: "lifestyle",
    latest: "15 分钟晚餐：番茄牛肉烩饭",
    time: "4 小时前",
    duration: "05:38",
    views: "6.8 万",
    source: "manual",
    locked: true,
  },
  {
    id: "weekend_outdoors",
    name: "周末去野",
    handle: "@weekend_outdoors",
    desc: "城市周边的徒步、露营与自然观察。",
    folderId: "lifestyle",
    latest: "不用请假，也能走的 12 公里山线",
    time: "2 天前",
    duration: "10:02",
    views: "1.8 万",
  },

  {
    id: "layout_lab",
    name: "版式研究所",
    handle: "@layout_lab",
    desc: "排版、字体与信息设计。",
    folderId: "design",
    latest: "留白不是空，是让信息有呼吸",
    time: "1 天前",
    duration: "08:14",
    views: "1.3 万",
  },
  {
    id: "motion_diary",
    name: "动效日记",
    handle: "@motion_diary",
    desc: "界面动效、微交互与动画原理。",
    folderId: "design",
    latest: "一个让按钮更「好按」的 200ms 动效",
    time: "5 天前",
    duration: "06:28",
    views: "2.6 万",
  },
  {
    id: "light_notes",
    name: "光影笔记",
    handle: "@light_notes",
    desc: "自然光摄影、构图与后期。",
    folderId: "photo",
    latest: "阴天才是拍人像的隐藏好天气",
    time: "2 天前",
    duration: "07:52",
    views: "1.6 万",
  },

  {
    id: "world_morning",
    name: "世界早报",
    handle: "@world_morning",
    desc: "每天 10 分钟，听懂全球大事。",
    folderId: "news",
    latest: "今天的三个关键词：利率、芯片与选举",
    time: "1 小时前",
    duration: "10:00",
    views: "12.4 万",
  },
  {
    id: "city_observer",
    name: "城市观察周刊",
    handle: "@city_observer",
    desc: "城市更新、公共空间与生活观察。",
    folderId: "news",
    latest: "地铁口的那块空地，为什么总是被围起来？",
    time: "1 天前",
    duration: "09:10",
    views: "2.1 万",
  },
  {
    id: "brand_microscope",
    name: "品牌显微镜",
    handle: "@brand_microscope",
    desc: "拆解品牌策略、消费心理与营销案例。",
    folderId: "startups",
    latest: "同一个产品，为什么换个包装就贵了三倍",
    time: "1 天前",
    duration: "12:36",
    views: "3.3 万",
  },
  {
    id: "founder_talks",
    name: "创业访谈录",
    handle: "@founder_talks",
    desc: "和创业者聊产品、增长与踩过的坑。",
    folderId: "startups",
    latest: "从 0 到 100 个付费用户，我们做对了什么",
    time: "4 天前",
    duration: "26:18",
    views: "1.9 万",
  },

  {
    id: "open_hardware_talks",
    name: "开源硬件漫谈",
    handle: "@open_hardware_talks",
    desc: "开发板、传感器与创客项目。",
    folderId: null,
    latest: "用一块 30 元的开发板做出桌面天气站",
    time: "1 天前",
    duration: "13:05",
    views: "1.4 万",
    source: "none",
    suggestion: {
      folderId: "hardware",
      confidence: 0.92,
      reason: "常发布开发板评测、传感器与创客项目。",
    },
  },
  {
    id: "lang_lab",
    name: "语言学习实验室",
    handle: "@lang_lab",
    desc: "语言习得方法、学习工具与多语实践。",
    folderId: null,
    latest: "为什么看剧学了三年，还是开不了口？",
    time: "3 天前",
    duration: "11:22",
    views: "2.9 万",
    source: "none",
    suggestion: {
      folderId: "methods",
      confidence: 0.88,
      reason: "聚焦语言习得方法与学习工具，和「学习方法」高度相关。",
    },
  },
  {
    id: "business_slow",
    name: "商业慢观察",
    handle: "@business_slow",
    desc: "用长文和案例讲商业模式与创业。",
    folderId: null,
    latest: "一家只开在菜市场里的咖啡店，怎么活下来",
    time: "2 天前",
    duration: "16:44",
    views: "1.7 万",
    source: "none",
    suggestion: {
      folderId: "startups",
      confidence: 0.9,
      reason: "分析商业模式与创业案例，适合「商业与创业」。",
    },
  },
].map((channel) => ({
  source: "ai",
  locked: false,
  ...channel,
}));

const HOME_ORDER = [
  "world_morning",
  "silicon_roam",
  "one_kitchen",
  "code_notes",
  "geek_teardown",
  "universe_brief",
  "live_in_ears",
  "learning_design",
  "layout_lab",
];

const initialParams = new URLSearchParams(window.location.search);
const requestedView = initialParams.get("view");
const requestedScope = initialParams.get("scope");
const requestedTheme = initialParams.get("theme");

const state = {
  view: requestedView === "manager" ? "manager" : "youtube",
  theme: requestedTheme === "dark" ? "dark" : "light",
  scope: "all",
  expandedYt: new Set(["tech", "ai"]),
  expandedMgr: new Set(["tech", "learn", "life", "create", "business"]),
  mgrFilter: "all",
  search: "",
  drawerOpen: false,
  drawerPhase: "idle",
  checked: new Set(),
  lastApplied: null,
};

let aiScanTimer = null;
let toastTimer = null;

const folderById = (id) => folders.find((folder) => folder.id === id);
const channelById = (id) => channels.find((channel) => channel.id === id);
const inboxChannels = () => channels.filter((channel) => !channel.folderId);
const lockedCount = () => channels.filter((channel) => channel.locked).length;
const classifiedCount = () => channels.filter((channel) => channel.folderId).length;
const topFolders = () => folders.filter((folder) => !folder.parentId).sort((a, b) => a.order - b.order);
const childFolders = (parentId) =>
  folders.filter((folder) => folder.parentId === parentId).sort((a, b) => a.order - b.order);
const subFolderCount = () => folders.filter((folder) => folder.parentId).length;
const channelInitial = (channel) => Array.from(channel.name.trim())[0]?.toUpperCase() || "?";
const channelGradient = (channel) => {
  const index = Math.max(0, channels.findIndex((item) => item.id === channel.id));
  return AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length];
};

function folderPath(folderId) {
  const path = [];
  let cursor = folderById(folderId);
  let guard = 0;
  while (cursor && guard < 12) {
    path.unshift(cursor);
    cursor = cursor.parentId ? folderById(cursor.parentId) : null;
    guard += 1;
  }
  return path;
}

function pathLabel(folderId) {
  return folderPath(folderId)
    .map((folder) => folder.name)
    .join(" / ");
}

function descendantFolderIds(folderId) {
  const ids = new Set([folderId]);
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

function folderTreeChannels(folderId) {
  const ids = descendantFolderIds(folderId);
  return channels.filter((channel) => channel.folderId && ids.has(channel.folderId));
}

function rollupCount(folderId) {
  return folderTreeChannels(folderId).length;
}

function scopeChannels(scope) {
  if (scope === "all") {
    return [...channels].sort((a, b) => {
      const ai = HOME_ORDER.indexOf(a.id);
      const bi = HOME_ORDER.indexOf(b.id);
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }
      return channels.indexOf(a) - channels.indexOf(b);
    });
  }
  if (scope === "inbox") return inboxChannels();
  if (scope.startsWith("channel:")) {
    const channel = channelById(scope.slice("channel:".length));
    return channel ? [channel] : [];
  }
  if (folderById(scope)) return folderTreeChannels(scope);
  return channels;
}

function scopeTitle(scope) {
  if (scope === "all") return "全部频道";
  if (scope === "inbox") return "未分类";
  if (scope.startsWith("channel:")) return channelById(scope.slice("channel:".length))?.name || "频道";
  return folderById(scope)?.name || "全部频道";
}

function revealScope(scope) {
  if (!scope || scope === "all" || scope === "inbox") return;
  let folderId = scope.startsWith("channel:") ? channelById(scope.slice("channel:".length))?.folderId : scope;
  while (folderId) {
    const folder = folderById(folderId);
    if (!folder) break;
    if (folder.parentId) {
      state.expandedYt.add(folder.id);
      state.expandedMgr.add(folder.id);
    }
    folderId = folder.parentId;
  }
}
