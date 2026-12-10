/**
 * 多边桌 · 教练建议视图层（12/11 阶段五）
 * ============================================================
 * 只做四件事，全部是纯函数（不碰 DOM、不发请求）：
 *   1. 把 /state.coach_advice 的 item 过滤一遍：证据要能溯源、正文不含禁用词；
 *   2. 解析 next_move.apply_hint（冻结单 §2 的 JSON 字符串小报价单）；
 *   3. 把 item 翻译成面板要显示的字段（卡 / 条款 / 从→到 / 理由 / 代价 / 备选 / 证据）；
 *   4. 给出「定位报价板」要落到哪一条条款。
 *
 * 口径（见 docs/planning_12-15/多边引擎与定向发言改造_1210.md §4 阶段五）：
 *   · 建议只来自服务端 /state.coach_advice，前端不自己造建议、不改写谈判事实；
 *   · 教练建议只可定位报价板：不自动填草稿、不自动提交；
 *   · 过滤是二重断言：任一条证据不可溯源、或命中禁用词，整条不渲染；
 *   · 前端不复制席位数据或条款定义，一律从 /state 取名。
 */

import { ACTION_TYPE_LABELS, clauseValueLabel } from './multipartyCore.js';

export const COACH_KIND_LABEL = {
  next_move: '下一手',
  risk: '风险',
  opportunity: '机会'
};

export const COACH_KIND_ORDER = ['next_move', 'risk', 'opportunity'];

/** 与 api.py 的 FORBIDDEN_COACH_WORDS / coach.js 的 LEAK_WORDS 同一张表。 */
export const LEAK_WORDS = ['对方红线', '对方真实', '对方batna', '真实底线', '私有', 'net_gain', '隐藏底牌'];

const MAX_ITEMS = 5;

function normalize(text) {
  return String(text == null ? '' : text).toLowerCase().replace(/\s+/g, '');
}

export function hasLeak(text) {
  const blob = normalize(text);
  return LEAK_WORDS.some(word => blob.includes(normalize(word)));
}

function isBlank(value) {
  return value === undefined || value === null || '';
}

function clauseMap(clauses = []) {
  const map = {};
  (clauses || []).forEach(clause => {
    if (clause && typeof clause.name === 'string') map[clause.name] = clause;
  });
  return map;
}

function actionIndex(state) {
  const index = {};
  (state?.action_history || []).forEach(entry => {
    if (entry && typeof entry.action_id === 'string') index[entry.action_id] = entry;
  });
  return index;
}

/**
 * 单条证据的溯源断言。返回 null 表示通过，否则返回给玩家看的原因。
 * 与后端 coach_evidence_ok 同口径：round 在 1..basis_round、action_id 可查、
 * clause 与本局条款同名、label 非空且不超过 20 字。
 */
export function evidenceProblem(evidence, state, actions = null) {
  if (!evidence || typeof evidence !== 'object') return '证据格式不合法';
  if (!['action', 'offer', 'event'].includes(evidence.kind)) return '证据类型不合法';
  const round = Number(evidence.round);
  const basisRound = Number(state?.round || 0);
  if (!Number.isInteger(round) || round < 1 || round > basisRound) return '证据回合越界';
  const clause = evidence.clause;
  if (!isBlank(clause) && !clauseMap(state?.clauses).hasOwnProperty(clause)) return '证据条款不存在';
  const label = typeof evidence.label === 'string' ? evidence.label.trim() : '';
  if (!label || label.length > 20) return '证据标题不合法';
  if (evidence.kind === 'action') {
    if (typeof evidence.action_id !== 'string' || !evidence.action_id) return '证据缺少行动号';
    const index = actions || actionIndex(state);
    if (!index.hasOwnProperty(evidence.action_id)) return '证据行动号不在账本里';
  }
  return null;
}

/**
 * 二重过滤：证据可溯源 + 禁用词。被丢掉的条目留下原因，页面可以如实说明
 * 「已过滤 N 条」，而不是静默少几条。
 */
export function sanitizeCoach(coach, state) {
  const source = coach && typeof coach === 'object' ? coach : null;
  if (!source) return { coach: null, dropped: [] };
  const dropped = [];
  const actions = actionIndex(state);
  const items = [];
  const seen = new Set();
  (Array.isArray(source.items) ? source.items : []).forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      dropped.push({ id: `row-${index}`, reason: '条目格式不合法' });
      return;
    }
    const id = typeof item.id === 'string' && item.id ? item.id : `row-${index}`;
    if (seen.has(id)) {
      dropped.push({ id, reason: '重复条目' });
      return;
    }
    if (!COACH_KIND_LABEL[item.kind]) {
      dropped.push({ id, reason: '建议类型不合法' });
      return;
    }
    const evidence = Array.isArray(item.evidence) ? item.evidence : [];
    for (const single of evidence) {
      const problem = evidenceProblem(single, state, actions);
      if (problem) {
        dropped.push({ id, reason: problem });
        return;
      }
    }
    if (hasLeak(item.title) || hasLeak(item.text)) {
      dropped.push({ id, reason: '含禁用词（疑似私牌泄露）' });
      return;
    }
    if (item.apply_hint && hasLeak(hintBlob(item.apply_hint))) {
      dropped.push({ id, reason: '小报价单含禁用词' });
      return;
    }
    seen.add(id);
    items.push(item);
  });
  return {
    coach: Object.assign({}, source, { items: items.slice(0, MAX_ITEMS) }),
    dropped
  };
}

function hintBlob(raw) {
  if (raw == null) return '';
  if (typeof raw === 'string') return raw;
  try {
    return JSON.stringify(raw);
  } catch (_) {
    return '';
  }
}

function rawHint(item) {
  if (!item || item.apply_hint == null || item.apply_hint === '') return null;
  if (typeof item.apply_hint === 'object') return item.apply_hint;
  if (typeof item.apply_hint !== 'string') return null;
  try {
    const parsed = JSON.parse(item.apply_hint);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function valueProblem(clause, value) {
  if (!clause || isBlank(value)) return '缺少取值';
  if (clause.type === 'numeric') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '数值议题给了非数字';
    const min = Number(clause.range?.min);
    const max = Number(clause.range?.max);
    if (Number.isFinite(min) && value < min) return '低于取值范围';
    if (Number.isFinite(max) && value > max) return '高于取值范围';
    const step = Number(clause.range?.step);
    if (Number.isFinite(step) && step > 0 && Number.isFinite(min)) {
      if (Math.abs((value - min) % step) > 1e-9) return '不符合取值步长';
    }
    return null;
  }
  const options = Array.isArray(clause.options) ? clause.options : [];
  if (typeof value !== 'string') return '枚举议题给了非选项值';
  if (options.length && !options.includes(value)) return '选项不在本议题内';
  return null;
}

/**
 * 解析并校验 next_move 的小报价单。任何一项不合法就整条不展示——
 * 「宁可不给建议，也不给一条落不到报价板上的建议」。
 */
export function parseApplyHint(item, clauses = []) {
  const hint = rawHint(item);
  if (!hint) return null;
  const byName = clauseMap(clauses);
  const name = hint.clause;
  if (typeof name !== 'string' || !byName.hasOwnProperty(name)) return null;
  const clause = byName[name];
  if (valueProblem(clause, hint.from)) return null;
  if (valueProblem(clause, hint.to)) return null;
  if (String(hint.from) === String(hint.to)) return null;

  const fallback = hint.fallback && typeof hint.fallback === 'object' ? hint.fallback : null;
  let fallbackTo = null;
  if (fallback && !isBlank(fallback.to) && valueProblem(clause, fallback.to) === null) {
    fallbackTo = fallback.to;
  }
  const cost = hint.cost && typeof hint.cost === 'object' ? hint.cost : {};
  const apCost = Number.isFinite(Number(cost.ap)) ? Number(cost.ap) : null;
  return {
    clause,
    cardId: typeof hint.card_id === 'string' && hint.card_id ? hint.card_id : null,
    actionType: typeof hint.action_type === 'string' && hint.action_type ? hint.action_type : null,
    from: hint.from,
    to: hint.to,
    why: typeof hint.why === 'string' ? hint.why : '',
    ap: apCost,
    concession: typeof cost.concession === 'string' ? cost.concession : '',
    fallbackTo,
    fallbackCardId: fallback && typeof fallback.card_id === 'string' ? fallback.card_id : null,
    expected: typeof hint.expected === 'string' ? hint.expected : ''
  };
}

function cardLabel(state, cardId) {
  if (!cardId) return '';
  const card = (state?.available_cards || []).find(entry => entry && entry.id === cardId);
  return card?.name || cardId;
}

export function hintCardText(state, hint) {
  if (!hint) return '';
  const byCard = cardLabel(state, hint.cardId);
  if (byCard) return byCard;
  return ACTION_TYPE_LABELS[hint.actionType] || '报价';
}

/** 证据行：label 已经带 R{n} 前缀时不再重复一次。 */
export function evidenceRows(item) {
  return (Array.isArray(item?.evidence) ? item.evidence : []).map(evidence => {
    const label = String(evidence.label || '').trim();
    const prefix = `R${evidence.round}`;
    const text = label.startsWith(prefix) ? label : `${prefix} · ${label}`;
    return { kind: evidence.kind, round: evidence.round, clause: evidence.clause, text };
  });
}

/**
 * 单条建议的展示视图。
 * `locatable` 为真时页面才渲染「定位到报价板」按钮：只滚动 + 高亮，不改草稿。
 */
export function coachItemView(item, state) {
  const hint = parseApplyHint(item, state?.clauses || []);
  const clause = hint?.clause || null;
  const kind = COACH_KIND_LABEL[item.kind] ? item.kind : 'risk';
  return {
    id: String(item.id || ''),
    kind,
    kindLabel: COACH_KIND_LABEL[kind],
    title: String(item.title || ''),
    text: String(item.text || ''),
    apCost: item.ap_cost == null ? null : Number(item.ap_cost),
    evidence: evidenceRows(item),
    hint,
    hintText: hint
      ? {
        card: hintCardText(state, hint),
        clause: clause?.name || '',
        from: clauseValueLabel(clause, hint.from),
        to: clauseValueLabel(clause, hint.to),
        why: hint.why || String(item.text || ''),
        cost: hint.ap == null ? hint.concession : `${hint.ap} 行动点${hint.concession ? ` · ${hint.concession}` : ''}`,
        fallback: hint.fallbackTo === null ? '' : clauseValueLabel(clause, hint.fallbackTo),
        expected: hint.expected
      }
      : null,
    // 只有 next_move 的小报价单能落到报价板；risk / opportunity 只是提示。
    locatable: Boolean(hint && clause)
  };
}

/** 面板整体视图：三态 + 过期 + 过滤统计，文案里的数字都来自服务端。 */
export function coachView(coach, state) {
  const { coach: safe, dropped } = sanitizeCoach(coach, state);
  const version = Number(state?.version || 0);
  if (!safe) {
    return {
      status: 'absent',
      title: '教练建议',
      meta: '服务端未下发（不是本人席位视角）',
      stale: false,
      items: [],
      dropped,
      basisVersion: null
    };
  }
  const status = ['pending', 'ready', 'failed'].includes(safe.status) ? safe.status : 'pending';
  const basisVersion = Number.isFinite(Number(safe.basis_version)) ? Number(safe.basis_version) : null;
  const stale = status === 'ready' && basisVersion !== null && basisVersion < version;
  const items = status === 'ready' ? safe.items.map(item => coachItemView(item, state)) : [];
  const meta = status === 'pending'
    ? '本轮提交后生成'
    : status === 'failed'
      ? (safe.fail_reason || '生成失败')
      : stale
        ? `建议基于 v${basisVersion}，局面已是 v${version}`
        : `基于 v${basisVersion ?? '—'} · ${items.length} 条${dropped.length ? ` · 已过滤 ${dropped.length}` : ''}`;
  return {
    status,
    title: status === 'ready' ? `教练建议 · ${items.length} 条` : status === 'pending' ? '教练建议生成中' : '教练建议暂不可用',
    meta,
    stale,
    items,
    dropped,
    basisVersion
  };
}

/**
 * 「定位报价板」的参数：只给条款名和推荐值用于展示，不写进草稿。
 * 既接受服务端原始 item，也接受已经过 coachItemView() 的视图对象
 * （页面缓存的是视图，点击时不必再解析一遍 apply_hint）。
 * 条款不在本局时返回 null（页面只提示，不会滚动到不存在的行）。
 */
export function locateTarget(item, state) {
  const view = item && item.hint !== undefined ? item : coachItemView(item, state);
  if (!view || !view.locatable || !view.hint) return null;
  return {
    clause: view.hint.clause.name,
    value: view.hint.to,
    valueText: view.hintText ? view.hintText.to : String(view.hint.to)
  };
}

/** 三态里给语音/字幕用的一句话；不朗读时为 null。 */
export function coachAnnouncement(view) {
  if (!view || view.status !== 'ready') return null;
  const first = view.items.find(item => item.kind === 'next_move') || view.items[0];
  if (!first) return null;
  return `教练建议：${first.title}。${first.text}`;
}
