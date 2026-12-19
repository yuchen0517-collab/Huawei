/* 滚轮滚动复现脚本：用 headless Chrome 真实输入事件测试三个标签页。
   用法: node scripts/wheel-repro.mjs [url] */
import { spawn } from 'node:child_process';
import http from 'node:http';

const URL_TO_TEST = process.argv[2] || 'http://localhost:5199/%E8%83%8C%E6%99%AF%E5%8D%A1ing.html?case=sixparty-2005';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9223;

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--window-size=1280,800',
  '--user-data-dir=' + process.env.TEMP + '/wheel-repro-profile',
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: 'localhost', port: PORT, path }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

let msgId = 0;
let ws;
const pending = new Map();

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (res.exceptionDetails) throw new Error('页面内执行出错: ' + JSON.stringify(res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  return res.result.value;
}

async function wheel(x, y, deltaY) {
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY });
  await sleep(120);
}

async function main() {
  // 等 Chrome 起来
  let targets;
  for (let i = 0; i < 30; i++) {
    try { targets = await getJson('/json'); break; } catch { await sleep(300); }
  }
  if (!targets) throw new Error('Chrome 调试端口无响应');
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id).resolve(msg.result || {});
      pending.delete(msg.id);
    }
  };

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  const sizes = [
    [1280, 800], [1100, 700], [1000, 640], [900, 700], [800, 700],
    [761, 800], [760, 800], [700, 900], [600, 800], [480, 800]
  ];
  const results = [];

  for (const [w, h] of sizes) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 500 });
    await send('Page.navigate', { url: URL_TO_TEST });
    await sleep(2200); // 等数据加载与开场动画

    for (const tabIndex of [0, 1, 2]) {
      await evaluate(`document.querySelectorAll('.tab')[${tabIndex}].click()`);
      await sleep(500);
      const info = await evaluate(`(() => {
        const page = document.querySelector('.page.is-active');
        const pw = document.getElementById('paperWindow').getBoundingClientRect();
        const x = Math.round(pw.left + pw.width * 0.45);
        const y = Math.round(pw.top + pw.height * 0.5);
        const el = document.elementFromPoint(x, y);
        const path = [];
        let n = el;
        while (n && path.length < 6) { path.push(n.tagName + (n.className && typeof n.className === 'string' ? '.' + n.className.split(' ')[0] : '')); n = n.parentElement; }
        return { id: page.id, scrollHeight: page.scrollHeight, clientHeight: page.clientHeight,
                 x, y, hit: path.join(' < ') };
      })()`);
      for (let k = 0; k < 5; k++) await wheel(info.x, info.y, 240);
      const after = await evaluate(`document.querySelector('.page.is-active').scrollTop`);
      results.push({ viewport: `${w}x${h}`, tab: info.id, overflow: info.scrollHeight - info.clientHeight, scrollTopAfterWheel: after, hit: info.hit });
    }
  }

  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => { console.error('FAIL:', e.message); process.exitCode = 1; })
  .finally(() => { try { chrome.kill(); } catch {} process.exit(); });
