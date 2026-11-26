// 验证用：打开单文件版 → 注入开场系统提示 → 选两张卡提交 → 展开教练栏 → 截图
// 运行：node scripts/_shot-coach-right.mjs <url> <out.png> [waitMs] [width] [height]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const outPng = process.argv[3];
const waitMs = Number(process.argv[4] || 5000);
const width = Number(process.argv[5] || 1494);
const height = Number(process.argv[6] || 804);
const PORT = 9341;
const MODE = process.env.COACH_MODE || 'open'; // open | closed | idle

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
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

const SETUP = `(async () => {
  const tick = ms => new Promise(r => setTimeout(r, ms));
  const d = document;
  for (let i = 0; i < 80 && !(window.__diplomat && d.querySelector('#strategyCards .strategy-card')); i++) await tick(50);
  const api = window.__diplomat;
  if (!api) return 'no-api';
  if ('${process.env.COACH_FORCE || ''}') api.setCoachMode('${process.env.COACH_FORCE || ''}');

  // 开场系统提示（服务端 hydrate 时才会进 speeches；演示状态里手动补一条，用同一套 class）
  const dc = d.querySelector('#dialogueScroll');
  if (dc && !dc.querySelector('.system-speech')) {
    dc.insertAdjacentHTML('afterbegin', '<article class="speech system-speech"><div class="speech-body"><div class="speech-meta"><strong>系统提示</strong><span>会务</span></div><p>会场已就位，请双方开始谈判。</p></div></article>');
  }

  const cards = d.querySelectorAll('.strategy-card');
  if ('${MODE}' !== 'idle') {
    cards[0] && cards[0].click(); await tick(80);
    cards[1] && cards[1].click(); await tick(80);
    try { await api.submitTurn(); } catch (e) {}
    await tick(1700);
  }

  if ('${MODE}' === 'open') {
    const head = d.querySelector('.coach-head');
    if (head && head.getAttribute('aria-expanded') === 'false') head.click();
    await tick(400);
  }

  const scroll = d.querySelector('#dialogueScroll');
  if (scroll) scroll.scrollTop = 0;
  const scrollTarget = d.querySelector('${process.env.SCROLL_TO || ''}');
  if (scrollTarget) { await tick(100); scrollTarget.scrollIntoView({ block: 'start' }); await tick(300); }
  const live = d.querySelector('.coach-head');
  return JSON.stringify({
    coachInRail: !!d.querySelector('.situation-panel > .coach-slot #coachPanel'),
    coachOpen: live ? live.getAttribute('aria-expanded') : null,
    systemSize: dc && dc.querySelector('.system-speech .speech-body>p') ? getComputedStyle(dc.querySelector('.system-speech .speech-body>p')).fontSize : null,
    dockLeft: d.querySelectorAll('.coach-dock').length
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
  await sleep(800);

  const setup = await send('Runtime.evaluate', { expression: SETUP, awaitPromise: true, returnByValue: true });
  console.log('setup:', setup.result?.value ?? setup);

  await sleep(waitMs);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(outPng, Buffer.from(shot.data, 'base64'));
  console.log('saved:', outPng);

  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
