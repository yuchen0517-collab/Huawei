import test from 'node:test';
import assert from 'node:assert/strict';

import {
  COACH_KIND_LABEL,
  coachAnnouncement,
  coachItemView,
  coachView,
  evidenceProblem,
  evidenceRows,
  hasLeak,
  locateTarget,
  parseApplyHint,
  sanitizeCoach
} from './multipartyCoach.js';

const clauses = [
  {
    name: '弃核范围与时限',
    type: 'enum',
    options: ['O2', 'O1', 'O3', 'O4', 'O5'],
    option_labels: { O2: '冻结+分阶段', O3: '先冻结核计划', O4: '关系正常化', O5: '现状' },
    initial: 'O5'
  },
  {
    name: '能源与经济援助',
    type: 'numeric',
    unit: '万吨',
    range: { min: 0, max: 200, step: 10 },
    initial: 0
  }
];

const history = [
  { action_id: 'a000001', round: 1, actor: 'cn', action_type: 'offer', target_party_id: null, public_message: '我方报价。' }
];

function stateOf(overrides = {}) {
  return {
    viewer: 'cn',
    status: 'active',
    round: 2,
    version: 6,
    seats: [
      { party_id: 'cn', label: '中国（主席国）' },
      { party_id: 'us', label: '美国' }
    ],
    clauses,
    available_cards: [
      { id: 'anchor_offer', name: '锚定报价', available: true },
      { id: 'issue_bundle', name: '议题捆绑', available: true }
    ],
    action_history: history,
    coach_advice: null,
    ...overrides
  };
}

function hintOf(overrides = {}) {
  return JSON.stringify({
    card_id: 'anchor_offer',
    action_type: 'offer',
    clause: '弃核范围与时限',
    from: 'O5',
    to: 'O4',
    why: '先确认弃核口径再谈其余议题。',
    cost: { ap: 1, concession: '弃核范围与时限：O5 → O4' },
    fallback: { card_id: 'anchor_offer', clause: '弃核范围与时限', to: 'O3' },
    expected: '生成一条可提交报价；需你在报价板确认，不会自动提交。',
    ...overrides
  });
}

function itemOf(overrides = {}) {
  return {
    id: 'ca-6-1',
    kind: 'next_move',
    title: '下一手：弃核范围与时限',
    text: '下一手就「弃核范围与时限」提出明确取值：先锁定一个可交换条款，再推进其余议题。',
    evidence: [{ kind: 'action', round: 1, action_id: 'a000001', clause: null, label: 'R1 我方报价' }],
    ap_cost: 1,
    apply_hint: hintOf(),
    ...overrides
  };
}

test('教练：禁用词命中（含空格/大小写归一化）', () => {
  assert.equal(hasLeak('对方红线已现'), true);
  assert.equal(hasLeak('对方 红线'), true);
  assert.equal(hasLeak('对方bAtNa'), true);
  assert.equal(hasLeak('Net_Gain'), true);
  assert.equal(hasLeak('先确认弃核口径再谈其余议题'), false);
});

test('教练：证据必须能溯源到本局账本与条款', () => {
  const state = stateOf();
  assert.equal(evidenceProblem({ kind: 'action', round: 1, action_id: 'a000001', label: 'R1 我方报价' }, state), null);
  assert.match(evidenceProblem({ kind: 'action', round: 3, action_id: 'a000001', label: 'R3 报价' }, state), /回合越界/);
  assert.match(evidenceProblem({ kind: 'action', round: 1, action_id: 'a999999', label: 'R1 报价' }, state), /账本/);
  assert.match(evidenceProblem({ kind: 'action', round: 1, label: 'R1 报价' }, state), /缺少行动号/);
  assert.match(evidenceProblem({ kind: 'offer', round: 1, clause: '不存在条款', label: '公开立场' }, state), /条款不存在/);
  assert.match(evidenceProblem({ kind: 'strategy', round: 1, label: '策略' }, state), /类型不合法/);
  assert.match(evidenceProblem({ kind: 'offer', round: 1, label: '这行证据标题明显超过了后端允许的二十个字符上限' }, state), /标题/);
});

test('教练：泄露与坏证据的条目被丢弃，干净条目保留', () => {
  const state = stateOf({
    coach_advice: {
      status: 'ready',
      basis_version: 6,
      basis_round: 2,
      items: [
        itemOf({ id: 'leak', title: '对方真实底线', text: '对方 红线 已经被看穿。' }),
        itemOf({ id: 'ghost', evidence: [{ kind: 'action', round: 1, action_id: 'a999999', label: 'R1 报价' }] }),
        itemOf({ id: 'bad-kind', kind: 'stage' }),
        itemOf({ id: 'hint-leak', apply_hint: hintOf({ why: '对方BATNA 更低' }) }),
        itemOf({ id: 'keep' })
      ]
    }
  });
  const result = sanitizeCoach(state.coach_advice, state);
  assert.deepEqual(result.coach.items.map(item => item.id), ['keep']);
  assert.equal(result.dropped.length, 4);
  assert.match(result.dropped.map(row => row.reason).join('|'), /禁用词/);
  assert.match(result.dropped.map(row => row.reason).join('|'), /账本/);
  assert.match(result.dropped.map(row => row.reason).join('|'), /建议类型/);
});

test('教练：小报价单解析 —— 枚举/数值/越界/缺值', () => {
  const enumClause = clauses[0];
  const numericClause = clauses[1];
  const parsed = parseApplyHint(itemOf(), clauses);
  assert.equal(parsed.clause.name, '弃核范围与时限');
  assert.equal(parsed.cardId, 'anchor_offer');
  assert.equal(parsed.from, 'O5');
  assert.equal(parsed.to, 'O4');
  assert.equal(parsed.fallbackTo, 'O3');
  assert.equal(parsed.ap, 1);

  const numeric = parseApplyHint(
    itemOf({ apply_hint: hintOf({ clause: '能源与经济援助', from: 0, to: 50, fallback: { clause: '能源与经济援助', to: 60 } }) }),
    clauses
  );
  assert.equal(numeric.to, 50);

  // 枚举给了不存在的选项
  assert.equal(parseApplyHint(itemOf({ apply_hint: hintOf({ to: 'O9' }) }), clauses), null);
  // 数值议题给了字符串（C 的口径：numeric 必须是数字）
  assert.equal(parseApplyHint(
    itemOf({ apply_hint: hintOf({ clause: '能源与经济援助', from: 0, to: '50' }) }),
    clauses
  ), null);
  // 超出取值域
  assert.equal(parseApplyHint(
    itemOf({ apply_hint: hintOf({ clause: '能源与经济援助', from: 0, to: 500 }) }),
    clauses
  ), null);
  // 条款不在本局
  assert.equal(parseApplyHint(itemOf({ apply_hint: hintOf({ clause: '不存在条款' }) }), clauses), null);
  // from == to 等于没改动，不能当建议
  assert.equal(parseApplyHint(itemOf({ apply_hint: hintOf({ to: 'O5' }) }), clauses), null);
  // 坏 JSON 静默丢弃
  assert.equal(parseApplyHint(itemOf({ apply_hint: '{bad json' }), clauses), null);
  assert.equal(parseApplyHint(itemOf({ apply_hint: null }), clauses), null);
  assert.equal(numericClause.type, 'numeric');
  assert.equal(enumClause.type, 'enum');
});

test('教练：面板字段 —— 卡名、从→到、理由、代价、备选、证据', () => {
  const state = stateOf();
  const view = coachItemView(itemOf(), state);
  assert.equal(view.kind, 'next_move');
  assert.equal(view.kindLabel, COACH_KIND_LABEL.next_move);
  assert.equal(view.hintText.card, '锚定报价');
  assert.equal(view.hintText.clause, '弃核范围与时限');
  assert.equal(view.hintText.from, '现状');
  assert.equal(view.hintText.to, '关系正常化');
  assert.match(view.hintText.cost, /1 行动点/);
  assert.equal(view.hintText.fallback, '先冻结核计划');
  assert.match(view.hintText.expected, /不会自动提交/);
  assert.equal(view.locatable, true);
  assert.deepEqual(view.evidence.map(row => row.text), ['R1 我方报价']);

  // 没有小报价单的 risk / opportunity 不可定位
  const risk = coachItemView(itemOf({ kind: 'risk', apply_hint: null, ap_cost: null }), state);
  assert.equal(risk.locatable, false);
  assert.equal(risk.hintText, null);
});

test('教练：证据 label 已带 R{n} 时不重复前缀', () => {
  const rows = evidenceRows({
    evidence: [
      { kind: 'action', round: 2, label: 'R2 对手报价' },
      { kind: 'offer', round: 1, label: '豁免条款未决' }
    ]
  });
  assert.deepEqual(rows.map(row => row.text), ['R2 对手报价', 'R1 · 豁免条款未决']);
});

test('教练：面板三态与过期判断都读服务端字段', () => {
  const pending = coachView({ status: 'pending', basis_version: 0, basis_round: 1, items: [] }, stateOf());
  assert.equal(pending.status, 'pending');
  assert.equal(pending.items.length, 0);
  assert.match(pending.title, /生成中/);

  const failed = coachView({ status: 'failed', items: [], fail_reason: '规则算挂了' }, stateOf());
  assert.equal(failed.status, 'failed');
  assert.match(failed.meta, /规则算挂了/);

  const ready = coachView(
    { status: 'ready', basis_version: 6, basis_round: 2, items: [itemOf()] },
    stateOf()
  );
  assert.equal(ready.status, 'ready');
  assert.equal(ready.stale, false);
  assert.match(ready.meta, /基于 v6/);

  const stale = coachView(
    { status: 'ready', basis_version: 4, basis_round: 2, items: [itemOf()] },
    stateOf({ version: 6 })
  );
  assert.equal(stale.stale, true);
  assert.match(stale.meta, /建议基于 v4/);

  const absent = coachView(null, stateOf());
  assert.equal(absent.status, 'absent');
  assert.equal(absent.items.length, 0);
});

test('教练：定位只给条款与推荐值，不写草稿', () => {
  const state = stateOf();
  const target = locateTarget(itemOf(), state);
  assert.equal(target.clause, '弃核范围与时限');
  assert.equal(target.value, 'O4');
  assert.equal(target.valueText, '关系正常化');
  // 页面缓存的是视图对象：再点一次定位不该重新解析、也不该丢字段。
  const fromView = locateTarget(coachItemView(itemOf(), state), state);
  assert.deepEqual(fromView, target);
  assert.equal(locateTarget(itemOf({ kind: 'opportunity', apply_hint: null }), state), null);
  // 推荐值不在本局条款里时不给定位，避免滚到不存在的行
  assert.equal(locateTarget(itemOf({ apply_hint: hintOf({ clause: '不存在条款' }) }), state), null);
});

test('教练：字幕/播报句取第一条 next_move', () => {
  const view = coachView(
    { status: 'ready', basis_version: 6, basis_round: 2, items: [itemOf({ kind: 'risk', apply_hint: null }), itemOf()] },
    stateOf()
  );
  assert.match(coachAnnouncement(view), /^教练建议：下一手：弃核范围与时限/);
  assert.equal(coachAnnouncement({ status: 'pending', items: [] }), null);
});
