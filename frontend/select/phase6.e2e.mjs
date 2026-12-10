/**
 * 阶段六联合验收浏览器回归（无第三方依赖）
 * ============================================================
 * 用本机 Chrome 的 CDP 在真实页面上验收《多边引擎与定向发言改造_1210.md》
 * §4 阶段六 / §5 验收清单里需要 UI 证据的条目：
 *   · 初次进入默认全场，未选主体时提交 target_party_id=null；
 *   · 选美国后定向、切日本不改写旧历史、刷新后旧历史仍在；
 *   · 服务端拒绝（版本冲突）时不显示成「已提交」，也不落账；
 *   · 1440×900 / 1920×1080：表决弹窗按 seats 逐席显示、阈值读服务端、
 *     不遮挡底部主体选择、无横向滚动；
 *   · 另一种打法（全 AI）得到 E07，终局横幅与图鉴读服务端 ending_id；
 *   · 全程无 JS 异常。
 *
 * 语音、动效、prefers-reduced-motion 由 phase5.e2e.mjs 验收；
 * 六方引擎、投票 4/6 / 6/6 / 少于 4 票、私牌隔离等由 pytest 验收。
 *
 * 前置：api.py 跑在 8765，前端静态服务跑在 8123。
 * 运行：node frontend/select/phase6.e2e.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = process.env.MP_API || 'http://127.0.0.1:8765';
const WEB = process.env.MP_WEB || 'http://127.0.0.1:8123';
const CHROME = process.env.MP_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9336;
const results = [];
const consoleErrors = [];
let chrome = null;
let profile = null;

function pass(name, detail = '') {
  results.push({ name, ok: true, detail });
  console.log(`  ✔ ${name}${detail ? ` — ${detail}` : ''}`);
}

function fail(name, detail) {
  results.push({ name, ok: false, detail });
  throw new Error(`${name}: ${detail}`);
}

function assert(condition, name, detail = '') {
  if (condition) pass(name, detail);
  else fail(name, detail || '断言失败');
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitFor(check, timeout, label) {
  const startedAt = Date.now();
  let last;
  while (Date.now() - startedAt < timeout) {
    try {
      last = await check();
      if (last) return last;
    } catch (error) {
      last = error.message;
    }
    await sleep(180);
  }
  throw new Error(`${label}（超时 ${timeout}ms，最后一次：${JSON.stringify(last)}）`);
}

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
        return;
      }
      const handlers = this.listeners.get(message.method) || [];
      handlers.forEach(handler => handler(message.params));
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(handler);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.nextId;
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function connect() {
  chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    '--window-size=1440,900',
    'about:blank'
  ], { stdio: 'ignore' });

  await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    return response.ok;
  }, 15000, 'Chrome 远程调试端口未就绪');

  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find(target => target.type === 'page');
  if (!page) throw new Error('没有可用的页面 target');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  const cdp = new CDP(socket);
  cdp.on('Runtime.exceptionThrown', params => {
    consoleErrors.push(params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'exception');
  });
  cdp.on('Runtime.consoleAPICalled', params => {
    if (params.type === 'error') consoleErrors.push(params.args?.map(arg => arg.value ?? arg.description).join(' '));
  });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  return cdp;
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || '页面脚本异常');
  }
  return result.result.value;
}

async function click(cdp, selector) {
  const ok = await evaluate(cdp, `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    element.click();
    return true;
  })()`);
  if (!ok) throw new Error(`找不到可点击元素：${selector}`);
}

async function setControl(cdp, selector, value) {
  const ok = await evaluate(cdp, `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    element.value = ${JSON.stringify(String(value))};
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  if (!ok) throw new Error(`找不到输入控件：${selector}`);
}

async function textOf(cdp, selector) {
  return evaluate(cdp, `(() => document.querySelector(${JSON.stringify(selector)})?.textContent?.replace(/\\s+/g, ' ').trim() ?? '')()`);
}

async function stateOf(cdp) {
  return evaluate(cdp, 'window.__multiparty && window.__multiparty.app.state');
}

async function createSession(player = 'kp', caseId = 'sixparty-2005', mode = 'join') {
  const response = await fetch(`${API}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ case_id: caseId, player_seat: player, mode, ai_mode: 'offline' })
  });
  if (!response.ok) throw new Error(`建局失败：${response.status} ${await response.text()}`);
  return response.json();
}

async function openPage(cdp, sid, player = 'kp', caseId = 'sixparty-2005', mode = 'join') {
  const url = `${WEB}/select/multiparty.html?${new URLSearchParams({
    session: sid, player, case: caseId, mode, ai: 'offline', api: API
  })}`;
  await cdp.send('Page.navigate', { url });
  await waitFor(async () => evaluate(cdp, `window.__multiparty?.app.state?.session_id === ${JSON.stringify(sid)}`), 20000, '页面未加载指定会话');
}

async function pauseDriver(cdp) {
  await evaluate(cdp, `(() => {
    window.__multiparty.stopDriver();
    window.__multiparty.app.driver.paused = true;
    return true;
  })()`);
  await waitFor(async () => !(await evaluate(cdp, 'window.__multiparty.app.driver.inFlight')), 8000, 'AI 行动没有停下来');
}

async function reloadPage(cdp, sid) {
  await cdp.send('Page.reload', { ignoreCache: true });
  await waitFor(async () => evaluate(cdp, `window.__multiparty?.app.state?.session_id === ${JSON.stringify(sid)}`), 20000, '刷新后页面没有重新载入会话');
}

async function submitStatement(cdp, text) {
  await click(cdp, '[data-card-id="public_commitment"]');
  await setControl(cdp, '#speechInput', text);
  await click(cdp, '#submitAction');
}

async function historyRows(cdp) {
  return evaluate(cdp, `[...document.querySelectorAll('.history-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim())`);
}

async function main() {
  // ---- 1. 初次进入：默认全场，首条提交 target=null -----------------------
  const first = await createSession('cn');
  profile = await mkdtemp(join(tmpdir(), 'dsh-phase6-chrome-'));
  const cdp = await connect();
  await openPage(cdp, first.session_id, 'cn');
  await pauseDriver(cdp);

  const fresh = await evaluate(cdp, `(() => ({
    active: document.querySelector('.target-tab.active')?.dataset.target || null,
    hint: document.getElementById('targetHint')?.textContent,
    targets: document.querySelectorAll('.target-tab').length,
    rows: document.querySelectorAll('.history-row').length
  }))()`);
  assert(fresh.active === 'all' && fresh.hint === '对全场发言', '初次进入默认对全场发言', JSON.stringify(fresh));
  assert(fresh.targets === 6 && fresh.rows === 0, '发言对象 = 全场 + 其他五席，账本为空', JSON.stringify(fresh));

  await submitStatement(cdp, '我方建议各方先确认共同目标，再讨论具体条款。');
  await waitFor(async () => (await stateOf(cdp)).action_history.some(item => item.actor === 'cn'), 15000, '默认全场发言没有落账');
  const firstState = await stateOf(cdp);
  assert(firstState.action_history[0].target_party_id === null, '未选择主体时提交 target_party_id=null', String(firstState.action_history[0].target_party_id));
  let rows = await historyRows(cdp);
  assert(rows.length === 1 && rows[0].includes('→ 全场'), '行动历史显示「中国 → 全场」', rows[0]?.slice(0, 80));
  const firstMessage = await textOf(cdp, '#actionMessage');
  assert(firstMessage.includes('已提交') && firstMessage.includes('全场'), '提交成功提示写清目标是全场', firstMessage);

  await reloadPage(cdp, first.session_id);
  await pauseDriver(cdp);
  rows = await historyRows(cdp);
  assert(rows.length === 1 && rows[0].includes('→ 全场'), '刷新后旧历史不被改写', rows[0]?.slice(0, 80));
  assert(!(await textOf(cdp, '#actionMessage')).includes('已提交'), '刷新后不残留「已提交」成功提示');

  // ---- 2. 定向 + 切换 + 刷新：历史逐条保留 -------------------------------
  const second = await createSession('cn');
  await openPage(cdp, second.session_id, 'cn');
  await pauseDriver(cdp);
  await click(cdp, '[data-target="us"]');
  const target = await evaluate(cdp, `({ target: window.__multiparty.app.target, hint: document.getElementById('targetHint').textContent })`);
  assert(target.target === 'us' && target.hint.includes('美国'), '点击美国后目标与提示同步', JSON.stringify(target));

  await submitStatement(cdp, '美方若明确核查期限，我方愿讨论分阶段安排。');
  await waitFor(async () => (await stateOf(cdp)).action_history.some(item => item.actor === 'cn'), 15000, '定向发言没有落账');
  const targeted = await stateOf(cdp);
  assert(targeted.action_history[0].target_party_id === 'us', '定向发言写入 target_party_id=us');
  rows = await historyRows(cdp);
  assert(rows[0].includes('→ 美国'), '行动历史显示「中国 → 美国」', rows[0]?.slice(0, 80));
  assert((await textOf(cdp, '#targetHint')).includes('美国'), '提交后保留定向选择');

  await click(cdp, '[data-target="jp"]');
  rows = await historyRows(cdp);
  assert(rows[0].includes('→ 美国'), '切换到日本不改写旧历史');
  await reloadPage(cdp, second.session_id);
  await pauseDriver(cdp);
  rows = await historyRows(cdp);
  assert(rows[0].includes('→ 美国'), '刷新后旧历史仍显示「→ 美国」');

  // ---- 3. 服务端拒绝：不显示成已提交 -------------------------------------
  const third = await createSession('cn');
  await openPage(cdp, third.session_id, 'cn');
  await pauseDriver(cdp);
  const stale = await stateOf(cdp);
  const external = await fetch(`${API}/session/${third.session_id}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_action_id: 'p6-external',
      base_version: stale.version,
      action_type: 'statement',
      target_party_id: null,
      offer_patch: {},
      conditions: [],
      expected_effect: '外部先出一手',
      public_message: '外部先出一手。',
      card_id: 'public_commitment',
      card_payload: { text: '外部先出一手。' }
    })
  });
  assert(external.ok, '另一路先替本人提交一手，制造服务端版本冲突');
  await submitStatement(cdp, '页面这手应该被服务端拒绝。');
  await waitFor(async () => {
    const text = await textOf(cdp, '#actionMessage');
    return text && !text.includes('正在') && !text.includes('已提交');
  }, 15000, '服务端拒绝后没有给出错误提示');
  const rejected = await textOf(cdp, '#actionMessage');
  assert(!rejected.includes('已提交'), '服务端拒绝时不显示「已提交」', rejected.slice(0, 100));
  assert(rejected.length > 0, '服务端拒绝有可理解的提示', rejected.slice(0, 100));
  const afterReject = await stateOf(cdp);
  assert(afterReject.action_history.filter(item => item.actor === 'cn').length === 1,
    '被拒绝的这笔没有落账', String(afterReject.action_history.length));

  // ---- 4. 1440×900 / 1920×1080：表决弹窗与底部主体选择无遮挡 -------------
  const fourth = await createSession('kp');
  await openPage(cdp, fourth.session_id, 'kp');
  await pauseDriver(cdp);
  for (const [width, height] of [[1440, 900], [1920, 1080]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(250);
    await click(cdp, '#voteEntry');
    await waitFor(async () => evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open')`), 5000, `${width}×${height} 表决弹窗未打开`);
    const metrics = await evaluate(cdp, `(() => {
      const bar = document.getElementById('targetBar').getBoundingClientRect();
      const hit = document.elementFromPoint(bar.left + bar.width / 2, bar.top + bar.height / 2);
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        rows: document.querySelectorAll('#modalBody .vote-table tbody tr').length,
        rule: document.querySelector('#modalBody .vote-rule-line')?.textContent || '',
        barVisible: bar.height > 40 && bar.bottom <= window.innerHeight + 1,
        barOnTop: Boolean(hit && (hit.closest('#targetBar') || hit.closest('.target-bar'))),
        title: document.getElementById('modalTitle').textContent
      };
    })()`);
    const label = `${width}×${height}`;
    assert(metrics.title === '表决与签署' && metrics.rows === 6,
      `${label} 表决弹窗按 seats 显示 6 席`, JSON.stringify({ title: metrics.title, rows: metrics.rows }));
    assert(metrics.rule.includes('4 / 6'), `${label} 阈值来自服务端 4/6`, metrics.rule);
    assert(metrics.barVisible && metrics.barOnTop,
      `${label} 表决弹窗不遮挡底部主体选择`, JSON.stringify({ visible: metrics.barVisible, onTop: metrics.barOnTop }));
    assert(metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
      `${label} 无横向滚动`, JSON.stringify(metrics));

    if (width === 1440) {
      // 赞成 / 反对 / 弃权都必须走正式 /vote，不能只改前端显示。
      for (const [value, labelText] of [['no', '反对'], ['abstain', '弃权']]) {
        await click(cdp, `[data-action="vote"][data-vote="${value}"]`);
        await waitFor(async () => (await stateOf(cdp))?.votes?.kp === value, 15000, `${labelText}没有落到服务端`);
        const serverVote = await (await fetch(`${API}/session/${fourth.session_id}/state?viewer=kp`)).json();
        assert(serverVote.votes.kp === value, `${labelText}票写入服务端 /state.votes`, JSON.stringify(serverVote.votes));
        const row = await evaluate(cdp, `[...document.querySelectorAll('#modalBody .vote-table tbody tr')].find(row => row.textContent.includes('朝鲜'))?.textContent.replace(/\\s+/g, ' ').trim() || ''`);
        assert(row.includes(labelText), `${labelText}票逐席显示`, row);
      }
      // 未结算前重复投票：原样再投一次，票面不变、不报错。
      await click(cdp, '[data-action="vote"][data-vote="abstain"]');
      await waitFor(async () => (await textOf(cdp, '.vote-feedback')).includes('已提交'), 8000, '重复投票没有成功提示');
      const repeated = await (await fetch(`${API}/session/${fourth.session_id}/state?viewer=kp`)).json();
      assert(repeated.votes.kp === 'abstain', '未结算前重复投票仍按最后一次票面', JSON.stringify(repeated.votes));

      // 表决接口失败：明确报错，不冒充已提交，也不改票面。
      await evaluate(cdp, `(() => {
        window.__p6Vote = window.__multiparty.api.vote;
        window.__multiparty.api.vote = async () => ({
          ok: false, status: 0,
          data: { error: 'NETWORK_ERROR', detail: '模拟网络不可达：本次表决没有提交。' }
        });
        return true;
      })()`);
      await click(cdp, '[data-action="vote"][data-vote="yes"]');
      await waitFor(async () => (await textOf(cdp, '.vote-feedback')).includes('模拟网络不可达'), 8000, '表决接口失败没有提示');
      const failed = await evaluate(cdp, `({
        feedback: document.querySelector('.vote-feedback')?.textContent || '',
        votes: window.__multiparty.app.state.votes
      })`);
      assert(failed.feedback.includes('模拟网络不可达') && !failed.feedback.includes('已提交'),
        '表决接口失败给出错误提示，不冒充成功', failed.feedback);
      assert(failed.votes.kp === 'abstain', '表决接口失败时票面不变', JSON.stringify(failed.votes));
      await evaluate(cdp, `(() => { window.__multiparty.api.vote = window.__p6Vote; return true; })()`);
    }

    await click(cdp, '#modalFoot [data-action="close-modal"]');
    await waitFor(async () => evaluate(cdp, `!document.getElementById('modalOverlay').classList.contains('open')`), 4000, `${label} 弹窗没有关闭`);
  }

  // ---- 5. 另一种打法：全 AI 走到 E07，终局/图鉴读服务端 -----------------
  const auto = await createSession('kp', 'sixparty-2005', 'auto');
  let autoState = auto;
  for (let step = 0; step < 80; step++) {
    if (autoState.status === 'ended') break;
    const response = await fetch(`${API}/session/${auto.session_id}/auto_step`, { method: 'POST' });
    if (!response.ok) throw new Error(`auto_step 失败：${response.status} ${await response.text()}`);
    autoState = await response.json();
  }
  assert(autoState.status === 'ended', '全 AI 自动局能跑到终局', String(autoState.status));
  assert(autoState.ending_id === 'E07', '自动局得到另一个案例结局 E07', String(autoState.ending_id));

  await openPage(cdp, auto.session_id, 'kp', 'sixparty-2005', 'auto');
  await waitFor(async () => (await stateOf(cdp))?.status === 'ended', 20000, '终局会话没有加载完成');
  const endedUi = await evaluate(cdp, `(() => ({
    banner: document.getElementById('turnBannerTitle').textContent,
    submitDisabled: document.getElementById('submitAction').disabled
  }))()`);
  assert(endedUi.banner.includes('终局'), '终局横幅来自服务端状态', endedUi.banner);
  assert(endedUi.submitDisabled, '终局后行动区关闭');

  await click(cdp, '#galleryButton');
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.gallery-card').length > 0`), 10000, '结局图鉴没有渲染');
  const gallery = await evaluate(cdp, `(() => {
    const cards = [...document.querySelectorAll('.gallery-card')];
    const current = cards.find(card => card.textContent.includes('本局达成'));
    return {
      count: cards.length,
      currentId: current?.querySelector('em')?.textContent || '',
      currentText: current?.textContent.replace(/\\s+/g, ' ').trim() || '',
      unlocked: cards.filter(card => card.classList.contains('is-unlocked')).length
    };
  })()`);
  assert(gallery.count === 7, '图鉴按案例显示 7 个结局', String(gallery.count));
  assert(gallery.currentId.includes('E07') && gallery.currentText.includes('本局达成'),
    '图鉴标记本局 E07', JSON.stringify({ id: gallery.currentId, text: gallery.currentText.slice(0, 80) }));
  assert(gallery.unlocked >= 1, '本局结局计入已解锁', String(gallery.unlocked));

  // ---- 6. 无 JS 异常 ------------------------------------------------------
  assert(consoleErrors.length === 0, '全程无 JS 异常', consoleErrors.slice(0, 3).join(' | '));

  console.log(`\n阶段六联合验收：${results.length} 项全部通过。`);
}

try {
  await main();
  process.exitCode = 0;
} catch (error) {
  console.error(`\n✖ ${error.message}`);
  if (consoleErrors.length) console.error('页面异常：', consoleErrors.slice(0, 5).join(' | '));
  process.exitCode = 1;
} finally {
  try {
    if (chrome) chrome.kill('SIGKILL');
    if (profile) await rm(profile, { recursive: true, force: true });
  } catch (_) {}
}
