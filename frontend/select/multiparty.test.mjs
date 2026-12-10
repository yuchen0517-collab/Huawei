import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_TARGET,
  buildActionBody,
  buildOfferPatch,
  commonText,
  clausePartyOffers,
  driveDecision,
  draftsFromClauses,
  latestOffer,
  normalizeTarget,
  offerViews,
  seatLabel,
  signatureStats,
  targetPhrase,
  targetProblem,
  turnStatus,
  actionHistoryRows,
  actionSignature,
  voteRuleText,
  voteResultText,
  proposeNumeric,
  proposeEnum
} from './multipartyCore.js';

const seats = [
  { party_id: 'cn', label: '中国（主席国）' },
  { party_id: 'us', label: '美国' },
  { party_id: 'kp', label: '朝鲜' },
  { party_id: 'kr', label: '韩国' },
  { party_id: 'jp', label: '日本' },
  { party_id: 'ru', label: '俄罗斯' }
];

const clauses = [
  {
    name: '弃核范围与时限',
    type: 'enum',
    options: ['O1', 'O2', 'O3'],
    option_labels: { O1: '全面弃核', O2: '冻结加分阶段' },
    initial: 'O1'
  },
  {
    name: '能源与经济援助',
    type: 'numeric',
    unit: '万吨',
    range: { min: 0, max: 200, step: 10 },
    initial: 0
  }
];

function stateOf(overrides = {}) {
  return {
    viewer: 'kp',
    status: 'active',
    round: 3,
    version: 7,
    seats,
    clauses,
    turn: {
      order: seats.map(seat => seat.party_id),
      current: 'us',
      index: 1,
      round: 3,
      acted: ['cn'],
      is_my_turn: false,
      can_act: false,
      waiting_for: 'us'
    },
    offers: {
      cn: { version: 2, offers: { 弃核范围与时限: { option: 'O1' } } },
      us: { version: 4, offers: { 弃核范围与时限: { option: 'O2' }, 能源与经济援助: { option: 50 } } },
      kp: { version: 0, offers: {} }
    },
    action_history: [],
    open_issues: ['核查与履约'],
    ...overrides
  };
}

const cards = {
  anchor: {
    id: 'anchor_offer', name: '锚定报价', quote_board: true, available: true,
    action_types: ['offer'], payload: { kind: 'offer_patch', required: [] }
  },
  counter: {
    id: 'conditional_concession', name: '条件让步', quote_board: true, available: true,
    action_types: ['counter_offer', 'offer'], payload: { kind: 'offer_patch', required: [] }
  },
  final: {
    id: 'final_offer', name: '最后报价', quote_board: true, available: true,
    action_types: ['final_offer'], payload: { kind: 'offer_patch', required: [] }
  },
  role: {
    id: 'effective_condition', name: '附加生效条件', quote_board: true, available: true,
    target_clause: '核查与履约', action_types: ['offer', 'counter_offer'],
    payload: { kind: 'offer_patch', required: [], clause_role: 'condition' }
  },
  probe: {
    id: 'verify_capacity', name: '核查履约能力', quote_board: false, available: true,
    action_types: ['probe'], payload: { kind: 'probe', required: ['target'], optional: ['clause'] }
  },
  procedure: {
    id: 'adjourn', name: '暂时休会', quote_board: false, available: true,
    action_types: ['statement'], payload: { kind: 'procedure', required: ['option'] }
  },
  commitment: {
    id: 'public_commitment', name: '公开承诺', quote_board: false, available: true,
    action_types: ['statement'], payload: { kind: 'commitment', required: ['text'] }
  },
  locked: {
    id: 'issue_split', name: '分拆议题', quote_board: true, available: false, reason: '本局限用 1 次，已用尽',
    action_types: ['offer', 'counter_offer'], payload: { kind: 'offer_patch', required: [] }
  }
};

test('定向发言：默认全场，目标只接受本局其他席位', () => {
  assert.equal(normalizeTarget(ALL_TARGET), null);
  assert.equal(normalizeTarget(''), null);
  assert.equal(targetPhrase(seats, null), '对全场发言');
  assert.equal(targetPhrase(seats, 'us'), '对 美国 发言');
  assert.equal(seatLabel(seats, 'cn'), '中国（主席国）');
  assert.equal(targetProblem(seats, 'kp', null), null);
  assert.equal(targetProblem(seats, 'kp', 'us'), null);
  assert.match(targetProblem(seats, 'kp', 'kp'), /不能对自己/);
  assert.match(targetProblem(seats, 'kp', 'fr'), /不属于本局/);
});

test('报价草稿：只提交改过的条款，数值按 range 收敛', () => {
  const drafts = draftsFromClauses(clauses);
  assert.deepEqual(drafts, { 弃核范围与时限: 'O1', 能源与经济援助: 0 });

  const dirty = new Set(['能源与经济援助', '弃核范围与时限']);
  drafts['能源与经济援助'] = 260;
  drafts['弃核范围与时限'] = 'O2';
  const patch = buildOfferPatch(clauses, drafts, dirty);
  assert.deepEqual(patch['能源与经济援助'].option, 200);
  assert.deepEqual(patch['弃核范围与时限'].option, 'O2');

  // 没有 dirty 的条款不进 patch，避免「什么都没改也推进版本」。
  assert.deepEqual(buildOfferPatch(clauses, drafts, new Set()), {});
});

test('提议值：数值至少动一格，枚举优先跟对手', () => {
  assert.equal(proposeNumeric(clauses[1], 0, 100), 50);
  assert.equal(proposeNumeric(clauses[1], 0, 0), 10);
  assert.equal(proposeEnum(clauses[0], 'O1', 'O3'), 'O3');
  assert.equal(proposeEnum(clauses[0], 'O3', 'O3'), 'O3');
  assert.equal(proposeEnum({ options: ['A'] }, 'A', null), 'A');
});

test('各方报价：取版本最高的文本，逐方报价排除自己', () => {
  const state = stateOf();
  const latest = latestOffer(state, seats);
  assert.equal(latest.party, 'us');
  assert.equal(latest.version, 4);
  const common = commonText(state, seats);
  assert.equal(common.version, 4);
  assert.equal(common.values['弃核范围与时限'], 'O2');
  // 自己没报过的条款回落到场景初始值，不冒充共同文本。
  assert.equal(common.values['能源与经济援助'], 50);

  const rows = clausePartyOffers(state, '弃核范围与时限', seats, 'kp');
  assert.deepEqual(rows.map(row => row.party), ['cn', 'us']);
  assert.deepEqual(rows.map(row => row.value), ['O1', 'O2']);
});

test('共同文本：按版本叠加所有报价，不丢早先各方的改动', () => {
  const state = stateOf({
    offers: {
      cn: { version: 1, offers: { 弃核范围与时限: { option: 'O3' } } },
      us: { version: 2, offers: { 能源与经济援助: { option: 70 } } }
    }
  });
  const merged = commonText(state, seats);
  assert.equal(merged.version, 2);
  assert.equal(merged.party, 'us');
  assert.equal(merged.values['弃核范围与时限'], 'O3');
  assert.equal(merged.values['能源与经济援助'], 70);
});

test('双边旧投影也能读报价与共同文本', () => {
  const bil = stateOf({
    offers: undefined,
    viewer: 'cn',
    my_offer: { version: 3, offers: { 弃核范围与时限: { option: 'O2' } } },
    opponent_offer: { version: 5, offers: { 能源与经济援助: { option: 30 } } }
  });
  const views = offerViews(bil, [{ party_id: 'cn' }, { party_id: 'us' }]);
  assert.equal(views.cn.version, 3);
  assert.equal(views.us.version, 5);
  assert.equal(latestOffer(bil, [{ party_id: 'cn' }, { party_id: 'us' }]).version, 5);
});

test('行动组装：没有卡也没有报价要明确拦下', () => {
  const result = buildActionBody({ state: stateOf(), viewer: 'kp', drafts: {}, dirty: new Set() });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NEED_CARD');
});

test('行动组装：纯报价带上定向目标，全场写 null', () => {
  const drafts = { 弃核范围与时限: 'O3' };
  const targeted = buildActionBody({
    state: stateOf(), viewer: 'kp', targetPartyId: 'us', kind: 'offer',
    drafts, dirty: new Set(['弃核范围与时限']), statement: '美方若明确核查期限，我方愿讨论分阶段安排。'
  });
  assert.equal(targeted.ok, true);
  assert.equal(targeted.body.action_type, 'offer');
  assert.equal(targeted.body.target_party_id, 'us');
  assert.equal(targeted.body.offer_patch['弃核范围与时限'].option, 'O3');
  assert.equal(targeted.body.public_message, '美方若明确核查期限，我方愿讨论分阶段安排。');
  assert.equal(targeted.body.card_id, null);

  const all = buildActionBody({
    state: stateOf(), viewer: 'kp', targetPartyId: null, kind: 'offer',
    drafts, dirty: new Set(['弃核范围与时限']), statement: '我方建议各方先确认共同目标。'
  });
  assert.equal(all.body.target_party_id, null);
});

test('行动组装：定向到不存在或自己会被拦下', () => {
  const drafts = { 弃核范围与时限: 'O3' };
  for (const target of ['fr', 'kp']) {
    const result = buildActionBody({
      state: stateOf(), viewer: 'kp', targetPartyId: target, kind: 'offer',
      drafts, dirty: new Set(['弃核范围与时限'])
    });
    assert.equal(result.ok, false);
    assert.equal(result.code, 'BAD_TARGET');
  }
});

test('行动组装：报价卡 / 反报价卡 / 最后报价选对 action_type', () => {
  const patchDraft = { 弃核范围与时限: 'O3' };
  const dirty = new Set(['弃核范围与时限']);
  const anchor = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.anchor, drafts: patchDraft, dirty
  });
  assert.equal(anchor.body.action_type, 'offer');
  assert.equal(anchor.body.card_id, 'anchor_offer');
  assert.equal(anchor.body.card_payload, undefined);

  const counter = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.counter, drafts: patchDraft, dirty
  });
  assert.equal(counter.body.action_type, 'counter_offer');
  assert.equal(counter.body.card_payload, undefined);

  const final = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.final, drafts: patchDraft, dirty
  });
  assert.equal(final.body.action_type, 'final_offer');
});

test('行动组装：报价卡缺条款 / 未填报价 / 卡已用尽都有明确原因', () => {
  const missingQuote = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.anchor, drafts: {}, dirty: new Set()
  });
  assert.equal(missingQuote.code, 'NEED_QUOTE');

  const missingClause = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.role,
    drafts: { 弃核范围与时限: 'O3' }, dirty: new Set(['弃核范围与时限'])
  });
  assert.equal(missingClause.code, 'NEED_CLAUSE');
  assert.equal(missingClause.clause, '核查与履约');

  const locked = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.locked, drafts: {}, dirty: new Set()
  });
  assert.equal(locked.code, 'CARD_LOCKED');
});

test('行动组装：试探 / 程序 / 承诺卡各自带对载荷', () => {
  const probe = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.probe, targetPartyId: 'jp', statement: '请说明核查安排。'
  });
  assert.equal(probe.body.action_type, 'probe');
  assert.deepEqual(probe.body.card_payload, { target: 'jp', clause: '核查与履约' });
  assert.deepEqual(probe.body.offer_patch, {});

  const probeAll = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.probe, targetPartyId: null
  });
  assert.equal(probeAll.ok, false);
  assert.equal(probeAll.code, 'NEED_TARGET');

  const procedure = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.procedure, statement: '建议休会十分钟。'
  });
  assert.equal(procedure.body.action_type, 'statement');
  assert.equal(procedure.body.card_payload.option, '暂时休会：建议休会十分钟。');

  const commitment = buildActionBody({
    state: stateOf(), viewer: 'kp', card: cards.commitment, statement: '我方承诺不首先使用。'
  });
  assert.equal(commitment.body.action_type, 'statement');
  assert.deepEqual(commitment.body.card_payload, { text: '我方承诺不首先使用。' });
});

test('行动组装：基础行动不带报价', () => {
  for (const kind of ['accept', 'reject', 'walk_away']) {
    const result = buildActionBody({
      state: stateOf(), viewer: 'kp', kind, drafts: { 弃核范围与时限: 'O3' },
      dirty: new Set(['弃核范围与时限']), statement: '我方决定。'
    });
    assert.equal(result.ok, true, kind);
    assert.equal(result.body.action_type, kind);
    assert.deepEqual(result.body.offer_patch, {});
  }
});

test('行动指纹：换目标 / 换卡 / 改声明都会换号', () => {
  const base = {
    targetPartyId: null, cardId: 'anchor_offer',
    drafts: { a: 1 }, dirty: new Set(['a']), statement: 'hi', kind: 'card'
  };
  const first = actionSignature(base);
  assert.notEqual(first, actionSignature({ ...base, targetPartyId: 'us' }));
  assert.notEqual(first, actionSignature({ ...base, cardId: 'final_offer' }));
  assert.notEqual(first, actionSignature({ ...base, statement: 'hi2' }));
  assert.equal(first, actionSignature({ ...base, targetPartyId: 'all' }));
});

test('行动历史：每条按自己的 target_party_id 渲染，旧记录不被新选择改写', () => {
  const state = stateOf({
    action_history: [
      { action_id: 'a1', round: 1, actor: 'cn', action_type: 'offer', target_party_id: 'us', public_message: '对美方说。' },
      { action_id: 'a2', round: 1, actor: 'us', action_type: 'statement', target_party_id: null, public_message: '对全场说。' }
    ]
  });
  const rows = actionHistoryRows(state, seats, 'cn');
  assert.equal(rows[0].targetText, '→ 美国');
  assert.equal(rows[0].self, true);
  assert.equal(rows[1].targetText, '→ 全场');
  assert.equal(rows[1].self, false);
  // 再选一次目标（不重新读历史）也不会改旧行。
  const again = actionHistoryRows(state, seats, 'kp');
  assert.deepEqual(again.map(row => row.targetText), ['→ 美国', '→ 全场']);
});

test('回合状态与推进决策：join 等玩家 / auto 可代打但要能接管', () => {
  const myTurn = stateOf({
    turn: { order: seats.map(s => s.party_id), current: 'kp', index: 2, round: 3, acted: ['cn', 'us'], is_my_turn: true, waiting_for: null }
  });
  assert.equal(turnStatus(myTurn, seats).phase, 'my-turn');
  assert.equal(turnStatus(stateOf(), seats).phase, 'waiting');
  assert.equal(driveDecision(stateOf()), 'advance');
  assert.equal(driveDecision(myTurn), 'wait');
  assert.equal(driveDecision(myTurn, 'auto'), 'advance');
  assert.equal(driveDecision(myTurn, 'auto', true), 'wait');
  assert.equal(driveDecision({ ...stateOf(), status: 'ended' }), 'wait');
  assert.equal(driveDecision({ ...stateOf(), turn: undefined }), 'wait');
  assert.equal(driveDecision({ ...stateOf(), turn: undefined }, 'auto'), 'advance');
  assert.equal(driveDecision({ ...stateOf(), turn: undefined }, 'auto', true), 'wait');
});

test('投票展示：阈值只用服务端给的 tally，不硬编码 4/6', () => {
  assert.match(voteRuleText({ mode: 'two_thirds' }, { threshold: 4, total: 6 }), /4 \/ 6 票通过/);
  assert.match(voteRuleText({ mode: 'unanimity' }, { threshold: 6, total: 6 }), /一致同意 · 6 \/ 6/);
  assert.match(voteRuleText({ mode: 'two_thirds' }, null), /阈值以服务端判定为准/);

  const state = stateOf({
    votes: { cn: 'yes', us: 'no' },
    vote_tally: { yes: 1, no: 1, abstain: 0, cast: 2, total: 6, threshold: 4, passed: false, remaining: 4 }
  });
  assert.match(voteResultText(state), /还有 4 席未表决/);
  assert.match(voteResultText({ ...state, vote_tally: { ...state.vote_tally, cast: 6, remaining: 0 } }), /未达通过阈值/);
  assert.match(voteResultText({ ...state, vote_tally: { ...state.vote_tally, cast: 6, remaining: 0, passed: true } }), /等待服务端结算/);
});

test('签署进度：逐席取 signatures / votes，不假定所有席位都投过票', () => {
  const state = stateOf({ signatures: { cn: 2, us: 2 }, votes: { cn: 'yes' } });
  const stats = signatureStats(state, seats);
  assert.equal(stats.signed, 2);
  assert.equal(stats.total, 6);
  assert.equal(stats.percent, 33);
  assert.equal(stats.votes, 1);
  assert.deepEqual(stats.rows.map(row => row.voteLabel).slice(0, 3), ['赞成', '未表决', '未表决']);
  assert.deepEqual(stats.rows.map(row => row.version).slice(0, 3), [2, 2, null]);
});
