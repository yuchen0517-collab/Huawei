// 端到端：起手式 → 自动推演打到终局 → 点「查看复盘」→ 复盘页截图
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = 'D:\\RainbowKATE\\大学研究生时\\华为杯\\Diplomat-components(1)\\Diplomat-components(1)';
const BASE = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/';
const HOME = BASE + 'first%20page/first%20page%202.0.html';
const outDir = process.argv[2] || path.join(ROOT, 'docs', 'evidence', 'e2e');
const PORT = 9455;
mkdirSync(outDir, { recursive: true });

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-e2e-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitPort() {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return; } catch {}
    await sleep(200);
  }
  throw new Error('devtools 没起来');
}
function cdp(ws) {
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
const evl = async (send, expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
  if (r.exceptionDetails) return { __error: r.exceptionDetails.text };
  return r.result.value;
};
const shot = async (send, file) => {
  const s = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(s.data, 'base64'));
};

try {
  await waitPort();
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(HOME)}`, { method: 'PUT' });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
  const send = cdp(ws);
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  const errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
  });

  await sleep(2500);
  await evl(send, `document.querySelector('.mode[data-mode="duel"]').click(); 1`);
  await sleep(2600);
  for (const sel of ['.topic-card[data-id="compute"]', '.tile[data-code="cn"]', '.tile[data-code="us"]', '#joinTrigger', '.glide-select__option[data-value="auto"]', '#confirmBtn']) {
    await evl(send, `(()=>{const e=document.querySelector('${sel}'); if(e&&!e.disabled){e.click();return 1} return 0})()`);
    await sleep(650);
  }

  let ended = false;
  for (let i = 0; i < 70; i++) {
    await sleep(2000);
    const info = JSON.parse((await evl(send, `JSON.stringify({
      url: location.pathname.split('/').pop(),
      ended: window.__diplomat ? window.__diplomat.store.state.ended : null,
      round: window.__diplomat ? window.__diplomat.store.state.round : null,
      version: window.__diplomat ? window.__diplomat.store.state.version : null,
      modal: (document.querySelector('#modalOverlay')||{}).textContent || ''
    })`)) || '{}');
    if (i % 5 === 0) console.log(`  t=${i * 2}s ${info.url} round=${info.round} v=${info.version} ended=${info.ended}`);
    if (info.ended || (info.modal || '').includes('查看复盘')) {
      ended = true;
      await shot(send, path.join(outDir, '1-ended.png'));
      const clicked = await evl(send, `(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('查看复盘')); if(b){b.click();return 1} return 0})()`);
      console.log('  click 查看复盘 ->', clicked, 'ended=', info.ended, 'round=', info.round);
      break;
    }
  }
  if (!ended) { console.log('!! 70 步内没有走到终局'); }

  for (let i = 0; i < 20; i++) {
    await sleep(1500);
    const url = await evl(send, `location.pathname.split('/').pop()`);
    if (url === 'index.html') {
      await sleep(2500);
      const report = await evl(send, `JSON.stringify({
        score: (document.getElementById('scoreNumber')||{}).textContent,
        grade: (document.getElementById('gradeLetter')||{}).textContent,
        title: (document.getElementById('gradeTitle')||{}).textContent,
        total: (document.getElementById('weightedTotal')||{}).textContent,
        dims: [...document.querySelectorAll('#weightList .weight-name')].map(e=>e.textContent),
        values: [...document.querySelectorAll('#weightList .weight-figures b')].map(e=>e.textContent),
        meta: (document.getElementById('reportMeta')||{}).textContent
      })`);
      console.log('report:', report);
      await shot(send, path.join(outDir, '2-report.png'));
      break;
    }
  }
  console.log('page errors:', errors.length ? errors.slice(0, 5) : 'none');
  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
