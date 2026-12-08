// 校验报价板「对方立场」不再重复、不再出现 undefined
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PAGE = 'file:///D:/RainbowKATE/%E5%A4%A7%E5%AD%A6%E7%A0%94%E7%A9%B6%E7%94%9F%E6%97%B6/%E5%8D%8E%E4%B8%BA%E6%9D%AF/Diplomat-components(1)/Diplomat-components(1)/Diplomat-%E5%8D%95%E6%96%87%E4%BB%B6%E7%89%88.html';
const PORT = 9488;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const s = await fetch('http://127.0.0.1:8765/session', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ scenario_id: 'scn-chip-controls-0001', agent: 'us' })
}).then(r => r.json());
const sid = s.session_id;

// 先让我方报一手，逼对方应答，这样报价板才有对方立场可看
await fetch(`http://127.0.0.1:8765/session/${sid}/action`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    client_action_id: 'board-check-1', base_version: 0, action_type: 'offer',
    offer_patch: { '芯片算力门槛': { option: 1000, note: '试探' } },
    conditions: [], expected_effect: '', public_message: '我方试探性把门槛降到 1000 TFLOPS。'
  })
});

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-b-'));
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
await evl(`(()=>{const b=document.querySelector('[data-action="show-report"]'); if(b) b.click(); return 1})()`);
await sleep(800);
console.log('rows:', await evl(`JSON.stringify([...document.querySelectorAll('.cb-row')].map(r=>({
  name: r.querySelector('.cb-clause strong').textContent,
  opp: r.querySelector('.cb-opponent').innerText.replace(/\\n/g,' | ')
})), null, 1)`));
console.log('undefined count:', await evl(`(document.querySelector('#reportBoard').innerHTML.match(/undefined/g)||[]).length`));
ws.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {}
