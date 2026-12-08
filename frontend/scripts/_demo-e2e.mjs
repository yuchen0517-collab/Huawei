// 自动演示端到端：无头 Chrome 打开页面，什么都不点，看它能不能自己走完并跳到复盘。
//
// 用法：
//   node scripts/_demo-e2e.mjs                       # 只跑谈判页（?demo=1）
//   node scripts/_demo-e2e.mjs --chain               # 首页 ?demo=1 一路连播到复盘
// 输出：截图到 docs/evidence/demo/（可用第二个参数改目录）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const chain = args.includes('--chain');
const outArg = args.find(arg => !arg.startsWith('--'));
const outDir = path.resolve(outArg || path.join(ROOT, '..', '..', 'docs', 'evidence', 'demo'));
const PORT = 9488;
const sleep = ms => new Promise(r => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });

const ensure = rel => pathToFileURL(path.join(ROOT, rel)).href;
const targetUrl = chain
  ? ensure('first page/first page 2.0.html') + '?demo=1'
  : ensure('Diplomat-单文件版.html') + '?' + new URLSearchParams({
    demo: '1',
    mode: 'join',
    topicTitle: '算力资源分配与芯片出口管制'
  }).toString();

async function waitPort() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error('devtools 没起来');
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const message = JSON.parse(ev.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-demo-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });

const problems = [];
try {
  await waitPort();
  const target = await fetch(
    `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(targetUrl)}`,
    { method: 'PUT' }
  ).then(res => res.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const send = cdp(ws);
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  ws.addEventListener('message', ev => {
    const message = JSON.parse(ev.data);
    if (message.method === 'Runtime.exceptionThrown') {
      problems.push('EXCEPTION ' + (message.params.exceptionDetails?.exception?.description || message.params.exceptionDetails?.text));
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      problems.push('CONSOLE ' + message.params.entry.text);
    }
  });

  const evl = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) return { __error: result.exceptionDetails.text };
    return result.result.value;
  };

  const shot = async name => {
    const png = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(outDir, name), Buffer.from(png.data, 'base64'));
  };

  let shotRound = 0;
  let lastRound = -1;
  let lastHref = '';
  let pageShots = 0;
  let reportSeen = false;
  const startedAt = Date.now();
  while (Date.now() - startedAt < 180000) {
    const info = await evl(`(() => {
      const d = window.__diplomat;
      const loc = location.href;
      const isReport = /loading%20page\\/index\\.html|loading page\\/index\\.html/.test(loc);
      return {
        href: loc,
        isReport,
        hasStore: Boolean(d && d.store),
        round: d && d.store ? d.store.state.round : null,
        status: d && d.store && d.store.state.server ? d.store.state.server.status : null,
        modal: Boolean(document.querySelector('#modalOverlay.open')),
        badge: document.querySelector('.demo-badge')?.textContent || '',
        quoteBoard: Boolean(document.querySelector('#modalOverlay.open #reportBoard')),
        eventCard: Boolean(document.querySelector('.ec-overlay.open'))
      };
    })()`);
    if (info && info.__error) { problems.push('EVAL ' + info.__error); break; }
    if (!info) { await sleep(400); continue; }

    if (info.isReport) { reportSeen = true; break; }
    if (info.href !== lastHref) {
      lastHref = info.href;
      pageShots += 1;
      await sleep(600);
      await shot(`page-${String(pageShots).padStart(2, '0')}.png`);
    }
    if (info.hasStore && info.round !== lastRound) {
      lastRound = info.round;
      shotRound += 1;
      await shot(`step-${String(shotRound).padStart(2, '0')}-round${info.round}.png`);
    }
    if (info.quoteBoard) await shot('quote-board.png');
    if (info.eventCard) await shot('event-card.png');
    await sleep(500);
  }

  if (reportSeen) {
    await sleep(1500);
    await shot('report.png');
    const title = await evl('document.title');
    console.log('✔ 自动跳到复盘页：', title);
  } else {
    console.log('✘ 没有走到复盘页');
  }
  console.log('问题:', problems.length ? problems : '无');
  ws.close();
  if (!reportSeen) process.exitCode = 1;
} finally {
  chrome.kill();
}
