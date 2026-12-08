// 计算样式差异检测：用真实浏览器分别渲染「拆分前快照」与「当前样式」，
// 逐元素对比 getComputedStyle 的结果。这是唯一能抓到
// 「不同选择器、同特异性、命中同一元素」这类跨文件级联问题的办法。
//
// 前置：dev server 已在 http://127.0.0.1:5199 运行（npm run dev）
// 运行：node scripts/diff-computed-styles.mjs
import { readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const root = process.cwd();
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5199';

const PROPS = [
  'display','position','top','right','bottom','left','z-index','float',
  'width','height','min-width','min-height','max-width','max-height','aspect-ratio',
  'margin-top','margin-right','margin-bottom','margin-left',
  'padding-top','padding-right','padding-bottom','padding-left',
  'border-top-width','border-right-width','border-bottom-width','border-left-width',
  'border-top-style','border-right-style','border-bottom-style','border-left-style',
  'border-top-color','border-right-color','border-bottom-color','border-left-color',
  'border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius',
  'background-color','background-image','background-position','background-size','background-repeat',
  'box-shadow','opacity','transform','filter','backdrop-filter',
  'color','font-family','font-size','font-weight','font-style','line-height',
  'letter-spacing','text-align','text-transform','text-decoration-line','white-space',
  'overflow-x','overflow-y',
  'flex-direction','flex-wrap','flex-grow','flex-basis','order',
  'justify-content','align-items','align-self','gap','row-gap','column-gap',
  'grid-template-columns','grid-template-rows','grid-column-start','grid-column-end',
  'visibility','clip-path','outline-style','outline-width','outline-color','outline-offset',
  'vertical-align','cursor','pointer-events','object-fit','transition-property','animation-name'
];

const MEASURE = `
<script>
window.addEventListener('load', function () {
  setTimeout(function () {
    var PROPS = ${JSON.stringify(PROPS)};
    var els = document.querySelectorAll('body *');
    var out = [];
    var i = 0;
    for (var k = 0; k < els.length; k++) {
      var el = els[k];
      var cs = getComputedStyle(el);
      var o = {};
      for (var p = 0; p < PROPS.length; p++) o[PROPS[p]] = cs.getPropertyValue(PROPS[p]);
      out.push({ tag: el.tagName, cls: String(el.className || '').slice(0, 100), s: o });
      i++;
    }
    var pre = document.createElement('pre');
    pre.id = 'styledump';
    var json = JSON.stringify({ vw: innerWidth, vh: innerHeight, els: out });
    pre.textContent = btoa(unescape(encodeURIComponent(json)));
    document.body.appendChild(pre);
  }, 400);
});
</script>
`;

/* ---------- 生成两个临时入口（Vite 会正常处理 module / css） ---------- */
const indexHtml = readFileSync(path.join(root, 'index.html'), 'utf8');
const variantFile = (name) => path.join(root, name);

function makeVariant(file, cssHref, theme) {
  let html = indexHtml.replace(
    '<link rel="stylesheet" href="/src/styles.css">',
    `<link rel="stylesheet" href="${cssHref}">`
  );
  if (!html.includes(cssHref)) throw new Error('未能替换样式链接');
  html = html.replace(/data-theme="dark"/, `data-theme="${theme}"`);
  html = html.replace('</body>', MEASURE + '</body>');
  writeFileSync(file, html, 'utf8');
}

const ORIG = '_verify_orig.html';
const SPLIT = '_verify_split.html';
makeVariant(variantFile(ORIG), '/scripts/styles.before-split.css', 'dark');
makeVariant(variantFile(SPLIT), '/src/styles.css', 'dark');

/* ---------- 跑浏览器 ---------- */
function dump(url, w, h) {
  const prof = path.join(os.tmpdir(), 'sd-' + Math.random().toString(36).slice(2));
  const res = spawnSync(
    CHROME,
    [
      '--headless=new', '--disable-gpu', '--hide-scrollbars',
      `--window-size=${w},${h}`, '--virtual-time-budget=9000',
      `--user-data-dir=${prof}`, '--dump-dom', url
    ],
    { encoding: 'utf8', maxBuffer: 1024 * 1024 * 200 }
  );
  const m = /<pre id="styledump">([\s\S]*?)<\/pre>/.exec(res.stdout || '');
  if (!m) {
    console.error('✗ 没拿到 styledump：', url);
    console.error((res.stderr || '').slice(0, 800));
    process.exit(1);
  }
  return JSON.parse(Buffer.from(m[1].trim(), 'base64').toString('utf8'));
}

const cases = [
  { w: 1600, h: 1000, theme: 'dark', label: 'dark · desktop 1600×1000' },
  { w: 1280, h: 800, theme: 'dark', label: 'dark · laptop 1280×800' },
  { w: 420, h: 900, theme: 'dark', label: 'dark · mobile 420×900' },
  { w: 1600, h: 1000, theme: 'light', label: 'light · desktop 1600×1000' },
  { w: 420, h: 900, theme: 'light', label: 'light · mobile 420×900' }
];

let totalProblems = 0;

for (const { w, h, theme, label } of cases) {
  makeVariant(variantFile(ORIG), '/scripts/styles.before-split.css', theme);
  makeVariant(variantFile(SPLIT), '/src/styles.css', theme);
  const a = dump(`${BASE}/${ORIG}`, w, h);
  const b = dump(`${BASE}/${SPLIT}`, w, h);

  const problems = [];
  if (a.els.length !== b.els.length) {
    problems.push({ where: '元素数量', a: a.els.length, b: b.els.length });
  }
  if (a.vw !== b.vw || a.vh !== b.vh) {
    problems.push({ where: '视口', a: `${a.vw}x${a.vh}`, b: `${b.vw}x${b.vh}` });
  }

  const n = Math.min(a.els.length, b.els.length);
  for (let i = 0; i < n; i++) {
    const ea = a.els[i], eb = b.els[i];
    const ident = `${i}:${ea.tag}.${(ea.cls || '').split(/\s+/).filter(Boolean).join('.')}`;
    if (ea.tag !== eb.tag) {
      problems.push({ where: ident, prop: '(tag)', a: ea.tag, b: eb.tag });
      continue;
    }
    for (const p of PROPS) {
      const va = ea.s[p], vb = eb.s[p];
      if (va !== vb) problems.push({ where: ident, prop: p, a: va, b: vb });
    }
  }

  console.log(`\n=== ${label}  (元素 ${a.els.length} 个) ===`);
  if (!problems.length) {
    console.log('✓ 计算样式完全一致');
  } else {
    totalProblems += problems.length;
    console.log(`✗ ${problems.length} 处差异`);
    // 按 元素+属性 聚合展示
    const byWhere = new Map();
    for (const p of problems) {
      const k = p.where + '  [' + (p.prop || '') + ']';
      byWhere.set(k, p);
    }
    let shown = 0;
    for (const [k, p] of byWhere) {
      if (shown++ >= 25) { console.log(`   … 还有 ${byWhere.size - 25} 组`); break; }
      console.log(`   ${k}`);
      console.log(`      原: ${p.a}`);
      console.log(`      新: ${p.b}`);
    }
  }
}

for (const f of [ORIG, SPLIT]) if (existsSync(variantFile(f))) unlinkSync(variantFile(f));

console.log('\n' + (totalProblems ? `✗ 合计 ${totalProblems} 处差异` : '✓ 全部尺寸下计算样式一致'));
process.exit(totalProblems ? 1 : 0);
