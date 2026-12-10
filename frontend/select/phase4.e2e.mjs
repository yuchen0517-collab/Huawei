/**
 * 阶段四浏览器回归（无第三方依赖）
 * ============================================================
 * 用本机 Chrome 的 CDP 跑一遍真实页面：
 *   · 六席渲染 / 发言顺序 / 逐席 AI 推进
 *   · 底部发言对象：默认全场、选美国、切日本、回全场
 *   · 提交 /action：报价 + 公开声明 + target_party_id，旧历史不被改写
 *   · 表决弹窗：逐席未表决、赞成、签署（投票 ≠ 签署）
 *   · 6/6 通过后的终局、复盘、结局图鉴
 *   · 1440×900 / 1920×1080 无横向滚动，弹窗不遮挡底部席位条
 *
 * 前置：api.py 跑在 8765，前端静态服务跑在 8123。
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

async function openPage(cdp, sid, player = 'kp', caseId = 'sixparty-2005', mode = 'join') {
  const url = `${WEB}/select/multiparty.html?${new URLSearchParams({
    session: sid, player, case: caseId, mode, ai: 'offline', api: API
  })}`;
  await cdp.send('Page.navigate', { url });
  await waitFor(async () => evaluate(cdp, `window.__multiparty?.app.state?.session_id === ${JSON.stringify(sid)}`), 20000, '页面未加载指定会话');
}

async function voteViaApi(sid, party, vote) {
  const response = await fetch(`${API}/session/${sid}/vote?viewer=${party}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ party_id: party, vote })
  });
  if (!response.ok) throw new Error(`代 ${party} 投票失败：${response.status} ${await response.text()}`);
  return response.json();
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

  // ---- 6. 表决弹窗：逐席状态 / 投票 / 签署 --------------------------------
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
      choices: body.querySelectorAll('[data-action="vote"]').length,
      barVisible: bar.height > 0,
      barOnTop: Boolean(hit && (hit.closest('#targetBar') || hit.closest('.target-bar')))
    };
  })()`);
  assert(voteModal.title === '表决与签署', '弹窗标题正确', voteModal.title);
  assert(voteModal.rows === 6, '按 seats 逐席显示 6 行', String(voteModal.rows));
  assert(voteModal.rule.includes('4 / 6'), '弹窗显示服务端阈值 4/6', voteModal.rule);
  assert(voteModal.choices === 3, '赞成/反对/弃权三个选项');
  assert(voteModal.barVisible && voteModal.barOnTop, '弹窗不遮挡底部发言对象', JSON.stringify({ barVisible: voteModal.barVisible, barOnTop: voteModal.barOnTop }));
  assert(await evaluate(cdp, `document.querySelector('.modal-card').contains(document.activeElement)`), '弹窗打开后焦点进入弹窗');

  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.votes?.kp === 'yes';
  }, 15000, '投票没有落到服务端');
  const voteState = await stateOf(cdp);
  assert(voteState.votes.kp === 'yes', '赞成票写入 /state.votes', JSON.stringify(voteState.votes));
  assert(voteState.signatures.kp === undefined, '投票不等于签署', JSON.stringify(voteState.signatures));
  const kpVoteRow = await evaluate(cdp, `[...document.querySelectorAll('.vote-table tbody tr')].find(row => row.textContent.includes('朝鲜'))?.textContent.replace(/\\s+/g, ' ').trim() || ''`);
  assert(kpVoteRow.includes('赞成'), '我的席位行显示赞成', kpVoteRow);
  assert(kpVoteRow.includes('未签署'), '未签署状态仍显示未签署', kpVoteRow);

  await click(cdp, '[data-action="sign-current"]');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.signatures?.kp !== undefined;
  }, 15000, '签署没有落到服务端');
  const signedState = await stateOf(cdp);
  const kpSignedRow = await evaluate(cdp, `[...document.querySelectorAll('.vote-table tbody tr')].find(row => row.textContent.includes('朝鲜'))?.textContent.replace(/\\s+/g, ' ').trim() || ''`);
  assert(signedState.signatures.kp !== undefined, '签署写入 /state.signatures', JSON.stringify(signedState.signatures));
  assert(kpSignedRow.includes('已签署'), '签署状态逐席显示', kpSignedRow);

  // ---- 7. 其余五席投赞成 → 6/6 终局 --------------------------------------
  const others = ['cn', 'us', 'kr', 'jp', 'ru'];
  for (const party of others) {
    const response = await fetch(`${API}/session/${sid}/vote?viewer=${party}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ party_id: party, vote: 'yes' })
    });
    if (!response.ok) throw new Error(`代 ${party} 投票失败：${response.status} ${await response.text()}`);
  }
  const applied = await evaluate(cdp, `(async () => {
    const result = await window.__multiparty.api.state();
    if (!result.ok) return result;
    window.__multiparty.applyState(result.data);
    return { ok: true, status: result.data.status, ending: result.data.ending_id, tally: result.data.vote_tally };
  })()`);
  assert(applied.ok && applied.status === 'ended', '五席赞成后服务端终局', JSON.stringify(applied));
  assert(applied.ending === 'FULL_AGREEMENT', '6/6 得到完整协议 ending_id', String(applied.ending));
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalOverlay').classList.contains('open') && document.getElementById('modalTitle').textContent.includes('结束')`), 8000, '终局弹窗未打开');
  const ending = await evaluate(cdp, `(() => ({
    banner: document.getElementById('turnBannerTitle').textContent,
    note: document.getElementById('turnBannerNote').textContent,
    ending: document.querySelector('.ending-line strong')?.textContent || '',
    id: document.querySelector('.ending-line span:nth-child(3)')?.textContent || '',
    buttons: [...document.querySelectorAll('#modalFoot button')].map(button => button.textContent.trim()),
    submitDisabled: document.getElementById('submitAction').disabled
  }))()`);
  assert(ending.banner.includes('终局'), '回合条显示终局', ending.banner);
  assert(ending.id.includes('FULL_AGREEMENT'), '终局弹窗显示 ending_id', ending.id);
  assert(ending.buttons.some(text => text.includes('查看复盘')) && ending.buttons.some(text => text.includes('结局图鉴')), '终局弹窗有复盘/图鉴入口', JSON.stringify(ending.buttons));
  assert(ending.submitDisabled === true, '终局后行动区关闭');

  // ---- 8. 复盘 ------------------------------------------------------------
  await click(cdp, '#modalFoot [data-action="open-debrief"]');
  await waitFor(async () => evaluate(cdp, `Boolean(document.querySelector('.debrief-grid'))`), 15000, '复盘没有渲染');
  const debrief = await evaluate(cdp, `(() => ({
    title: document.getElementById('modalTitle').textContent,
    cells: [...document.querySelectorAll('.debrief-cell')].map(cell => cell.textContent.replace(/\\s+/g, ' ').trim())
  }))()`);
  assert(debrief.title === '本场复盘', '复盘弹窗打开', debrief.title);
  assert(debrief.cells.length === 4, '复盘显示四格服务端指标', JSON.stringify(debrief.cells));
  assert(debrief.cells.some(text => text.includes('覆盖')), '复盘包含协议覆盖', JSON.stringify(debrief.cells));

  // ---- 9. 图鉴 ------------------------------------------------------------
  await click(cdp, '#modalFoot [data-action="open-gallery"]');
  await waitFor(async () => evaluate(cdp, `document.querySelectorAll('.gallery-card').length > 0`), 15000, '图鉴没有渲染');
  const gallery = await evaluate(cdp, `(() => ({
    count: document.querySelectorAll('.gallery-card').length,
    unlocked: document.querySelectorAll('.gallery-card.is-unlocked').length,
    current: document.getElementById('modalBody').textContent.includes('本局达成'),
    engineLine: Boolean(document.querySelector('#modalBody .ending-line')),
    rule: document.querySelector('.vote-rule-line')?.textContent || ''
  }))()`);
  assert(gallery.count === 7, '案例图鉴 7 个结局', String(gallery.count));
  // 6/6 走的是引擎通用结局 FULL_AGREEMENT，不在本案例 endings[] 表里；
  // 页面既不冒充案例条目，也不能把「本局达成」弄丢。
  assert(gallery.current, '当前结局标记「本局达成」');
  assert(gallery.engineLine, '通用结局单独注明，不映射成案例条目');
  assert(gallery.unlocked === 0 && gallery.rule.includes('案例结局解锁 0 / 7'), '案例结局表解锁数如实显示', gallery.rule);
  await click(cdp, '#modalFoot [data-action="close-modal"]');

  // ---- 10. 视口与无横向滚动 ----------------------------------------------
  for (const [width, height, mobile] of [[1440, 900, false], [1920, 1080, false], [390, 844, true]]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: Boolean(mobile) });
    await sleep(250);
    const metrics = await evaluate(cdp, `(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      barBottom: Math.round(document.getElementById('targetBar').getBoundingClientRect().bottom),
      barHeight: Math.round(document.getElementById('targetBar').getBoundingClientRect().height),
      tabScrollable: document.getElementById('targetTabs').scrollWidth >= document.getElementById('targetTabs').clientWidth
    }))()`);
    assert(metrics.scrollWidth <= metrics.innerWidth + 1 && metrics.bodyScrollWidth <= metrics.innerWidth + 1,
      `${width}×${height} 无横向滚动`, JSON.stringify(metrics));
    assert(metrics.barBottom <= height + 1 && metrics.barHeight > 40, `${width}×${height} 底部席位条可见`, JSON.stringify(metrics));
  }

  // ---- 11. 少于 4 票：服务端退回谈判 -------------------------------------
  const lowSession = await createSession('kp');
  await openPage(cdp, lowSession.session_id);
  await pauseDriver(cdp);
  await click(cdp, '[data-action="open-vote"]');
  for (const party of ['kp', 'cn', 'us']) await voteViaApi(lowSession.session_id, party, 'yes');
  for (const party of ['kr', 'jp', 'ru']) await voteViaApi(lowSession.session_id, party, 'no');
  const lowState = await pullState(cdp);
  assert(lowState.status === 'active' && lowState.vote_tally.passed === false,
    '3/6 未达阈值仍留在谈判', JSON.stringify(lowState.vote_tally));
  assert(lowState.vote_tally.yes === 3 && lowState.vote_tally.no === 3,
    '3 赞成 / 3 反对逐席统计正确', JSON.stringify(lowState.vote_tally));
  await waitFor(async () => (await textOf(cdp, '#voteStatus')).includes('未达通过阈值'), 6000, '页面未提示未通过');
  pass('页面对外提示未达阈值、退回谈判');
  const lowModal = await evaluate(cdp, `(() => ({
    pills: [...document.querySelectorAll('.vote-pill')].map(node => node.textContent.replace(/\\s+/g, ' ').trim()),
    choicesEnabled: [...document.querySelectorAll('[data-action="vote"]')].filter(node => !node.disabled).length,
    note: document.querySelector('#modalBody .vote-note')?.textContent || ''
  }))()`);
  assert(lowModal.pills.some(text => text.includes('赞成 3')) && lowModal.pills.some(text => text.includes('反对 3')),
    '弹窗票数与服务端一致', JSON.stringify(lowModal.pills));
  assert(lowModal.choicesEnabled === 3, '未终局仍可改投', String(lowModal.choicesEnabled));
  await evaluate(cdp, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await waitFor(async () => evaluate(cdp, `!document.getElementById('modalOverlay').classList.contains('open')`), 4000, 'Esc 没有关闭弹窗');
  pass('Esc 关闭弹窗');
  assert(await evaluate(cdp, `document.activeElement && document.activeElement.id !== ''`), '关闭后焦点回到页面元素');

  // ---- 12. 版本冲突：刷新后重投 -----------------------------------------
  const conflictSession = await createSession('kp');
  await openPage(cdp, conflictSession.session_id);
  await pauseDriver(cdp);
  await click(cdp, '[data-action="open-vote"]');
  const versionBefore = (await stateOf(cdp)).version;
  const step = await fetch(`${API}/session/${conflictSession.session_id}/auto_step`, { method: 'POST' });
  assert(step.ok, '另一路推进一手制造版本变化');
  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => (await textOf(cdp, '#modalBody')).includes('已刷新为服务端最新状态'), 12000, '版本冲突没有恢复提示');
  pass('版本冲突给出明确提示');
  const conflictState = await stateOf(cdp);
  assert(conflictState.version > versionBefore, '冲突后已刷新到最新版本', `${versionBefore} → ${conflictState.version}`);
  assert(!conflictState.votes.kp, '冲突的投票没有写入', JSON.stringify(conflictState.votes));
  await click(cdp, '[data-action="vote"][data-vote="yes"]');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.votes?.kp === 'yes';
  }, 15000, '刷新后重投没有成功');
  pass('刷新后可重投成功');

  // ---- 13. 4/6：联合协议与终局后禁止投票 ---------------------------------
  const coalitionSession = await createSession('kp');
  await openPage(cdp, coalitionSession.session_id);
  await pauseDriver(cdp);
  await click(cdp, '[data-action="open-vote"]');
  for (const party of ['kp', 'cn', 'us', 'ru']) await voteViaApi(coalitionSession.session_id, party, 'yes');
  for (const party of ['kr', 'jp']) await voteViaApi(coalitionSession.session_id, party, 'no');
  const coalitionState = await pullState(cdp);
  assert(coalitionState.status === 'ended' && coalitionState.ending_id === 'COALITION_AGREEMENT',
    '4/6 得到联合协议', `${coalitionState.status} / ${coalitionState.ending_id}`);
  assert(coalitionState.vote_tally.yes === 4 && coalitionState.vote_tally.threshold === 4,
    '4/6 达到服务端阈值', JSON.stringify(coalitionState.vote_tally));
  await waitFor(async () => evaluate(cdp, `document.getElementById('modalTitle').textContent.includes('结束')`), 8000, '联合协议终局弹窗未打开');
  const coalitionEnding = await evaluate(cdp, `(() => ({
    title: document.querySelector('.ending-line strong')?.textContent || '',
    id: document.querySelector('.ending-line span:nth-child(3)')?.textContent || ''
  }))()`);
  assert(coalitionEnding.title === '联合协议' && coalitionEnding.id.includes('COALITION_AGREEMENT'),
    '联合协议终局显示正确', JSON.stringify(coalitionEnding));
  await click(cdp, '#modalFoot [data-action="close-modal"]');
  await click(cdp, '#voteEntry');
  const endedModal = await evaluate(cdp, `(() => ({
    enabled: [...document.querySelectorAll('[data-action="vote"]')].filter(node => !node.disabled).length,
    text: document.getElementById('modalBody').textContent
  }))()`);
  assert(endedModal.enabled === 0 && endedModal.text.includes('本场已终局'),
    '终局后表决按钮全部关闭并说明原因');

  // ---- 14. 双边案例仍可用（同一页面） ------------------------------------
  const bilateralSession = await createSession('cn', 'chip-2025');
  await openPage(cdp, bilateralSession.session_id, 'cn', 'chip-2025');
  const bilateralSkeleton = await evaluate(cdp, `(() => ({
    seats: document.querySelectorAll('.seat').length,
    targets: document.querySelectorAll('.target-tab').length,
    quotes: document.querySelectorAll('.quote-row').length,
    banner: document.getElementById('turnBannerTitle')?.textContent,
    autoHidden: document.getElementById('autoControls')?.hidden
  }))()`);
  assert(bilateralSkeleton.seats === 2 && bilateralSkeleton.targets === 2,
    '双边案例渲染 2 席 / 全场 + 对方', JSON.stringify(bilateralSkeleton));
  assert(bilateralSkeleton.banner.includes('双边谈判'), '双边不显示多边等待状态', bilateralSkeleton.banner);
  assert(bilateralSkeleton.autoHidden === true, '双边 join 局不显示 AI 推进控件');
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

  // ---- 15. 自动推演：全席 AI + 玩家接管 ----------------------------------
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
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.turn?.is_my_turn === true;
  }, 45000, '接管后没有停在本人回合');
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

  const beforeHandback = (await stateOf(cdp)).action_history.length;
  await waitFor(async () => evaluate(cdp, `!document.getElementById('takeoverButton').disabled`), 15000, '交还按钮未就绪');
  await click(cdp, '#takeoverButton');
  assert((await textOf(cdp, '#takeoverButton')) === '接管本席', '交还 AI 后按钮复位');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.status === 'ended' || state.action_history.length > beforeHandback;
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
