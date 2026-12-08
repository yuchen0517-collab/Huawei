// 一个浏览器会话里按多个宽度截图 + 量头部盒子：node scripts/_cdp-widths.mjs <url> <outPrefix> <w1,w2,...> [noweb]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const prefix = process.argv[3];
const widths = (process.argv[4] || '1600').split(',').map(Number);
const WEB = process.argv[5] !== 'noweb';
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
  '--window-size=1600,1000',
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

const MEASURE = `(function(){
  const q = s => document.querySelector(s);
  const b = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; };
  const d = document.documentElement;
  return JSON.stringify({
    vw: innerWidth,
    overflow: d.scrollWidth > innerWidth,
    topbar: b(q('.topbar')),
    brand: b(q('.brand-zone')),
    cluster: b(q('.topicbar')),
    center: b(q('.topicbar-center')),
    entries: b(q('.topicbar-actions')),
    globals: b(q('.top-actions')),
    workspaceTop: q('.workspace') ? Math.round(q('.workspace').getBoundingClientRect().top) : null
  });
})()`;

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
  await sleep(3500);

  for (const w of widths) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 2, mobile: w <= 900 });
    await sleep(900);
    const info = await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true });
    console.log('W=' + w, info.result.value);
    if (WEB) {
      const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: 140, scale: 1 } });
      writeFileSync(`${prefix}-${w}.png`, Buffer.from(shot.data, 'base64'));
    }
  }
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
