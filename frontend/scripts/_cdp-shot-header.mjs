// 用 CDP 截取页面顶部区域（顶栏 + 议题条），便于核对头部排版。
// 运行：node scripts/_cdp-shot-header.mjs <url> <out.png> [waitMs] [width] [height] [clipH]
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
const clipH = Number(process.argv[7] || 160);
const PORT = 9333;

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  '--force-device-scale-factor=2',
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
  throw new Error('devtools port not up');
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
  await sleep(waitMs);

  const info = await send('Runtime.evaluate', {
    expression: `(function(){
      const t = document.querySelector('.topbar');
      const tb = document.querySelector('.topicbar');
      const r = el => el ? (Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height) + ' @y' + Math.round(el.getBoundingClientRect().top)) : 'missing';
      return JSON.stringify({ topbar: r(t), topicbar: r(tb), vw: innerWidth });
    })()`,
    returnByValue: true
  });
  console.log('layout:', info.result.value);

  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    clip: { x: 0, y: 0, width, height: clipH, scale: 1 }
  });
  writeFileSync(outPng, Buffer.from(shot.data, 'base64'));
  console.log('saved:', outPng);

  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
