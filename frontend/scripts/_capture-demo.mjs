// 录制「自动演示」回放数据：真跑一局离线引擎，把每一手的 /state 与复盘原样存下来。
//
// 为什么要有它：评审端可能没有 Python、没有 Key。单文件版谈判页若只能等后端，
// 自动演示就退化成手动。这里把规则引擎真实跑出来的一局录成数据，页面在无后端时
// 按帧回放——报价、指数、事件卡、复盘都是引擎的真实输出，只是不再实时计算。
//
// 前置：
//   1) cd Huawei 启动离线后端（无 Key 也行）：
//      set NEG_OFFLINE=1 & set NEG_EVENT_PROB=1 & set NEG_EVENT_FIRST_AT=2 & set NEG_EVENT_MAX=2
//      python api.py
//   2) node scripts/_capture-demo.mjs
// 产物：src/demo/replay.js（被 src/services/replay.js 引用，随单文件版一起打包）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.resolve(import.meta.dirname, '..');
const API = 'http://127.0.0.1:8765';
const PAGE = pathToFileURL(path.join(ROOT, 'Diplomat-单文件版.html')).href;
const PORT = 9477;
const OUT = path.join(ROOT, 'src', 'demo', 'replay.js');

const sleep = ms => new Promise(r => setTimeout(r, ms));

// 演示剧本：每一手出哪张卡、报价板填什么。全部是界面能提交的合法组合。
// 第 3 手故意用「探询」这类过渡卡，演给评委看「不表态也能推进」的规则。
const SCRIPT = [
  {
    label: '锚定报价：先把四项条款一起摆上桌',
    cards: ['anchor_offer'],
    offers: {
      '芯片算力门槛': 900,
      '第三国再出口限制': 'O2',
      '关键矿产出口安排': 'O2',
      '协议退出与救济安排': 'O1'
    }
  },
  {
    label: '条件让步：芯片门槛上调换取矿产安排',
    cards: ['conditional_concession'],
    offers: {
      '芯片算力门槛': 1000,
      '关键矿产出口安排': 'O2',
      '协议退出与救济安排': 'O2'
    }
  },
  {
    label: '探询优先级：先问清对方的优先项，不急着改版',
    cards: ['probe_priority'],
    offers: {}
  },
  {
    label: '分拆议题：把门槛与转口限制拆开谈',
    cards: ['issue_split'],
    offers: {
      '芯片算力门槛': 1100,
      '第三国再出口限制': 'O2',
      '关键矿产出口安排': 'O2'
    }
  }
];

async function waitPort() {
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error('devtools 没起来');
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const message = JSON.parse(ev.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    }
  });
  return (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

const evl = async (send, expression) => {
  const result = await send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true, userGesture: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text + ' ' + JSON.stringify(result.exceptionDetails.exception?.description || ''));
  }
  return result.result.value;
};

const created = await fetch(`${API}/session`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ scenario_id: 'scn-chip-controls-0001', agent: 'us' })
}).then(res => res.json());
if (!created.session_id) throw new Error('建局失败：' + JSON.stringify(created));
const sessionId = created.session_id;
console.log('session:', sessionId, 'mode:', created.mode);

const profile = mkdtempSync(path.join(os.tmpdir(), 'cdp-capture-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--window-size=1440,900',
  `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });

const frames = [];
try {
  await waitPort();
  const target = await fetch(
    `http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(`${PAGE}?session=${sessionId}&mode=join`)}`,
    { method: 'PUT' }
  ).then(res => res.json());
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const send = cdp(ws);
  await send('Runtime.enable');

  for (let i = 0; i < 160; i++) {
    if (await evl(send, 'Boolean(window.__diplomat && window.__diplomat.store.state.server)')) break;
    await sleep(250);
  }

  const initial = JSON.parse(await evl(send, 'JSON.stringify(window.__diplomat.store.state.server)'));
  if (!initial) throw new Error('谈判页没有拿到局面');
  console.log('初始局面 round=', initial.round, 'open=', initial.open_issues);

  /** 在页面里摆好选卡与报价，然后提交一手，返回提交后的服务端局面。 */
  const playStep = async ({ cards = [], offers = {}, base = null, label }) => {
    await evl(send, `(() => {
      const s = window.__diplomat.store;
      s.clearOfferDrafts();
      s.clearStanceDrafts();
      s.state.selectedIds = [];
      s.state.baseAction = { kind: 'none', atRound: 0, atVersion: 0 };
      return true;
    })()`);
    if (base) {
      await evl(send, `(() => {
        const s = window.__diplomat.store;
        s.state.error = null;
        s.state.baseAction = { kind: ${JSON.stringify(base)}, atRound: s.state.round, atVersion: s.state.version };
        return true;
      })()`);
    } else {
      await evl(send, `(() => {
        const s = window.__diplomat.store;
        for (const id of ${JSON.stringify(cards)}) {
          const r = s.toggleStrategy(id);
          if (!r.ok) throw new Error('选卡失败 ' + id + ' ' + r.reason);
        }
        for (const [k, v] of Object.entries(${JSON.stringify(offers)})) s.setOfferDraft(k, v);
        return true;
      })()`);
    }
    const outcome = await evl(send, 'window.__diplomat.submitTurn()');
    const state = JSON.parse(await evl(send, 'JSON.stringify(window.__diplomat.store.state.server)') || 'null');
    if (outcome !== 'ok') {
      const err = await evl(send, 'JSON.stringify(window.__diplomat.store.state.error)');
      throw new Error(`「${label}」提交失败（${outcome}）：${err}`);
    }
    console.log(`  ${label} -> round=${state.round} status=${state.status} open=${state.open_issues.length}`);
    frames.push({ label, cards, offers, base, state });
    return state;
  };

  for (const step of SCRIPT) {
    await playStep(step);
    if (frames[frames.length - 1].state.status === 'ended') break;
  }

  // 收口：把还没对齐的条款按对方最新取值补齐，最后「接受」。
  // 这一段是动态的——对方每一手的取值由引擎决定，硬编码会踩红线或留未决。
  for (let i = 0; i < 6; i++) {
    const state = JSON.parse(await evl(send, 'JSON.stringify(window.__diplomat.store.state.server)'));
    if (state.status === 'ended') break;
    if (!state.open_issues.length) {
      await playStep({ base: 'accept', label: '接受当前方案，收口签字' });
      break;
    }
    const theirs = {};
    Object.entries(state.opponent_offer?.offers || {}).forEach(([name, entry]) => {
      if (entry && entry.option !== undefined) theirs[name] = entry.option;
    });
    const mine = {};
    Object.entries(state.my_offer?.offers || {}).forEach(([name, entry]) => {
      if (entry && entry.option !== undefined) mine[name] = entry.option;
    });
    const merged = { ...mine, ...theirs };
    Object.entries(state.clauses || []).forEach(([name, id]) => {});
    // 数值条款缺省时给一个双方红线内的中间值，避免引擎判「没有改动」。
    (state.clauses || []).forEach(clause => {
      if (merged[clause.name] !== undefined) return;
      if (clause.type === 'numeric') {
        const low = Number(clause.range?.min ?? 0);
        const high = Number(clause.range?.max ?? 100);
        const step = Number(clause.range?.step ?? 1) || 1;
        let value = Math.round(((low + high) / 2) / step) * step;
        if (value === Number(state.my_offer?.offers?.[clause.name]?.option)) value += step;
        merged[clause.name] = Math.min(high, value);
      } else if (Array.isArray(clause.options) && clause.options.length) {
        merged[clause.name] = clause.options[0];
      }
    });
    await playStep({
      cards: ['exit_clause'],
      offers: merged,
      label: '加入退出条款：按对方最新取值逐条对齐'
    });
  }

  const last = frames[frames.length - 1]?.state;
  if (!last || last.status !== 'ended') throw new Error('剧本没有走到终局，检查 SCRIPT / 收口循环');

  const debrief = await fetch(`${API}/session/${sessionId}/debrief`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}'
  }).then(res => res.json());
  if (!debrief.evaluation) throw new Error('复盘生成失败：' + JSON.stringify(debrief).slice(0, 300));

  const topic = (debrief.debrief?.scenario?.title || initial.scenario?.title || '').trim();
  const payload = {
    version: 1,
    capturedAt: new Date().toISOString(),
    scenarioId: created.scenario_id,
    topic,
    mode: 'offline-replay',
    // 说明写进数据本身：评委点开源码也能看到这局是谁算出来的
    note: '由离线规则引擎真实跑出的一局，逐手录下 /state 与 /debrief；回放不调用模型，也不连后端。',
    initial,
    frames,
    debrief
  };
  writeFileSync(
    OUT,
    `// 本文件由 scripts/_capture-demo.mjs 自动生成，请勿手改。\n// ${payload.note}\nexport const REPLAY = ${JSON.stringify(payload, null, 2)};\n`,
    'utf8'
  );
  console.log('已生成:', OUT, Math.round(JSON.stringify(payload).length / 1024) + ' KB', '帧数:', frames.length);
  console.log('终局:', debrief.debrief?.terminal?.label, '轮次:', debrief.debrief?.terminal?.round);
  ws.close();
} finally {
  chrome.kill();
}
