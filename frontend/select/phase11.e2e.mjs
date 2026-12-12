/**
 * 阶段十一 W14–W15 浏览器回归（无第三方依赖）
 * ============================================================
 * 用本机 Chrome 的 CDP 跑一遍真实页面，验收暗线的**界面**部分：
 *   · 场下关系图：`#sideTalkGraph` 绝对定位层，只画「谁和谁在接触」，两档
 *     （磋商中呼吸亮 / 已结束常亮），双向箭头，只亮当前 `global_round`；
 *   · 发起入口：行动区「场下接触」按钮 → 三步（选对象 → 选币种 → 填目标条款），
 *     币种选定即显示结算事件与锚点，确认前展示免责声明；
 *   · 对象难度：只显示「目标对我方」的数值 + 等级 + 定性难度，不给接受概率；
 *   · 待回应：对方还价后由界面接受 / 还价，账本与关系图跟着走；
 *   · 隔离：另一席位看到的图相同、内容不同；
 *   · W15 密使卡片：AI 发起时在回合边界弹出**非模态**卡片，不理 = 默认拒绝、
 *     不阻塞回合推进，目标条款开票后服务端记 `rejected(timeout)` 且信任不变；
 *   · W15 矩阵：自己一行一列精确值、其他格只有等级，复盘切完整精确矩阵；
 *   · W15 复盘块：全量账本（含被拒单）+ 双方不同结果 + 三统计 + 关系图全貌；
 *   · 1440×900 / 1920×1080 无横向滚动；`prefers-reduced-motion` 下改静态描边。
 *
 * 前置：当前代码的 api.py（或用 `python -m uvicorn api:app --port 8772` 起一份），
 * 以及静态服务（`python -m http.server 8124 --directory frontend`）。
 * 建议确定性口径（事件卡会改指数、把离线 AI 推到提前 accept）：
 *   NEG_OFFLINE=1 NEG_EVENT_PROB=0
 * W16 起再加 `NEG_AI_SIDE_TALK=0`：AI 会自己发起 / 应答场下接触，账本与关系图会多出
 * 本文件没造过的单，密使卡片与「待回应」条数就不再有固定值。
 * 运行：MP_API=http://127.0.0.1:8772 MP_WEB=http://127.0.0.1:8124 node frontend/select/phase11.e2e.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = process.env.MP_API || 'http://127.0.0.1:8765';
const WEB = process.env.MP_WEB || 'http://127.0.0.1:8123';
const CHROME = process.env.MP_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = Number(process.env.MP_CDP_PORT || 9336);
//: 与服务端 `SIDE_TALK_DISCLAIMER` 同一句（PRD §9.3），逐字断言。
const DISCLAIMER = '交易只约束双方行动，不保证目标条款通过，也不会使后续条款自动生效或失效。';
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
// HTTP 直连：对方席位的还价 / 发起、以及「页面拉一次 /state」都走真实接口，
// 界面断言仍只对真实页面做（与阶段四的 voteViaApi 同口径）。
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

/** 界面发出的同一份请求体（`buildSideTalkBody` 的形状），直接打正式端点。 */
function uiTerms(proposer, counterparty) {
  const term = item => {
    const out = { kind: item.kind, clause: item.clause, option: String(item.option) };
    if (item.kind === 'vote') out.stance = 'yes';
    return out;
  };
  return { proposer_owes: term(proposer), counterparty_owes: term(counterparty) };
}

async function talkViaApi(sid, party, body) {
  const result = await apiFetch(`/session/${sid}/side_talk?viewer=${party}`, body);
  if (!result.ok) throw new Error(`代 ${party} 发起暗线失败：${result.status} ${JSON.stringify(result.data).slice(0, 240)}`);
  return result.data;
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

/** 打开「场下接触」面板：入口是先拉一次 /state 再开弹窗，必须等它真的画完。 */
async function openSideTalkPanel(cdp) {
  await click(cdp, '#sideTalkEntry');
  await waitFor(async () => evaluate(cdp, `(() => {
    const overlay = document.getElementById('modalOverlay');
    const panel = document.querySelector('#modalBody .side-talk-steps');
    return Boolean(overlay?.classList.contains('open')
      && overlay.dataset.kind === 'side-talk'
      && panel);
  })()`), 15000, '场下接触面板没有打开');
}

/** 关系图当前的样子（只读 DOM，不看服务端）。 */
async function graphOf(cdp) {
  return evaluate(cdp, `(() => {
    const svg = document.getElementById('sideTalkGraph');
    const groups = [...document.querySelectorAll('#sideTalkGraph g.side-talk-link')];
    const read = group => {
      const line = group.querySelector('.side-talk-line');
      return {
        pair: group.dataset.pair,
        state: group.dataset.state,
        aria: group.getAttribute('aria-label'),
        arrows: group.querySelectorAll('.side-talk-arrow').length,
        x1: Number(line?.getAttribute('x1')),
        y1: Number(line?.getAttribute('y1')),
        x2: Number(line?.getAttribute('x2')),
        y2: Number(line?.getAttribute('y2')),
        animation: line ? getComputedStyle(line).animationName : '',
        dash: line ? getComputedStyle(line).strokeDasharray : '',
        width: line ? parseFloat(getComputedStyle(line).strokeWidth) : 0
      };
    };
    return {
      // SVGElement 没有 hidden 这个 IDL 属性：只看属性与 computed display，
      // 否则给 svg.hidden 赋 false 只会加一个 expando，图实际还是 display:none。
      hidden: svg ? svg.hasAttribute('hidden') : true,
      display: svg ? getComputedStyle(svg).display : '',
      box: svg ? svg.getBoundingClientRect().toJSON() : null,
      viewBox: svg?.getAttribute('viewBox') || '',
      role: svg?.getAttribute('role') || '',
      label: svg?.getAttribute('aria-label') || '',
      html: svg?.innerHTML || '',
      text: svg?.textContent || '',
      links: groups.map(read)
    };
  })()`);
}

// ---------------------------------------------------------------------------
// 推进整局：W15 的密使卡片要「目标条款开票才作废」，复盘块要「一场真的走到终局」。
// 每一步都走正式端点（/action、/auto_step、/vote、/sign），界面断言仍只对页面做。
// ---------------------------------------------------------------------------

const SIX = ['cn', 'us', 'kp', 'kr', 'jp', 'ru'];
const CLAUSE_NAME = '弃核范围与时限';
let actionSeq = 0;
const nextActionId = prefix => `${prefix}-${++actionSeq}`;

function statementBody(state) {
  return {
    client_action_id: nextActionId('w15-st'),
    base_version: state.version,
    action_type: 'statement',
    card_id: 'public_commitment',
    card_payload: { text: '我方愿继续对表。' },
    offer_patch: {},
    conditions: [],
    expected_effect: '',
    public_message: '我方注意到各方表态，愿继续在现有框架下磋商。'
  };
}

function offerBody(state) {
  return {
    client_action_id: nextActionId('w15-offer'),
    base_version: state.version,
    action_type: 'offer',
    card_id: null,
    offer_patch: { [CLAUSE_NAME]: { option: 'O2', note: '对表' } },
    conditions: [],
    expected_effect: '推进共同文本',
    public_message: '我方就当前条款给出方案。'
  };
}

/** 把当前条款推到冻结（`clause_phase === 'voting'`），返回推完的 `/state`。 */
async function driveClauseToFreeze(sid, party = 'kp', { offer = false, cap = 80 } = {}) {
  let state = await sessionState(sid, party);
  for (let step = 0; step < cap; step += 1) {
    if (state.status !== 'active') throw new Error(`推动中局已终局：${state.ending_id}`);
    if (state.clause?.clause_phase !== 'negotiating') return state;
    const turn = state.turn?.current;
    const body = turn && turn !== party
      ? {}
      : (offer ? offerBody(state) : statementBody(state));
    const result = await apiFetch(`/session/${sid}/${turn && turn !== party ? 'auto_step' : 'action'}`, body);
    if (!result.ok) {
      throw new Error(`推进失败（${turn} / ${state.clause?.clause_phase}）：${result.status} ${JSON.stringify(result.data).slice(0, 200)}`);
    }
    state = result.data;
  }
  throw new Error(`${cap} 手内没把条款推到冻结：${JSON.stringify(state.clause)}`);
}

/** 六席各投一票把当前表决投完；`no` 名单里的席位投反对。 */
async function settleBallot(sid, { no = [], cap = 6 } = {}) {
  const state = await sessionState(sid, 'kp');
  const index = state.clause.current_clause_index;
  const ballotId = state.clause.states[index].ballot_id;
  if (!ballotId) throw new Error(`第 ${index} 条没有开票：${JSON.stringify(state.clause.states[index])}`);
  let last = null;
  for (const party of SIX.slice(0, cap)) {
    const result = await apiFetch(`/session/${sid}/vote?viewer=${party}`, {
      party_id: party,
      vote: no.includes(party) ? 'no' : 'yes',
      ballot_id: ballotId,
      client_action_id: nextActionId('w15-vote')
    });
    if (!result.ok) throw new Error(`代 ${party} 投票失败：${result.status} ${JSON.stringify(result.data).slice(0, 200)}`);
    last = result.data;
  }
  return last;
}

/** 逐个 `/auto_step` 直到轮到 party（`/action` 有回合限制，退出谈判要先等到本人）。 */
async function advanceToTurn(sid, party = 'kp', cap = 40) {
  let state = await sessionState(sid, party);
  for (let step = 0; step < cap; step += 1) {
    if (state.status !== 'active') return state;
    if ((state.turn?.current || null) === party) return state;
    const result = await apiFetch(`/session/${sid}/auto_step`, {});
    if (!result.ok) throw new Error(`auto_step 失败：${result.status} ${JSON.stringify(result.data).slice(0, 200)}`);
    state = result.data;
  }
  throw new Error(`${cap} 手内没轮到 ${party}`);
}

/** 轮到自己时退出谈判：不必跑完五个条款就能拿到终局与复盘。 */
async function walkAway(sid, party = 'kp') {
  const state = await advanceToTurn(sid, party);
  const result = await apiFetch(`/session/${sid}/action`, {
    client_action_id: nextActionId('w15-exit'),
    base_version: state.version,
    action_type: 'walk_away',
    card_id: null,
    offer_patch: {},
    conditions: [],
    expected_effect: '退出谈判',
    public_message: '我方退出本轮谈判。'
  });
  if (!result.ok) throw new Error(`退出谈判失败：${result.status} ${JSON.stringify(result.data).slice(0, 200)}`);
  return result.data;
}

/** 密使卡片当前的样子（只读 DOM）。 */
async function envoyOf(cdp) {
  return evaluate(cdp, `(() => {
    const host = document.getElementById('sideTalkEnvoy');
    const cards = [...document.querySelectorAll('#sideTalkEnvoy .side-talk-envoy-card')];
    return {
      exists: Boolean(host),
      hidden: host ? host.hasAttribute('hidden') : true,
      display: host ? getComputedStyle(host).display : '',
      rect: host && !host.hasAttribute('hidden') ? host.getBoundingClientRect().toJSON() : null,
      cards: cards.map(card => ({
        slip: card.dataset.slip,
        status: card.dataset.status,
        text: card.textContent.replace(/\\s+/g, ' ').trim(),
        actions: [...card.querySelectorAll('[data-action]')].map(node => node.dataset.action),
        note: card.querySelector('.side-talk-envoy-note')?.textContent?.trim() || ''
      })),
      modalOpen: Boolean(document.getElementById('modalOverlay')?.classList.contains('open')),
      bodyModalOpen: document.body.classList.contains('modal-open'),
      paused: Boolean(window.__multiparty.app.driver.paused),
      dismissed: [...window.__multiparty.app.sideTalk.dismissed]
    };
  })()`);
}

/** 关系矩阵当前的样子（行 = 看方，列 = 被看方；数字只该出现在自己一行一列）。 */
async function matrixOf(cdp) {
  return evaluate(cdp, `(() => {
    const table = document.querySelector('#matrixBody .matrix-table');
    if (!table) return null;
    const rows = [...table.querySelectorAll('tbody tr')].map(tr => ({
      label: tr.querySelector('th')?.textContent?.trim() || '',
      cells: [...tr.querySelectorAll('td')].map(td => ({
        text: td.textContent.replace(/\\s+/g, ' ').trim(),
        value: td.querySelector('span')?.textContent?.trim() ?? null,
        delta: td.querySelector('.relationship-delta')?.textContent?.trim() ?? null,
        aria: td.getAttribute('aria-label') || ''
      }))
    }));
    return { head: [...table.querySelectorAll('thead th')].map(th => th.textContent.trim()), rows };
  })()`);
}

/** 复盘弹窗里「场下接触」一节的样子（只读 DOM）。 */
async function debriefOf(cdp) {
  return evaluate(cdp, `(() => {
    const section = document.getElementById('debriefSideTalk');
    const stats = {};
    if (section) {
      [...section.querySelectorAll('.side-talk-stat')].forEach(node => {
        stats[node.dataset.stat] = {
          value: node.querySelector('b')?.textContent?.trim() || '',
          label: node.querySelector('span')?.textContent?.trim() || '',
          note: node.querySelector('small')?.textContent?.trim() || ''
        };
      });
    }
    const readSlip = card => ({
      id: card.dataset.slip,
      status: card.dataset.status,
      different: card.dataset.different,
      pairResult: card.dataset.pairResult,
      text: card.textContent.replace(/\\s+/g, ' ').trim(),
      terms: [...card.querySelectorAll('.side-talk-db-terms dd')].map(node => node.textContent.trim()),
      sides: [...card.querySelectorAll('.side-talk-db-side')].map(node => ({
        who: node.querySelector('b')?.textContent?.trim() || '',
        result: node.querySelector('em')?.textContent?.trim() || ''
      })),
      settlements: [...card.querySelectorAll('.side-talk-db-settlements li')].map(node => ({
        pair: node.dataset.trustPair,
        result: node.dataset.result,
        trigger: node.dataset.trigger,
        text: node.textContent.replace(/\\s+/g, ' ').trim(),
        trust: node.querySelector('[data-action="locate-trust"]')?.textContent?.trim() || ''
      }))
    });
    const matrix = document.getElementById('debriefMatrix');
    return {
      exists: Boolean(section),
      headline: section?.querySelector('h3')?.textContent?.replace(/\\s+/g, ' ').trim() || '',
      stats,
      pairs: [...document.querySelectorAll('#debriefSideTalk .side-talk-debrief-pairs li')].map(node => ({
        pair: node.dataset.pair,
        text: node.textContent.replace(/\\s+/g, ' ').trim()
      })),
      pairsLabel: document.querySelector('#debriefSideTalk .side-talk-db-label span')?.textContent?.trim() || '',
      slips: [...document.querySelectorAll('#debriefSideTalk .side-talk-db-slip')].map(readSlip),
      matrixExists: Boolean(matrix),
      matrixHeadline: [...document.querySelectorAll('.modal-body h3')].map(node => node.textContent.trim()).find(text => text.includes('完整成对信任矩阵')) || '',
      matrixCells: matrix ? [...matrix.querySelectorAll('td[data-rel-from]')].map(node => ({
        from: node.dataset.relFrom,
        to: node.dataset.relTo,
        value: node.dataset.relValue,
        text: node.textContent.trim()
      })) : [],
      flash: [...document.querySelectorAll('#debriefMatrix .is-trust-flash')].map(node => node.dataset.relFrom + '>' + node.dataset.relTo),
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth
    };
  })()`);
}

async function main() {
  const session = await createSession('kp');
  const sid = session.session_id;
  assert(session.actors.length === 6, '建局返回六席', session.actors.join(','));

  profile = await mkdtemp(join(tmpdir(), 'dsh-phase11-chrome-'));
  const cdp = await connect();
  await openPage(cdp, sid, 'kp');
  await pauseDriver(cdp);
  const startState = await stateOf(cdp);
  if (startState.clause?.clause_phase !== 'negotiating') {
    throw new Error(`第一条款已经冻结（${startState.clause?.clause_phase}）：请用 NEG_OFFLINE=1 NEG_EVENT_PROB=0 起服务再跑本文件。`);
  }

  // ---- 1. 关系图骨架：空图不显示层，入口在行动区 --------------------------
  const skeleton = await evaluate(cdp, `(() => {
    const svg = document.getElementById('sideTalkGraph');
    const entry = document.getElementById('sideTalkEntry');
    const hint = document.getElementById('sideTalkHint');
    const stage = document.getElementById('tableStage');
    return {
      exists: Boolean(svg),
      insideStage: Boolean(stage && stage.contains(svg)),
      hidden: svg ? svg.hasAttribute('hidden') : true,
      display: svg ? getComputedStyle(svg).display : '',
      role: svg?.getAttribute('role'),
      label: svg?.getAttribute('aria-label'),
      entryHidden: entry?.hidden,
      entryText: entry?.textContent?.trim(),
      hintHidden: hint?.hidden,
      hintText: hint?.textContent?.replace(/\\s+/g, ' ').trim(),
      targetTabs: document.querySelectorAll('#targetBar [data-action="open-side-talk"]').length
    };
  })()`);
  assert(skeleton.exists && skeleton.insideStage, '谈判桌里有独立的关系图层', String(skeleton.exists));
  assert(skeleton.role === 'img' && skeleton.label.includes('当前轮没有场下接触'),
    '没有接触时不画线，aria-label 说明当前轮为空', skeleton.label);
  assert(skeleton.hidden === true, '空图时图层隐藏');
  assert(skeleton.entryHidden === false && skeleton.entryText === '场下接触', '行动区露出「场下接触」入口', skeleton.entryText);
  assert(skeleton.hintHidden === false && skeleton.hintText.includes('不占行动点'),
    '入口旁说明「不占行动点 / 不进公开日志」', skeleton.hintText);
  assert(skeleton.targetTabs === 0, '底部定向选择器不兼作场下接触入口（D27）');

  // ---- 2. 发起三步：对象 → 币种 → 条款，含免责声明 ------------------------
  await openSideTalkPanel(cdp);
  const step1 = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    const targets = [...body.querySelectorAll('.side-talk-target')];
    return {
      current: body.querySelector('.side-talk-step.is-current')?.textContent?.trim(),
      targetTexts: targets.map(node => node.textContent.replace(/\\s+/g, ' ').trim()),
      difficulties: targets.map(node => node.querySelector('.side-talk-difficulty')?.textContent?.trim()),
      bodyText: body.textContent.replace(/\\s+/g, ' ').trim(),
      nextDisabled: document.querySelector('[data-action="side-talk-next"]')?.disabled
    };
  })()`);
  assert(step1.targetTexts.length === 5, '第一步列出另外五个席位', String(step1.targetTexts.length));
  assert(step1.current === '1选对象' || step1.current === '1 选对象', '步骤条停在第 1 步', step1.current);
  assert(step1.nextDisabled === true, '还没选对象时「下一步」不可点');
  assert(step1.targetTexts.every(text => text.includes('对我方')), '每个对象都显示「目标对我方」的信任', step1.targetTexts[0]);
  assert(step1.difficulties.every(text => ['倾向拒绝', '可能还价', '容易接受', '未知'].includes(text)),
    '难度只给「容易接受 / 可能还价 / 倾向拒绝」三种定性', JSON.stringify(step1.difficulties));
  // 不显示接受概率：整段里「概率」只出现在「不显示接受概率」这一句里，且没有百分数。
  assert((step1.bodyText.match(/概率/g) || []).length === 1 && !/\d\s*%/.test(step1.bodyText),
    '对象难度不给概率数字', step1.bodyText.slice(0, 60));

  // 朝方是「朝鲜」：它的难度必须来自「朝方对我方」那一列（incoming），不是自己那一行。
  const trustColumns = await evaluate(cdp, `(() => {
    const state = window.__multiparty.app.state;
    return { incoming: state.relationships_incoming || {}, outgoing: state.relationships || {} };
  })()`);
  const cnDifficulty = step1.difficulties[[...step1.targetTexts.map((text, index) => ({ text, index }))].find(row => row.text.includes('朝鲜'))?.index ?? 0];
  const expectedCnLevel = trustColumns.incoming.cn < 35 ? '倾向拒绝'
    : trustColumns.incoming.cn < 65 ? '可能还价' : '容易接受';
  assert(cnDifficulty === expectedCnLevel,
    '朝方的难度读的是「朝方对我方」那一列（incoming），不是自己那一行',
    `${trustColumns.incoming.cn} → ${cnDifficulty}`);

  await click(cdp, '.side-talk-target[data-target="cn"]');
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-next"]')?.click()`);
  const step2 = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    const groups = [...body.querySelectorAll('.side-talk-kind-group')];
    return {
      current: body.querySelector('.side-talk-step.is-current')?.textContent?.trim(),
      sides: groups.map(node => node.dataset.side),
      selected: groups.map(node => node.querySelector('.side-talk-kind.is-selected')?.dataset.kind),
      settles: groups.map(node => node.querySelector('.side-talk-settle')?.textContent?.replace(/\\s+/g, ' ').trim()),
      inputs: body.querySelectorAll('input, textarea').length,
      anchor: body.querySelector('.side-talk-anchor')?.textContent?.replace(/\\s+/g, ' ').trim()
    };
  })()`);
  assert(step2.current === '2选币种' || step2.current === '2 选币种', '选完对象进第 2 步', step2.current);
  assert(step2.sides.join(',') === 'mine,theirs', '我方 / 对方各选一个币种', step2.sides.join(','));
  assert(step2.selected.join(',') === 'vote,propose', '默认「我方票 / 对方提案」', step2.selected.join(','));
  assert(step2.settles.every(text => text.includes('结算事件')), '币种选定即显示结算事件', step2.settles[0]);
  assert(step2.inputs === 0, '结算事件是自动显示的，不提供手填期限的输入框', String(step2.inputs));
  assert(step2.anchor.includes('结算锚点') && step2.anchor.includes('不需要手填期限'), '锚点自动算出', step2.anchor);

  // 换成「不作为」应换成另一句结算事件——三档文案不是一个模板。
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-kind"][data-side="theirs"][data-kind="inaction"]')?.click()`);
  const inactionSettle = await evaluate(cdp, `document.querySelector('.side-talk-kind-group[data-side="theirs"] .side-talk-settle')?.textContent || ''`);
  assert(inactionSettle.includes('不提交') || inactionSettle.includes('没有提交该选项'),
    '「不作为」的结算事件与票类不同', inactionSettle.slice(0, 48));
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-kind"][data-side="theirs"][data-kind="propose"]')?.click()`);
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-next"]')?.click()`);

  const step3 = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    const disclaimer = document.getElementById('sideTalkDisclaimer');
    return {
      current: body.querySelector('.side-talk-step.is-current')?.textContent?.trim(),
      terms: [...body.querySelectorAll('.side-talk-term')].map(node => node.dataset.side),
      clauseSelects: body.querySelectorAll('[data-side-talk-clause]').length,
      disclaimer: disclaimer?.textContent?.trim(),
      disclaimerInFoot: Boolean(document.querySelector('#modalFoot #sideTalkDisclaimer')),
      targetLine: body.querySelector('.side-talk-target-line')?.textContent?.replace(/\\s+/g, ' ').trim(),
      anchor: body.querySelector('.side-talk-anchor')?.textContent?.replace(/\\s+/g, ' ').trim(),
      submit: document.querySelector('[data-action="side-talk-submit"]')?.textContent?.trim()
    };
  })()`);
  assert(step3.current === '3填目标条款' || step3.current === '3 填目标条款', '进第 3 步填目标条款', step3.current);
  assert(step3.terms.join(',') === 'mine,theirs' && step3.clauseSelects === 2, '两侧各一套条款 / 选项', JSON.stringify(step3.terms));
  assert(step3.disclaimer === DISCLAIMER, '确认前逐字展示免责声明', step3.disclaimer);
  assert(step3.disclaimerInFoot === true, '免责声明贴在确认按钮上方（正文滚动也不丢）');
  assert(step3.targetLine?.includes('发起对象') && step3.targetLine.includes('中国'), '第 3 步仍标明发起对象', step3.targetLine);
  assert(step3.submit === '确认发起', '第 3 步的落点是「确认发起」', step3.submit);

  // 先选条款再填选项：我方（票）I1=O2，对方（提案）I4=O2。
  const clauseIds = await evaluate(cdp, `(() => {
    const options = [...document.querySelectorAll('[data-side-talk-clause="mine"] option')].map(o => o.value);
    return options.filter(Boolean);
  })()`);
  assert(clauseIds.includes('I1') && clauseIds.includes('I4'), '条款下拉用服务端的 clause_id（I1 / I4）', clauseIds.join(','));
  await setControl(cdp, '[data-side-talk-clause="mine"]', 'I1');
  await setControl(cdp, '[data-side-talk-option="mine"]', 'O2');
  await setControl(cdp, '[data-side-talk-clause="theirs"]', 'I4');
  await setControl(cdp, '[data-side-talk-option="theirs"]', 'O2');
  const filled = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    return {
      summary: body.querySelector('.side-talk-summary')?.textContent?.replace(/\\s+/g, ' ').trim(),
      previews: [...body.querySelectorAll('.side-talk-term-preview')].map(n => n.textContent.trim()),
      disabled: document.querySelector('[data-action="side-talk-submit"]')?.disabled
    };
  })()`);
  assert(filled.disabled !== true, '条件填完后可以提交');
  assert(filled.previews[0].includes('弃核范围与时限') && filled.previews[0].includes('O2'),
    '我方义务预览读条款名与选项标签', filled.previews[0]);
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-submit"]')?.click()`);
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return (state.side_talks || []).length === 1;
  }, 20000, '发起后账本里没有出现交易单');
  const proposed = await stateOf(cdp);
  const slipOne = proposed.side_talks[0];
  assert(slipOne.status === 'pending' && slipOne.proposer === 'kp' && slipOne.counterparty === 'cn',
    '发起后是一张待对方回应的单', `${slipOne.id} ${slipOne.status}`);
  assert(slipOne.terms.proposer_owes.kind === 'vote' && slipOne.terms.proposer_owes.stance === 'yes',
    '票类义务自动带「只投赞成」', JSON.stringify(slipOne.terms.proposer_owes));
  assert(slipOne.terms.counterparty_owes.clause === 'I4', '对方义务落在 I4', JSON.stringify(slipOne.terms.counterparty_owes));

  // ---- 3. 图亮了：一条线、第一档、双向箭头、没有条款文本 ------------------
  const graphLive = await graphOf(cdp);
  assert(graphLive.hidden === false && graphLive.links.length === 1, '关系图亮出 1 条线', String(graphLive.links.length));
  assert(graphLive.display !== 'none' && graphLive.box?.width > 0 && graphLive.box?.height > 0,
    '关系图层真的被渲染出来（不是 display:none）',
    JSON.stringify({ display: graphLive.display, box: graphLive.box && { w: graphLive.box.width, h: graphLive.box.height } }));
  assert(graphLive.links[0].pair === 'cn-kp' && graphLive.links[0].state === 'negotiating',
    '线的两端按 actors 下标排序，状态是「磋商中」', `${graphLive.links[0].pair} ${graphLive.links[0].state}`);
  assert(graphLive.links[0].arrows === 2, '一条线两端各一个箭头（双向）', String(graphLive.links[0].arrows));
  assert(graphLive.links[0].aria.includes('正在进行场下接触') && graphLive.links[0].aria.includes('朝鲜'),
    'aria-label 只写「谁和谁在接触」', graphLive.links[0].aria);
  assert(/^0 0 \d+ \d+$/.test(graphLive.viewBox), 'viewBox 按谈判桌实际尺寸设置', graphLive.viewBox);
  assert(graphLive.links[0].x1 !== graphLive.links[0].x2 && graphLive.links[0].y1 !== graphLive.links[0].y2,
    '线真的画在两个席位之间', JSON.stringify({ x1: graphLive.links[0].x1, y1: graphLive.links[0].y1, x2: graphLive.links[0].x2, y2: graphLive.links[0].y2 }));
  const contentWords = ['弃核', '安全保障', '核查', 'O2', 'O4', slipOne.id];
  assert(contentWords.every(word => !graphLive.html.includes(word) && !graphLive.text.includes(word)),
    '图上没有任何条款 / 选项 / 单号', contentWords.join(' / '));

  // ---- 4. 对方还价 → 界面「待你回应」-----------------------------------
  await talkViaApi(sid, 'cn', {
    action: 'counter',
    slip_id: slipOne.id,
    terms: uiTerms(
      { kind: 'vote', clause: 'I1', option: 'O3' },
      { kind: 'propose', clause: 'I4', option: 'O1' }
    )
  });
  await pullState(cdp);
  const entryWaiting = await evaluate(cdp, `(() => ({
    text: document.getElementById('sideTalkEntry').textContent.trim(),
    waiting: document.querySelectorAll('.side-talk-waiting .side-talk-slip').length
  }))()`);
  assert(entryWaiting.text === '场下接触 · 待回应 1', '入口提示「待回应 1」', entryWaiting.text);

  await openSideTalkPanel(cdp);
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.side-talk-waiting .side-talk-slip').length === 1`), 15000, '待回应卡片没有出现');
  const waiting = await evaluate(cdp, `(() => {
    const card = document.querySelector('.side-talk-waiting .side-talk-slip');
    return {
      slip: card.dataset.slip,
      text: card.textContent.replace(/\\s+/g, ' ').trim(),
      actions: [...card.querySelectorAll('.side-talk-slip-actions [data-action]')].map(node => node.dataset.action),
      disclaimerHidden: document.getElementById('sideTalkDisclaimer') === null
    };
  })()`);
  assert(waiting.slip === slipOne.id, '待回应卡片就是刚才那张单', waiting.slip);
  assert(waiting.actions.join(',') === 'side-talk-accept,side-talk-counter,side-talk-reject',
    '待回应给了接受 / 还价 / 拒绝三个动作', waiting.actions.join(','));
  assert(waiting.text.includes('还价') || waiting.text.includes('第 2'), '卡片写清手数 / 状态', waiting.text.slice(0, 80));
  assert(waiting.text.includes('不理 = 默认拒绝'), '卡片说明「不理 = 默认拒绝」的后果', waiting.text.slice(-40));
  assert(waiting.disclaimerHidden === true, '免责声明只在确认前那一步出现，不铺在第 1 步');

  // 接受 → 已接受；图上转常亮（第二档）。
  await click(cdp, `[data-action="side-talk-accept"][data-slip="${slipOne.id}"]`);
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return (state.side_talks || []).some(slip => slip.id === slipOne.id && slip.status === 'accepted');
  }, 20000, '接受后交易单没有变成 accepted');
  const acceptedState = await stateOf(cdp);
  const acceptedSlip = acceptedState.side_talks.find(slip => slip.id === slipOne.id);
  assert(acceptedSlip.obligation_results.proposer === 'pending' && acceptedSlip.settlements.length === 0,
    '接受不等于结算：义务仍待目标事件', JSON.stringify(acceptedSlip.obligation_results));
  const graphClosed = await graphOf(cdp);
  assert(graphClosed.links.length === 1 && graphClosed.links[0].state === 'closed',
    '接受后这条线转「已结束」', JSON.stringify(graphClosed.links));
  assert(graphClosed.links[0].aria.includes('本轮的场下接触已结束'), '第二档的 aria-label 也换成已结束', graphClosed.links[0].aria);

  // ---- 5. 两档同屏：另一对席位正在谈（us → jp）--------------------------
  await talkViaApi(sid, 'us', {
    action: 'propose',
    target: 'jp',
    terms: uiTerms(
      { kind: 'propose', clause: 'I5', option: 'O3' },
      { kind: 'inaction', clause: 'I2', option: 'O2' }
    )
  });
  await pullState(cdp);
  const twoGears = await graphOf(cdp);
  assert(twoGears.links.length === 2, '两对席位同屏两条线', String(twoGears.links.length));
  assert(twoGears.display !== 'none', '两条线时图层仍然可见', twoGears.display);
  assert(twoGears.links.map(link => link.pair).join(',') === 'cn-kp,us-jp',
    '线序按 actors 下标稳定排序', twoGears.links.map(link => link.pair).join(','));
  const live = twoGears.links.find(link => link.state === 'negotiating');
  const done = twoGears.links.find(link => link.state === 'closed');
  assert(Boolean(live) && Boolean(done), '两档同时存在（磋商中 + 已结束）', JSON.stringify(twoGears.links.map(link => link.state)));
  assert(live.pair === 'us-jp' && done.pair === 'cn-kp', '哪条线是哪档与账本一致', `${live.pair} / ${done.pair}`);
  assert(live.animation === 'side-talk-breath', '磋商中的线在呼吸（CSS 动画）', live.animation);
  assert(done.animation === 'none', '已结束的线常亮、不呼吸', done.animation);
  assert(live.width > done.width, '两档静态可分辨（线宽）', `${live.width} / ${done.width}`);
  assert(live.dash !== 'none' && done.dash === 'none', '磋商中虚线、已结束实线', `${live.dash} / ${done.dash}`);
  assert(!twoGears.html.includes('弃核') && !twoGears.html.includes('O3'), '新增一条线也没带出条款内容');
  assert(twoGears.label.includes('2 条场下接触'), '图层 aria-label 报告条数', twoGears.label);

  // ---- 6. 减动效：不呼吸，改静态描边 -----------------------------------
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const reduced = await graphOf(cdp);
  const reducedLive = reduced.links.find(link => link.state === 'negotiating');
  const reducedDone = reduced.links.find(link => link.state === 'closed');
  assert(reducedLive.animation === 'none', 'prefers-reduced-motion 下不呼吸', reducedLive.animation);
  assert(reducedLive.width > reducedDone.width, '减动效后用线宽区分两档', `${reducedLive.width} / ${reducedDone.width}`);
  assert(reducedLive.dash !== 'none' && reducedDone.dash === 'none',
    '减动效后「磋商中=虚线 / 已结束=实线」的编码不变', `${reducedLive.dash} / ${reducedDone.dash}`);
  await cdp.send('Emulation.setEmulatedMedia', { features: [] });

  // ---- 7. 还价：把原单条件装回第三步，只能改条款 / 选项 -------------------
  // 换 I2 / I5 发起：同一对席位对同一目标条款只能有 1 条未结交易（W8 额度三），
  // 而「已接受」仍算未结——所以第二张单必须换条款，不能拿 I1 / I4 再开。
  const secondSlip = await talkViaApi(sid, 'cn', {
    action: 'propose',
    target: 'kp',
    terms: uiTerms(
      { kind: 'propose', clause: 'I2', option: 'O2' },
      { kind: 'vote', clause: 'I5', option: 'O3' }
    )
  });
  const incoming = (secondSlip.side_talks || []).find(slip => slip.proposer === 'cn' && slip.status === 'pending');
  assert(Boolean(incoming), '朝方发起了一张等我回应的单', JSON.stringify((secondSlip.side_talks || []).map(slip => [slip.id, slip.proposer, slip.status])));
  await pullState(cdp);
  await click(cdp, '[data-action="close-modal"]');
  await openSideTalkPanel(cdp);
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.side-talk-waiting .side-talk-slip').length === 1`), 15000, '第二张待回应卡片没有出现');
  await click(cdp, `[data-action="side-talk-counter"][data-slip="${incoming.id}"]`);
  const counterView = await evaluate(cdp, `(() => {
    const body = document.getElementById('modalBody');
    return {
      step: body.querySelector('.side-talk-step.is-current')?.textContent?.trim(),
      locked: body.querySelector('.side-talk-locked')?.textContent?.replace(/\\s+/g, ' ').trim(),
      kinds: [...body.querySelectorAll('.side-talk-term h4 span')].map(node => node.textContent.trim()),
      disclaimer: document.getElementById('sideTalkDisclaimer')?.textContent?.trim(),
      submit: document.querySelector('[data-action="side-talk-submit"]')?.textContent?.trim()
    };
  })()`);
  assert(counterView.step?.includes('3'), '还价直接进第三步', counterView.step);
  assert(counterView.locked?.includes('不能换') && counterView.locked?.includes('只能改'),
    '还价页说明「不能换币种」', counterView.locked);
  assert(counterView.kinds.join(',') === '票,提案', '币种沿用原单（不按我方视角重排）', counterView.kinds.join(','));
  assert(counterView.disclaimer === DISCLAIMER, '还价同样要展示免责声明');
  assert(counterView.submit === '确认还价', '落点是「确认还价」', counterView.submit);
  await setControl(cdp, '[data-side-talk-option="theirs"]', 'O1');
  await evaluate(cdp, `document.querySelector('[data-action="side-talk-submit"]')?.click()`);
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return (state.side_talks || []).some(slip => slip.id === incoming.id && slip.status === 'countered');
  }, 20000, '还价后交易单没有变成 countered');
  const countered = (await stateOf(cdp)).side_talks.find(slip => slip.id === incoming.id);
  assert(countered.hands === 2 && countered.turn === 'proposer', '还价算一手、轮到原发起方回应',
    `${countered.hands} / ${countered.turn}`);
  assert(countered.terms.proposer_owes.option === 'O1', '还价条件按原单朝向写入',
    JSON.stringify(countered.terms.proposer_owes));

  // ---- 8. 隔离：换一个席位看同一张图 -----------------------------------
  const kpGraph = await graphOf(cdp);
  await openPage(cdp, sid, 'us');
  await pauseDriver(cdp);
  const usView = await stateOf(cdp);
  const usGraph = await graphOf(cdp);
  assert(usGraph.links.length === kpGraph.links.length,
    '其他席位看到的关系图完全相同（条数）', `${usGraph.links.length} / ${kpGraph.links.length}`);
  assert(usGraph.links.map(link => `${link.pair}:${link.state}`).join(',')
    === kpGraph.links.map(link => `${link.pair}:${link.state}`).join(','),
    '其他席位看到的线与状态逐个相同');
  assert(usGraph.links.map(link => `${link.pair}:${link.state}`).join(',')
    === (usView.side_talk_links || []).map(link => `${link.a}-${link.b}:${link.state}`).join(','),
    '图与公开投影逐条一致');
  const usOnly = (usView.side_talks || []).map(slip => slip.participants.slice().sort().join('-'));
  assert(usOnly.every(pair => pair === 'jp-us'), '美方只拿到自己参与的那张单', usOnly.join(','));
  assert(!JSON.stringify(usView).includes(slipOne.id), '美方看不到朝方与中方的单号', slipOne.id);

  // ---- 9. 视口：两种尺寸都不横向滚动 -----------------------------------
  const widths = [];
  for (const [width, height] of [[1440, 900], [1920, 1080]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(300);
    await evaluate(cdp, 'window.dispatchEvent(new Event("resize"))');
    await sleep(300);
    const metrics = await evaluate(cdp, `(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      viewBox: document.getElementById('sideTalkGraph').getAttribute('viewBox'),
      lines: document.querySelectorAll('#sideTalkGraph g.side-talk-link').length
    }))()`);
    widths.push({ width, ...metrics });
    assert(metrics.scroll <= metrics.client + 1, `${width}×${height} 无横向滚动`, `${metrics.scroll} / ${metrics.client}`);
    assert(metrics.lines === 2 && /^0 0 \d+ \d+$/.test(metrics.viewBox || ''), `${width}×${height} 关系图跟着重算`, metrics.viewBox);
  }

  // ---- 10. 密使卡片：AI 发起、非模态、不理 = 默认拒绝 --------------------
  // 单独开一局：密使卡片的「信任一分未动」要在没有别的已接受交易的局里验，
  // 否则推动条款时别的单会按约结算、把信任正常地改掉（那不是超时干的）。
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const cardSession = await createSession('kp');
  const cid = cardSession.session_id;
  await openPage(cdp, cid, 'kp');
  await pauseDriver(cdp);
  const envoyStart = await stateOf(cdp);
  assert(envoyStart.clause?.clause_phase === 'negotiating',
    '密使卡片在条款谈判期才出现（当前已冻结就换新局）', envoyStart.clause?.clause_phase);

  // 韩方（AI 席位）发起、等我回应：目标就是当前条款 I1，这样开票时会自动作废。
  const envoyState = await talkViaApi(cid, 'kr', {
    action: 'propose',
    target: 'kp',
    terms: uiTerms(
      { kind: 'vote', clause: 'I1', option: 'O2' },
      { kind: 'inaction', clause: 'I4', option: 'O2' }
    )
  });
  const envoySlip = (envoyState.side_talks || []).find(slip => slip.proposer === 'kr' && slip.status === 'pending');
  assert(Boolean(envoySlip), 'AI 席位发起了一张等玩家回应的单',
    JSON.stringify((envoyState.side_talks || []).map(slip => [slip.id, slip.proposer, slip.status])));
  assert(envoySlip.initiated_by === 'ai', '这张单的发起方是 AI（密使卡片只认这个状态位）', envoySlip.initiated_by);

  await pullState(cdp);
  const envoy = await envoyOf(cdp);
  assert(envoy.exists && envoy.hidden === false, '密使卡片容器露出来');
  assert(envoy.cards.length === 1, '回合边界弹出 1 张密使卡片', String(envoy.cards.length));
  assert(envoy.cards[0].slip === envoySlip.id && envoy.cards[0].status === 'pending',
    '卡片就是那张等玩家回应的单', `${envoy.cards[0].slip} / ${envoy.cards[0].status}`);
  assert(envoy.cards[0].actions.join(',')
    === 'side-talk-accept,side-talk-counter,side-talk-reject,side-talk-ignore',
    '密使卡片给了接受 / 还价 / 拒绝 / 不理四个动作', envoy.cards[0].actions.join(','));
  assert(envoy.cards[0].text.includes('密使卡片') && envoy.cards[0].text.includes('韩国'),
    '卡片写清「谁发起」', envoy.cards[0].text.slice(0, 60));
  assert(envoy.cards[0].note.includes('不理 = 默认拒绝') && envoy.cards[0].note.includes('不阻塞回合推进'),
    '卡片说明「不理 = 默认拒绝」且不阻塞回合推进', envoy.cards[0].note);
  assert(envoy.modalOpen === false && envoy.bodyModalOpen === false,
    '密使卡片是非模态页内卡片，不是弹窗', JSON.stringify({ modal: envoy.modalOpen, body: envoy.bodyModalOpen }));
  assert(envoy.rect && envoy.rect.width > 0 && envoy.rect.height > 0,
    '卡片真的渲染出来', JSON.stringify(envoy.rect && { w: envoy.rect.width, h: envoy.rect.height }));

  // 非模态的证明：放开 AI 推进，AI 一路推到本人回合，卡片全程都在、页面不弹窗。
  await evaluate(cdp, `(() => {
    window.__multiparty.app.driver.paused = false;
    window.__multiparty.schedulePump(120);
    return true;
  })()`);
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.turn?.current === 'kp';
  }, 20000, 'AI 推进没有走到本人回合');
  const envoyWhileDriving = await envoyOf(cdp);
  assert(envoyWhileDriving.cards.length === 1, 'AI 推进期间密使卡片仍显示（没有卡住回合）',
    String(envoyWhileDriving.cards.length));
  assert(envoyWhileDriving.paused === false && envoyWhileDriving.modalOpen === false,
    '卡片没有停 AI、也没有弹窗', JSON.stringify({ paused: envoyWhileDriving.paused, modal: envoyWhileDriving.modalOpen }));
  await pauseDriver(cdp);

  // 「不理」：只在本页收起卡片，不发请求、不扣信任。
  const trustBeforeIgnore = await sessionState(cid, 'kp');
  await click(cdp, `[data-action="side-talk-ignore"][data-slip="${envoySlip.id}"]`);
  const afterIgnore = await envoyOf(cdp);
  assert(afterIgnore.cards.length === 0 && afterIgnore.hidden === true, '「不理」后卡片收起');
  assert(afterIgnore.dismissed.includes(envoySlip.id), '收起记在本页的忽略集合里（不是发给服务端的动作）',
    JSON.stringify(afterIgnore.dismissed));
  const ignoredState = await sessionState(cid, 'kp');
  const ignoredSlip = (ignoredState.side_talks || []).find(slip => slip.id === envoySlip.id);
  assert(ignoredSlip && ignoredSlip.status === 'pending',
    '「不理」不发请求：服务端仍是待回应（作废要等目标条款开票）',
    JSON.stringify(ignoredSlip && { status: ignoredSlip.status, reason: ignoredSlip.reject_reason }));
  assert(JSON.stringify(ignoredState.relationships) === JSON.stringify(trustBeforeIgnore.relationships)
    && JSON.stringify(ignoredState.relationships_incoming) === JSON.stringify(trustBeforeIgnore.relationships_incoming),
    '「不理」不动成对信任');

  // 把 I1 推到开票：服务端在 ballot_open 记 rejected(timeout)，不扣信任。
  const frozenByCard = await driveClauseToFreeze(cid, 'kp', { offer: false });
  assert(frozenByCard.clause.clause_phase === 'voting', '目标条款已开票');
  await pullState(cdp);
  const afterBallotState = await stateOf(cdp);
  const timedOut = (afterBallotState.side_talks || []).find(slip => slip.id === envoySlip.id);
  assert(timedOut && timedOut.status === 'rejected' && timedOut.reject_reason === 'timeout',
    '开票后未回应 → rejected(timeout)', JSON.stringify(timedOut && { status: timedOut.status, reason: timedOut.reject_reason }));
  assert((timedOut.settlements || []).length === 0, '超时不写结算流水');
  const trustAfterBallot = await sessionState(cid, 'kp');
  assert(JSON.stringify(trustAfterBallot.relationships) === JSON.stringify(trustBeforeIgnore.relationships)
    && JSON.stringify(trustAfterBallot.relationships_incoming) === JSON.stringify(trustBeforeIgnore.relationships_incoming),
    '超时作废不扣信任（信任一分未动）');
  const envoyAfterTimeout = await envoyOf(cdp);
  assert(envoyAfterTimeout.cards.length === 0 && envoyAfterTimeout.hidden === true,
    '已作废的单不再出现在密使卡片里');

  // ---- 11. 关系矩阵：自己一行一列精确，其他格只有等级 ---------------------
  const matrixState = await stateOf(cdp);
  const matrix = await matrixOf(cdp);
  assert(Boolean(matrix), '谈判桌上有 N×N 关系矩阵');
  const matrixIds = matrixState.seats.map(seat => seat.party_id);
  const levelLabels = { cold: '冷淡', neutral: '中性', warm: '热络' };
  let relatedCells = 0;
  let levelCells = 0;
  matrix.rows.forEach((row, rowIndex) => {
    row.cells.forEach((cell, colIndex) => {
      const rowId = matrixIds[rowIndex];
      const colId = matrixIds[colIndex];
      if (rowIndex === colIndex) {
        assert(cell.text === '—', `矩阵对角是「—」（${rowId}）`, cell.text);
        return;
      }
      if (rowId === 'kp' || colId === 'kp') {
        const expected = rowId === 'kp'
          ? matrixState.relationships[colId]
          : matrixState.relationships_incoming[rowId];
        assert(cell.value === String(expected), `自己一行一列给精确值（${rowId}→${colId}）`,
          `${cell.value} / ${expected}`);
        relatedCells += 1;
        return;
      }
      const level = matrixState.relationship_levels[rowId][colId];
      assert(cell.text === levelLabels[level], `其他格只有等级（${rowId}→${colId}）`,
        `${cell.text} / ${level}`);
      assert(!/\d/.test(cell.text) && cell.value === null, `其他格没有精确值（${rowId}→${colId}）`, cell.text);
      levelCells += 1;
    });
  });
  assert(relatedCells === 10 && levelCells === 20, '六席 30 个非对角格：10 格精确、20 格等级',
    `${relatedCells} / ${levelCells}`);
  assert(matrix.head.join(',') === '看方 / 被看方,中国,美国,朝鲜,韩国,日本,俄罗斯',
    '矩阵表头按席位顺序', matrix.head.join(','));

  // ---- 12. 复盘块：全量账本 + 双方不同结果 + 三统计 + 完整矩阵 -----------
  const report = await createSession('kp');
  const rid = report.session_id;
  // 交易 A：朝方发起，双方都欠「I1=O2 投赞成」；我方接受 → 开票时一方兑现一方违约。
  const dealA = await talkViaApi(rid, 'cn', {
    action: 'propose',
    target: 'kp',
    terms: uiTerms(
      { kind: 'vote', clause: 'I1', option: 'O2' },
      { kind: 'vote', clause: 'I1', option: 'O2' }
    )
  });
  const slipA = (dealA.side_talks || [])[0];
  const acceptedA = await apiFetch(`/session/${rid}/side_talk?viewer=kp`, {
    action: 'accept', slip_id: slipA.id
  });
  assert(acceptedA.ok && acceptedA.data.side_talks[0].status === 'accepted', '复盘局：交易 A 已接受',
    JSON.stringify(acceptedA.data.error || acceptedA.status));
  // 交易 B：美方发起、日方拒绝 → 复盘里必须能看到被拒绝的单。
  const dealB = await talkViaApi(rid, 'us', {
    action: 'propose',
    target: 'jp',
    terms: uiTerms(
      { kind: 'propose', clause: 'I3', option: '40' },
      { kind: 'inaction', clause: 'I2', option: 'O2' }
    )
  });
  const slipB = (dealB.side_talks || []).find(slip => slip.proposer === 'us' && slip.status === 'pending');
  const rejectedB = await apiFetch(`/session/${rid}/side_talk?viewer=jp`, {
    action: 'reject', slip_id: slipB.id
  });
  assert(rejectedB.ok, '复盘局：交易 B 被拒绝', JSON.stringify(rejectedB.data.error || rejectedB.status));
  // 把 I1 推到冻结：我方每轮报 I1=O2，表决稿就会含约定选项。
  const frozenReport = await driveClauseToFreeze(rid, 'kp', { offer: true });
  assert(frozenReport.clause?.clause_phase === 'voting', '复盘局：I1 已冻结');
  assert(frozenReport.clause.states[0].draft_value === 'O2', '复盘局：表决稿含约定选项 O2',
    String(frozenReport.clause.states[0].draft_value));
  // 我方投赞成（兑现）、朝方投反对（违约），其余赞成：同一张单双方结果不同。
  const settledReport = await settleBallot(rid, { no: ['cn'] });
  const slipAAfter = (settledReport.side_talks || []).find(slip => slip.id === slipA.id);
  assert(slipAAfter.obligation_results.proposer === 'broken' && slipAAfter.obligation_results.counterparty === 'honored',
    '复盘局：同一张单朝方违约、我方兑现',
    JSON.stringify(slipAAfter.obligation_results));
  // 轮到自己时退出谈判：不必跑完五条，也能拿到终局与复盘。
  const endedReport = await walkAway(rid, 'kp');
  assert(endedReport.status === 'ended' && Boolean(endedReport.ending_id), '复盘局已终局',
    `${endedReport.status} / ${endedReport.ending_id}`);

  await openPage(cdp, rid, 'kp');
  await waitFor(async () => evaluate(cdp, `window.__multiparty?.app.state?.status === 'ended'`), 20000, '页面没有读到终局');
  await evaluate(cdp, 'window.__multiparty.openDebrief()');
  await waitFor(async () => evaluate(cdp, `Boolean(document.getElementById('debriefSideTalk'))`), 25000, '复盘里没有「场下接触」一节');
  const debriefView = await debriefOf(cdp);
  const debriefPayload = await evaluate(cdp, `window.__multiparty.app.debrief`);
  const ledger = debriefPayload?.debrief?.side_talk_ledger || [];

  assert(debriefView.exists, '复盘里有「场下接触」一节');
  assert(debriefView.headline.includes('场下接触') && debriefView.headline.includes('全量账本'),
    '复盘块标题写明是全量账本', debriefView.headline);
  // 三统计（发起数 / 转化率 / 违约数）与账本一致。
  assert(debriefView.stats.initiated?.value === '2 次' && debriefView.stats.initiated.label === '发起数',
    '统计一：发起数（含被拒）', JSON.stringify(debriefView.stats.initiated));
  assert(debriefView.stats.conversion?.value === '50%' && debriefView.stats.conversion.label === '转化率',
    '统计二：转化率 50%（谈成 1 / 发起 2）', JSON.stringify(debriefView.stats.conversion));
  assert(debriefView.stats.broken?.value === '1 项' && debriefView.stats.broken.label === '违约数',
    '统计三：违约义务数', JSON.stringify(debriefView.stats.broken));
  // 场下关系图全貌：整局两对席位，不按当前轮裁剪。
  assert(debriefView.pairs.length === 2, '关系图全貌列出两对席位', String(debriefView.pairs.length));
  const pairText = debriefView.pairs.map(row => row.text).join(' | ');
  assert(pairText.includes('朝鲜') && pairText.includes('中国') && pairText.includes('1 笔'),
    '全貌按对给出笔数', pairText);
  assert(debriefView.pairsLabel.includes('2 对席位'), '全貌 aria 报告对数', debriefView.pairsLabel);
  // 逐笔：被接受那张分开写双方结果，被拒那张也在账本里。
  assert(debriefView.slips.length === 2, '复盘账本含被接受与被拒绝两张单', String(debriefView.slips.length));
  const settledSlip = debriefView.slips.find(slip => slip.status === 'settled');
  const rejectedSlip = debriefView.slips.find(slip => slip.status === 'rejected');
  assert(Boolean(settledSlip) && Boolean(rejectedSlip), '两类单都在复盘里',
    JSON.stringify(debriefView.slips.map(slip => slip.status)));
  assert(settledSlip.different === 'true', '双方结果不同时标记 different=true', settledSlip.different);
  assert(settledSlip.pairResult === 'cn:broken,kp:honored', '双方结果按朝向逐侧记录', settledSlip.pairResult);
  assert(settledSlip.sides.length === 2
    && settledSlip.sides[0].who.includes('中国') && settledSlip.sides[0].result === '违约'
    && settledSlip.sides[1].who.includes('朝鲜') && settledSlip.sides[1].result === '兑现',
    '复盘分开写「朝方违约 / 我方兑现」，不用一句盖住双方', JSON.stringify(settledSlip.sides));
  assert(settledSlip.terms.length === 2
    && settledSlip.terms[0].includes('弃核范围与时限') && settledSlip.terms[1].includes('弃核范围与时限'),
    '每笔列出双方义务', JSON.stringify(settledSlip.terms));
  assert(settledSlip.settlements.length === 2, '两条判定流水各占一行', String(settledSlip.settlements.length));
  assert(settledSlip.settlements.every(row => row.trigger === 'ballot_settle'),
    '两条判定都挂在条款表决结算上', JSON.stringify(settledSlip.settlements.map(row => row.trigger)));
  assert(settledSlip.settlements.map(row => row.result).sort().join(',') === 'broken,honored',
    '判定结果一条兑现一条违约', JSON.stringify(settledSlip.settlements.map(row => row.result)));
  assert(settledSlip.settlements.some(row => row.trust.includes('-20'))
    && settledSlip.settlements.some(row => row.trust.includes('+2')),
    '信任变化显示真实增减（−20 / +2）', JSON.stringify(settledSlip.settlements.map(row => row.trust)));
  assert(rejectedSlip.text.includes('被对方拒绝'), '被拒绝的单写明原因', rejectedSlip.text.slice(0, 80));
  assert(rejectedSlip.settlements.length === 0 && rejectedSlip.text.includes('没有判定流水'),
    '被拒绝的单不伪造判定结果');
  // 完整精确矩阵：不再按 viewer 裁剪，且与账本里的 before / after 同源。
  assert(debriefView.matrixExists, '复盘里有完整成对信任矩阵');
  assert(debriefView.matrixHeadline.includes('完整成对信任矩阵'), '矩阵标题说明是完整矩阵', debriefView.matrixHeadline);
  assert(debriefView.matrixCells.length === 30, '完整矩阵 6×6 去掉对角共 30 格',
    String(debriefView.matrixCells.length));
  assert(debriefView.matrixCells.every(cell => cell.value !== '' && /^\d+$/.test(cell.value)),
    '完整矩阵每一格都是精确数值', JSON.stringify(debriefView.matrixCells.slice(0, 3)));
  const settlements = (ledger.find(slip => slip.id === settledSlip.id)?.settlements) || [];
  const expectedMatrix = {};
  settlements.forEach(entry => {
    expectedMatrix[`${entry.observer}>${entry.target}`] = String(entry.after);
  });
  Object.entries(expectedMatrix).forEach(([pair, value]) => {
    const [from, to] = pair.split('>');
    const cell = debriefView.matrixCells.find(item => item.from === from && item.to === to);
    assert(cell && cell.value === value, `矩阵格 ${pair} 与账本 after 一致`, `${cell?.value} / ${value}`);
  });
  // 与矩阵联动：点一条信任变化 → 高亮对应格。
  await click(cdp, `[data-action="locate-trust"][data-observer="cn"][data-target="kp"]`);
  const flashed = await debriefOf(cdp);
  assert(flashed.flash.includes('cn>kp'), '点信任变化能定位到完整矩阵的对应格',
    JSON.stringify(flashed.flash));
  assert(flashed.scroll <= flashed.client + 1, '复盘弹窗打开时无横向滚动',
    `${flashed.scroll} / ${flashed.client}`);

  assert(consoleErrors.length === 0, '页面无 JS 异常', consoleErrors.slice(0, 3).join(' | '));
  console.log(`\n阶段十一 W14–W15 回归：${results.length} 项全部通过。`);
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
