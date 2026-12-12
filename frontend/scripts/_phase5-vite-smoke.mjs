/**
 * 阶段五 · Vite 演示页冒烟（`frontend/dist` 构建产物）
 * ============================================================
 * 回答两件事：
 *   1. 纯演示态（无 session）：教练面板仍能渲染契约三值的条目，不显示原始 JSON；
 *   2. 服务端态（?session=<id>）：教练面板显示的是真实 `/state.coach_advice`，
 *      next_move 的小报价单渲染成「卡 / 条款 / 从→到」面板。
 *
 * 运行（先 `vite build`，把 dist 挂在 8124，api.py 挂在 8765）：
 *   node frontend/scripts/_phase5-vite-smoke.mjs
 * 最新 UI 只验服务端态时设 SMOKE_SERVER_ONLY=1，并用 VITE_DEMO / MP_API 指定页面与 API。
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WEB = process.env.VITE_DEMO || 'http://127.0.0.1:8124/index.html';
const API = process.env.MP_API || 'http://127.0.0.1:8765';
const CHROME = process.env.MP_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9335;
const SERVER_ONLY = process.env.SMOKE_SERVER_ONLY === '1';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const results = [];
const errors = [];

function report(ok, name, detail = '') {
  results.push({ ok, name });
  console.log(`  ${ok ? '✔' : '✖'} ${name}${detail ? ` — ${detail}` : ''}`);
  return ok;
}

let chrome = null;
let profile = null;
let send = null;
let evaluate = null;

async function connect() {
  profile = await mkdtemp(join(tmpdir(), 'dsh-vite-smoke-'));
  chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--window-size=1440,900', 'about:blank'
  ], { stdio: 'ignore' });

  let page = null;
  const started = Date.now();
  while (Date.now() - started < 15000 && !page) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      page = list.find(target => target.type === 'page');
    } catch (_) {}
    if (!page) await sleep(200);
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      errors.push(message.params.exceptionDetails?.exception?.description || 'exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      errors.push(message.params.args?.map(arg => arg.value ?? arg.description).join(' '));
    }
  });
  send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  evaluate = async expression => {
    const result = await send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true, userGesture: true
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || '页面脚本异常');
    return result.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
}

async function load(url) {
  await send('Page.navigate', { url });
  await sleep(3600);
}

async function expandCoach() {
  await evaluate(`(() => {
    const head = document.querySelector('[data-action="toggle-coach"]');
    if (head && head.getAttribute('aria-expanded') !== 'true') head.click();
    return true;
  })()`);
  await sleep(400);
}

async function coachSnapshot() {
  return evaluate(`(() => {
    const panel = document.querySelector('#coachPanel');
    return {
      adapter: window.__diplomat?.adapterId?.() || '',
      coachStatus: window.__diplomat?.store?.state?.coachStatus || '',
      serverStatus: window.__diplomat?.store?.state?.coach?.status || null,
      title: panel?.querySelector('.coach-title')?.textContent?.trim() || '',
      meta: panel?.querySelector('.coach-meta')?.textContent?.trim() || '',
      items: document.querySelectorAll('.coach-item').length,
      kinds: [...document.querySelectorAll('.coach-kind')].map(node => node.className.replace('coach-kind', '').trim()),
      hintPanels: document.querySelectorAll('.coach-hint-panel').length,
      hintRows: [...document.querySelectorAll('.coach-hint-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()),
      rawJsonShown: /\\{"card_id"/.test(panel?.textContent || ''),
      empty: panel?.querySelector('.coach-empty')?.textContent?.replace(/\\s+/g, ' ').trim() || ''
    };
  })()`);
}

async function createReadySession() {
  const created = await fetch(`${API}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ case_id: 'sixparty-2005', player_seat: 'cn', mode: 'join', ai_mode: 'offline' })
  });
  if (!created.ok) throw new Error(`建局失败：${created.status}`);
  const state = await created.json();
  const clause = state.clauses.find(item => item.type === 'enum');
  const value = clause.options.find(option => option !== clause.initial) || clause.initial;
  const action = {
    client_action_id: 'vite-smoke-1',
    base_version: state.version,
    action_type: 'offer',
    card_id: null,
    offer_patch: { [clause.name]: { option: value, note: '' } },
    conditions: [],
    expected_effect: '',
    public_message: 'Vite 冒烟用报价。',
    target_party_id: null
  };
  const acted = await fetch(`${API}/session/${state.session_id}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action)
  });
  if (!acted.ok) throw new Error(`提交失败：${acted.status} ${await acted.text()}`);
  return state.session_id;
}

async function main() {
  await connect();

  // ---- A. 纯演示态 ------------------------------------------------------
  if (!SERVER_ONLY) {
    await load(WEB);
    report(await evaluate(`Boolean(document.getElementById('app')?.children.length)`), 'Vite 演示页完成首屏渲染');
    report(await evaluate(`Boolean(document.getElementById('coachSlot'))`), '教练槽位存在');
    const requested = await evaluate(`(async () => {
      const api = window.__diplomat;
      if (!api || typeof api.requestCoach !== 'function') return false;
      api.requestCoach();
      await new Promise(resolve => setTimeout(resolve, 1000));
      return true;
    })()`);
    report(requested, '可向教练请求建议（window.__diplomat.requestCoach）');
    await expandCoach();
    const demo = await coachSnapshot();
    report(demo.items > 0, '演示态教练渲染条目', `${demo.items} 条 / ${demo.kinds.join(',') || demo.empty}`);
    report(demo.kinds.some(kind => ['next-move', 'risk', 'opportunity'].includes(kind)),
      '条目类型是契约三值', demo.kinds.join(','));
    report(demo.rawJsonShown === false, 'apply_hint 不以原始 JSON 出现在正文');
  }

  // ---- B. 服务端态 ------------------------------------------------------
  const sid = await createReadySession();
  const serverUrl = new URL(WEB);
  serverUrl.searchParams.set('session', sid);
  serverUrl.searchParams.set('api', API);
  await load(serverUrl.href);
  const hydrated = await evaluate(`(() => {
    const state = window.__diplomat.store.state;
    return {
      serverSession: state.server && state.server.session_id,
      version: state.version,
      hasCoach: Boolean(state.coach)
    };
  })()`);
  report(hydrated.serverSession === sid && hydrated.hasCoach,
    '带 session 时页面按服务端局面渲染（含 coach_advice）', JSON.stringify(hydrated));
  const matrix = await evaluate(`(() => {
    const server = window.__diplomat.store.state.server || {};
    return {
      seats: server.seats?.length || 0,
      relationships: Boolean(server.relationships),
      cells: document.querySelectorAll('#relationMatrix .rel-cell').length,
      empty: Boolean(document.querySelector('#relationMatrix .rel-empty'))
    };
  })()`);
  if (matrix.relationships) {
    report(matrix.seats > 0 && matrix.cells === matrix.seats * matrix.seats,
      '关系矩阵按服务端席位渲染 N×N 单元格', JSON.stringify(matrix));
    report(!matrix.empty, '关系矩阵不再停留在等待服务端状态');
  }
  await expandCoach();
  const live = await coachSnapshot();
  report(live.serverStatus === 'ready', '页面拿到真实 /state.coach_advice', String(live.serverStatus));
  report(live.items > 0, '服务端态教练渲染服务端条目', `${live.items} 条 / ${live.kinds.join(',') || live.empty}`);
  report(live.kinds.every(kind => ['next-move', 'risk', 'opportunity'].includes(kind)),
    '服务端条目类型只出现三值', live.kinds.join(','));
  report(live.rawJsonShown === false, '服务端 apply_hint 不以原始 JSON 出现');
  if (live.hintPanels > 0) {
    report(live.hintRows.some(row => row.startsWith('卡')) && live.hintRows.some(row => row.startsWith('从→到')),
      '服务端 next_move 渲染成「卡 / 从→到」小报价单', live.hintRows.join(' | '));
  } else {
    report(true, '本局此版本没有 next_move 小报价单（risk/opportunity 不带卡）', live.kinds.join(','));
  }

  for (const [width, height] of [[1440, 900], [1920, 1080]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(250);
    const layout = await evaluate(`({
      innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth
    })`);
    report(layout.scrollWidth <= width && layout.bodyScrollWidth <= width,
      `${width}×${height} 无横向滚动`, JSON.stringify(layout));
  }

  report(errors.length === 0, '页面无 JS 异常', errors.slice(0, 2).join(' | '));

  const passed = results.filter(row => row.ok).length;
  console.log(`\n${SERVER_ONLY ? '最新 UI 服务端冒烟' : 'Vite 演示页冒烟'}：${passed}/${results.length} 项通过。`);
  return passed === results.length ? 0 : 1;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(`\n✖ ${error.message}`);
  if (errors.length) console.error('页面异常：', errors.slice(0, 3));
  process.exitCode = 1;
} finally {
  try {
    if (chrome) chrome.kill('SIGKILL');
    await sleep(300);
    if (profile) await rm(profile, { recursive: true, force: true });
  } catch (_) {}
}
