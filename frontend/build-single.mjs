// 生成「单文件版」：把 JS/CSS/图片全部内联进一个 HTML，
// 不依赖 http 服务、不依赖 type="module"，双击即可在任意浏览器打开。
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outFile = path.join(root, 'Diplomat-单文件版.html');

const result = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  outdir: path.join(root, '.single-build'),
  format: 'iife',
  minify: true,
  target: ['es2018'],
  write: false,
  loader: { '.css': 'css', '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl' },
  logLevel: 'warning'
});

let js = '';
// 样式已按组件拆到 src/styles/，入口文件只剩 @import。
// 这里做一遍递归内联，把分散的组件样式重新拼回一份完整 CSS。
function inlineCssImports(file, seen = new Set()) {
  const abs = path.resolve(file);
  if (seen.has(abs)) throw new Error('CSS @import 出现循环：' + abs);
  seen.add(abs);
  const text = fs.readFileSync(abs, 'utf8');
  return text.replace(
    /@import\s+(?:url\()?['"]([^'"]+)['"]\)?\s*;/g,
    (match, spec) => {
      if (/^(https?:)?\/\//.test(spec)) return match; // 外链原样保留
      return '\n' + inlineCssImports(path.resolve(path.dirname(abs), spec), seen);
    }
  );
}
let css = inlineCssImports(path.join(root, 'src/styles.css'));
for (const file of result.outputFiles) {
  if (file.path.endsWith('.css')) css += file.text;
  else js += file.text;
}

const b64 = (file, mime) =>
  `data:${mime};base64,` + fs.readFileSync(path.join(root, file)).toString('base64');

const reportLogo = b64('public/report-logo.png', 'image/png');

// 舞台背景已改为纯 CSS，不再引用照片。这里做成「有图才内联」，
// 这样 public/stage-bg-wide.jpg 被删掉也不会让单文件构建报错。
const stageBgFile = path.join(root, 'public/stage-bg-wide.jpg');
if (fs.existsSync(stageBgFile)) {
  const stageBg = b64('public/stage-bg-wide.jpg', 'image/jpeg');
  css = css.replace(/url\((['"]?)\/?(?:\.\.\/)?stage-bg(?:-wide)?\.jpg\1\)/g, `url(${stageBg})`);
}

// 战报球改用纯 CSS 绘制，不再引用位图；这里保留替换以防旧缓存命中
js = js.replace(/"\/?fab-icon\.png"/g, '""');
js = js.replace(/'\/?fab-icon\.png'/g, "''");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#080604">
<meta name="description" content="Diplomat 外交谈判模拟器：通过策略组合推进全球 AI 治理框架谈判。">
<title>Diplomat · 外交谈判模拟器</title>
<link rel="icon" type="image/png" href="${reportLogo}">
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<script>${js}</script>
</body>
</html>
`;

fs.writeFileSync(outFile, html, 'utf8');
console.log('已生成:', outFile, Math.round(html.length / 1024) + ' KB');
