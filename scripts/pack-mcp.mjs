/* 构建可被 npx 直接从 GitHub Release 执行的 MCP 服务 npm tarball。
 * 无需 npm 账号或 npm CLI：生成标准 gzip+tar、package/ 根目录、含 bin 入口。
 * 用法：node scripts/pack-mcp.mjs
 * 产物：dist/tubenest-mcp.tgz（latest 固定名）与 dist/tubenest-mcp-v<version>.tgz（固定版本）。
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const distDir = path.join(root, "dist");
fs.mkdirSync(distDir, { recursive: true });
for (const old of fs.readdirSync(distDir)) {
  if (old.startsWith("tubenest-mcp") && old.endsWith(".tgz")) fs.rmSync(path.join(distDir, old), { force: true });
}

const npmPkg = {
  name: "tubenest-mcp",
  version: pkg.version,
  description: "TubeNest MCP server: local-first YouTube subscription folder management for AI IDEs.",
  license: pkg.license,
  homepage: pkg.homepage,
  bugs: pkg.bugs,
  repository: pkg.repository,
  engines: pkg.engines,
  bin: { "tubenest-mcp": "mcp-server/server.mjs" },
  files: ["mcp-server/server.mjs", "extension/shared.js"],
  keywords: ["mcp", "model-context-protocol", "youtube", "subscriptions", "tubenest"],
};

const files = [
  { name: "package/package.json", content: Buffer.from(JSON.stringify(npmPkg, null, 2) + "\n", "utf8"), mode: 0o644 },
  { name: "package/mcp-server/server.mjs", content: fs.readFileSync(path.join(root, "mcp-server", "server.mjs")), mode: 0o755 },
  { name: "package/extension/shared.js", content: fs.readFileSync(path.join(root, "extension", "shared.js")), mode: 0o644 },
  { name: "package/README.md", content: fs.readFileSync(path.join(root, "README.md")), mode: 0o644 },
  { name: "package/LICENSE", content: fs.readFileSync(path.join(root, "LICENSE")), mode: 0o644 },
];

function octalHeader(header, offset, length, value) {
  header.write(value.toString(8).padStart(length - 1, "0") + "\0", offset, length, "ascii");
}

function tarHeader(name, size, mode, mtime) {
  const header = Buffer.alloc(512, 0);
  if (Buffer.byteLength(name) > 100) throw new Error(`tar entry name too long: ${name}`);
  header.write(name, 0, 100, "utf8");
  octalHeader(header, 100, 8, mode);
  octalHeader(header, 108, 8, 0);
  octalHeader(header, 116, 8, 0);
  octalHeader(header, 124, 12, size);
  octalHeader(header, 136, 12, mtime);
  header.fill(0x20, 148, 156);
  header.write("0", 156, 1, "ascii");
  header.write("ustar\0", 257, 6, "latin1");
  header.write("00", 263, 2, "ascii");
  header.write("tubenest", 265, 32, "ascii");
  header.write("tubenest", 297, 32, "ascii");
  octalHeader(header, 329, 8, 0);
  octalHeader(header, 337, 8, 0);
  let checksum = 0;
  for (const byte of header) checksum += byte;
  header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return header;
}

function buildTarball() {
  const mtime = Number(process.env.SOURCE_DATE_EPOCH || Math.floor(Date.now() / 1000));
  const chunks = [];
  for (const file of files) {
    chunks.push(tarHeader(file.name, file.content.length, file.mode, mtime));
    chunks.push(file.content);
    const remainder = file.content.length % 512;
    if (remainder) chunks.push(Buffer.alloc(512 - remainder, 0));
  }
  chunks.push(Buffer.alloc(1024, 0));
  const tar = Buffer.concat(chunks);
  return zlib.gzipSync(tar, { level: 9 });
}

const tarball = buildTarball();
const outputs = [path.join(distDir, "tubenest-mcp.tgz"), path.join(distDir, `tubenest-mcp-v${pkg.version}.tgz`)];
for (const output of outputs) fs.writeFileSync(output, tarball);
const sha256 = crypto.createHash("sha256").update(tarball).digest("hex");
console.log(`MCP package tubenest-mcp@${pkg.version} built (${tarball.length} bytes)`);
for (const output of outputs) console.log(`- ${path.relative(root, output)}`);
console.log(`SHA-256 ${sha256}`);
