// 验证报价板手填：建会话 → 打开报价板 → 填数值/枚举 → 选报价卡 → 结束本轮
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = 'D:\\RainbowKATE\\大学研究生时\\华为杯\\Diplomat-components(1)\\Diplomat-components(1)';
const PAGE = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/Diplomat-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const outDir = path.join(ROOT, 'docs', 'evidence', 'quote');
mkdirSync(outDir, { recursive: true });
const PORT = 9466;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const sess = await fetch('http://127.0.0.1:8765/session', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ scenario_id: 'scn-chip-controls-0001', agent: 'us' })
}).then(r => r.json());
const sid = sess.session_id;
console.log('session', sid, 'clauses', sess.clauses.map(c => c.name + ':' + c.type).join(', '));

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-q-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 100; i++) { try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) break; } catch {} await sleep(200); }
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE + '?session=' + sid + '&mode=join')}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let id = 0; const pend = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evl = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true })).result?.value;
const shot = async f => writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

await send('Page.enable'); await send('Runtime.enable');
await sleep(4000);
console.log('state', await evl(`JSON.stringify({v:__diplomat.store.state.version, cards:__diplomat.store.strategyMap ? 1 : 0})`));

// 打开报价板
console.log('open board:', await evl(`(()=>{const b=document.querySelector('[data-action="show-report"]'); if(!b) return 'no-fab'; b.click(); return 1})()`));
await sleep(700);
console.log('inputs:', await evl(`JSON.stringify([...document.querySelectorAll('.cb-input,.cb-select')].map(e=>({c:e.dataset.clause,k:e.dataset.kind,v:e.value})))`));

// 手填：数值框 +500，枚举选第 2 项（都标脏）
console.log('fill:', await evl(`(()=>{
  const set=(el,val)=>{el.value=val; el.dispatchEvent(new Event('change',{bubbles:true}));};
  const num=document.querySelector('.cb-input');
  if(num) set(num, String(Number(num.value)+500));
  const sel=document.querySelector('.glide-select[data-role="offer"]');
  if(sel){ const opt=[...sel.querySelectorAll('.glide-select__option')][1]; if(opt){ sel.dataset.value=opt.dataset.value; sel.dispatchEvent(new Event('change',{bubbles:true})); } }
  return document.querySelectorAll('.cb-input[data-dirty],.cb-select[data-dirty]').length + ' dirty';
})()`));
console.log('reject:', await evl(`(()=>{
  const g=[...document.querySelectorAll('.glide-select:not([data-role="offer"])')].find(x=>x.dataset.clauseId==='第三国再出口限制');
  if(!g) return 'no-select';
  g.dataset.value='reject'; g.dispatchEvent(new Event('change',{bubbles:true}));
  return JSON.stringify(__diplomat.store.state.offerDrafts);
})()`));
console.log('drafts:', await evl(`JSON.stringify(__diplomat.store.state.offerDrafts)`));
await shot(path.join(outDir, '1-board.png'));

// 关掉弹窗，选一张报价卡，结束本轮
await evl(`document.querySelector('[data-action="close-modal"]')?.click(); 1`);
await sleep(400);
console.log('pick card:', await evl(`(()=>{const c=document.querySelector('.strategy-card'); if(!c) return 'no-card'; c.click(); return c.dataset.strategyId})()`));
await sleep(400);
console.log('end turn:', await evl(`(()=>{const b=document.querySelector('[data-action="end-turn"]'); if(!b) return 'no-btn'; if(b.disabled) return 'disabled'; b.click(); return 'clicked'})()`));
await sleep(3000);
console.log('after:', await evl(`JSON.stringify({v:__diplomat.store.state.version, err:__diplomat.store.state.error && __diplomat.store.state.error.error, detail:__diplomat.store.state.error && __diplomat.store.state.error.detail})`));
await shot(path.join(outDir, '2-after.png'));
ws.close(); chrome.kill();
await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {}
