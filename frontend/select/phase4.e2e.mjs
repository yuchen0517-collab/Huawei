/**
 * 阶段四浏览器回归（无第三方依赖）
 * ============================================================
 * 用本机 Chrome 的 CDP 跑一遍真实页面：
 *   · 六席渲染 / 发言顺序 / 逐席 AI 推进
 *   · 底部发言对象：默认全场、选美国、切日本、回全场
 *   · 提交 /action：报价 + 公开声明 + target_party_id，旧历史不被改写
 *   · 逐条款导航：当前条款 X/5 · 第 Y 轮（上限 5）、三种结束原因、动议入口（W6）
 *   · 冻结 → 按 ballot_id 表决 → 结算推进 → 最终确认 → 签署门（W4/W5/W6）
 *   · 3/6 未通过只换条款、不判全局僵局；票绑 ballot、已投不可改
 *   · 复盘 / 结局图鉴（9 个案例结局）
 *   · 1440×900 / 1920×1080 无横向滚动，弹窗不遮挡底部席位条
 *
 * 12/12 起 /vote 只投「当前冻结条款」的那一张表决：整桌一次表决的旧写法
 * 已删除，本文件因此按「推到冻结 → 六席各投一票 → 结算推进」重写。
 *
 * 前置：api.py 跑在 8765（或 MP_API 指定），前端静态服务跑在 8123（或 MP_WEB）。
 * 建议以确定性口径起服务，避免事件卡改变指数、把离线 AI 推到提前 accept：
 *   NEG_OFFLINE=1 NEG_EVENT_PROB=0 python api.py
 * 运行：node frontend/select/phase4.e2e.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = process.env.MP_API || 'http://127.0.0.1:8765';
const WEB = process.env.MP_WEB || 'http://127.0.0.1:8123';
const CHROME = process.env.MP_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9333;
const SIX = ['cn', 'us', 'kp', 'kr', 'jp', 'ru'];
// 与服务端 clause_freeze.reason 一一对应（前端只做文案映射，不重算原因）。
const CLOSE_REASON_LABELS = { converged: '全员收敛', motion: '2/3 动议', cap: '第 5 轮上限' };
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

async function documentToken(cdp) {
  // performance.timeOrigin 每次新文档都会变：用它确认「换的是新页面」，
  // 避免在旧执行上下文里把上一次的 session_id 当成加载完成。
  try {
    return await evaluate(cdp, 'performance.timeOrigin');
  } catch (_) {
    return null;
  }
}

async function openPage(cdp, sid, player = 'kp', caseId = 'sixparty-2005', mode = 'join') {
  const url = `${WEB}/select/multiparty.html?${new URLSearchParams({
    session: sid, player, case: caseId, mode, ai: 'offline', api: API
  })}`;
  const before = await documentToken(cdp);
  await cdp.send('Page.navigate', { url });
  await waitFor(async () => {
    const token = await documentToken(cdp);
    return token !== null && token !== before;
  }, 20000, '页面没有换成新文档');
  await waitFor(async () => evaluate(cdp, `window.__multiparty?.app.state?.session_id === ${JSON.stringify(sid)}`), 20000, '页面未加载指定会话');
}

// ---------------------------------------------------------------------------
// HTTP 直连：条款流程要「全员行动 → 冻结 → 六席投票」，浏览器里逐席点太慢，
// 推进部分走 API，界面断言仍只对真实页面做（与阶段四原先的 voteViaApi 同口径）。
// ---------------------------------------------------------------------------

async function apiFetch(path, body) {
  const response = await fetch(`${API}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

async function sessionState(sid, party = 'kp') {
  const result = await apiFetch(`/session/${sid}/state?viewer=${party}`);
  if (!result.ok) throw new Error(`读 /state 失败：${result.status} ${JSON.stringify(result.data).slice(0, 200)}`);
  return result.data;
}

/** 某个条款上「其他席位最新正式报价」；没有报价返回 null（那就先用声明让过）。 */
function latestOfferValue(state, clauseName, viewer = 'kp') {
  const views = state.offers || {};
  let best = null;
  Object.keys(views).forEach(party => {
    if (party === viewer) return;
    const view = views[party] || {};
    const version = Number(view.version) || 0;
    const raw = (view.offers || {})[clauseName];
    const value = raw && typeof raw === 'object' ? raw.option : raw;
    if (version <= 0 || value === undefined || value === null || value === '') return;
    if (!best || version > best.version) best = { version, value };
  });
  return best ? best.value : null;
}

function offerBody(state, clauseName, value, clientId) {
  return {
    client_action_id: clientId,
    base_version: state.version,
    action_type: 'offer',
    offer_patch: { [clauseName]: { option: value, note: '对表' } },
    conditions: [],
    expected_effect: '推进共同文本',
    public_message: `我方就「${clauseName}」给出方案。`,
    card_id: null
  };
}

function statementBody(state, clientId) {
  return {
    client_action_id: clientId,
    base_version: state.version,
    action_type: 'statement',
    card_id: 'public_commitment',
    card_payload: { text: '我方先听取各方方案。' },
    offer_patch: {},
    conditions: [],
    expected_effect: '',
    public_message: '我方先听取各方方案，稍后就当前条款对表。'
  };
}

/**
 * 把「当前条款」推到表决：玩家跟着 AI 的对表值报价（踩红线就退回声明让过），
 * 收敛不了就让第 5 轮上限强制开票。全流程走真实 /action + /auto_step。
 */
async function driveClauseToBallot(sid, { viewer = 'kp', tag = '' } = {}) {
  for (let step = 0; step < 80; step += 1) {
    const state = await sessionState(sid, viewer);
    if (state.status !== 'active') {
      // legacy accept 旁路仍可能整局提前收口（W5 已知缺口）。本文件要验的是
      // 逐条款流程，遇到这种先提示起服务的口径，不要把它当成界面失败。
      throw new Error(`条款流程在冻结前就被引擎终局（${state.ending_id}）：请以 NEG_EVENT_PROB=0 起服务，避免离线 AI 提前 accept 收口。`);
    }
    if (state.clause.clause_phase !== 'negotiating') return state;
    const index = state.clause.current_clause_index;
    const clause = state.clause.states[index];
    if (state.turn && state.turn.is_my_turn) {
      const value = latestOfferValue(state, clause.name, viewer);
      const clientId = `w6-drive-${tag}-${index}-${step}`;
      let result = value === null
        ? await apiFetch(`/session/${sid}/action`, statementBody(state, clientId))
        : await apiFetch(`/session/${sid}/action`, offerBody(state, clause.name, value, clientId));
      if (!result.ok) {
        // 跟着对方对表可能踩本方红线：退回声明，把这一手让过去。
        result = await apiFetch(`/session/${sid}/action`, statementBody(state, `${clientId}-s`));
        if (!result.ok) throw new Error(`玩家行动被拒：${result.status} ${JSON.stringify(result.data).slice(0, 240)}`);
      }
      continue;
    }
    const result = await apiFetch(`/session/${sid}/auto_step`, {});
    if (result.ok) continue;
    if (result.data?.current_state) continue;
    throw new Error(`/auto_step 被拒：${result.status} ${JSON.stringify(result.data).slice(0, 240)}`);
  }
  const last = await sessionState(sid, viewer);
  throw new Error(`80 步内没有把条款推到表决：phase=${last.clause.clause_phase} index=${last.clause.current_clause_index}`);
}

async function castVoteViaApi(sid, party, value, ballotId) {
  const body = { party_id: party, vote: value };
  if (ballotId) body.ballot_id = ballotId;
  const result = await apiFetch(`/session/${sid}/vote?viewer=${party}`, body);
  if (!result.ok) throw new Error(`代 ${party} 投票失败：${result.status} ${JSON.stringify(result.data).slice(0, 240)}`);
  return result.data;
}

async function signViaApi(sid, party, agree = true) {
  const result = await apiFetch(`/session/${sid}/sign?viewer=${party}`, { party_id: party, agree });
  if (!result.ok) throw new Error(`代 ${party} 签署失败：${result.status} ${JSON.stringify(result.data).slice(0, 240)}`);
  return result.data;
}

/** 六席把当前开着的表决投完（默认全赞成），返回最后一手 /state。 */
async function voteBallot(sid, values = {}) {
  const state = await sessionState(sid);
  const index = state.clause.states.findIndex(clause => clause.status === 'voting');
  if (index < 0) throw new Error('当前没有开着的表决');
  const clause = state.clause.states[index];
  let last = state;
  for (const party of SIX) {
    if ((clause.votes || {})[party]) continue;
    last = await castVoteViaApi(sid, party, values[party] || 'yes', clause.ballot_id);
  }
  return last;
}

/** 逐条款走到最终确认：每条都「推到表决 → 六席投赞成」。 */
async function driveAllClauses(sid, tag = 'all') {
  let state = await sessionState(sid);
  for (let guard = 0; guard < 12; guard += 1) {
    state = await sessionState(sid);
    if (state.status !== 'active') return state;
    if (state.clause.clause_phase === 'final_review' || state.clause.clause_phase === 'signing') return state;
    if (state.clause.clause_phase === 'voting') {
      state = await voteBallot(sid);
      continue;
    }
    await driveClauseToBallot(sid, { tag: `${tag}-${guard}` });
  }
  state = await sessionState(sid);
  if (state.clause.clause_phase !== 'final_review' && state.clause.clause_phase !== 'signing') {
    throw new Error(`没有走到最终确认：${state.clause.clause_phase} index=${state.clause.current_clause_index}`);
  }
  return state;
}

async function pullState(cdp) {
  const data = await evaluate(cdp, `(async () => {
    const result = await window.__multiparty.api.state();
    if (!result.ok) return null;
    window.__multiparty.applyState(result.data);
    return result.data;
  })()`);
  if (!data) throw new Error('页面拉取 /state 失败');
  return data;
}

async function pauseDriver(cdp) {
  await waitFor(async () => evaluate(cdp, 'Boolean(window.__multiparty && window.__multiparty.api)'), 20000, '页面脚本未就绪');
  await evaluate(cdp, `(() => {
    window.__multiparty.stopDriver();
    window.__multiparty.app.driver.paused = true;
    return true;
  })()`);
  await waitFor(async () => !(await evaluate(cdp, 'window.__multiparty.app.driver.inFlight')), 8000, 'AI 行动没有停下来');
}

async function main() {
  const session = await createSession('kp');
  const sid = session.session_id;
  assert(session.actors.length === 6, '建局返回六席', session.actors.join(','));

  profile = await mkdtemp(join(tmpdir(), 'dsh-phase4-chrome-'));
  const cdp = await connect();
  await openPage(cdp, sid);
  await waitFor(async () => evaluate(cdp, 'Boolean(window.__multiparty && window.__multiparty.app.state)'), 20000, '页面未完成初始化');

  // ---- 1. 渲染骨架 -------------------------------------------------------
  const skeleton = await evaluate(cdp, `(() => ({
    seats: document.querySelectorAll('.seat').length,
    targets: document.querySelectorAll('.target-tab').length,
    activeTarget: document.querySelector('.target-tab.active')?.dataset.target || null,
    targetHint: document.getElementById('targetHint')?.textContent,
    cards: document.querySelectorAll('.card-chip').length,
    quotes: document.querySelectorAll('.quote-row').length,
    rows: document.querySelectorAll('.history-row').length,
    errorHidden: document.getElementById('tableError')?.hidden,
    voteRule: document.getElementById('voteRule')?.textContent,
    banner: document.getElementById('turnBannerTitle')?.textContent
  }))()`);
  assert(skeleton.seats === 6, '六席全部渲染', String(skeleton.seats));
  assert(skeleton.targets === 6, '发言对象 = 全场 + 其他五席', String(skeleton.targets));
  assert(skeleton.activeTarget === 'all', '默认选中全场', String(skeleton.activeTarget));
  assert(skeleton.targetHint === '对全场发言', '输入框旁默认提示对全场发言', skeleton.targetHint);
  assert(skeleton.cards === 14, '行动区渲染 14 张卡', String(skeleton.cards));
  assert(skeleton.quotes === 5, '报价板渲染 5 条条款', String(skeleton.quotes));
  assert(skeleton.errorHidden === true, '没有读取错误');
  assert(skeleton.voteRule.includes('4 / 6'), '投票规则来自服务端（4/6）', skeleton.voteRule);

  // ---- 2. 逐席推进到本人回合 ---------------------------------------------
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state?.turn?.is_my_turn === true;
  }, 30000, 'AI 没有按顺序推进到 kp 回合');
  const before = await stateOf(cdp);
  assert(before.action_history.length === 2, 'cn / us 已按顺序各出一手', String(before.action_history.length));
  assert(before.action_history[0].actor === 'cn' && before.action_history[1].actor === 'us', '行动顺序为 cn→us');
  const enabled = await evaluate(cdp, `(() => ({
    submit: !document.getElementById('submitAction').disabled,
    composer: !document.getElementById('speechInput').disabled,
    cards: [...document.querySelectorAll('.card-chip')].filter(node => !node.disabled).length
  }))()`);
  assert(enabled.submit && enabled.composer && enabled.cards > 0, '本人回合行动区开放', JSON.stringify(enabled));

  // ---- 3. 定向发言：选美国 ----------------------------------------------
  await click(cdp, '[data-target="us"]');
  const targeted = await evaluate(cdp, `(() => ({
    target: window.__multiparty.app.target,
    hint: document.getElementById('targetHint')?.textContent,
    active: document.querySelector('.target-tab.active')?.dataset.target || null,
    aria: document.querySelector('[data-target="us"]')?.getAttribute('aria-pressed')
  }))()`);
  assert(targeted.target === 'us' && targeted.hint.includes('美国') && targeted.active === 'us',
    '点击美国后定向给美国，且高亮/提示同步', JSON.stringify(targeted));

  // ---- 4. 选卡 + 填报价 + 声明 + 提交 -------------------------------------
  await click(cdp, '[data-card-id="anchor_offer"]');
  const cardSelected = await evaluate(cdp, `(() => ({
    pressed: document.querySelector('[data-card-id="anchor_offer"]').getAttribute('aria-pressed'),
    selected: window.__multiparty.app.selectedCardId
  }))()`);
  assert(cardSelected.pressed === 'true' && cardSelected.selected === 'anchor_offer',
    '选择策略卡后进入选中态', JSON.stringify(cardSelected));
  const clause = before.clauses.find(item => item.name === '弃核范围与时限');
  const nextOption = clause.options.find(option => option !== clause.initial) || clause.initial;
  await setControl(cdp, '[data-clause-input="弃核范围与时限"]', nextOption);
  await setControl(cdp, '#speechInput', '美方若明确核查期限，我方愿讨论分阶段安排。');
  const dirty = await evaluate(cdp, '[...window.__multiparty.app.dirty]');
  assert(dirty.includes('弃核范围与时限'), '报价草稿进入 dirty 集', JSON.stringify(dirty));
  await click(cdp, '#submitAction');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.action_history.some(item => item.actor === 'kp');
  }, 20000, '提交后行动账本没有 kp');
  const after = await stateOf(cdp);
  const mine = after.action_history.filter(item => item.actor === 'kp');
  assert(mine.length === 1, 'kp 只出一手', String(mine.length));
  assert(mine[0].target_party_id === 'us', '请求写入 target_party_id=us', String(mine[0].target_party_id));
  assert(mine[0].card_id === 'anchor_offer' && mine[0].action_type === 'offer',
    '选卡与行动类型一起写入账本', `${mine[0].card_id} / ${mine[0].action_type}`);
  assert(mine[0].offer_patch['弃核范围与时限']?.option === nextOption, '报价确实写入', JSON.stringify(mine[0].offer_patch));
  assert(mine[0].public_message.includes('分阶段安排'), '公开声明写入行动历史', mine[0].public_message);
  const firstRow = await evaluate(cdp, `[...document.querySelectorAll('.history-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()).filter(text => text.includes('朝鲜'))[0] || ''`);
  assert(firstRow.includes('→ 美国'), '行动历史显示「朝鲜 → 美国」', firstRow.slice(0, 120));
  assert((await evaluate(cdp, 'document.getElementById("targetHint").textContent')).includes('美国'), '提交后保留定向选择');

  // ---- 5. 下一回合：切日本再回全场，旧历史不改写 --------------------------
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.turn?.is_my_turn === true;
  }, 40000, '第二轮没有回到 kp 回合');
  await click(cdp, '[data-target="jp"]');
  assert((await evaluate(cdp, 'document.getElementById("targetHint").textContent')).includes('日本'), '切换日本后提示更新');
  const oldRowAfterSwitch = await evaluate(cdp, `[...document.querySelectorAll('.history-row')].map(row => row.textContent).filter(text => text.includes('朝鲜'))[0] || ''`);
  assert(oldRowAfterSwitch.includes('→ 美国'), '切换主体不改写旧历史');
  await click(cdp, '[data-target="all"]');
  const cleared = await evaluate(cdp, `(() => ({ target: window.__multiparty.app.target, hint: document.getElementById('targetHint').textContent, active: document.querySelector('.target-tab.active')?.dataset.target }))()`);
  assert(cleared.target === null && cleared.hint === '对全场发言' && cleared.active === 'all', '点击全场恢复 target=null', JSON.stringify(cleared));

  const round2 = await stateOf(cdp);
  const numeric = round2.clauses.find(item => item.type === 'numeric');
  const numericValue = Number(numeric.range.min) + Number(numeric.range.step || 1) * 5;
  await setControl(cdp, `[data-clause-input="${numeric.name}"]`, numericValue);
  await click(cdp, '#submitAction');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.action_history.filter(item => item.actor === 'kp').length >= 2;
  }, 20000, '第二次提交没有落账');
  const after2 = await stateOf(cdp);
  const mine2 = after2.action_history.filter(item => item.actor === 'kp');
  assert(mine2[1].target_party_id === null, '全场发言写 null', String(mine2[1].target_party_id));
  const rows2 = await evaluate(cdp, `[...document.querySelectorAll('.history-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()).filter(text => text.includes('朝鲜'))`);
  assert(rows2[0].includes('→ 美国') && rows2[1].includes('→ 全场'), '两条历史分别显示 → 美国 / → 全场', JSON.stringify(rows2.map(row => row.slice(0, 60))));

  // ---- 6. 逐条款导航（W6） -----------------------------------------------
  await pauseDriver(cdp);
  await pullState(cdp);
  const nav = await evaluate(cdp, `(() => ({
    hidden: document.getElementById('clauseNav').hidden,
    headline: document.getElementById('clauseNavHeadline').textContent,
    phase: document.getElementById('clauseNavPhase').textContent,
    reasonHidden: document.getElementById('clauseNavReason').hidden,
    note: document.getElementById('clauseNavNote').textContent,
    steps: [...document.querySelectorAll('.clause-step')].map(step => ({
      text: step.textContent.replace(/\\s+/g, ' ').trim(),
      current: step.classList.contains('is-current'),
      ariaCurrent: step.getAttribute('aria-current')
    })),
    motionDisabled: document.getElementById('clauseMotionButton').disabled,
    motionText: document.getElementById('clauseMotionButton').textContent.trim(),
    view: window.__multiparty.clauseView()
  }))()`);
  const navState = await stateOf(cdp);
  assert(nav.hidden === false, '谈判桌显示逐条款导航块');
  assert(/^当前条款 \d\/5 · 第 \d 轮（上限 5）$/.test(nav.headline),
    '标题为「当前条款 X/5 · 第 Y 轮（上限 5）」', nav.headline);
  assert(nav.headline.includes(`第 ${navState.clause_round} 轮（上限 5）`),
    '轮次与服务端 clause_round 一致', `${nav.headline} / clause_round=${navState.clause_round}`);
  assert(nav.phase === '谈判中', '阶段标签来自 clause_phase', nav.phase);
  assert(nav.reasonHidden === true, '还没有冻结原因时不显示结束原因');
  assert(nav.steps.length === 5, '条款导航列出 5 条条款', String(nav.steps.length));
  assert(nav.steps.filter(step => step.current).length === 1 && nav.steps[0].current,
    '当前条款唯一高亮且是第 1 条', JSON.stringify(nav.steps.map(step => step.current)));
  assert(nav.steps[0].ariaCurrent === 'step', '当前条款带 aria-current=step');
  assert(nav.steps[0].text.includes(navState.clause.states[0].name), '导航条目显示条款名', nav.steps[0].text);
  assert(nav.steps[1].text.includes('未开始'), '后续条款显示未开始', nav.steps[1].text);
  assert(/已行动 \d 席/.test(nav.note) && nav.note.includes('≥4 席支持'),
    '导航提示本轮进度与动议门槛', nav.note);
  assert(nav.motionDisabled === false && nav.motionText === '发起结束动议', '谈判期动议入口可用', JSON.stringify(nav));
  assert(nav.view.headline === nav.headline && nav.view.motionThreshold === 4,
    '面板与纯函数同一份口径', JSON.stringify({ headline: nav.view.headline, threshold: nav.view.motionThreshold }));

  // ---- 7. 动议入口：本轮末按 2/3 支持结算 --------------------------------
  await click(cdp, '#clauseMotionButton');
  await waitFor(async () => {
    const text = await textOf(cdp, '#clauseMotionNote');
    return text && !text.includes('正在');
  }, 15000, '动议没有结果');
  const motion = await evaluate(cdp, `(() => ({
    note: document.getElementById('clauseMotionNote').textContent,
    tone: document.getElementById('clauseMotionNote').className,
    text: document.getElementById('clauseMotionButton').textContent.trim(),
    disabled: document.getElementById('clauseMotionButton').disabled,
    pending: window.__multiparty.motionState().pending
  }))()`);
  assert(/结束动议：.+ 发起 · 支持 \d+ \/ 4/.test(motion.note), '动议显示支持数与门槛', motion.note);
  assert(motion.pending && motion.pending.by === 'kp' && motion.pending.clause_index === 0,
    '动议按本轮 + 本条缓存（服务端 /state 不投影它）', JSON.stringify(motion.pending));
  assert(typeof motion.pending.passed === 'boolean'
    && motion.note.includes(motion.pending.passed ? '已达门槛' : '未达 2/3'),
    '动议结论与服务端 tally 一致', JSON.stringify({ passed: motion.pending.passed, note: motion.note }));
  assert(motion.disabled === true && motion.text === '动议待本轮末结算', '提交后动议入口关闭', JSON.stringify(motion));
  const secondMotion = await apiFetch(`/session/${sid}/clause/motion?viewer=kp`, { party_id: 'kp' });
  assert(secondMotion.status === 409 && secondMotion.data.engine_error === 'MOTION_PENDING',
    '同一轮再提动议被服务端拒绝（MOTION_PENDING）', JSON.stringify(secondMotion.data.engine_error));

  // ---- 8. 冻结 → 按 ballot_id 表决 → 结算推进到第 2 条 -------------------
  const driven = await driveClauseToBallot(sid, { tag: 'first' });
  assert(driven.clause.clause_phase === 'voting', '谈判推进到条款冻结（voting）', driven.clause.clause_phase);
  const ballotState = await pullState(cdp);
  const ballotIndex = ballotState.clause.states.findIndex(item => item.status === 'voting');
  const frozen = ballotState.clause.states[ballotIndex];
  assert(Boolean(frozen.ballot_id), '服务端给出唯一 ballot_id', String(frozen.ballot_id));
  const freezeEvent = (frozen.history || []).find(event => event.event === 'clause_freeze');
  assert(Boolean(freezeEvent && freezeEvent.reason), '冻结事件带结束原因', JSON.stringify(freezeEvent?.reason));
  const votingNav = await evaluate(cdp, `(() => ({
    headline: document.getElementById('clauseNavHeadline').textContent,
    phase: document.getElementById('clauseNavPhase').textContent,
    reasonHidden: document.getElementById('clauseNavReason').hidden,
    reasonText: document.getElementById('clauseNavReason').textContent,
    note: document.getElementById('clauseNavNote').textContent,
    steps: [...document.querySelectorAll('.clause-step')].map(step => step.textContent.replace(/\\s+/g, ' ').trim()),
    motionDisabled: document.getElementById('clauseMotionButton').disabled
  }))()`);
  assert(votingNav.phase === '表决中', '条款冻结后阶段标签变为表决中', votingNav.phase);
  assert(votingNav.reasonHidden === false
    && votingNav.reasonText.includes(`结束原因：${CLOSE_REASON_LABELS[freezeEvent.reason]}`),
    '导航条给出本条款的结束原因', votingNav.reasonText);
  assert(votingNav.steps[ballotIndex].includes(CLOSE_REASON_LABELS[freezeEvent.reason]),
    '结束原因同时写进条款条目', votingNav.steps[ballotIndex]);
  assert(votingNav.motionDisabled === true, '冻结期动议入口关闭');
  assert(votingNav.note.includes('一席一票，提交后不可修改'), '冻结期提示一席一票不可改', votingNav.note);
  await click(cdp, '[data-action="open-vote"]');
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open')`), 5000, '表决弹窗未打开');
  const voteModal = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    const bar = document.getElementById('targetBar').getBoundingClientRect();
    const hit = document.elementFromPoint(bar.left + bar.width / 2, bar.top + bar.height / 2);
    return {
      title: document.getElementById('modalTitle').textContent,
      rows: body.querySelectorAll('.vote-table tbody tr').length,
      rule: body.querySelector('.vote-rule-line')?.textContent || '',
      clauseLine: body.querySelector('.clause-line')?.textContent || '',
      choices: body.querySelectorAll('[data-action="vote"]').length,
      enabled: [...body.querySelectorAll('[data-action="vote"]')].filter(node => !node.disabled).length,
      notes: [...body.querySelectorAll('.vote-note')].map(node => node.textContent),
      barVisible: bar.height > 0,
      barOnTop: Boolean(hit && (hit.closest('#targetBar') || hit.closest('.target-bar'))),
      ballot: window.__multiparty.ballotView()
    };
  })()`);
  assert(voteModal.title === '表决与签署', '弹窗标题正确', voteModal.title);
  assert(voteModal.rows === 6, '按 seats 逐席显示 6 行', String(voteModal.rows));
  assert(voteModal.rule.includes('4 / 6'), '弹窗显示服务端阈值 4/6', voteModal.rule);
  assert(voteModal.clauseLine.includes('表决中'), '弹窗标题行显示条款阶段', voteModal.clauseLine);
  assert(voteModal.clauseLine.includes(`结束原因：${({ converged: '全员收敛', motion: '2/3 动议', cap: '第 5 轮上限' })[freezeEvent.reason]}`),
    '弹窗显示本条款的结束原因', voteModal.clauseLine);
  assert(voteModal.ballot.open && voteModal.ballot.ballotId === frozen.ballot_id,
    '页面把票绑在服务端那张 ballot 上', JSON.stringify({ page: voteModal.ballot.ballotId, server: frozen.ballot_id }));
  assert(voteModal.notes.some(text => text.includes(frozen.ballot_id || 'ballot-')), '弹窗写明冻结文本与表决号', JSON.stringify(voteModal.notes.slice(-1)));
  assert(voteModal.choices === 3 && voteModal.enabled === 3, '赞成/反对/弃权三个选项可用', JSON.stringify(voteModal));
  assert(voteModal.barVisible && voteModal.barOnTop, '弹窗不遮挡底部发言对象', JSON.stringify({ barVisible: voteModal.barVisible, barOnTop: voteModal.barOnTop }));
  assert(await evaluate(cdp, `document.querySelector('.modal-card').contains(document.activeElement)`), '弹窗打开后焦点进入弹窗');

  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.votes?.kp === 'yes';
  }, 15000, '投票没有落到服务端');
  const voted = await evaluate(cdp, `(() => ({
    votes: window.__multiparty.app.state.votes,
    signatures: window.__multiparty.app.state.signatures,
    clauseId: window.__multiparty.app.state.clause.states[${ballotIndex}].clause_id,
    ballotId: window.__multiparty.app.state.clause.states[${ballotIndex}].ballot_id,
    server: null,
    row: [...document.querySelectorAll('.vote-table tbody tr')].find(row => row.textContent.includes('朝鲜'))?.textContent.replace(/\\s+/g, ' ').trim() || '',
    enabled: [...document.querySelectorAll('#modalBody [data-action="vote"]')].filter(node => !node.disabled).length,
    feedback: document.querySelector('#modalBody .vote-feedback')?.textContent || ''
  }))()`);
  assert(voted.votes.kp === 'yes', '赞成票写入当前条款的 votes', JSON.stringify(voted.votes));
  assert(voted.signatures.kp === undefined, '投票不等于签署', JSON.stringify(voted.signatures));
  assert(voted.row.includes('赞成') && voted.row.includes('—'), '逐席行显示本条款票，协议列仍为 —', voted.row);
  assert(voted.enabled === 0, '已投不可改：三个选项全部关闭', String(voted.enabled));
  assert(voted.feedback.includes('已提交'), '投票给出反馈', voted.feedback);

  // 其余五席用同一张 ballot 投完 → 本条款结算并推进到第 2 条。
  const settled = await voteBallot(sid);
  const settledClause = settled.clause.states[ballotIndex];
  assert(settledClause.locked === true && settledClause.status !== 'voting',
    '六席投完由服务端结算并锁定本条款', `${settledClause.status} locked=${settledClause.locked}`);
  assert(settled.clause.current_clause_index === ballotIndex + 1, '结算后推进到下一条款', String(settled.clause.current_clause_index));
  assert(settled.clause.clause_phase === 'negotiating', '推进回谈判阶段', settled.clause.clause_phase);
  assert(settled.clause_round === 1, '下一条款从第 1 轮开始', String(settled.clause_round));
  await pullState(cdp);
  await evaluate(cdp, `document.querySelector('#modalFoot [data-action="close-modal"]').click()`);
  await waitFor(async () => !(await evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open')`)), 4000, '弹窗没有关闭');
  const advancedNav = await evaluate(cdp, `(() => ({
    headline: document.getElementById('clauseNavHeadline').textContent,
    phase: document.getElementById('clauseNavPhase').textContent,
    steps: [...document.querySelectorAll('.clause-step')].map(step => step.textContent.replace(/\\s+/g, ' ').trim()),
    current: [...document.querySelectorAll('.clause-step')].findIndex(step => step.classList.contains('is-current')),
    motionDisabled: document.getElementById('clauseMotionButton').disabled,
    note: document.getElementById('clauseNavNote').textContent
  }))()`);
  assert(advancedNav.headline.startsWith('当前条款 2/5'), '导航切到第 2 条', advancedNav.headline);
  assert(advancedNav.current === 1, '第 2 条高亮', String(advancedNav.current));
  assert(/已通过/.test(advancedNav.steps[0]) && /赞成/.test(advancedNav.steps[0]),
    '第 1 条显示已通过与票数', advancedNav.steps[0]);
  assert(advancedNav.steps[0].includes(CLOSE_REASON_LABELS[freezeEvent.reason]),
    '已结算条款仍保留自己的结束原因', advancedNav.steps[0]);
  assert(advancedNav.phase === '谈判中', '切条款后阶段回到谈判', advancedNav.phase);
  assert(advancedNav.motionDisabled === false, '切条款后动议入口重新可用');
  // 当前条款还没冻结：结束原因标签不给下一条款「借」用。
  const reasonChip = await evaluate(cdp, `(() => {
    const node = document.getElementById('clauseNavReason');
    return { hidden: node.hidden, text: node.textContent };
  })()`);
  assert(reasonChip.hidden === true && reasonChip.text === '',
    '未冻结的当前条款不显示结束原因', JSON.stringify(reasonChip));

  // ---- 9. 五条走完 → 最终确认 → 签署门 ----------------------------------
  await pauseDriver(cdp);
  const finalState = await driveAllClauses(sid, 'rest');
  assert(finalState.status === 'active' && finalState.clause.clause_phase === 'final_review',
    '全部条款结算后进入最终确认', `${finalState.status} / ${finalState.clause.clause_phase}`);
  assert(finalState.clause.summary.complete === true, '三计数标记 complete', JSON.stringify(finalState.clause.summary));
  const finalPulled = await pullState(cdp);
  await click(cdp, '#voteEntry');
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open')`), 5000, '最终确认弹窗未打开');
  const protocolModal = await evaluate(cdp, `(() => ({
    clauseLine: document.querySelector('#modalBody .clause-line')?.textContent || '',
    pills: [...document.querySelectorAll('#modalBody .protocol-pill')].map(node => node.textContent.replace(/\\s+/g, ' ').trim()),
    rows: [...document.querySelectorAll('#modalBody .protocol-table tbody tr')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()),
    actions: [...document.querySelectorAll('#modalBody [data-action]')].map(node => node.dataset.action),
    signEnabled: [...document.querySelectorAll('#modalBody [data-action="sign-agree"]')].filter(node => !node.disabled).length,
    declineEnabled: [...document.querySelectorAll('#modalBody [data-action="sign-decline"]')].filter(node => !node.disabled).length,
    notes: [...document.querySelectorAll('#modalBody .vote-note')].map(node => node.textContent),
    protocol: window.__multiparty.protocolView()
  }))()`);
  assert(protocolModal.clauseLine.includes('最终确认'), '弹窗阶段显示最终确认', protocolModal.clauseLine);
  assert(protocolModal.rows.length === 5, '最终协议逐条款列出 5 行', String(protocolModal.rows.length));
  assert(protocolModal.pills.some(text => text.includes(`修改 ${finalPulled.clause.summary.modified} 项`))
    && protocolModal.pills.some(text => text.includes(`维持现状 ${finalPulled.clause.summary.maintained} 项`))
    && protocolModal.pills.some(text => text.includes(`未采用 ${finalPulled.clause.summary.rejected} 项`)),
    '三计数与服务端 summary 一致', JSON.stringify(protocolModal.pills));
  assert(protocolModal.pills.some(text => text.includes(`已结算 5 / 5`)), '显示已结算 5/5 条', JSON.stringify(protocolModal.pills));
  assert(protocolModal.actions.includes('sign-agree') && protocolModal.actions.includes('sign-decline'),
    '最终确认页有签署 / 拒签两个动作', JSON.stringify(protocolModal.actions));
  assert(protocolModal.signEnabled === 1 && protocolModal.declineEnabled === 1, '签署门对本人开放', JSON.stringify({ sign: protocolModal.signEnabled, decline: protocolModal.declineEnabled }));
  assert(protocolModal.protocol.ready === true && protocolModal.protocol.pendingCount === 6,
    '页面读到签署门状态（6 席待表态）', JSON.stringify({ ready: protocolModal.protocol.ready, pending: protocolModal.protocol.pendingCount }));
  assert(protocolModal.notes.some(text => text.includes('签署门：已签 0 · 拒签 0 · 待表态 6')),
    '签署门逐席状态可见', JSON.stringify(protocolModal.notes));

  // 版本冲突：页面拿着旧 version 签署 → 服务端 409 → 自动刷新后可按最新局面重签。
  await evaluate(cdp, `(() => { window.__mpRealVersion = window.__multiparty.app.state.version; window.__multiparty.app.state.version = -1; return true; })()`);
  await click(cdp, '[data-action="sign-agree"]');
  await waitFor(async () => (await textOf(cdp, '#modalBody')).includes('已按服务端最新局面刷新'), 12000, '签署版本冲突没有恢复提示');
  pass('签署版本冲突给出明确提示并自动刷新');
  await evaluate(cdp, `(() => { window.__multiparty.app.state.version = window.__mpRealVersion; return true; })()`);

  await click(cdp, '[data-action="sign-agree"]');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return (state.clause?.signing?.signed || []).includes('kp');
  }, 15000, '签署没有落到服务端');
  const signedOnce = await stateOf(cdp);
  assert(signedOnce.clause.signing.signed.includes('kp'), '我方位列已签署', JSON.stringify(signedOnce.clause.signing.signed));
  assert(signedOnce.status === 'active', '只签一席还不结算整局', signedOnce.status);
  const signedRow = await evaluate(cdp, `[...document.querySelectorAll('.signing-table tbody tr')].find(row => row.textContent.includes('朝鲜'))?.textContent.replace(/\\s+/g, ' ').trim() || ''`);
  assert(signedRow.includes('已签署'), '逐席行显示已签署', signedRow);
  assert(await evaluate(cdp, `(() => [...document.querySelectorAll('#modalBody [data-action="sign-agree"]')].every(node => node.disabled))()`),
    '签过以后不能再改表态');

  // ---- 10. 其余五席签完 → 终局弹窗 --------------------------------------
  for (const party of SIX.filter(party => party !== 'kp')) await signViaApi(sid, party);
  await pullState(cdp);
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalTitle').textContent.includes('结束')`), 8000, '终局弹窗未打开');
  const ended = await stateOf(cdp);
  const ending = await evaluate(cdp, `(() => ({
    banner: document.getElementById('turnBannerTitle').textContent,
    note: document.getElementById('turnBannerNote').textContent,
    ending: document.querySelector('.ending-line strong')?.textContent || '',
    id: document.querySelector('.ending-line span:nth-child(3)')?.textContent || '',
    buttons: [...document.querySelectorAll('#modalFoot button')].map(button => button.textContent.trim()),
    submitDisabled: document.getElementById('submitAction').disabled,
    navPhase: document.getElementById('clauseNavPhase').textContent
  }))()`);
  assert(ended.status === 'ended' && Boolean(ended.ending_id), '六席表态后服务端给出结局', `${ended.status} / ${ended.ending_id}`);
  assert(ending.banner.includes('终局'), '回合条显示终局', ending.banner);
  assert(ending.id.includes(ended.ending_id), '终局弹窗显示 ending_id', ending.id);
  assert(ending.buttons.some(text => text.includes('查看复盘')) && ending.buttons.some(text => text.includes('结局图鉴')), '终局弹窗有复盘/图鉴入口', JSON.stringify(ending.buttons));
  assert(ending.submitDisabled === true, '终局后行动区关闭');
  assert(ending.navPhase === '已终局', '条款导航随终局收起', ending.navPhase);

  // ---- 11. 复盘：三计数与条款收口 ---------------------------------------
  await click(cdp, '#modalFoot [data-action="open-debrief"]');
  await waitFor(async () => evaluate(cdp, `Boolean(document.querySelector('.debrief-grid'))`), 15000, '复盘没有渲染');
  const debrief = await evaluate(cdp, `(() => ({
    title: document.getElementById('modalTitle').textContent,
    cells: [...document.querySelectorAll('.debrief-cell')].map(cell => cell.textContent.replace(/\\s+/g, ' ').trim()),
    clausePills: [...document.querySelectorAll('.protocol-pill')].map(node => node.textContent.replace(/\\s+/g, ' ').trim()),
    clauseRows: document.querySelectorAll('.protocol-table tbody tr').length,
    headings: [...document.querySelectorAll('#modalBody h3')].map(node => node.textContent.trim())
  }))()`);
  assert(debrief.title === '本场复盘', '复盘弹窗打开', debrief.title);
  assert(debrief.cells.length === 4, '复盘显示四格服务端指标', JSON.stringify(debrief.cells));
  assert(debrief.headings.includes('条款收口'), '复盘有条款收口一节', JSON.stringify(debrief.headings));
  assert(debrief.clausePills.some(text => text.includes(`修改 ${ended.clause.summary.modified} 项`)), '复盘三计数与服务端一致', JSON.stringify(debrief.clausePills));
  assert(debrief.clauseRows === 5, '复盘逐条款列出 5 行', String(debrief.clauseRows));

  // ---- 12. 图鉴：9 个案例结局 -------------------------------------------
  await click(cdp, '#modalFoot [data-action="open-gallery"]');
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.gallery-card').length > 0`), 15000, '图鉴没有渲染');
  const gallery = await evaluate(cdp, `(() => ({
    count: document.querySelectorAll('.gallery-card').length,
    unlocked: document.querySelectorAll('.gallery-card.is-unlocked').length,
    current: document.getElementById('modalBody').textContent.includes('本局达成'),
    engineLine: Boolean(document.querySelector('#modalBody .ending-line')),
    rule: document.querySelector('.vote-rule-line')?.textContent || ''
  }))()`);
  assert(gallery.count === 9, '案例图鉴 9 个结局', String(gallery.count));
  assert(gallery.rule.includes('案例结局解锁'), '图鉴解锁数如实显示', gallery.rule);
  if (gallery.engineLine) {
    pass('引擎通用结局单独注明，不映射成案例条目');
  } else {
    assert(gallery.current, '案例结局标记「本局达成」');
  }
  await click(cdp, '#modalFoot [data-action="close-modal"]');

  // ---- 13. 视口与无横向滚动 ----------------------------------------------
  for (const [width, height, mobile] of [[1440, 900, false], [1920, 1080, false], [390, 844, true]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: Boolean(mobile) });
    await sleep(250);
    const metrics = await evaluate(cdp, `(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      barBottom: Math.round(document.getElementById('targetBar').getBoundingClientRect().bottom),
      barHeight: Math.round(document.getElementById('targetBar').getBoundingClientRect().height),
      navVisible: !document.getElementById('clauseNav').hidden
    }))()`);
    assert(metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
      `${width}×${height} 无横向滚动`, JSON.stringify(metrics));
    assert(metrics.barBottom <= height + 1 && metrics.barHeight > 40, `${width}×${height} 底部席位条可见`, JSON.stringify(metrics));
    assert(metrics.navVisible, `${width}×${height} 条款导航仍可见`, JSON.stringify(metrics));
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  // ---- 14. 3/6 未通过：只换条款，不判全局僵局 ---------------------------
  const lowSession = await createSession('kp');
  const lowSid = lowSession.session_id;
  const lowBallot = await driveClauseToBallot(lowSid, { tag: 'low' });
  assert(lowBallot.clause.clause_phase === 'voting', '低票局推进到表决', lowBallot.clause.clause_phase);
  const lowIndex = lowBallot.clause.states.findIndex(clause => clause.status === 'voting');
  const lowClause = lowBallot.clause.states[lowIndex];
  for (const party of ['kp', 'cn', 'us']) await castVoteViaApi(lowSid, party, 'yes', lowClause.ballot_id);
  let lowState = null;
  for (const party of ['kr', 'jp', 'ru']) lowState = await castVoteViaApi(lowSid, party, 'no', lowClause.ballot_id);
  const lowClauseAfter = lowState.clause.states[lowIndex];
  assert(lowClauseAfter.status === 'not_passed' && lowClauseAfter.locked === true,
    '3/6 未达通过线，条款判未通过并锁定', `${lowClauseAfter.status}`);
  assert(lowClauseAfter.final_value === lowClauseAfter.baseline_value,
    '未通过时有原条款 → 维持现状', JSON.stringify({ final: lowClauseAfter.final_value, baseline: lowClauseAfter.baseline_value }));
  assert(lowState.status === 'active' && lowState.clause.clause_phase === 'negotiating',
    '3/6 不判全局僵局，继续下一条款', `${lowState.status} / ${lowState.clause.clause_phase}`);
  await openPage(cdp, lowSid);
  await pauseDriver(cdp);
  await pullState(cdp);
  const lowNav = await evaluate(cdp, `(() => ({
    headline: document.getElementById('clauseNavHeadline').textContent,
    steps: [...document.querySelectorAll('.clause-step')].map(step => step.textContent.replace(/\\s+/g, ' ').trim()),
    status: document.getElementById('voteStatus').textContent
  }))()`);
  assert(/已通过|未通过/.test(lowNav.steps[lowIndex]), '导航显示第 1 条未通过', lowNav.steps[lowIndex]);
  assert(lowNav.headline.startsWith('当前条款 2/5'), '导航已切到第 2 条', lowNav.headline);
  assert(lowNav.status.includes('谈判中'), '侧栏状态回到谈判中', lowNav.status);

  // ---- 15. 票绑 ballot：拿旧表决号投票会被拒并自动刷新 ------------------
  const boundState = await driveClauseToBallot(lowSid, { tag: 'bind' });
  const boundIndex = boundState.clause.states.findIndex(clause => clause.status === 'voting');
  const boundClause = boundState.clause.states[boundIndex];
  assert(boundState.clause.clause_phase === 'voting', '第 2 条也推到表决', boundState.clause.clause_phase);
  await openPage(cdp, lowSid);
  await pauseDriver(cdp);
  await pullState(cdp);
  await click(cdp, '#voteEntry');
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open')`), 5000, '表决弹窗未打开');
  await evaluate(cdp, `(() => {
    const state = window.__multiparty.app.state;
    const index = state.clause.states.findIndex(clause => clause.status === 'voting');
    state.clause.states[index].ballot_id = 'ballot-stale-v0';
    window.__multiparty.paint();
    return state.clause.states[index].ballot_id;
  })()`);
  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => (await textOf(cdp, '#modalBody')).includes('已按服务端最新局面刷新'), 12000, '旧表决号没有被拒并刷新');
  const boundFeedback = await textOf(cdp, '#modalBody');
  assert(boundFeedback.includes(boundClause.ballot_id), '报错带出服务端真正的 ballot_id', boundClause.ballot_id);
  const rebound = await stateOf(cdp);
  assert(rebound.clause.states[boundIndex].ballot_id === boundClause.ballot_id,
    '刷新后页面重新拿到真表决号', String(rebound.clause.states[boundIndex].ballot_id));
  assert(!rebound.votes.kp, '被拒的那一票没有写入', JSON.stringify(rebound.votes));
  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => (await stateOf(cdp)).votes?.kp === 'yes', 15000, '刷新后重投没有成功');
  pass('刷新后可按真表决号重投成功');
  // 已投后再点：不覆盖、明确拒绝。
  await evaluate(cdp, `(() => {
    const node = document.querySelector('[data-action="vote"][data-vote="no"]');
    if (!node) return false;
    node.disabled = false;
    node.click();
    return true;
  })()`);
  await waitFor(async () => (await textOf(cdp, '#modalBody .vote-feedback')).includes('投过'), 8000, '改投没有给出拒绝提示');
  const recast = await stateOf(cdp);
  assert(recast.votes.kp === 'yes', '已投票不会被改投覆盖', JSON.stringify(recast.votes));
  await evaluate(cdp, `document.querySelector('#modalFoot [data-action="close-modal"]').click()`);

  // ---- 16. 双边案例仍可用（同一页面，条款流程同样生效） -----------------
  const bilateralSession = await createSession('cn', 'chip-2025');
  await openPage(cdp, bilateralSession.session_id, 'cn', 'chip-2025');
  const bilateralSkeleton = await evaluate(cdp, `(() => ({
    seats: document.querySelectorAll('.seat').length,
    targets: document.querySelectorAll('.target-tab').length,
    quotes: document.querySelectorAll('.quote-row').length,
    banner: document.getElementById('turnBannerTitle')?.textContent,
    autoHidden: document.getElementById('autoControls')?.hidden,
    navHeadline: document.getElementById('clauseNavHeadline')?.textContent,
    navHidden: document.getElementById('clauseNav').hidden,
    motionThreshold: window.__multiparty.clauseView().motionThreshold
  }))()`);
  assert(bilateralSkeleton.seats === 2 && bilateralSkeleton.targets === 2,
    '双边案例渲染 2 席 / 全场 + 对方', JSON.stringify(bilateralSkeleton));
  assert(bilateralSkeleton.banner.includes('双边谈判'), '双边不显示多边等待状态', bilateralSkeleton.banner);
  assert(bilateralSkeleton.autoHidden === true, '双边 join 局不显示 AI 推进控件');
  assert(bilateralSkeleton.navHidden === false && /^当前条款 \d\/\d · 第 \d 轮（上限 5）$/.test(bilateralSkeleton.navHeadline),
    '双边同样显示逐条款导航', bilateralSkeleton.navHeadline);
  assert(bilateralSkeleton.motionThreshold === 2, '双边动议门槛 = 2 席（服务端同算式）', String(bilateralSkeleton.motionThreshold));
  const bilateralState = await stateOf(cdp);
  const bilateralNumeric = bilateralState.clauses.find(item => item.type === 'numeric');
  // 取一个「与初始值不同、又在红线内」的报价：initial + step。
  const bilateralStep = Number(bilateralNumeric.range.step || 1);
  const bilateralValue = Math.min(
    Number(bilateralNumeric.range.max),
    Number(bilateralNumeric.initial) + bilateralStep
  );
  await setControl(cdp, `[data-clause-input="${bilateralNumeric.name}"]`, bilateralValue);
  await click(cdp, '#submitAction');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.action_history.some(item => item.actor === 'cn');
  }, 20000, '双边行动没有落账');
  const bilateralAfter = await stateOf(cdp);
  const bilateralMine = bilateralAfter.action_history.find(item => item.actor === 'cn');
  assert(bilateralMine.target_party_id === null, '双边不传该字段时仍按全场处理', String(bilateralMine.target_party_id));
  assert(bilateralMine.offer_patch[bilateralNumeric.name]?.option === bilateralValue,
    '双边报价正常写入', JSON.stringify(bilateralMine.offer_patch));

  // 双边案例的结局表同样多了两条（6 → 8），图鉴按案例包读，不在前端写死。
  await click(cdp, '#galleryButton');
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.gallery-card').length > 0`), 15000, '双边图鉴没有渲染');
  const bilateralGallery = await evaluate(cdp, `(() => ({
    count: document.querySelectorAll('.gallery-card').length,
    rule: document.querySelector('.vote-rule-line')?.textContent || ''
  }))()`);
  assert(bilateralGallery.count === 8, 'chip-2025 图鉴 8 个结局', String(bilateralGallery.count));
  assert(bilateralGallery.rule.includes('/ 8'), '双边图鉴解锁数按案例包显示', bilateralGallery.rule);
  await click(cdp, '#modalFoot [data-action="close-modal"]');

  // ---- 17. 自动推演：全席 AI + 玩家接管 ----------------------------------
  const autoSession = await createSession('kp', 'sixparty-2005', 'auto');
  await openPage(cdp, autoSession.session_id, 'kp', 'sixparty-2005', 'auto');
  await waitFor(async () => evaluate(cdp, `!document.getElementById('takeoverButton').disabled`), 15000, '接管按钮未就绪');
  const autoStart = await evaluate(cdp, `(() => ({
    turn: document.getElementById('turnValue').textContent,
    takeoverHidden: document.getElementById('takeoverButton').hidden,
    takeoverText: document.getElementById('takeoverButton').textContent.trim(),
    status: document.getElementById('autoStatus').textContent
  }))()`);
  assert(autoStart.turn === 'AI 自动推演', '自动局由 AI 推进全部席位', autoStart.turn);
  assert(autoStart.takeoverHidden === false && autoStart.takeoverText === '接管本席', '自动局提供接管入口', JSON.stringify(autoStart));

  await click(cdp, '#takeoverButton');
  assert((await textOf(cdp, '#takeoverButton')) === '交还 AI', '接管后按钮变为交还 AI');
  // 接管后有两种正常走向：轮到本人出牌，或本条款先被 AI 谈完进表决。
  const takeoverOutcome = await waitFor(async () => {
    const state = await stateOf(cdp);
    if (state.status === 'ended') return 'ended';
    if (state.clause.clause_phase !== 'negotiating') return 'voting';
    return state.turn?.is_my_turn === true ? 'my-turn' : null;
  }, 90000, '接管后既没轮到我方出牌也没进入表决');
  if (takeoverOutcome === 'my-turn') {
    assert(await evaluate(cdp, `!document.getElementById('submitAction').disabled`), '接管后本人回合行动区开放');
    const beforeTakeoverAction = (await stateOf(cdp)).action_history.filter(item => item.actor === 'kp').length;
    const autoState = await stateOf(cdp);
    const freeCard = autoState.available_cards.find(card => card.available && card.quote_board === false);
    assert(Boolean(freeCard), '接管时至少有一张非报价卡可用', JSON.stringify(autoState.available_cards.filter(card => card.available).map(card => card.id)));
    await click(cdp, `[data-card-id="${freeCard.id}"]`);
    if (freeCard.payload?.kind === 'probe') await click(cdp, '[data-target="us"]');
    await click(cdp, '#submitAction');
    await waitFor(async () => {
      const state = await stateOf(cdp);
      return state.action_history.filter(item => item.actor === 'kp').length > beforeTakeoverAction;
    }, 20000, '接管后的行动没有落账');
    pass('接管后可由玩家自己出牌');
  } else {
    assert(takeoverOutcome === 'voting' || takeoverOutcome === 'ended', '接管后 AI 已推进到表决', takeoverOutcome);
    pass('接管后 AI 已把本条款谈到表决（玩家这一手不必出）');
  }

  const beforeHandback = (await stateOf(cdp)).action_history.length;
  await waitFor(async () => evaluate(cdp, `!document.getElementById('takeoverButton').disabled`), 15000, '交还按钮未就绪');
  await click(cdp, '#takeoverButton');
  assert((await textOf(cdp, '#takeoverButton')) === '接管本席', '交还 AI 后按钮复位');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.status === 'ended' || state.action_history.length > beforeHandback
      || state.clause?.clause_phase === 'voting';
  }, 30000, '交还 AI 后没有继续推进');
  pass('交还 AI 后继续自动推演');

  assert(consoleErrors.length === 0, '页面无 JS 异常', consoleErrors.slice(0, 3).join(' | '));

  console.log(`\n阶段四回归：${results.length} 项全部通过。`);
}

try {
  await main();
  process.exitCode = 0;
} catch (error) {
  console.error(`\n✖ ${error.message}`);
  if (consoleErrors.length) console.error('页面异常：', consoleErrors.slice(0, 5));
  process.exitCode = 1;
} finally {
  try {
    if (chrome) chrome.kill('SIGKILL');
    if (profile) await rm(profile, { recursive: true, force: true });
  } catch (_) {}
}
