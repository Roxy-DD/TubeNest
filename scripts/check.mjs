#!/usr/bin/env node
/**
 * 跨平台项目校验脚本：
 * 1. 检查 package.json 与 extension/manifest.json 版本号是否一致
 * 2. 对 extension/*.js、mcp-server/*.mjs、scripts/*.mjs 执行 node --check 语法校验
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
