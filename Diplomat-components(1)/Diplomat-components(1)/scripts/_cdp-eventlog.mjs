// 验收：打开单文件版 → 点顶栏「突发事件」→ 截图弹窗；再点条目回看事件卡。
// 运行：node scripts/_cdp-eventlog.mjs <file-url> <out-prefix>
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const outPrefix = process.argv[3] || 'eventlog';
const PORT = 9333;
const width = Number(process.argv[4] || 1440);
const height = Number(process.argv[5] || 900);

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

const evaluate = async (send, expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text + ' ' + JSON.stringify(res.exceptionDetails.exception?.description || ''));
  return res.result.value;
};

const shot = async (send, file) => {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(res.data, 'base64'));
  console.log('saved:', file);
};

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
  await send('Log.enable');

  const errors = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push(msg.params.entry.text);
  });

  await sleep(3500);

  console.log('eventCount before:', await evaluate(send, `document.querySelector('#eventCount')?.textContent`));
  await evaluate(send, `document.querySelector('[data-action="show-event"]').click()`);
  await sleep(700);

  const info = await evaluate(send, `JSON.stringify({
    modalOpen: document.querySelector('#modalOverlay')?.classList.contains('open'),
    title: document.querySelector('#modalTitle')?.textContent,
    kicker: document.querySelector('#modalKicker')?.textContent,
    rows: [...document.querySelectorAll('.event-log-row')].map(b => b.innerText.replace(/\\n+/g,' | ')),
    note: document.querySelector('.modal-note')?.textContent || '',
    eventCount: document.querySelector('#eventCount')?.textContent,
    cardOpen: document.querySelector('.ec-overlay')?.classList.contains('open')
  })`);
  console.log('modal:', info);
  await shot(send, `${outPrefix}-list-1.png`);

  // 追加两条事件，验证多条列表与滚动布局（运行时记录入口）。
  await evaluate(send, `(() => {
    const s = window.__diplomat.store;
    s.recordEvent({ id: 'G04', kind: 'economy', round: 3, title: '国内压力上升', text: '产业界要求重新评估让步幅度。' });
    s.recordEvent({ id: 'G02', kind: 'scandal', round: 5, title: '会谈文本外泄', text: '一份未定稿的条款清单出现在媒体上。' });
    s.recordEvent({ id: 'N01', kind: 'interlude', round: 6, title: '同声传译短暂中断', text: '译员设备故障，会议暂停两分钟。' });
  })()`);
  await evaluate(send, `document.querySelector('[data-action="close-modal"]').click()`);
  await sleep(300);
  await evaluate(send, `document.querySelector('[data-action="show-event"]').click()`);
  await sleep(600);
  console.log('rows after:', await evaluate(send, `document.querySelectorAll('.event-log-row').length`));
  await shot(send, `${outPrefix}-list-4.png`);

  // 点第一条 → 应打开事件卡，且清单仍在底下。
  await evaluate(send, `document.querySelector('.event-log-row').click()`);
  await sleep(700);
  console.log('card after click:', await evaluate(send, `JSON.stringify({
    cardOpen: document.querySelector('.ec-overlay')?.classList.contains('open'),
    cardTitle: document.querySelector('.ec-title')?.textContent,
    modalStillOpen: document.querySelector('#modalOverlay')?.classList.contains('open')
  })`));
  await shot(send, `${outPrefix}-card.png`);

  // 空清单：清掉事件后再打开，检查空态文案。
  await evaluate(send, `document.querySelector('[data-ec-close]').click()`);
  await sleep(400);
  await evaluate(send, `window.__diplomat.store.state.events.length = 0`);
  await evaluate(send, `document.querySelector('[data-action="close-modal"]').click()`);
  await sleep(300);
  await evaluate(send, `document.querySelector('[data-action="show-event"]').click()`);
  await sleep(600);
  console.log('empty state:', await evaluate(send, `document.querySelector('.event-log-empty')?.textContent`));
  await shot(send, `${outPrefix}-empty.png`);

  console.log('page errors:', errors.length ? errors : 'none');
  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
