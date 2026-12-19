import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const casesDir = path.join(root, 'cases');
const entries = fs.readdirSync(casesDir, { withFileTypes: true });
let count = 0;

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  const sourcePath = path.join(casesDir, entry.name, 'case.json');
  if (!fs.existsSync(sourcePath)) continue;

  const data = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  if (data.meta?.case_id !== entry.name) {
    throw new Error(`${sourcePath} 的 meta.case_id 与目录名不一致。`);
  }

  const serialized = JSON.stringify(data, null, 2)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const output = `/* Generated from case.json by scripts/build-case-fallbacks.mjs. Do not edit directly. */\n(window.__DIPLOMAT_CASE_DATA__ = window.__DIPLOMAT_CASE_DATA__ || {})[${JSON.stringify(entry.name)}] = ${serialized};\n`;
  fs.writeFileSync(path.join(casesDir, entry.name, 'case.data.js'), output);
  count += 1;
}

console.log(`已生成 ${count} 个案例的 file:// 读取回退文件。`);
