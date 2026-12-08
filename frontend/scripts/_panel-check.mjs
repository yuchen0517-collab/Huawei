// 校验右侧态势栏与谈判树是否吃的是后端数据
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PAGE = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/Diplomat-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const OUT = 'D:\\RainbowKATE\\大学研究生时\\华为杯\\Diplomat-components(1)\\Diplomat-components(1)\\docs\\evidence\\panel';
const PORT = 9477;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const s = await fetch('http://127.0.0.1:8765/session', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ scenario_id: 'scn-chip-controls-0001', agent: 'us' })
}).then(r => r.json());
const sid = s.session_id;

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-p-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(200); }
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE + '?session=' + sid + '&mode=join')}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evl = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true })).result?.value;

await send('Page.enable'); await send('Runtime.enable');
await sleep(4500);

console.log('panel:', await evl(`document.getElementById('situationPanel').innerHTML.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').slice(0,700)`));
console.log('badge:', await evl(`[...document.querySelectorAll('.fold-head, .fold-title, button')].map(e=>e.textContent.trim()).filter(t=>t.includes('/')).slice(0,3).join(' | ')`));

// 出一手，让行动账本有记录，再看谈判树
await evl(`(()=>{const b=document.querySelector('[data-action="show-report"]'); if(b) b.click(); return 1})()`);
await sleep(600);
await evl(`(()=>{const i=document.querySelector('.cb-input'); if(i){ i.value='1000'; i.dispatchEvent(new Event('change',{bubbles:true})); } const c=document.querySelector('.strategy-card'); if(c) c.click(); return 1})()`);
await sleep(400);
await evl(`document.querySelector('[data-action="close-modal"]')?.click(); 1`);
await sleep(300);
await evl(`document.querySelector('[data-action="end-turn"]')?.click(); 1`);
await sleep(4000);
console.log('after action v=', await evl(`__diplomat.store.state.version`), 'err=', await evl(`__diplomat.store.state.error && __diplomat.store.state.error.error`));

const tree = await evl(`(()=>{const b=document.querySelector('[data-action="show-tree"]'); if(!b) return 'no-btn'; b.click(); return 'ok'})()`);
await sleep(900);
console.log('tree click:', tree, '| nodes:', await evl(`document.querySelectorAll('.tree-node-card').length`));
console.log('tree text:', await evl(`(document.querySelector('.tree-flow')||{}).innerText?.replace(/\\s+/g,' ').slice(0,420)`));
writeFileSync(path.join(OUT, 'tree.txt'), String(await evl(`document.querySelector('.tree-flow')?.innerText || ''`)), 'utf8');
ws.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {}
