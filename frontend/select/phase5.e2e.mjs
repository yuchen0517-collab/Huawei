/**
 * 阶段五浏览器回归（无第三方依赖）
 * ============================================================
 * 用本机 Chrome 的 CDP 跑一遍真实页面：
 *   · 教练面板：真实 /state.coach_advice、三态、卡/条款/从→到/代价/备选/证据
 *   · 教练只可定位报价板：滚动 + 高亮 + 聚焦，但不改草稿、不提交
 *   · 私牌过滤：注入含禁用词/坏证据的建议，前端整条丢弃并如实计数
 *   · 合法行动检查：/check_move 预检、被拦时不出手、服务不可用时降级放行
 *   · 语音：总开关、喇叭朗读、字幕、停止、切页停止、本地/浏览器降级
 *   · 动效：prefers-reduced-motion 下关闭；1440×900 / 1920×1080 无横向滚动
 *
 * 前置：api.py 跑在 8765，前端静态服务跑在 8123。
 * 运行：node frontend/select/phase5.e2e.mjs
 */

import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const API = process.env.MP_API || 'http://127.0.0.1:8765';
const WEB = process.env.MP_WEB || 'http://127.0.0.1:8123';
const CHROME = process.env.MP_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9334;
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

async function main() {
  // ---- 0. 建局 -----------------------------------------------------------
  const session = await createSession('kp');
  const sid = session.session_id;
  assert(session.actors.length === 6, '建局返回六席', session.actors.join(','));

  profile = await mkdtemp(join(tmpdir(), 'dsh-phase5-chrome-'));
  const cdp = await connect();
  await openPage(cdp, sid);
  await waitFor(async () => evaluate(cdp, 'Boolean(window.__multiparty && window.__multiparty.app.state)'), 20000, '页面未完成初始化');

  // ---- 1. 教练面板：真实 /state.coach_advice ----------------------------
  const initial = await evaluate(cdp, `(() => ({
    hasModule: Boolean(document.getElementById('coachModule')),
    meta: document.getElementById('coachMeta')?.textContent || '',
    body: document.getElementById('coachBody')?.textContent?.replace(/\\s+/g, ' ').trim() || '',
    coach: window.__multiparty.app.state.coach_advice?.status || null
  }))()`);
  assert(initial.hasModule, '侧栏有教练面板');
  assert(initial.coach === 'pending' && initial.meta.includes('coach_advice'),
    '教练建议直接读 /state.coach_advice', `${initial.coach} / ${initial.meta}`);
  assert(initial.body.includes('异步生成') || initial.body.includes('提交后生成'),
    'v0 时面板说明「本轮提交后生成」，不编造建议', initial.body.slice(0, 40));

  // 先让 cn / us 各出一手，服务端生成 ready 的教练建议
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state?.turn?.is_my_turn === true;
  }, 30000, 'AI 没有推进到 kp 回合');

  const ready = await evaluate(cdp, `(() => {
    const view = window.__multiparty.coachView();
    return {
      status: view.status,
      count: view.items.length,
      dropped: view.dropped.length,
      kinds: view.items.map(item => item.kind),
      kindsValid: view.items.every(item => ['next_move', 'risk', 'opportunity'].includes(item.kind)),
      first: view.items[0] ? {
        title: view.items[0].title,
        hint: view.items[0].hintText,
        locatable: view.items[0].locatable,
        evidence: view.items[0].evidence.map(row => row.text)
      } : null,
      domItems: document.querySelectorAll('.coach-item').length,
      kindLabels: [...document.querySelectorAll('.coach-kind')].map(node => node.textContent.trim())
    };
  })()`);
  assert(ready.status === 'ready' && ready.count > 0, '提交后服务端返回 ready 的教练建议', `${ready.status} / ${ready.count}`);
  assert(ready.domItems === ready.count, '面板条目数 = 服务端条目数', `${ready.domItems} / ${ready.count}`);
  assert(ready.kindsValid, '建议类型只取 next_move / risk / opportunity', ready.kinds.join(','));
  assert(ready.kindLabels.every(label => ['下一手', '风险', '机会'].includes(label)),
    '三值 kind 渲染为中文标签', ready.kindLabels.join(','));
  assert(ready.first && ready.first.hint, 'next_move 带小报价单（卡/条款/从→到/代价）', JSON.stringify(ready.first?.hint || null));
  assert(ready.first.hint.card && ready.first.hint.clause && ready.first.hint.from && ready.first.hint.to,
    '小报价单字段齐全', `${ready.first.hint.card} / ${ready.first.hint.clause} / ${ready.first.hint.from}→${ready.first.hint.to}`);
  assert(/行动点/.test(ready.first.hint.cost), '代价包含行动点', ready.first.hint.cost);
  assert(ready.first.evidence.length > 0, '证据行来自服务端 evidence', ready.first.evidence.join(' | '));

  const detailRows = await evaluate(cdp, `(() => {
    const item = document.querySelector('.coach-item');
    return {
      rows: [...item.querySelectorAll('.coach-hint-row')].map(row => row.textContent.replace(/\\s+/g, ' ').trim()),
      hasWhy: Boolean(item.querySelector('.coach-why summary')),
      hasEvidence: Boolean(item.querySelector('.coach-evidence')),
      locate: item.querySelector('[data-action="locate-coach"]')?.textContent.trim() || ''
    };
  })()`);
  assert(detailRows.rows.some(row => row.startsWith('卡')) && detailRows.rows.some(row => row.startsWith('条款')),
    '面板逐行显示卡与条款', detailRows.rows.join(' | '));
  assert(detailRows.rows.some(row => row.startsWith('从→到')), '面板显示从→到', detailRows.rows.join(' | '));
  assert(detailRows.hasWhy && detailRows.hasEvidence, '面板有「为什么」与证据区');
  assert(detailRows.locate === '定位报价板', '每条可落地的建议都有定位按钮', detailRows.locate);

  // ---- 2. 定位报价板：只高亮 + 聚焦，不改草稿、不提交 --------------------
  const beforeLocate = await evaluate(cdp, `(() => {
    const input = document.querySelector('[data-clause-input]');
    return {
      drafts: JSON.stringify(window.__multiparty.app.drafts),
      dirty: [...window.__multiparty.app.dirty],
      historyLength: window.__multiparty.app.state.action_history.length
    };
  })()`);
  await click(cdp, '.coach-item [data-action="locate-coach"]');
  await sleep(400);
  const afterLocate = await evaluate(cdp, `(() => {
    const row = document.querySelector('.quote-row.is-coach-target');
    const focused = document.activeElement;
    return {
      highlighted: Boolean(row),
      clause: row?.dataset.clauseRow || '',
      focusIsInput: Boolean(focused && focused.matches('[data-clause-input]')),
      drafts: JSON.stringify(window.__multiparty.app.drafts),
      dirty: [...window.__multiparty.app.dirty],
      historyLength: window.__multiparty.app.state.action_history.length,
      message: document.getElementById('actionMessage')?.textContent || ''
    };
  })()`);
  assert(afterLocate.highlighted, '定位后报价板对应行高亮', afterLocate.clause);
  assert(afterLocate.focusIsInput, '定位后焦点落在该行输入控件');
  assert(afterLocate.drafts === beforeLocate.drafts && afterLocate.dirty.join() === beforeLocate.dirty.join(),
    '定位不改报价草稿', `${beforeLocate.drafts} → ${afterLocate.drafts}`);
  assert(afterLocate.historyLength === beforeLocate.historyLength, '定位不触发提交（行动账本长度不变）');
  assert(afterLocate.message.includes('没有被改写'), '提示里明说草稿未被改写', afterLocate.message);

  // ---- 3. 教练详情可展开 / 面板可收起 ------------------------------------
  await evaluate(cdp, `(() => {
    const details = document.querySelector('.coach-why');
    details.open = true;
    return details.open;
  })()`);
  const opened = await evaluate(cdp, `(() => {
    const details = document.querySelector('.coach-why');
    return { open: details.open, text: details.textContent.replace(/\\s+/g, ' ').trim().slice(0, 80) };
  })()`);
  assert(opened.open && opened.text.length > 4, '「为什么」可展开', opened.text);

  await click(cdp, '#coachToggle');
  const collapsed = await evaluate(cdp, `(() => ({
    expanded: document.getElementById('coachToggle').getAttribute('aria-expanded'),
    items: document.querySelectorAll('.coach-item').length,
    label: document.getElementById('coachToggle').textContent.trim()
  }))()`);
  assert(collapsed.expanded === 'false' && collapsed.items === 0 && collapsed.label === '展开',
    '面板可收起（收起后不渲染条目）', JSON.stringify(collapsed));
  await click(cdp, '#coachToggle');
  assert((await evaluate(cdp, 'document.querySelectorAll(".coach-item").length')) > 0, '再次展开恢复条目');

  // ---- 4. 私牌泄露过滤：注入含禁用词/坏证据的建议 ------------------------
  const filtered = await evaluate(cdp, `(() => {
    const state = JSON.parse(JSON.stringify(window.__multiparty.app.state));
    const good = {
      id: 'ca-x-1', kind: 'next_move', title: '下一手：核查与履约',
      text: '下一手就「核查与履约」提出明确取值：先锁定一个可交换条款，再推进其余议题。',
      evidence: [{ kind: 'action', round: 1, action_id: state.action_history[0].action_id, label: 'R1 我方报价' }],
      ap_cost: 1,
      apply_hint: JSON.stringify({
        card_id: 'anchor_offer', action_type: 'offer', clause: '核查与履约',
        from: 'O4', to: 'O3', why: '同正文', cost: { ap: 1, concession: '核查与履约：O4 → O3' },
        fallback: { clause: '核查与履约', to: 'O2' }, expected: '不自动提交'
      })
    };
    const leak = {
      id: 'ca-x-2', kind: 'risk', title: '对方真实底线',
      text: '对方 红线 已经被看穿，可以直接压价。',
      evidence: [{ kind: 'action', round: 1, action_id: state.action_history[0].action_id, label: 'R1 报价' }],
      ap_cost: null, apply_hint: null
    };
    const ghost = {
      id: 'ca-x-3', kind: 'risk', title: '证据对不上',
      text: '这条的证据 action_id 不在账本里，必须被丢弃。',
      evidence: [{ kind: 'action', round: 1, action_id: 'a999999', label: 'R1 报价' }],
      ap_cost: null, apply_hint: null
    };
    state.coach_advice = {
      status: 'ready', basis_round: state.round, basis_version: state.version,
      generated_at: '2026-12-11T00:00:00+08:00',
      items: [leak, ghost, good], fail_reason: null
    };
    window.__multiparty.applyState(state);
    const view = window.__multiparty.coachView();
    return {
      kept: view.items.map(item => item.id),
      dropped: view.dropped.map(row => row.reason),
      dom: [...document.querySelectorAll('.coach-item')].map(node => node.dataset.coachId),
      filterText: document.querySelector('.coach-filter')?.textContent || '',
      bodyHasLeak: document.getElementById('coachBody').textContent.includes('真实底线')
    };
  })()`);
  assert(filtered.kept.join() === 'ca-x-1', '只保留证据可溯源且无禁用词的建议', filtered.kept.join());
  assert(filtered.dropped.length === 2, '被丢掉的条目有原因可查', filtered.dropped.join(' | '));
  assert(/禁用词/.test(filtered.dropped.join()) && /账本/.test(filtered.dropped.join()),
    '丢弃原因覆盖禁用词与证据不可溯源', filtered.dropped.join(' | '));
  assert(filtered.bodyHasLeak === false, '禁用词条目不进入 DOM');
  assert(filtered.filterText.includes('已按证据与私牌口径过滤 2 条'), '面板如实显示过滤条数', filtered.filterText);

  // ---- 5. 合法行动检查：/check_move 预检 --------------------------------
  const precheck = await evaluate(cdp, `(async () => {
    const state = window.__multiparty.app.state;
    const clause = state.clauses.find(item => item.type === 'enum');
    const bad = {
      action_type: 'offer',
      offer_patch: { [clause.name]: { option: 'O9', note: '' } },
      conditions: [],
      expected_effect: '',
      public_message: '这条报价用了不存在的选项。',
      target_party_id: null
    };
    const good = {
      action_type: 'offer',
      offer_patch: { [clause.name]: { option: clause.options[0], note: '' } },
      conditions: [],
      expected_effect: '',
      public_message: '这条报价是合法的。',
      target_party_id: 'us'
    };
    const badVerdict = await window.__multiparty.precheckAction(bad);
    const goodVerdict = await window.__multiparty.precheckAction(good);
    return {
      bad: { decision: badVerdict.decision, errors: badVerdict.errors.length, detail: badVerdict.detail },
      good: { decision: goodVerdict.decision, detail: goodVerdict.detail }
    };
  })()`);
  assert(precheck.bad.decision === 'blocked' && precheck.bad.errors > 0,
    '/check_move 判非法行动为 blocked', JSON.stringify(precheck.bad));
  assert(precheck.good.decision === 'ok', '/check_move 放行合法行动', JSON.stringify(precheck.good));

  // 真提交一笔合法行动：预检通过后照常落账
  const clause = (await stateOf(cdp)).clauses.find(item => item.type === 'enum');
  const nextOption = clause.options.find(option => option !== clause.initial) || clause.initial;
  await setControl(cdp, `[data-clause-input="${clause.name}"]`, nextOption);
  await setControl(cdp, '#speechInput', '教练面板说先锁定一条可交换条款，我方按此报价。');
  const beforeSubmit = (await stateOf(cdp)).action_history.length;
  await click(cdp, '#submitAction');
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state.action_history.length > beforeSubmit;
  }, 25000, '预检通过后行动没有落账');
  const afterSubmit = await evaluate(cdp, `(() => ({
    note: document.getElementById('checkNote').textContent,
    hidden: document.getElementById('checkNote').hidden,
    forceHidden: document.getElementById('forceSubmit').hidden,
    block: window.__multiparty.checkState().blocked
  }))()`);
  assert(afterSubmit.block === false && afterSubmit.forceHidden === true,
    '预检通过后没有留下拦截态', JSON.stringify(afterSubmit));
  pass('预检通过 → 正常提交并落账');

  // 预检服务不可用：降级放行
  await waitFor(async () => {
    const state = await stateOf(cdp);
    return state?.turn?.is_my_turn === true || state.status === 'ended';
  }, 40000, '没有回到 kp 回合');
  await pauseDriver(cdp);
  const degraded = await evaluate(cdp, `(async () => {
    const api = window.__multiparty.api;
    const original = api.checkMove;
    api.checkMove = () => Promise.resolve({ ok: false, status: 0, data: { error: 'NETWORK_ERROR' } });
    const verdict = await window.__multiparty.precheckAction({ action_type: 'statement', conditions: [], expected_effect: '', public_message: 'x', offer_patch: {} });
    api.checkMove = original;
    return verdict;
  })()`);
  assert(degraded.decision === 'degraded' && /已直接提交/.test(degraded.detail),
    '/check_move 不可用时降级放行并说明', JSON.stringify(degraded));

  const blockedSubmit = await evaluate(cdp, `(async () => {
    const api = window.__multiparty.api;
    const original = api.checkMove;
    api.checkMove = () => Promise.resolve({
      ok: true, status: 200,
      data: { ok: false, errors: [{ code: 'VALUE_OUT_OF_RANGE', field: 'offer_patch', message: '取值超出议题范围' }], normalized: null, warnings: [] }
    });
    const state = window.__multiparty.app.state;
    const before = state.action_history.length;
    const clause = state.clauses.find(item => item.type === 'enum');
    const input = document.querySelector('[data-clause-input="' + CSS.escape(clause.name) + '"]');
    const value = clause.options.find(option => option !== clause.initial) || clause.options[0];
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await window.__multiparty.submitAction('card');
    const after = window.__multiparty.app.state.action_history.length;
    const result = {
      before, after,
      blocked: window.__multiparty.checkState().blocked,
      forceVisible: !document.getElementById('forceSubmit').hidden,
      noteHidden: document.getElementById('checkNote').hidden,
      note: document.getElementById('checkNote').textContent,
      message: document.getElementById('actionMessage').textContent,
      errors: window.__multiparty.checkState().errors.length
    };
    window.__multiparty.app.check = { blocked: false, body: null, errors: [], detail: '', degraded: false };
    document.getElementById('forceSubmit').hidden = true;
    api.checkMove = original;
    return result;
  })()`);
  assert(blockedSubmit.blocked === true && blockedSubmit.after === blockedSubmit.before,
    '/check_move 拦截时不提交（行动账本长度不变）', JSON.stringify(blockedSubmit));
  assert(blockedSubmit.forceVisible && blockedSubmit.noteHidden === false,
    '拦截后给出「仍然提交」与检查说明', `${blockedSubmit.forceVisible} / ${blockedSubmit.note}`);

  // ---- 6. 语音：总开关 / 喇叭 / 字幕 / 停止 / 切页停止 -------------------
  const voiceServer = await fetch('http://127.0.0.1:8770/health')
    .then(response => (response.ok ? response.json() : null))
    .catch(() => null);
  const voiceInit = await evaluate(cdp, `(() => {
    const status = window.__multiparty.voice().status();
    return {
      enabled: status.enabled,
      plan: status.plan,
      mode: status.modeLabel,
      packOnline: status.packOnline,
      browserSupported: status.browserSupported,
      pressed: document.getElementById('voiceToggle').getAttribute('aria-pressed'),
      modeText: document.getElementById('voiceMode').textContent,
      subtitleHidden: document.getElementById('voiceSubtitle').hidden
    };
  })()`);
  assert(voiceInit.enabled === false && voiceInit.pressed === 'false',
    '语音默认关闭，总开关可读', JSON.stringify(voiceInit));
  assert(voiceInit.subtitleHidden === true, '未朗读时不显示字幕条');
  if (voiceServer && voiceServer.ok) {
    assert(voiceInit.packOnline === true,
      '探测到 C 的独立语音包（8770）', `pack_items=${voiceServer.pack_items}`);
    assert(voiceInit.modeText === '未开启',
      '关着的时候如实显示「未开启」，不冒充已连上');
  } else {
    pass('本机未启动 C 的语音包（8770），按浏览器降级验证', `browserSupported=${voiceInit.browserSupported}`);
  }

  await click(cdp, '#voiceToggle');
  const voiceOn = await evaluate(cdp, `(() => {
    const status = window.__multiparty.voice().status();
    return {
      enabled: status.enabled,
      plan: status.plan,
      modeText: document.getElementById('voiceMode').textContent,
      pressed: document.getElementById('voiceToggle').getAttribute('aria-pressed'),
      stored: localStorage.getItem('mp-voice-prefs')
    };
  })()`);
  assert(voiceOn.enabled === true && voiceOn.pressed === 'true', '总开关可打开', JSON.stringify(voiceOn));
  if (voiceServer && voiceServer.ok) {
    assert(voiceOn.modeText === '本地语音包', '连上语音包时标注「本地语音包」', voiceOn.modeText);
  } else {
    assert(['本地语音包', '浏览器朗读'].includes(voiceOn.modeText),
      '模式标签如实标注本地包 / 浏览器降级', voiceOn.modeText);
  }
  assert(voiceOn.stored && JSON.parse(voiceOn.stored).enabled === true, '语音开关写入本地偏好', voiceOn.stored);

  const speakerCount = await evaluate(cdp, `document.querySelectorAll('[data-action="speak-row"]').length`);
  assert(speakerCount > 0, '行动历史 / 事件流都有喇叭按钮', String(speakerCount));
  await click(cdp, '.history-row [data-action="speak-row"]');
  await sleep(600);
  const speaking = await evaluate(cdp, `(() => {
    const status = window.__multiparty.voice().status();
    return {
      plan: status.plan,
      spoken: status.spoken,
      subtitleHidden: document.getElementById('voiceSubtitle').hidden,
      subtitle: document.getElementById('voiceSubtitleText').textContent,
      busy: status.busy,
      queued: status.queued
    };
  })()`);
  assert(speaking.plan !== 'off', '点喇叭后进入朗读通道', speaking.plan);
  assert(speaking.spoken.length > 0 && speaking.subtitle.length > 0,
    '朗读时字幕显示当前文本', speaking.subtitle.slice(0, 30));
  assert(speaking.subtitleHidden === false, '字幕条可见');

  // 教练条目自己的喇叭：朗读「教练建议：标题。正文」
  await click(cdp, '.coach-item [data-action="speak-row"]');
  await sleep(500);
  const coachSpoken = await evaluate(cdp, `(() => ({
    subtitle: document.getElementById('voiceSubtitleText').textContent,
    spoken: window.__multiparty.voice().status().spoken
  }))()`);
  assert(/教练建议/.test(coachSpoken.spoken) && coachSpoken.subtitle.length > 0,
    '教练条目喇叭朗读该条建议', coachSpoken.spoken.slice(0, 30));

  await click(cdp, '#voiceStop');
  const stopped = await evaluate(cdp, `(() => {
    const status = window.__multiparty.voice().status();
    return { busy: status.busy, queued: status.queued, subtitleHidden: document.getElementById('voiceSubtitle').hidden };
  })()`);
  assert(stopped.busy === false && stopped.queued === 0 && stopped.subtitleHidden === true,
    '停止按钮清空队列并收起字幕', JSON.stringify(stopped));

  // 队列：连点两条，第一条被第二条打断但队列不留残余
  await evaluate(cdp, `(() => {
    const service = window.__multiparty.voice();
    service.speak('第一段用于排队验证。第二段用于排队验证。');
    service.speak('后一条会打断前一条。', { interrupt: true });
    return service.status().queued;
  })()`);
  await click(cdp, '#voiceStop');
  const queueCleared = await evaluate(cdp, 'window.__multiparty.voice().status().queued');
  assert(queueCleared === 0, '队列可被一次停止清空', String(queueCleared));

  // 切页停止：派发 pagehide，语音必须停
  await evaluate(cdp, `(() => { window.__multiparty.voice().speak('切页前的最后一条朗读。'); return true; })()`);
  await sleep(200);
  await evaluate(cdp, `(() => { window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })); return true; })()`);
  const pageHide = await evaluate(cdp, `(() => {
    const status = window.__multiparty.voice().status();
    return { busy: status.busy, queued: status.queued, subtitleHidden: document.getElementById('voiceSubtitle').hidden };
  })()`);
  assert(pageHide.busy === false && pageHide.queued === 0 && pageHide.subtitleHidden === true,
    '切页 / 关闭页面即停止朗读', JSON.stringify(pageHide));

  await click(cdp, '#voiceToggle');
  assert((await evaluate(cdp, 'window.__multiparty.voice().status().enabled')) === false, '总开关可关闭');

  // ---- 7. 动效降级 ------------------------------------------------------
  const motion = await evaluate(cdp, `(() => {
    const coach = document.querySelector('.coach-item');
    const row = document.querySelector('.quote-row');
    row.classList.add('is-coach-target');
    const probe = getComputedStyle(row).animationName;
    row.classList.remove('is-coach-target');
    return {
      coachTransition: coach ? getComputedStyle(coach).transitionDuration : '',
      locateAnimation: probe,
      subtitleAnimation: getComputedStyle(document.getElementById('voiceSubtitle')).animationName
    };
  })()`);
  assert(motion.coachTransition !== '0s' && motion.locateAnimation.includes('mp5-target-flash'),
    '默认动效可用（定位闪烁 + 悬停过渡）', JSON.stringify(motion));
  assert(motion.subtitleAnimation.includes('mp5-slide-in'), '字幕条有入场动效', motion.subtitleAnimation);

  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  });
  await sleep(200);
  const reduced = await evaluate(cdp, `(() => {
    const coach = document.querySelector('.coach-item');
    const row = document.querySelector('.quote-row');
    row.classList.add('is-coach-target');
    const probe = getComputedStyle(row).animationName;
    const outline = getComputedStyle(row).outlineStyle;
    row.classList.remove('is-coach-target');
    return {
      coachTransition: coach ? getComputedStyle(coach).transitionDuration : '',
      locateAnimation: probe,
      locateOutline: outline,
      subtitleAnimation: getComputedStyle(document.getElementById('voiceSubtitle')).animationName
    };
  })()`);
  assert(reduced.locateAnimation === 'none' && reduced.subtitleAnimation === 'none',
    'prefers-reduced-motion 下关闭动效', JSON.stringify(reduced));
  assert(reduced.coachTransition === '0s', 'prefers-reduced-motion 下关闭过渡', reduced.coachTransition);
  assert(reduced.locateOutline === 'solid', '降级后定位仍用静态描边标识，不丢提示', reduced.locateOutline);
  await cdp.send('Emulation.setEmulatedMedia', { features: [] });

  // ---- 8. 布局：1440×900 / 1920×1080 无横向滚动，教练/字幕不溢出 ---------
  for (const viewport of [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: false
    });
    await sleep(260);
    const layout = await evaluate(cdp, `(() => {
      window.scrollTo(0, 0);
      const strip = document.getElementById('voiceSubtitle');
      const wasHidden = strip.hidden;
      if (wasHidden) {
        strip.hidden = false;
        document.getElementById('voiceSubtitleText').textContent = '字幕条宽度测量用文本';
      }
      const bar = document.getElementById('targetBar').getBoundingClientRect();
      const coach = document.getElementById('coachModule').getBoundingClientRect();
      const subtitle = strip.getBoundingClientRect();
      const result = {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        barTop: Math.round(bar.top),
        barBottom: Math.round(bar.bottom),
        coachWidth: Math.round(coach.width),
        coachRight: Math.round(coach.right),
        coachTop: Math.round(coach.top),
        subtitleWidth: Math.round(subtitle.width),
        subtitleRight: Math.round(subtitle.right),
        viewportHeight: window.innerHeight
      };
      if (wasHidden) {
        strip.hidden = true;
        document.getElementById('voiceSubtitleText').textContent = '';
      }
      return result;
    })()`);
    const label = `${viewport.width}×${viewport.height}`;
    assert(layout.scrollWidth <= layout.innerWidth && layout.bodyScrollWidth <= layout.innerWidth,
      `${label} 无横向滚动`, JSON.stringify(layout));
    assert(layout.coachWidth > 0 && layout.coachRight <= layout.innerWidth,
      `${label} 教练面板在视口内且不溢出`, `${layout.coachWidth}px / right ${layout.coachRight}`);
    assert(layout.subtitleWidth > 0 && layout.subtitleRight <= layout.innerWidth,
      `${label} 字幕条在视口内`, `${layout.subtitleWidth}px / right ${layout.subtitleRight}`);
    assert(layout.barBottom <= layout.viewportHeight && layout.barTop < layout.viewportHeight,
      `${label} 底部发言对象条完整可见`, `${layout.barTop}–${layout.barBottom} / ${layout.viewportHeight}`);
    await evaluate(cdp, 'window.scrollTo(0, 0); true');
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  assert(consoleErrors.length === 0, '页面无 JS 异常', consoleErrors.slice(0, 3).join(' | '));

  console.log(`\n阶段五回归：${results.length} 项全部通过。`);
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
