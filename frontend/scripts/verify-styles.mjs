// 校验脚本：确认「当前拆分后的样式」与「拆分前快照」在级联上完全等价。
// 做法：把每个（媒体条件 + 单个选择器）映射到它的声明序列，逐一比对。
//
// 两种用途：
//   1. 刚拆分 / 重构完样式时，确认没有意外改动；
//   2. 改过设计后想看「到底动了哪些规则」，报出来的就是差异清单 —— 此时报差异是预期结果。
//
// 运行：node scripts/verify-styles.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';

const root = process.cwd();
const ORIG = path.join(root, 'scripts', 'styles.before-split.css');
const ENTRY = path.join(root, 'src', 'styles.css');

const norm = (s) => s.replace(/\s+/g, ' ').trim();

function collect(fileText, from) {
  const rootNode = postcss.parse(fileText, { from });
  const decls = new Map();   // key -> [ 'prop:value!important' ]
  const frames = new Map();  // '@keyframes name' -> Map(selector -> decls)

  const walk = (container, ctx) => {
    container.each((node) => {
      if (node.type === 'rule') {
        const parts = node.selector.split(',').map((s) => norm(s));
        const list = [];
        node.each((d) => {
          if (d.type === 'decl') {
            list.push(`${norm(d.prop)}:${norm(d.value)}${d.important ? '!important' : ''}`);
          }
        });
        for (const p of parts) {
          const key = ctx + '||' + p;
          if (!decls.has(key)) decls.set(key, []);
          decls.get(key).push(...list);
        }
        return;
      }
      if (node.type === 'atrule') {
        const name = node.name.toLowerCase();
        if (name === 'keyframes' || name.endsWith('keyframes')) {
          const kf = new Map();
          node.each((r) => {
            if (r.type !== 'rule') return;
            const l = [];
            r.each((d) => {
              if (d.type === 'decl') l.push(`${norm(d.prop)}:${norm(d.value)}${d.important ? '!' : ''}`);
            });
            kf.set(norm(r.selector), l);
          });
          frames.set(`@${name} ${norm(node.params)}`, kf);
          return;
        }
        if (node.nodes) {
          walk(node, ctx + `@${name} ${norm(node.params)}|`);
        }
        return;
      }
    });
  };
  walk(rootNode, '');
  return { decls, frames };
}

/* ---------- 原文件 ---------- */
const original = collect(readFileSync(ORIG, 'utf8'), ORIG);

/* ---------- 拆分后：按 @import 顺序拼接 ---------- */
const entryText = readFileSync(ENTRY, 'utf8');
const imports = [...entryText.matchAll(/@import\s+(?:url\()?['"]([^'"]+)['"]\)?\s*;/g)].map((m) => m[1]);
if (!imports.length) {
  console.error('✗ src/styles.css 里没找到 @import');
  process.exit(1);
}

let combined = '';
for (const spec of imports) {
  const f = path.resolve(path.dirname(ENTRY), spec);
  combined += '\n' + readFileSync(f, 'utf8');
}
const split = collect(combined, 'split');

/* ---------- 比对 ---------- */
const allKeys = new Set([...original.decls.keys(), ...split.decls.keys()]);
const problems = [];

for (const k of allKeys) {
  const a = original.decls.get(k) || [];
  const b = split.decls.get(k) || [];
  if (a.length !== b.length || a.some((v, i) => v !== b[i])) {
    problems.push({ key: k, orig: a, split: b });
  }
}

const frameKeys = new Set([...original.frames.keys(), ...split.frames.keys()]);
for (const k of frameKeys) {
  const a = original.frames.get(k);
  const b = split.frames.get(k);
  if (!a || !b) {
    problems.push({ key: 'keyframes ' + k, orig: ['missing'], split: ['missing'] });
    continue;
  }
  const selA = [...a.keys()].join('|');
  const selB = [...b.keys()].join('|');
  if (selA !== selB) {
    problems.push({ key: 'keyframes ' + k, orig: [selA], split: [selB] });
    continue;
  }
  for (const s of a.keys()) {
    const x = a.get(s).join(';');
    const y = b.get(s).join(';');
    if (x !== y) problems.push({ key: `keyframes ${k} ${s}`, orig: a.get(s), split: b.get(s) });
  }
}

/* ---------- 统计 ---------- */
const countDecls = (m) => [...m.values()].reduce((n, v) => n + v.length, 0);

console.log('选择器(含媒体条件)数量  原:', original.decls.size, ' 拆:', split.decls.size);
console.log('声明总数                原:', countDecls(original.decls), ' 拆:', countDecls(split.decls));
console.log('@keyframes 数量          原:', original.frames.size, ' 拆:', split.frames.size);
console.log('');

if (problems.length) {
  console.error(`✗ 发现 ${problems.length} 处差异：`);
  for (const p of problems.slice(0, 40)) {
    console.error('  ' + p.key);
    console.error('    原 : ' + JSON.stringify(p.orig));
    console.error('    拆 : ' + JSON.stringify(p.split));
  }
  process.exit(1);
}

console.log('✓ 级联完全等价：每个选择器在相同媒体条件下的声明序列、顺序与优先级一致。');
