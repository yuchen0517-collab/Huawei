// 用 CDP 驱动真实渲染（不用 --virtual-time-budget，避免被 rAF 卡住）：
// 打开页面 → 等若干秒 → 统计 rAF 帧率 → 截图。
// 运行：node scripts/_cdp-shot.mjs <url> <out.png> [waitMs] [width] [height]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const outPng = process.argv[3];
const waitMs = Number(process.argv[4] || 4000);
const width = Number(process.argv[5] || 1600);
const height = Number(process.argv[6] || 1000);
const dsf = Number(process.argv[7] || 1);
const PORT = 9333;

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  `--force-device-scale-factor=${dsf}`,
  `--window-size=${width},${height}`,
  `--user-data-dir=${profile}`,
  'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitPort() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(200);
  }
  throw new Error('devtools 端口没起来');
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  });
  return (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
}

try {
  await waitPort();
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const target = await res.json();

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.addEventListener('open', r, { once: true });
    ws.addEventListener('error', j, { once: true });
  });
  const send = cdp(ws);

  await send('Page.enable');
  await send('Runtime.enable');
  await sleep(600);

  // 装一个帧计数器
  await send('Runtime.evaluate', {
    expression: `window.__f=0;window.__t0=performance.now();(function l(){window.__f++;requestAnimationFrame(l)})();`
  });

  await sleep(waitMs);

  const stats = await send('Runtime.evaluate', {
    expression: `(function(){
      const cv = document.querySelector('.gradient-waves-canvas');
      const fps = window.__f ? (window.__f / ((performance.now()-window.__t0)/1000)).toFixed(1) : '0';
      return JSON.stringify({
        fps,
        canvas: cv ? (cv.width + 'x' + cv.height) : 'missing',
        cssSize: cv ? (cv.clientWidth + 'x' + cv.clientHeight) : 'n/a',
        theme: document.documentElement.dataset.theme
      });
    })()`,
    returnByValue: true
  });
  console.log('stats:', stats.result.value);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(outPng, Buffer.from(shot.data, 'base64'));
  console.log('saved:', outPng);

  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
