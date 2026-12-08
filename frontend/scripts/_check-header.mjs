// 顶栏交互自检：点突发事件 / 谈判树 / 主题切换，确认按钮搬进顶栏后事件委托仍生效。
// 运行：node scripts/_check-header.mjs <url> [waitMs]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const waitMs = Number(process.argv[3] || 4000);
const PORT = 9333;

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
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

const run = (send, expression) => send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });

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

  const out = {};

  out.eventButton = (await run(send, `!!document.querySelector('.topbar [data-action="show-event"]')`)).result.value;
  out.treeButton = (await run(send, `!!document.querySelector('.topbar [data-action="show-tree"]')`)).result.value;

  await run(send, `document.querySelector('[data-action="show-event"]').click()`);
  await sleep(800);
  out.eventCardOpened = (await run(send, `!!document.querySelector('.ec-card')`)).result.value;
  out.eventCountCleared = (await run(send, `(document.querySelector('#eventCount')||{}).textContent`)).result.value;

  await run(send, `(document.querySelector('[data-ec-close]')||{click(){}}).click()`);
  await sleep(500);

  await run(send, `document.querySelector('[data-action="show-tree"]').click()`);
  await sleep(800);
  out.treeOpen = (await run(send, `document.querySelector('#treeDrawer').getAttribute('aria-hidden')`)).result.value;
  out.treeNodes = (await run(send, `document.querySelectorAll('#treeDrawerBody .tree-node').length`)).result.value;
  await run(send, `document.querySelector('[data-action="close-tree"]').click()`);
  await sleep(500);
  out.treeClosed = (await run(send, `document.querySelector('#treeDrawer').getAttribute('aria-hidden')`)).result.value;

  const before = (await run(send, `document.documentElement.dataset.theme`)).result.value;
  await run(send, `document.querySelector('[data-action="toggle-theme"]').click()`);
  await sleep(400);
  const after = (await run(send, `document.documentElement.dataset.theme`)).result.value;
  out.theme = before + '→' + after;

  console.log(JSON.stringify(out, null, 1));
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
