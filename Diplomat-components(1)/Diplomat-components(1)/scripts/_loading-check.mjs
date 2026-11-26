// 校验复盘等待页：模式行不再打 UUID
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/loading%20page/loading.html?session=be1e0000-a8b4-4fb5-9606-0d7e568832c1&mode=auto&next=index.html';
const PORT = 9499;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-l-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(200); }
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL)}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', j, { once: true }); });
let id = 0; const pend = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const evl = async e => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;

await send('Runtime.enable');
await sleep(1800);
// 模拟谈判页留下的本局数据
await evl(`localStorage.setItem('neg-scene', JSON.stringify({topic:'算力资源分配与芯片出口管制', topicId:'compute', version:'1v1'})); localStorage.setItem('neg-report', JSON.stringify({meta:{topic:'算力资源分配与芯片出口管制', modeLabel:'自动推演', resultLabel:'完整协议', rounds:2, total:15}})); 1`);
await evl(`location.reload(); 1`);
await sleep(2500);
console.log('sub line:', await evl(`document.querySelector('.status-sub').innerText.replace(/\\s+/g,' ')`));
console.log('uuid on page:', await evl(`/be1e0000|undefined/.test(document.body.innerText) ? 'YES' : 'no'`));
console.log('title:', await evl(`document.getElementById('status-title').textContent`));
console.log('foot:', await evl(`document.querySelector('.foot-text').innerText.replace(/\\s+/g,' ')`));
console.log('eyebrow:', await evl(`document.getElementById('eyebrow').textContent`));
console.log('has UN text:', await evl(`/United Nations|AI Governance Summit/.test(document.body.innerText) ? 'YES' : 'no'`));
ws.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {}
