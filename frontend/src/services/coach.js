// 教练 Agent 前端逻辑（对接第 6 天成果 + 12/11 阶段五）：
// 只做展示与有效性校验，不生成建议、不改写谈判事实状态。
//
// 阶段五起：真实建议来自服务端 `/state.coach_advice`。HTTP / 回放模式下
// serverMap 已经把 coach_advice 映射到 `state.coach`，`fetchCoach()` 直接返回
// 它；只有「完全没有服务端建议」的离线演示态才落到本文件末尾的 mock 生成器
// （保留它是为了让 setCoachMode('pending'|'failed'|'leak'|...) 这套验收钩子还能用）。
import { strategyCatalog } from '../domain/negotiation.js';



// 与第 6 天同一份禁用词表：命中即整条不渲染
export const LEAK_WORDS = ['对方红线', '对方真实', '对方batna', '真实底线', '私有', 'net_gain', '隐藏底牌'];

export function hasLeak(text) {
  const normalized = String(text == null ? '' : text).toLowerCase().replace(/\s+/g, '');
  return LEAK_WORDS.some(word => normalized.includes(word));
}

/**
 * 行动证据的可查索引。
 * UI 态（HTTP / 回放）里账本是 `state.history`（服务端 action_history），
 * 老 mock 态是 `state.actions` 映射；两套都要能查，否则真实建议会被整条过滤掉。
 */
function actionIndex(state) {
  if (state && state.actions && typeof state.actions === 'object' && Object.keys(state.actions).length) {
    return state.actions;
  }
  const index = {};
  (state && Array.isArray(state.history) ? state.history : []).forEach(row => {
    if (row && typeof row.action_id === 'string') index[row.action_id] = row;
  });
  return index;
}

// 断言 1：证据可溯源。任一 evidence 解析失败，整条 item 作废。
function evidenceOk(evidence, state, actions) {
  if (!evidence || typeof evidence !== 'object') return false;
  const round = Number(evidence.round);
  if (!(round >= 1 && round <= state.round)) return false;
  if (evidence.kind === 'action') {
    if (!evidence.action_id) return false;
    return Boolean((actions || actionIndex(state))[evidence.action_id]);
  }
  if (evidence.kind === 'offer') {
    return !evidence.clause || (state.clauses || []).some(clause => clause.name === evidence.clause);
  }
  // 契约三值里的 event（11/16 的 strategy 已作废，只留兼容分支）。
  if (evidence.kind === 'event') return Boolean(evidence.label);
  if (evidence.kind === 'strategy') {
    return strategyCatalog.some(item => item.name === evidence.clause);
  }
  return false;
}

// 双重断言：证据可溯源 + 禁用词，过滤静默进行，只在控制台留痕。
export function sanitizeCoach(coach, state) {
  if (!coach || !Array.isArray(coach.items)) return coach;
  const actions = actionIndex(state);
  const kept = coach.items.filter(item => {
    const evidence = Array.isArray(item.evidence) ? item.evidence : [];
    if (evidence.some(single => !evidenceOk(single, state, actions))) {
      console.warn('[coach] filtered item:', item.id, 'evidence');
      return false;
    }
    if (hasLeak(item.title) || hasLeak(item.text)) {
      console.warn('[coach] filtered item:', item.id, 'leak');
      return false;
    }
    return true;
  });
  return Object.assign({}, coach, { items: kept });
}

let coachMode = 'ready';
// 验收用：记录教练请求次数，证明「提交失败不触发」「同一轮只触发一次」
let requestCount = 0;

export function coachRequestCount() {
  return requestCount;
}

export function setCoachMode(mode) {
  coachMode = mode || 'ready';
}

export function getCoachMode() {
  return coachMode;
}

function latestAction(state) {
  if (state.actions && typeof state.actions === 'object') {
    const list = Object.keys(state.actions).map(key => state.actions[key]);
    if (list.length) return list[list.length - 1];
  }
  const history = Array.isArray(state.history) ? state.history : [];
  return history.length ? history[history.length - 1] : null;
}

/**
 * 离线演示用的建议生成器（**不是**正式教练）。
 * 只有「完全没有服务端 coach_advice」的演示态才会走到这里；
 * 正式页面（HTTP / 回放）走 fetchCoach() 里 state.coach 那条分支。
 * 字段口径已对齐冻结单：kind 三值 + next_move.apply_hint 的 JSON 字符串。
 */
function readyCoach(state) {
  const action = latestAction(state);
  const round = action ? action.round : Math.max(1, state.round - 1);
  const clause = state.clause || {};
  const clauseName = clause.name || '逐案许可豁免';
  const fromValue = clause.from ?? 'O1';
  const toValue = clause.to ?? 'O2';
  const items = [
    {
      id: `adv-r${round}-01`,
      kind: 'next_move',
      title: `下一手：${clauseName}`,
      text: `第 ${round} 轮以「${action ? action.label : '程序性保障'}」推进后，公开会场的分歧已收窄到审查范围与许可豁免两项；建议下一轮先把「${clauseName}」写成明确取值，再谈配额折算。`,
      evidence: action
        ? [{ kind: 'action', round, action_id: action.action_id, clause: null, label: action.label }]
        : [],
      ap_cost: 1,
      apply_hint: JSON.stringify({
        card_id: 'declare_position',
        action_type: 'offer',
        clause: clauseName,
        from: fromValue,
        to: toValue,
        why: `下一手把「${clauseName}」写成明确取值，再谈配额折算。`,
        cost: { ap: 1, concession: `${clauseName}：${fromValue} → ${toValue}` },
      fallback: { card_id: 'declare_position', clause: clauseName, to: fromValue },
        expected: '生成一条可提交报价；需你在报价板确认，不会自动提交。'
      })
    },
    {
      id: `adv-r${round}-02`,
      kind: 'opportunity',
      title: '用观察员换豁免口径',
      text: '若对方坚持核心清单保留，可提出以第三方观察员常驻折算豁免项，用一张「条件交换」行动卡换取「逐案许可豁免」的口径松动。',
      evidence: [{ kind: 'offer', round, action_id: null, clause: clauseName, label: '豁免条款仍未决' }],
      ap_cost: null,
      apply_hint: null
    }
  ];

  const coach = {
    status: 'ready',
    basis_round: round,
    basis_version: state.version,
    generated_at: new Date().toISOString(),
    items,
    fail_reason: null
  };

  if (coachMode === 'stale') coach.basis_version = Math.max(1, state.version - 2);
  if (coachMode === 'badEvidence' && coach.items[0].evidence.length) {
    coach.items[0].evidence[0].action_id = 'a999999';
  }
  if (coachMode === 'leak') coach.items[0].text = '对方真实 BATNA 低于其公开立场，建议直接压价。';
  return coach;
}

// 异步生成：优先返回服务端 coach_advice（HTTP / 回放模式），
// 没有服务端建议时才用三态 mock（保留 setCoachMode 的验收钩子）。
export function fetchCoach(state) {
  requestCount += 1;
  // 服务端 coach_advice：存在就直接用，不再走 mock 分支。
  const real = state && state.coach && typeof state.coach === 'object' ? state.coach : null;
  return new Promise(resolve => {
    setTimeout(() => {
      if (real && Array.isArray(real.items)) {
        resolve({ ok: true, coach: real });
        return;
      }
      if (coachMode === 'pending') {
        resolve({ ok: true, coach: { status: 'pending', basis_round: state.round, basis_version: state.version, items: [], fail_reason: null } });
        return;
      }
      if (coachMode === 'failed') {
        resolve({ ok: true, coach: { status: 'failed', items: [], fail_reason: '模型暂不可用，请稍后重试' } });
        return;
      }
      resolve({ ok: true, coach: readyCoach(state) });
    }, real ? 120 : 700);
  });
}
