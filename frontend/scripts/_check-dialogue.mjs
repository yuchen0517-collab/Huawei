// 会场发言自检：选一张策略卡 → 结束本轮 → 等对方回应，然后把每条发言的表头文字打出来。
// 运行：node scripts/_check-dialogue.mjs <url> [waitMs] [out.png] [width]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const url = process.argv[2];
const waitMs = Number(process.argv[3] || 4000);
const outPng = process.argv[4] || '';
const width = Number(process.argv[5] || 1600);
const PORT = 9333;

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--enable-unsafe-swiftshader',
  '--hide-scrollbars',
  '--no-first-run',
  '--no-default-browser-check',
  `--window-size=${width},1000`,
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

  const metas = `JSON.stringify([...document.querySelectorAll('.speech-meta')].map(n => n.innerText.trim()))`;
  const before = (await run(send, metas)).result.value;

  await run(send, `document.querySelector('.strategy-card').click()`);
  await sleep(300);
  await run(send, `document.querySelector('.end-turn').click()`);
  await sleep(2600);

  const after = (await run(send, metas)).result.value;
  const round = (await run(send, `document.querySelector('#roundNumber').textContent`)).result.value;

  if (outPng) {
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(outPng, Buffer.from(shot.data, 'base64'));
    console.log('saved:', outPng);
  }

  console.log(JSON.stringify({ round, before: JSON.parse(before), after: JSON.parse(after) }, null, 1));
  ws.close();
} finally {
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
