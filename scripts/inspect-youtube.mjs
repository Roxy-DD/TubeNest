/* 开发诊断：在独立 Chrome 中打开真实 youtube.com，检查当前 DOM 结构。 */
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const chromePath =
  process.env.CHROME_PATH ||
  "C:/Program Files/Google/Chrome/Application/chrome.exe";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profileDir = await fs.mkdtemp(path.join(os.tmpdir(), "yt-inspect-"));
const port = 9400 + Math.floor(Math.random() * 200);
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--lang=zh-CN",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    "--window-size=1440,900",
    "about:blank",
  ],
  { stdio: "ignore" },
);

let ws;
let nextId = 1;
const pending = new Map();
const rpc = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, (msg) => (msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const res = await rpc("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "evaluate failed");
  return res.result?.value;
};

try {
  let wsUrl;
  for (let i = 0; i < 80; i++) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = targets.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {}
    await sleep(150);
  }
  if (!wsUrl) throw new Error("Chrome not ready");
  ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const handler = pending.get(msg.id);
      pending.delete(msg.id);
      handler(msg);
    }
  });
  await rpc("Page.enable");
  await rpc("Runtime.enable");
  await rpc("Page.navigate", { url: "https://www.youtube.com/?hl=zh-CN&gl=CN" });
  for (let i = 0; i < 80; i++) {
    const ready = await evaluate("document.readyState === 'complete' && !!document.querySelector('ytd-app')");
    if (ready) break;
    await sleep(250);
  }
  await sleep(2500);

  const report = await evaluate(`(() => {
    const q = (s) => document.querySelectorAll(s).length;
    const selectors = [
      'ytd-app', '#masthead', 'ytd-masthead', '#guide', 'ytd-guide-renderer', 'ytd-mini-guide-renderer',
      'ytd-guide-entry-renderer', 'ytd-guide-section-renderer', 'ytd-mini-guide-entry-renderer',
      'tp-yt-app-drawer', 'ytd-page-manager', 'ytd-browse', 'ytd-watch-flexy',
      'ytd-rich-grid-renderer', 'ytd-rich-item-renderer', 'yt-lockup-view-model',
      'a[href^="/@"]', 'a[href^="/channel/"]', 'a#endpoint', 'yt-formatted-string',
      '#contentContainer', '#guide-inner-content', '#guide-spacer', '#endpoint'
    ];
    const out = { url: location.href, title: document.title, counts: {} };
    for (const s of selectors) out.counts[s] = q(s);
    const guide = document.querySelector('ytd-guide-renderer') || document.querySelector('#guide');
    if (guide) {
      const r = guide.getBoundingClientRect();
      out.guideRect = { x: r.x, y: r.y, w: r.width, h: r.height };
      out.guideTag = guide.tagName;
      out.guideChildren = Array.from(guide.children).slice(0, 8).map(e => e.tagName + '#' + e.id + '.' + e.className);
    }
    const anchors = Array.from(document.querySelectorAll('#guide a, ytd-guide-renderer a, ytd-mini-guide-renderer a')).slice(0, 20).map(a => ({
      href: a.getAttribute('href'), text: (a.innerText || '').trim().slice(0, 60), id: a.id, cls: a.className
    }));
    out.guideAnchors = anchors;
    out.channelAnchors = Array.from(document.querySelectorAll('#guide a[href^="/@"], #guide a[href^="/channel/"]')).map(a => {
      const entry = a.closest('ytd-guide-entry-renderer');
      const section = a.closest('ytd-guide-section-renderer');
      return {
        href: a.getAttribute('href'),
        text: (a.innerText || '').trim(),
        title: a.getAttribute('title'),
        formatted: a.querySelector('yt-formatted-string')?.textContent?.trim(),
        entryHtml: entry ? entry.outerHTML.slice(0, 900) : '',
        sectionTitle: section?.querySelector('#header-entry')?.innerText?.trim() || section?.innerText?.trim().slice(0, 40) || ''
      };
    });
    out.sections = Array.from(document.querySelectorAll('ytd-guide-section-renderer')).map(s => ({
      title: (s.querySelector('#header-entry')?.innerText || '').trim(),
      entries: s.querySelectorAll('ytd-guide-entry-renderer').length,
      firstText: (s.innerText || '').trim().slice(0, 120)
    }));
    const htmlSnippet = document.querySelector('#guide')?.outerHTML?.slice(0, 1200) || '';
    out.guideSnippet = htmlSnippet;
    return out;
  })()`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  try { await rpc("Browser.close"); } catch {}
  await sleep(200);
  if (!chrome.killed) chrome.kill();
  await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
  ws?.close();
}
