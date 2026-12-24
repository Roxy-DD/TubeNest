/* 打包 CRX：使用本机 Chrome / Edge 的 --pack-extension，生成可安装的 .crx 与签名私钥 .pem。
 * 用法：node scripts/pack-crx.mjs
 * 可选：CHROME_PATH=/path/to/chrome.exe node scripts/pack-crx.mjs
 * 私钥保存在 dist/tubenest.pem（已被 .gitignore 忽略），请妥善保管：
 * 只要沿用同一把私钥，后续版本的扩展 ID 不变，升级不会丢失 chrome.storage.local 数据。
 */
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");
const keyPath = path.join(distDir, "tubenest.pem");
const envPem = process.env.TUBENEST_CRX_PEM || "";
if (envPem && !existsSync(keyPath)) {
  const decoded = envPem.includes("-----BEGIN") ? envPem : Buffer.from(envPem.trim(), "base64").toString("utf8");
  if (!decoded.includes("-----BEGIN")) throw new Error("TUBENEST_CRX_PEM 不是有效的 PEM 私钥");
  await fs.mkdir(distDir, { recursive: true });
  await fs.writeFile(keyPath, decoded, { mode: 0o600 });
}
const version = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8")).version;
const crxPath = path.join(distDir, `tubenest-v${version}.crx`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser =
  process.env.CHROME_PATH ||
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((candidate) => existsSync(candidate));

if (!browser) {
  console.error("未找到 Chrome / Edge，可设置 CHROME_PATH 指向浏览器可执行文件。");
  process.exit(1);
}

const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "tubenest-crx-"));
const packDir = path.join(workDir, "tubenest");
const profileDir = path.join(workDir, "profile");
await fs.mkdir(packDir, { recursive: true });
await fs.cp(path.join(root, "extension"), packDir, { recursive: true });

const args = [
  `--pack-extension=${packDir}`,
  `--user-data-dir=${profileDir}`,
  "--no-first-run",
  "--no-default-browser-check",
  "--headless=new",
  "--disable-gpu",
  ...(process.env.CI ? ["--no-sandbox"] : []),
];
if (existsSync(keyPath)) {
  const tempKey = path.join(workDir, "tubenest.pem");
  await fs.copyFile(keyPath, tempKey);
  args.push(`--pack-extension-key=${tempKey}`);
}

const child = spawn(browser, args, { stdio: ["ignore", "pipe", "pipe"] });
let stderr = "";
child.stderr.on("data", (chunk) => (stderr += chunk.toString()));
await new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`打包失败（exit ${code}）：${stderr.trim()}`))));
});

let builtCrx = path.join(workDir, "tubenest.crx");
for (let i = 0; i < 20 && !existsSync(builtCrx); i++) await sleep(100);
if (!existsSync(builtCrx)) throw new Error(`未生成 CRX 文件：${stderr.trim()}`);

const header = await fs.readFile(builtCrx);
if (header.subarray(0, 4).toString("ascii") !== "Cr24") throw new Error("生成的 CRX 文件头无效");

await fs.mkdir(distDir, { recursive: true });
await fs.copyFile(builtCrx, crxPath);
const generatedKey = path.join(workDir, "tubenest.pem");
if (!existsSync(keyPath) && existsSync(generatedKey)) await fs.copyFile(generatedKey, keyPath);

const pem = await fs.readFile(keyPath, "utf8");
const publicKeyDer = crypto.createPublicKey(pem).export({ type: "spki", format: "der" });
const hash = crypto.createHash("sha256").update(publicKeyDer).digest().subarray(0, 16);
const extensionId = [...hash].map((b) => String.fromCharCode(97 + (b >> 4)) + String.fromCharCode(97 + (b & 15))).join("");
const sha256 = crypto.createHash("sha256").update(await fs.readFile(crxPath)).digest("hex");

await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});

console.log(`CRX 已生成：${path.relative(root, crxPath)}`);
console.log(`签名私钥：${path.relative(root, keyPath)}（不要提交或泄露）`);
console.log(`扩展 ID：${extensionId}`);
console.log(`SHA-256：${sha256}`);
