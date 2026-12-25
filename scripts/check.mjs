#!/usr/bin/env node
/**
 * 跨平台项目校验脚本：
 * 1. package.json / extension/manifest.json / mcp-server 版本号一致
 * 2. manifest 引用的脚本、样式、图标与 _locales 文件存在
 * 3. extension/i18n.js 中英文 key 完全对齐且无空值
 * 4. 对 extension/*.js、mcp-server/*.mjs、scripts/*.mjs 执行 node --check 语法校验
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(relPath) {
  const full = path.join(root, relPath);
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

const pkg = readJson("package.json");
const manifest = readJson("extension/manifest.json");

if (pkg.version !== manifest.version) {
  console.error(`Version mismatch: package.json=${pkg.version}, extension/manifest.json=${manifest.version}`);
  process.exit(1);
}
console.log(`Versions OK: v${pkg.version}`);

const serverSource = fs.readFileSync(path.join(root, "mcp-server", "server.mjs"), "utf8");
const serverVersion = serverSource.match(/serverInfo:\s*\{\s*name:\s*"tubenest",\s*version:\s*"([^"]+)"/)?.[1];
if (serverVersion !== pkg.version) {
  console.error(`Version mismatch: package.json=${pkg.version}, mcp-server=${serverVersion || "missing"}`);
  process.exit(1);
}
console.log(`MCP server version OK: v${serverVersion}`);

const manifestFiles = [
  manifest.background?.service_worker,
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
  ...(manifest.content_scripts || []).flatMap((entry) => [...(entry.js || []), ...(entry.css || [])]),
];
const missing = [...new Set(manifestFiles.filter(Boolean))].filter((file) => !fs.existsSync(path.join(root, "extension", file)));
if (missing.length) {
  console.error(`Manifest references missing files: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`Manifest files OK: ${new Set(manifestFiles.filter(Boolean)).size} referenced files exist.`);

const defaultLocale = manifest.default_locale;
const localeDir = path.join(root, "extension", "_locales");
if (!defaultLocale || !fs.existsSync(path.join(localeDir, defaultLocale, "messages.json"))) {
  console.error(`Default locale is missing: ${defaultLocale || "(none)"}`);
  process.exit(1);
}
if (manifest.name === "__MSG_extName__" || manifest.description === "__MSG_extDescription__") {
  const zh = readJson(`extension/_locales/${defaultLocale}/messages.json`);
  const en = readJson("extension/_locales/en/messages.json");
  for (const key of ["extName", "extDescription"]) {
    if (!zh[key]?.message || !en[key]?.message) {
      console.error(`Missing locale message: ${key}`);
      process.exit(1);
    }
  }
}
console.log("Locales OK: default locale and English messages present.");

const i18nSource = fs.readFileSync(path.join(root, "extension", "i18n.js"), "utf8").replace(/\r\n/g, "\n");
const zhBlock = i18nSource.match(/"zh-CN":\s*\{([\s\S]*?)\n\s*\},\n\s*en:\s*\{/)?.[1] || "";
const enBlock = i18nSource.match(/\n\s*en:\s*\{([\s\S]*?)\n\s*\},\n\s*\}\;/)?.[1] || "";
const keysOf = (block) => new Set([...block.matchAll(/^\s*([A-Za-z0-9_]+):\s*"((?:[^"\\]|\\.)*)"/gm)].map((match) => match[1]));
const zhKeys = keysOf(zhBlock);
const enKeys = keysOf(enBlock);
const missingEn = [...zhKeys].filter((key) => !enKeys.has(key));
const missingZh = [...enKeys].filter((key) => !zhKeys.has(key));
if (!zhKeys.size || missingEn.length || missingZh.length) {
  console.error(`i18n key mismatch: zh=${zhKeys.size}, en=${enKeys.size}, missingEn=${missingEn.join(", ")}, missingZh=${missingZh.join(", ")}`);
  process.exit(1);
}
console.log(`i18n keys OK: ${zhKeys.size} keys in both zh-CN and en.`);

const targets = [
  { dir: "extension", ext: ".js" },
  { dir: "mcp-server", ext: ".mjs" },
  { dir: "scripts", ext: ".mjs" },
];

let checked = 0;
for (const { dir, ext } of targets) {
  const fullDir = path.join(root, dir);
  if (!fs.existsSync(fullDir)) continue;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(ext)) continue;
    const file = path.join(fullDir, entry.name);
    execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
    checked += 1;
  }
}

console.log(`Syntax OK: ${checked} files checked.`);
