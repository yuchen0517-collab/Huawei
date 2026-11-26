// 事件卡端到端：建会话 → 打开发布包单文件 → 自动推演到事件卡弹出 →
// 关掉卡、打开「突发事件」清单 → 截图 + 断言。
//
// 前置：api.py 已在 8765 端口运行，并且为了确定性把事件密度调满：
//   NEG_EVENT_PROB=1 NEG_EVENT_FIRST_ROUND=1 NEG_EVENT_MAX=3
// 用法：node scripts/_event-e2e.mjs [输出目录]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(import.meta.dirname, '..');
const API = 'http://127.0.0.1:8765';
const PAGE = pathToFileURL(path.join(ROOT, 'Diplomat-单文件版.html')).href;
const outDir = process.argv[2] || path.resolve(ROOT, '..', '..', 'docs', 'evidence', 'events');
const PORT = 9466;
mkdirSync(outDir, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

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

const evl = async (send, expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (result.exceptionDetails) return { __error: result.exceptionDetails.text };
  return result.result.value;
};

const shot = async (send, file) => {
  const png = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(png.data, 'base64'));
};

const created = await fetch(`${API}/session`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ scenario_id: 'scn-chip-controls-0001', agent: 'us' })
}).then(res => res.json());
const sessionId = created.session_id;
console.log('session:', sessionId, 'events at open:', created.events.length);

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-events-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });

try {
  await waitPort();
  const target = await fetch(
    `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`${PAGE}?session=${sessionId}&mode=auto`)}`,
    { method: 'PUT' }
  ).then(res => res.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const send = cdp(ws);
  await send('Page.enable');
  await send('Runtime.enable');
  const errors = [];
  ws.addEventListener('message', ev => {
    const message = JSON.parse(ev.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
  });

  let card = null;
  let state = null;
  for (let i = 0; i < 40; i++) {
    await sleep(1000);
    state = JSON.parse(await evl(send, `JSON.stringify({
      ready: !!window.__diplomat,
      round: window.__diplomat ? window.__diplomat.store.state.round : 0,
      events: window.__diplomat ? window.__diplomat.store.state.events.map(e => e.id) : [],
      badge: (document.getElementById('eventCount') || {}).textContent,
      open: !!document.querySelector('.ec-overlay.open .ec-card'),
      title: (document.querySelector('.ec-overlay.open .ec-title') || {}).textContent || ''
    })`) || '{}');
    if (state.events && state.events.length) { card = state; break; }
  }
  if (!card) throw new Error('40 秒内没有出现事件卡：' + JSON.stringify(state));
  console.log('round:', card.round, 'events:', card.events.join(','), 'badge:', card.badge, 'cardOpen:', card.open, card.title);

  // 逐张截图：卡面图片是本次要验收的重点，最多抓 3 张不同的卡。
  const seen = [];
  for (let i = 1; i <= 3; i++) {
    await sleep(800);
    const info = JSON.parse(await evl(send, `JSON.stringify({
      open: !!document.querySelector('.ec-overlay.open .ec-card'),
      title: (document.querySelector('.ec-overlay.open .ec-title') || {}).textContent || '',
      id: (document.querySelector('.ec-overlay.open .ec-serial') || {}).textContent || '',
      img: !!document.querySelector('.ec-overlay.open .ec-art-img')
    })`) || '{}');
    if (!info.open) break;
    seen.push(info);
    await shot(send, path.join(outDir, `card-${i}-${info.id || 'event'}.png`));
    console.log(`  card ${i}: ${info.id} ${info.title} image=${info.img}`);
    await evl(send, `(()=>{const b=document.querySelector('.ec-overlay.open [data-ec-close]'); if(b)b.click(); return 1})()`);
    await sleep(900);
  }
  if (!seen.length) throw new Error('事件卡没有挂上卡面');

  // 关掉卡（可能有排队：一张接一张弹）→ 打开事件清单，确认清单里能回看。
  for (let i = 0; i < 6; i++) {
    const open = await evl(send, `!!document.querySelector('.ec-overlay.open [data-ec-close]')`);
    if (!open) break;
    await evl(send, `(()=>{const b=document.querySelector('.ec-overlay.open [data-ec-close]'); if(b)b.click(); return 1})()`);
    await sleep(500);
  }
  await evl(send, `(()=>{const b=document.querySelector('[data-action="show-event"]'); if(b)b.click(); return 1})()`);
  await sleep(900);
  const log = JSON.parse(await evl(send, `JSON.stringify({
    open: (document.querySelector('#modalOverlay') || {}).className || '',
    title: (document.querySelector('#modalTitle') || {}).textContent || '',
    rows: [...document.querySelectorAll('#modalOverlay .event-log-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()),
    badge: (document.getElementById('eventCount') || {}).textContent
  })`) || '{}');
  console.log('log:', JSON.stringify(log, null, 2));
  await shot(send, path.join(outDir, '2-event-log.png'));

  const chat = await evl(send, `JSON.stringify([...document.querySelectorAll('#dialogueScroll .system-speech')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()))`);
  console.log('system speeches:', chat);

  if (errors.length) console.log('page errors:', errors.slice(0, 5));
  else console.log('page errors: none');
  console.log('screenshots:', outDir);
  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
