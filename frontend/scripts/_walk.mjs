// 走一遍五屏流程：首页 → 起手式 → 场景加载 → 谈判（出两手）→ 复盘转场 → 复盘报告。
// 运行：node scripts/_walk.mjs [outDir]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = 'D:\\RainbowKATE\\大学研究生时\\华为杯\\Diplomat-components(1)\\Diplomat-components(1)';
const BASE = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/';
const HOME = BASE + 'first%20page/first%20page%202.0.html';
const outDir = process.argv[2] || path.join(ROOT, 'docs', 'evidence', 'walk');
const PORT = 9444;
mkdirSync(outDir, { recursive: true });

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-walk-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
  '--window-size=1440,900', `--user-data-dir=${profile}`,
  '--allow-file-access-from-files', 'about:blank'
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitPort() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return await r.json(); } catch {}
    await sleep(200);
  }
  throw new Error('devtools 端口没起来');
}

function cdp(ws) {
  let id = 0; const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id); pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id; pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

const evl = async (send, expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (res.exceptionDetails) return { __error: res.exceptionDetails.text + ' ' + (res.exceptionDetails.exception?.description || '') };
  return res.result.value;
};

const PROBE = `JSON.stringify({
  url: decodeURIComponent(location.pathname.split('/').slice(-2).join('/')),
  title: document.title,
  h: [...document.querySelectorAll('h1,h2')].filter(e=>e.offsetParent).map(e=>e.textContent.trim()).slice(0,4),
  text: document.body.innerText.replace(/\\s+/g,' ').slice(0,300),
  clicks: [...document.querySelectorAll('button,[data-action],[data-mode]')].filter(e=>e.offsetParent!==null)
    .map(e=>({t:(e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,20), id:e.id||undefined, act:e.dataset&&e.dataset.action, dis:e.disabled||undefined}))
    .filter(o=>o.t).slice(0,12),
  store: Object.fromEntries(Object.keys(localStorage).map(k=>[k,(localStorage.getItem(k)||'').slice(0,220)])),
  st: window.__diplomat ? (()=>{const s=window.__diplomat.store.state;return {phase:s.phase,round:s.round,version:s.version,ap:s.actionPoints,cards:(s.strategies||[]).length,msgs:(s.speeches||[]).length,draft:(s.selectedIds||[]).length,error:s.error&&s.error.error};})() : null
})`;

const steps = [
  {
    name: '1-home',
    clicks: ['.mode[data-mode="duel"]'],
    wait: 2400,
  },
  {
    name: '2-opening',
    clicks: [
      '.topic-card[data-id="compute"]', '.tile[data-code="cn"]', '.tile[data-code="us"]',
      '#joinTrigger', `.glide-select__option[data-value="${process.env.JOIN_MODE || 'join'}"]`, '#confirmBtn',
    ],
    wait: 3200,
  },
  { name: '3-scenario-loading', wait: 5200 },
  { name: '4-negotiation', wait: 12000 },
  {
    name: '5-turn-played',
    clicks: ['.strategy-card:not([aria-disabled="true"])', '[data-action="end-turn"]', '[data-action="end-turn"]'],
    wait: 3500,
  },
  { name: '6-debrief-transition', goto: BASE + 'loading%20page/loading.html?scene=duel&next=index.html', wait: 4000 },
  { name: '7-report', wait: 16000 },
];

try {
  await waitPort();
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(HOME)}`, { method: 'PUT' });
  const target = await res.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
  const send = cdp(ws);
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  const errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Runtime.exceptionThrown') errors.push(((m.params.exceptionDetails.text || '') + ' ' + (m.params.exceptionDetails.exception?.description || '')).slice(0, 200));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text.slice(0, 200));
  });

  const log = [];
  for (const st of steps) {
    if (st.goto) {
      await evl(send, `location.href = ${JSON.stringify(st.goto)}; 1`);
      await sleep(1200);
    }
    for (const sel of (st.clicks || [])) {
      const r = await evl(send, `(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return 'MISS'; if(e.disabled) return 'DISABLED'; e.click(); return 'ok';})()`);
      console.log(`   click ${sel} -> ${r}`);
      await sleep(700);
    }
    await sleep(st.wait);
    const info = JSON.parse(await evl(send, PROBE) || '{}');
    log.push({ step: st.name, ...info });
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(outDir, `${st.name}.png`), Buffer.from(shot.data, 'base64'));
    console.log(`-- ${st.name}  ${info.url}\n   title=${info.title}  h=${JSON.stringify(info.h)}\n   st=${JSON.stringify(info.st)}`);
  }
  writeFileSync(path.join(outDir, 'walk.json'), JSON.stringify({ log, errors }, null, 1));
  console.log('page errors:', errors.length ? [...new Set(errors)].slice(0, 10) : 'none');
  ws.close();
} finally {
  chrome.kill();
  await sleep(400);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
