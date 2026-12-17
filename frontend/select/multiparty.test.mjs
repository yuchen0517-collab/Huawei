import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALL_TARGET,
  SIDE_TALK_DISCLAIMER,
  buildActionBody,
  buildOfferPatch,
  buildSideTalkBody,
  clauseFlowView,
  clauseResultOf,
  clauseStatusText,
  ballotView,
  closeReasonText,
  commonText,
  clausePartyOffers,
  driveDecision,
  draftsFromClauses,
  freezeReason,
  latestOffer,
  motionText,
  normalizeTarget,
  offerViews,
  protocolView,
  seatLabel,
  sideTalkAnchorText,
  sideTalkCanPropose,
  sideTalkDebriefPairs,
  sideTalkDebriefView,
  sideTalkDraftProblem,
  sideTalkEnabled,
  sideTalkEnvoys,
  sideTalkGraphView,
  sideTalkSegment,
  sideTalkSettlementText,
  sideTalkSlips,
  sideTalkStatsView,
  sideTalkTargetRows,
  sideTalkTargetView,
  sideTalkTermsFromDraft,
  signatureStats,
  signingProgress,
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

test('行动组装：报价卡 / 还价卡 / 最后报价选对 action_type', () => {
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
  assert.equal(counter.body.action_type, 'offer');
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
  assert.equal(probeAll.ok, true);
  assert.deepEqual(probeAll.body.card_payload, { clause: '核查与履约' });
  assert.equal(probeAll.body.target_party_id, null);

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
  assert.match(
    voteRuleText({ mode: 'two_thirds_present_voting' }, { yes: 3, no: 1, threshold: 3, total: 6 }),
    /出席并投票.*当前通过线 3 \/ 4 席/,
  );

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

// ---------------------------------------------------------------------------
// 阶段七 W6：逐条款流程（导航 / 结束原因 / 表决 / 最终协议）
// ---------------------------------------------------------------------------

function clauseState(overrides = {}) {
  return {
    clause_id: 'I1',
    name: '弃核范围与时限',
    index: 0,
    has_baseline: true,
    baseline_value: 'O1',
    draft_value: 'O1',
    proposal_version: 0,
    ballot_id: null,
    status: 'negotiating',
    locked: false,
    votes: {},
    vote_result: null,
    final_value: null,
    history: [],
    ...overrides
  };
}

function freezeEvent(reason, round = 3) {
  return {
    event: 'clause_freeze',
    clause_id: 'I1',
    proposal_version: 4,
    draft_value: 'O2',
    global_round: 5,
    clause_index: 0,
    clause_round: round,
    reason
  };
}

function clauseStates() {
  return [
    clauseState(),
    clauseState({
      clause_id: 'I2', name: '能源与经济援助', index: 1,
      has_baseline: true, baseline_value: 0, draft_value: 50, status: 'pending'
    }),
    clauseState({
      clause_id: 'I3', name: '核查与履约', index: 2,
      has_baseline: false, baseline_value: null, draft_value: 'O2', status: 'pending'
    })
  ];
}

function clauseFlow(overrides = {}) {
  return {
    negotiation_mode: 'clause_by_clause',
    current_clause_index: 0,
    clause_phase: 'negotiating',
    max_rounds_per_clause: 5,
    total: 3,
    states: clauseStates(),
    summary: { modified: 0, maintained: 0, rejected: 0, total: 3, settled: 0, complete: false },
    signing: { signed: [], declined: [], pending: seats.map(seat => seat.party_id), complete: false, ready: false },
    ...overrides
  };
}

function clauseStateOf(overrides = {}) {
  return {
    viewer: 'kp',
    status: 'active',
    round: 5,
    global_round: 5,
    clause_round: 2,
    version: 9,
    seats,
    clauses,
    actors: seats.map(seat => seat.party_id),
    votes: {},
    vote_tally: { yes: 0, no: 0, abstain: 0, cast: 0, total: 6, threshold: 4, passed: false, remaining: 6 },
    signatures: {},
    turn: {
      order: seats.map(seat => seat.party_id), current: 'us', index: 1,
      round: 5, acted: ['cn'], is_my_turn: false, waiting_for: 'us'
    },
    clause: clauseFlow(),
    ...overrides
  };
}

test('逐条款导航：显示「当前条款 X/N · 第 Y 轮（上限 5）」', () => {
  const state = clauseStateOf();
  const view = clauseFlowView(state);
  assert.equal(view.present, true);
  assert.equal(view.headline, '当前条款 1/3 · 第 2 轮（上限 5）');
  assert.equal(view.total, 3);
  assert.equal(view.round, 2);
  assert.equal(view.maxRounds, 5);
  assert.equal(view.phaseLabel, '谈判中');
  assert.equal(view.rows.length, 3);
  assert.equal(view.rows[0].current, true);
  assert.equal(view.rows[0].statusLabel, '谈判中');
  assert.equal(view.rows[1].statusLabel, '未开始');
  assert.match(view.note, /本轮 6 席已行动 1 席/);
  assert.match(view.note, /≥4 席支持/);
  assert.match(view.note, /谈满 5 轮/);
  assert.equal(view.canMotion, true);
  assert.equal(view.canVote, false);

  // 没有条款投影（老会话 / 没启用逐条款）时导航整块不出现。
  const legacy = clauseFlowView({ status: 'active' });
  assert.equal(legacy.present, false);
  assert.equal(legacy.headline, '未启用逐条款流程');
  assert.equal(legacy.canMotion, false);
});

test('结束原因：只读服务端 clause_freeze.reason，三种原因各有说明', () => {
  const table = [
    ['converged', '全员收敛', '自动进入表决'],
    ['motion', '2/3 动议', '提前进入表决'],
    ['cap', '第 5 轮上限', '强制进入表决']
  ];
  for (const [reason, label, note] of table) {
    const item = clauseState({ status: 'voting', ballot_id: 'ballot-I1-v4', history: [freezeEvent(reason)] });
    assert.equal(freezeReason(item), reason);
    assert.match(closeReasonText(reason), new RegExp(note));
    assert.equal(clauseFlowView(clauseStateOf({
      clause: clauseFlow({ clause_phase: 'voting', states: [item, ...clauseStates().slice(1)] })
    })).reasonLabel, label);
  }
  assert.equal(freezeReason(clauseState()), null);
  assert.equal(freezeReason(clauseState({ history: [{ event: 'ballot_open' }] })), null);
  // 服务端给了不认识的 reason 也不猜：宁可不显示，也不编一个结束原因。
  assert.equal(freezeReason(clauseState({ history: [{ event: 'clause_freeze', reason: 'weird' }] })), null);

  const votingView = clauseFlowView(clauseStateOf({
    clause: clauseFlow({
      clause_phase: 'voting',
      states: [clauseState({ status: 'voting', history: [freezeEvent('motion', 4)] }), ...clauseStates().slice(1)]
    })
  }));
  assert.equal(votingView.reason, 'motion');
  assert.equal(votingView.reasonLabel, '2/3 动议');
  assert.match(votingView.note, /本条款结束原因：2\/3 动议/);
  assert.equal(votingView.canVote, true);
  assert.equal(votingView.canMotion, false);
});

test('没有开票时：顶层 vote_tally 只是一份门槛投影，不当票数用', () => {
  const state = clauseStateOf({
    vote_tally: { yes: 3, no: 2, abstain: 1, cast: 6, total: 6, threshold: 4, passed: true, remaining: 0 }
  });
  const ballot = ballotView(state);
  assert.equal(ballot.open, false);
  assert.equal(ballot.canVote, false);
  assert.equal(ballot.cast, 0);
  assert.equal(ballot.myVote, null);
  assert.match(ballot.note, /当前没有开着的条款表决/);
  assert.match(ballotView({ ...state, status: 'ended' }).note, /本场已终局/);
});

test('开票后：ballot_id、冻结文本、我的票与剩余席位数都来自条款状态', () => {
  const frozen = clauseState({
    status: 'voting',
    ballot_id: 'ballot-I1-v4',
    proposal_version: 4,
    draft_value: 'O2',
    votes: { cn: 'yes', us: 'no' },
    history: [freezeEvent('converged')]
  });
  const state = clauseStateOf({
    votes: { cn: 'yes', us: 'no' },
    vote_tally: { yes: 1, no: 1, abstain: 0, cast: 2, total: 6, threshold: 4, passed: false, remaining: 4 },
    clause: clauseFlow({ clause_phase: 'voting', states: [frozen, ...clauseStates().slice(1)] })
  });
  const ballot = ballotView(state);
  assert.equal(ballot.open, true);
  assert.equal(ballot.ballotId, 'ballot-I1-v4');
  assert.equal(ballot.proposalVersion, 4);
  assert.equal(ballot.clauseName, '弃核范围与时限');
  assert.equal(ballot.draftLabel, '冻结加分阶段');
  assert.equal(ballot.myVote, null);
  assert.equal(ballot.canVote, true);
  assert.equal(ballot.cast, 2);
  assert.equal(ballot.remaining, 4);
  assert.equal(ballot.threshold, 4);
  assert.match(ballot.note, /每位席位一票/);

  // 已经投过：不可改票，按钮要关掉（PRD §7.2）。
  const voted = ballotView({
    ...state,
    clause: clauseFlow({
      clause_phase: 'voting',
      states: [{ ...frozen, votes: { ...frozen.votes, kp: 'abstain' } }, ...clauseStates().slice(1)]
    })
  });
  assert.equal(voted.myVote, 'abstain');
  assert.equal(voted.canVote, false);
  assert.match(voted.note, /一席一票，提交后不可修改/);
});

test('条款归属：通过=修改 / 未通过有原条款=维持 / 无原条款或空文本=未采用', () => {
  assert.equal(clauseResultOf({ status: 'passed', final_value: 'O2' }), 'modified');
  assert.equal(clauseResultOf({ status: 'not_passed', final_value: 'O1' }), 'maintained');
  assert.equal(clauseResultOf({ status: 'not_passed', final_value: null }), 'rejected');
  assert.equal(clauseResultOf({ status: 'passed', final_value: '' }), 'rejected');
  assert.equal(clauseResultOf({ status: 'passed', final_value: '   ' }), 'rejected');
  assert.equal(clauseResultOf({}), 'rejected');
});

test('最终协议：三计数与签署门只读服务端，逐条款归属按 final_value', () => {
  const settled = [
    clauseState({
      status: 'passed', locked: true, final_value: 'O2', proposal_version: 4,
      votes: { cn: 'yes' },
      vote_result: { yes: 6, no: 0, abstain: 0, cast: 6, total: 6, threshold: 4, passed: true },
      history: [freezeEvent('converged')]
    }),
    clauseState({
      clause_id: 'I2', name: '能源与经济援助', index: 1, status: 'not_passed', locked: true,
      baseline_value: 0, final_value: 0,
      vote_result: { yes: 3, no: 3, abstain: 0, cast: 6, total: 6, threshold: 4, passed: false }
    }),
    clauseState({
      clause_id: 'I3', name: '核查与履约', index: 2, status: 'not_passed', locked: true,
      has_baseline: false, baseline_value: null, final_value: null,
      vote_result: { yes: 2, no: 4, abstain: 0, cast: 6, total: 6, threshold: 4, passed: false }
    })
  ];
  const state = clauseStateOf({
    clause: clauseFlow({
      current_clause_index: 2,
      clause_phase: 'final_review',
      states: settled,
      summary: { modified: 1, maintained: 1, rejected: 1, total: 3, settled: 3, complete: true },
      signing: { signed: ['cn'], declined: [], pending: seats.map(seat => seat.party_id).slice(1), complete: false, ready: true }
    })
  });
  const protocol = protocolView(state);
  assert.equal(protocol.present, true);
  assert.equal(protocol.ready, true);
  assert.equal(protocol.phaseLabel, '最终确认');
  assert.equal(protocol.countsText, '修改 1 项 · 维持现状 1 项 · 未采用 1 项');
  assert.equal(protocol.progressText, '已结算 3 / 3 条');
  assert.equal(protocol.rows[0].resultLabel, '修改');
  assert.equal(protocol.rows[0].finalLabel, '冻结加分阶段');
  assert.equal(protocol.rows[1].resultLabel, '维持现状');
  assert.equal(protocol.rows[2].resultLabel, '未采用');
  assert.equal(protocol.rows[2].finalLabel, '—');
  assert.equal(protocol.signedCount, 1);
  assert.equal(protocol.declinedCount, 0);
  assert.equal(protocol.pendingCount, 5);
  assert.equal(protocol.signingRows[0].decisionLabel, '已签署');
  assert.equal(protocol.signingRows[2].decisionLabel, '待表态');
  assert.equal(protocol.myDecision, 'pending');
  assert.equal(protocol.canSign, true);
  // 计数不自己数：服务端给什么就显示什么（哪怕与逐行归属看起来不一致）。
  assert.equal(protocol.summary.modified, 1);
});

test('签署进度：未结算看条款进度，结算后看逐席表态', () => {
  const before = signingProgress(clauseStateOf(), seats);
  assert.equal(before.ready, false);
  assert.equal(before.percent, 0);
  assert.match(before.label, /待全部条款结算/);
  assert.match(before.detail, /条款已结算 0 \/ 3/);

  const settled = clauseStates().map(item => ({
    ...item, status: 'passed', locked: true, final_value: item.draft_value
  }));
  const state = clauseStateOf({
    clause: clauseFlow({
      clause_phase: 'signing',
      states: settled,
      summary: { modified: 3, maintained: 0, rejected: 0, total: 3, settled: 3, complete: true },
      signing: {
        signed: ['cn', 'us'], declined: ['ru'], pending: ['kp', 'kr', 'jp'],
        complete: false, ready: true
      }
    })
  });
  const progress = signingProgress(state, seats);
  assert.equal(progress.ready, true);
  assert.equal(progress.signed, 2);
  assert.equal(progress.declined, 1);
  assert.equal(progress.decided, 3);
  assert.equal(progress.percent, 50);
  assert.match(progress.label, /已表态 3 \/ 6/);
  assert.match(progress.detail, /签署 2 · 拒签 1 · 待表态 3/);
  assert.equal(progress.rows.find(row => row.party === 'ru').decisionLabel, '拒签');
  assert.equal(progress.rows.find(row => row.party === 'kp').decisionLabel, '待表态');
});

test('动议：门槛按席位数，缓存只在本轮本条有效', () => {
  const state = clauseStateOf();
  const pending = clauseFlowView(state, {
    motion: { global_round: 5, clause_index: 0, by: 'cn', support_count: 1, threshold: 4, passed: false }
  });
  assert.equal(pending.motionPending, true);
  assert.equal(pending.canMotion, false);
  assert.match(pending.motionText, /中国/);
  assert.match(pending.motionText, /支持 1 \/ 4/);
  assert.match(pending.motionText, /本轮末作废/);
  // 换了一轮或换了一条，缓存的动议都不再算数。
  assert.equal(clauseFlowView(state, {
    motion: { global_round: 4, clause_index: 0, by: 'cn' }
  }).motionPending, false);
  assert.equal(clauseFlowView(state, {
    motion: { global_round: 5, clause_index: 1, by: 'cn' }
  }).motionPending, false);
  // 已经开票时也不能再提动议。
  assert.equal(clauseFlowView(clauseStateOf({
    clause: clauseFlow({ clause_phase: 'voting' })
  }), { motion: null }).canMotion, false);

  assert.equal(clauseFlowView(state).motionThreshold, 4);
  const bilateral = clauseStateOf({
    seats: seats.slice(0, 2),
    actors: ['cn', 'us'],
    turn: undefined
  });
  assert.equal(clauseFlowView(bilateral).motionThreshold, 2);
  assert.equal(motionText({ by: 'us', support: ['us'], threshold: 4, passed: true }, seats),
    '结束动议：美国 发起 · 支持 1 / 4 · 已达门槛，本轮末结束本条款');
  // 没有席位表时退回 party_id，不编造席位名。
  assert.match(motionText({ by: 'us', support: ['us'], threshold: 4 }), /^结束动议：us 发起/);
  assert.equal(motionText(null), '');
});

test('侧栏状态与回合条：条款阶段不再装成「等待某席行动」', () => {
  const negotiating = clauseStateOf();
  assert.match(clauseStatusText(negotiating), /谈判中：当前条款 1\/3/);

  const voting = clauseStateOf({
    votes: { cn: 'yes', us: 'no' },
    vote_tally: { yes: 1, no: 1, abstain: 0, cast: 2, total: 6, threshold: 4, passed: false, remaining: 4 },
    clause: clauseFlow({ clause_phase: 'voting', states: [clauseState({ status: 'voting', history: [freezeEvent('cap')] }), ...clauseStates().slice(1)] })
  });
  assert.match(clauseStatusText(voting), /条款表决中：已投 2 \/ 6，还有 4 席未投/);
  assert.equal(turnStatus(voting, seats).phase, 'clause');
  assert.match(turnStatus(voting, seats).text, /条款表决中/);
  // 服务端在表决期不给 turn.current：不能显示成「等待 其他席位」。
  assert.doesNotMatch(turnStatus({ ...voting, turn: { ...voting.turn, current: null } }, seats).text, /等待/);

  const final = clauseStateOf({
    clause: clauseFlow({
      clause_phase: 'final_review',
      signing: { signed: ['cn'], declined: [], pending: seats.map(seat => seat.party_id).slice(1), complete: false, ready: true }
    })
  });
  assert.match(clauseStatusText(final), /最终确认：待 5 席表态/);
  assert.match(turnStatus(final, seats).text, /最终协议待表态/);

  const ended = { ...negotiating, status: 'ended', ending_id: 'E03' };
  assert.equal(turnStatus(ended, seats).phase, 'ended');
  assert.match(clauseStatusText(ended), /已终局 · E03/);
});

// ---------------------------------------------------------------------------
// 阶段十一 W14：场下接触（关系图两档 / 对象难度 / 发起草案 / 待回应）
// ---------------------------------------------------------------------------

function sideTalkStateOf(overrides = {}) {
  return clauseStateOf({
    // 自己那一行（我方信任谁）特意与「谁信任我方」不同：难度必须读 incoming。
    relationships: { cn: 95, us: 92, kr: 90, jp: 88, ru: 86 },
    relationships_incoming: { cn: 34, us: 35, kr: 64, jp: 65, ru: 15 },
    relationship_levels: {},
    relationship_deltas: { outgoing: {}, incoming: {} },
    side_talk_links: [],
    side_talks: [],
    ...overrides
  });
}

function sideTalkDraftOf(overrides = {}) {
  return {
    step: 3,
    mode: 'propose',
    slipId: null,
    target: 'cn',
    orientation: 'proposer',
    kinds: { mine: 'vote', theirs: 'propose' },
    terms: {
      mine: { clauseId: 'I1', option: 'O2' },
      theirs: { clauseId: 'I2', option: '50' }
    },
    ...overrides
  };
}

function sideTalkSlipOf(overrides = {}) {
  return {
    participants: ['kp', 'cn'],
    id: 'st-0007',
    global_round_created: 1,
    clause_created: 'I1',
    proposer: 'kp',
    counterparty: 'cn',
    initiated_by: 'player',
    terms: {
      proposer_owes: { kind: 'vote', clause: 'I1', option: 'O2', stance: 'yes' },
      counterparty_owes: { kind: 'propose', clause: 'I2', option: '50' }
    },
    status: 'pending',
    obligation_results: { proposer: 'pending', counterparty: 'pending' },
    hands: 1,
    turn: 'counterparty',
    history: [],
    settlements: [],
    expires_on: { event: 'ballot_open', clause: 'I1' },
    reject_reason: null,
    ...overrides
  };
}

test('场下关系图：两档 + 双向箭头坐标，图上没有交易内容', () => {
  const positions = {
    cn: { x: 100, y: 60, halfWidth: 71, halfHeight: 39 },
    kp: { x: 300, y: 300, halfWidth: 71, halfHeight: 39 },
    us: { x: 420, y: 120, halfWidth: 71, halfHeight: 39 }
  };
  const state = sideTalkStateOf({
    side_talk_links: [
      { a: 'cn', b: 'kp', state: 'negotiating' },
      { a: 'kp', b: 'us', state: 'closed' }
    ]
  });
  const view = sideTalkGraphView(state, { positions, width: 500, height: 400 });
  assert.equal(view.count, 2);
  assert.equal(view.negotiating, 1);
  assert.equal(view.closed, 1);
  assert.equal(view.empty, false);
  assert.match(view.ariaLabel, /2 条场下接触（磋商中 1 条）/);

  const live = view.rows[0];
  const done = view.rows[1];
  assert.equal(live.mode, 'negotiating');
  assert.equal(live.modeLabel, '磋商中');
  assert.equal(live.animated, true);
  assert.equal(done.mode, 'closed');
  assert.equal(done.animated, false);
  // 两档的 aria-label 只写「谁和谁」，不带条款 / 选项 / 谁违约。
  assert.equal(live.ariaLabel, '中国（主席国）与朝鲜正在进行场下接触');
  assert.equal(done.ariaLabel, '朝鲜与美国本轮的场下接触已结束');
  // 线停在卡片边框外（矩形半宽/半高 + 4px 余量），两端各一个三角箭头。
  assert.equal(live.points.arrowA.split(' ').length, 3);
  assert.equal(live.points.arrowB.split(' ').length, 3);
  const gap = Math.hypot(live.points.x1 - 100, live.points.y1 - 60);
  const ux = (300 - 100) / Math.hypot(200, 240);
  const uy = (300 - 60) / Math.hypot(200, 240);
  const expectedGap = Math.min(71 / Math.abs(ux), 39 / Math.abs(uy)) + 4;
  assert.ok(Math.abs(gap - expectedGap) < 0.5, `端点停在卡片边框外（期望 ${expectedGap.toFixed(1)}，实际 ${gap.toFixed(1)}）`);
  // 图上不出现任何条款名 / 选项 / 义务字段。
  const serialized = JSON.stringify(view);
  assert.doesNotMatch(serialized, /弃核|核查|能源|O2|st-\d/);
  assert.equal('terms' in live, false);
});

test('场下关系图：近水平 / 近垂直的连线也把箭头留在卡片外', () => {
  // 卡片 142×78：纯水平方向时端点应在半宽 71 之外，纯垂直时在半高 39 之外。
  const horizontal = sideTalkSegment(
    { x: 0, y: 0, halfWidth: 71, halfHeight: 39 },
    { x: 400, y: 0, halfWidth: 71, halfHeight: 39 }
  );
  assert.equal(horizontal.x1, 75);
  assert.equal(horizontal.x2, 325);
  const vertical = sideTalkSegment(
    { x: 0, y: 0, halfWidth: 71, halfHeight: 39 },
    { x: 0, y: 400, halfWidth: 71, halfHeight: 39 }
  );
  assert.equal(vertical.y1, 43);
  assert.equal(vertical.y2, 357);
  // 没量卡片尺寸时退回默认半宽 71 / 半高 39，不会画到卡片里。
  const fallback = sideTalkSegment({ x: 0, y: 0 }, { x: 400, y: 0 });
  assert.equal(fallback.x1, 75);
});

test('场下关系图：空表 / 旧记录 / 太近的席位都不画脏线', () => {
  const empty = sideTalkGraphView(sideTalkStateOf(), { positions: {}, width: 0, height: 0 });
  assert.equal(empty.empty, true);
  assert.equal(empty.count, 0);
  assert.equal(empty.ariaLabel, '场下关系图：当前轮没有场下接触');

  // 服务端只会给两档；认不出的状态、指向自己、缺字段一律跳过。
  const odd = sideTalkGraphView(sideTalkStateOf({
    side_talk_links: [
      { a: 'cn', b: 'us', state: 'unknown' },
      { a: 'cn', b: 'cn', state: 'closed' },
      { a: 'cn', b: 'us' }
    ]
  }), { positions: { cn: { x: 0, y: 0 }, us: { x: 100, y: 0 } }, width: 200, height: 200 });
  assert.equal(odd.count, 0);

  // 席位太近（窄屏）时宁可不画，也不把箭头叠在卡片上。
  assert.equal(sideTalkSegment({ x: 0, y: 0 }, { x: 60, y: 0 }), null);
  assert.equal(sideTalkSegment({ x: 0, y: 0 }, { x: 400, y: 0 }).arrowA.split(' ').length, 3);
});

test('场下对象：目标对我方的等级与难度定性，34/35/64/65 边界，不给概率', () => {
  const state = sideTalkStateOf();
  const rows = sideTalkTargetRows(state, seats, 'kp');
  assert.deepEqual(rows.map(row => row.party), ['cn', 'us', 'kr', 'jp', 'ru']);
  const byParty = Object.fromEntries(rows.map(row => [row.party, row]));

  // 读 incoming（谁信任我方），不读自己那一行：34 冷淡、35/64 中性、65 热络。
  assert.equal(byParty.cn.score, 34);
  assert.equal(byParty.cn.level, 'cold');
  assert.equal(byParty.cn.difficulty, '倾向拒绝');
  assert.equal(byParty.us.level, 'neutral');
  assert.equal(byParty.us.difficulty, '可能还价');
  assert.equal(byParty.kr.level, 'neutral');
  assert.equal(byParty.jp.level, 'warm');
  assert.equal(byParty.jp.difficulty, '容易接受');
  assert.equal(byParty.ru.level, 'cold');

  // 一句话里是「等级 + 定性」，没有任何接受概率。
  assert.equal(byParty.us.text, '美国对我方：35 · 中性 · 可能还价');
  assert.doesNotMatch(JSON.stringify(rows), /概率|%/);

  // 服务端没下发这一列时给「等级未知」，不猜一个等级。
  const blank = sideTalkTargetView(sideTalkStateOf({ relationships_incoming: {} }), seats, 'cn');
  assert.equal(blank.score, null);
  assert.equal(blank.level, null);
  assert.equal(blank.difficulty, '未知');
});

test('币种结算事件：三类各一句，锚点取最早冻结的条款，不手填期限', () => {
  const state = sideTalkStateOf();
  for (const kind of ['vote', 'propose', 'inaction']) {
    const mine = sideTalkSettlementText(kind, '我方');
    const theirs = sideTalkSettlementText(kind, '对方');
    assert.ok(mine.length > 10, kind);
    assert.equal(mine.includes('{who}'), false);
    assert.equal(mine.includes('我方'), true);
    assert.equal(theirs.includes('对方'), true);
  }
  assert.match(sideTalkSettlementText('vote', '我方'), /开票/);
  assert.match(sideTalkSettlementText('propose', '对方'), /正式提交/);
  assert.match(sideTalkSettlementText('inaction', '对方'), /一刻.*违约|即刻违约/);
  assert.equal(sideTalkSettlementText('bogus', '我方'), '');

  // 两项义务指向不同条款时，锚点取场景顺序里靠前的那条（I1）。
  const draft = sideTalkDraftOf();
  const anchor = sideTalkAnchorText(state, draft);
  assert.match(anchor, /I1/);
  assert.match(anchor, /不.*当|不需要/);
  assert.doesNotMatch(anchor, /第 \d+ 轮/);
});

test('发起草案 → terms：朝向不换，票类自动带 stance=yes，数字选项转字符串', () => {
  const propose = sideTalkTermsFromDraft(sideTalkDraftOf());
  assert.deepEqual(propose.proposer_owes, { kind: 'vote', clause: 'I1', option: 'O2', stance: 'yes' });
  assert.deepEqual(propose.counterparty_owes, { kind: 'propose', clause: 'I2', option: '50' });
  assert.equal(typeof propose.counterparty_owes.option, 'string');

  // 还价沿用原单朝向：我在这张单上是 counterparty，我方义务就落到 counterparty_owes。
  const counter = sideTalkTermsFromDraft(sideTalkDraftOf({ mode: 'counter', orientation: 'counterparty', slipId: 'st-0007' }));
  assert.deepEqual(counter.counterparty_owes, { kind: 'vote', clause: 'I1', option: 'O2', stance: 'yes' });
  assert.deepEqual(counter.proposer_owes, { kind: 'propose', clause: 'I2', option: '50' });
});

test('发起自检：缺对象 / 缺条款 / 条款已冻结 / 没填选项各有原因', () => {
  const state = sideTalkStateOf();
  assert.equal(sideTalkDraftProblem(state, sideTalkDraftOf()), null);
  assert.match(sideTalkDraftProblem(state, sideTalkDraftOf({ target: null })), /第一步选一个发起对象/);
  assert.match(sideTalkDraftProblem(state, sideTalkDraftOf({
    terms: { mine: { clauseId: '', option: '' }, theirs: { clauseId: 'I2', option: '50' } }
  })), /我方义务还没有选目标条款/);
  assert.match(sideTalkDraftProblem(state, sideTalkDraftOf({
    terms: { mine: { clauseId: 'I1', option: 'O2' }, theirs: { clauseId: 'I2', option: '' } }
  })), /对方义务还没有填选项/);
  assert.match(sideTalkDraftProblem(state, sideTalkDraftOf({
    terms: { mine: { clauseId: 'I1', option: 'O9' }, theirs: { clauseId: 'I2', option: '50' } }
  })), /不在「弃核范围与时限」里/);
  // 数值条款只收数字。
  assert.match(sideTalkDraftProblem(state, sideTalkDraftOf({
    terms: { mine: { clauseId: 'I1', option: 'O2' }, theirs: { clauseId: 'I2', option: '很多' } }
  })), /必须是数字/);

  // 目标条款已冻结 / 已表决：前端提前标灰，服务端仍会回 SLIP_TARGET_CLOSED。
  const frozen = sideTalkStateOf({
    clause: clauseFlow({
      clause_phase: 'voting',
      states: [clauseState({ status: 'voting', locked: false, ballot_id: 'ballot-I1-v0' }), ...clauseStates().slice(1)]
    })
  });
  assert.match(sideTalkDraftProblem(frozen, sideTalkDraftOf()), /已冻结 \/ 已表决/);
  const locked = sideTalkStateOf({
    clause: clauseFlow({
      states: [clauseState({ status: 'passed', locked: true, final_value: 'O2' }), ...clauseStates().slice(1)]
    })
  });
  assert.match(sideTalkDraftProblem(locked, sideTalkDraftOf()), /已冻结 \/ 已表决/);
});

test('待回应分组：只有轮到我回应的一张进「待你回应」', () => {
  const state = sideTalkStateOf({
    side_talks: [
      // 我发起、等 cn 回应：不在「待你回应」。
      sideTalkSlipOf({ id: 'st-0001', status: 'pending', turn: 'counterparty', hands: 1 }),
      // cn 还价后轮到我：进「待你回应」。
      sideTalkSlipOf({
        id: 'st-0002', status: 'countered', turn: 'proposer', hands: 2,
        terms: {
          proposer_owes: { kind: 'vote', clause: 'I1', option: 'O3', stance: 'yes' },
          counterparty_owes: { kind: 'propose', clause: 'I2', option: '60' }
        }
      }),
      // 已接受：进「本轮已有结果」。
      sideTalkSlipOf({ id: 'st-0003', status: 'accepted', turn: 'proposer', hands: 2 }),
      // 12/11 之前的自由文本记录：没有状态机，不进界面账本。
      { participants: ['kp', 'cn'], text: '旧暗线：中方答应投票' }
    ]
  });
  const slips = sideTalkSlips(state, seats, 'kp');
  assert.equal(slips.all.length, 3);
  assert.deepEqual(slips.waiting.map(row => row.id), ['st-0002']);
  assert.deepEqual(slips.waitingOnOther.map(row => row.id), ['st-0001']);
  assert.deepEqual(slips.closed.map(row => row.id), ['st-0003']);

  const waiting = slips.waiting[0];
  assert.equal(waiting.other, 'cn');
  assert.equal(waiting.otherLabel, '中国（主席国）');
  assert.equal(waiting.orientation, 'proposer');
  assert.equal(waiting.turnLabel, '轮到你回应');
  assert.equal(waiting.maxHands, 3);
  // 视角不取反：proposer_owes 是「我方欠」。
  assert.match(waiting.terms.mine.text, /票 · 「弃核范围与时限」O3/);
  assert.match(waiting.terms.theirs.text, /提案 · 「能源与经济援助」60 万吨/);
  assert.equal(waiting.results.mine, 'pending');

  // 对面视角（cn 看同一张单）时，「我方欠」是 counterparty_owes。
  const mirrored = sideTalkSlips(state, seats, 'cn').all.find(row => row.id === 'st-0002');
  assert.equal(mirrored.orientation, 'counterparty');
  assert.match(mirrored.terms.mine.text, /提案 · 「能源与经济援助」60 万吨/);
});

test('暗线开关：双边局与纯自动推演局没有场下，冻结期只能回应', () => {
  assert.equal(sideTalkEnabled(sideTalkStateOf(), 'join'), true);
  assert.equal(sideTalkEnabled(sideTalkStateOf({ seats: seats.slice(0, 2) }), 'join'), false);
  assert.equal(sideTalkEnabled(sideTalkStateOf(), 'auto'), false);
  assert.equal(sideTalkEnabled(sideTalkStateOf({ status: 'ended' }), 'join'), false);

  assert.equal(sideTalkCanPropose(sideTalkStateOf()), true);
  assert.equal(sideTalkCanPropose(sideTalkStateOf({
    clause: clauseFlow({ clause_phase: 'voting' })
  })), false);
  assert.equal(sideTalkCanPropose(sideTalkStateOf({
    clause: clauseFlow({ clause_phase: 'final_review' })
  })), false);
});

test('免责声明与请求体：确认前要展示的那句话只有一份', () => {
  assert.equal(SIDE_TALK_DISCLAIMER, '交易只约束双方行动，不保证目标条款通过，也不会使后续条款自动生效或失效。');

  const propose = buildSideTalkBody(sideTalkDraftOf(), {
    action: 'propose', clientActionId: 'st-1', baseVersion: 12
  });
  assert.deepEqual(Object.keys(propose).sort(), ['action', 'base_version', 'client_action_id', 'target', 'terms']);
  assert.equal(propose.action, 'propose');
  assert.equal(propose.target, 'cn');
  assert.equal(propose.base_version, 12);
  assert.equal(propose.terms.proposer_owes.stance, 'yes');

  const counter = buildSideTalkBody(sideTalkDraftOf({ mode: 'counter', slipId: 'st-0007' }), { action: 'counter' });
  assert.equal(counter.action, 'counter');
  assert.equal(counter.slip_id, 'st-0007');
  assert.ok(counter.terms);

  const accept = buildSideTalkBody({ slipId: 'st-0007' }, { action: 'accept' });
  assert.deepEqual(accept, { action: 'accept', slip_id: 'st-0007' });
  const reject = buildSideTalkBody({}, { action: 'reject', slipId: 'st-0007' });
  assert.deepEqual(reject, { action: 'reject', slip_id: 'st-0007' });
});

// ---------------------------------------------------------------------------
// 阶段十一 W15：密使卡片、复盘块与三统计
// ---------------------------------------------------------------------------

function ledgerSlipOf(overrides = {}) {
  return {
    participants: ['cn', 'kp'],
    id: 'st-0007',
    global_round_created: 2,
    clause_created: 'I1',
    proposer: 'cn',
    counterparty: 'kp',
    initiated_by: 'ai',
    terms: {
      proposer_owes: { kind: 'vote', clause: 'I1', option: 'O2', stance: 'yes' },
      counterparty_owes: { kind: 'propose', clause: 'I2', option: '50' }
    },
    status: 'settled',
    obligation_results: { proposer: 'honored', counterparty: 'broken' },
    hands: 2,
    turn: 'counterparty',
    history: [],
    settlements: [
      {
        slip_id: 'st-0007',
        side: 'proposer',
        obligor: 'cn',
        other: 'kp',
        clause_id: 'I1',
        option: 'O2',
        result: 'honored',
        trigger: 'ballot_settle',
        global_round: 4,
        ballot_id: 'ballot-I1-v1',
        proposal_version: 1,
        note: '按约投赞成，条款未通过不影响判定',
        observer: 'kp',
        target: 'cn',
        before: 50,
        after: 52
      },
      {
        slip_id: 'st-0007',
        side: 'counterparty',
        obligor: 'kp',
        other: 'cn',
        clause_id: 'I2',
        option: '50',
        result: 'broken',
        trigger: 'clause_freeze',
        global_round: 5,
        ballot_id: null,
        proposal_version: null,
        note: '冻结前没有正式提交',
        observer: 'cn',
        target: 'kp',
        before: 50,
        after: 30
      }
    ],
    expires_on: { event: 'ballot_open', clause: 'I1' },
    reject_reason: null,
    ...overrides
  };
}

test('密使卡片：只收 AI 发起、等我回应、且没被「不理」的那一张', () => {
  const state = sideTalkStateOf({
    side_talks: [
      // AI 发起、等我回应：进卡片。
      sideTalkSlipOf({
        id: 'st-0001', proposer: 'cn', counterparty: 'kp', initiated_by: 'ai',
        status: 'countered', turn: 'counterparty', hands: 2
      }),
      // 我发起、等 AI 回应：不进卡片（在「场下接触」面板里）。
      sideTalkSlipOf({
        id: 'st-0002', proposer: 'kp', counterparty: 'us', initiated_by: 'player',
        status: 'pending', turn: 'counterparty', hands: 1
      }),
      // AI 发起但我已经「不理」：本页不再弹。
      sideTalkSlipOf({
        id: 'st-0003', proposer: 'kr', counterparty: 'kp', initiated_by: 'ai',
        status: 'pending', turn: 'counterparty', hands: 1
      }),
      // 已结束：不管谁发起都不进卡片。
      sideTalkSlipOf({
        id: 'st-0004', proposer: 'jp', counterparty: 'kp', initiated_by: 'ai',
        status: 'rejected', turn: 'counterparty', hands: 1, reject_reason: 'declined'
      })
    ]
  });
  const view = sideTalkEnvoys(state, seats, 'kp', ['st-0003']);
  assert.equal(view.count, 1);
  assert.equal(view.empty, false);
  assert.deepEqual(view.ids, ['st-0001']);

  const card = view.rows[0];
  assert.equal(card.other, 'cn');
  assert.equal(card.headline, '中国（主席国）通过密使向你发起场下接触');
  assert.equal(card.kicker, '第 2 手');
  // 「不理」的后果只写在卡片上，不是一个倒计时：没有墙钟、没有期限输入。
  assert.match(card.note, /不理 = 默认拒绝/);
  assert.match(card.note, /不扣信任/);
  assert.match(card.note, /不阻塞回合推进/);
  assert.doesNotMatch(card.note, /\d+\s*(秒|分钟|小时)/);
  // 双方义务按视角给（我方 = kp 是 counterparty，欠 I2 的提案）。
  assert.match(card.terms.mine.text, /提案 · 「能源与经济援助」50 万吨/);
  assert.match(card.terms.theirs.text, /票 · 「弃核范围与时限」O2/);

  // 「不理」是本页记的一个号；换一页（dismissed 为空）又会出现——服务端才是真值。
  assert.equal(sideTalkEnvoys(state, seats, 'kp', []).count, 2);
  // 没有 AI 发起的单时不弹卡片。
  assert.equal(sideTalkEnvoys(sideTalkStateOf(), seats, 'kp', []).empty, true);
});

test('复盘账本：每笔分开列双方义务、各自结果、判定事件与信任变化', () => {
  const state = sideTalkStateOf();
  const view = sideTalkDebriefView(state, seats, [
    ledgerSlipOf(),
    ledgerSlipOf({
      id: 'st-0008', participant: undefined, participants: ['us', 'jp'],
      proposer: 'us', counterparty: 'jp', initiated_by: 'ai',
      status: 'rejected', reject_reason: 'declined',
      obligation_results: { proposer: 'pending', counterparty: 'pending' },
      settlements: []
    })
  ]);
  assert.equal(view.count, 2);
  assert.equal(view.settledCount, 1);
  // 只有一张单双方结果不同；界面对它必须分开写，不能合成一句「已兑现」。
  assert.equal(view.differentCount, 1);

  const settled = view.rows[0];
  assert.equal(settled.pairLabel, '中国（主席国） ↔ 朝鲜');
  assert.equal(settled.initiatorLabel, '中国（主席国）发起（密使）');
  assert.equal(settled.statusLabel, '已结算');
  assert.equal(settled.terms.proposerOwes.text, '票 · 「弃核范围与时限」O2 · 冻结加分阶段');
  assert.equal(settled.terms.counterpartyOwes.text, '提案 · 「能源与经济援助」50 万吨');
  // 双方独立结果，方向不取反。
  assert.equal(settled.results.proposer.result, 'honored');
  assert.equal(settled.results.proposer.label, '兑现');
  assert.equal(settled.results.proposer.who, '中国（主席国）');
  assert.equal(settled.results.counterparty.result, 'broken');
  assert.equal(settled.results.counterparty.label, '违约');
  assert.equal(settled.different, true);
  assert.equal(settled.resultSummary, '中国（主席国） 兑现 · 朝鲜 违约');

  // 每条判定：判定事件 + 信任变化（after - before，不是固定的 ±2 / −20）。
  assert.equal(settled.settlements.length, 2);
  const honored = settled.settlements[0];
  assert.equal(honored.triggerLabel, '条款表决结算');
  assert.deepEqual(
    { observer: honored.trust.observer, target: honored.trust.target, delta: honored.trust.delta },
    { observer: 'kp', target: 'cn', delta: 2 }
  );
  assert.equal(honored.trust.text, '朝鲜 → 中国（主席国） +2（50 → 52）');
  const broken = settled.settlements[1];
  assert.equal(broken.triggerLabel, '条款冻结');
  assert.equal(broken.resultLabel, '违约');
  assert.equal(broken.trust.delta, -20);
  assert.equal(broken.trust.pairKey, 'cn>kp');
  // 矩阵联动用的键：observer>target（加分方 / 受害方 → 被加 / 被扣方）。
  assert.deepEqual(settled.trustPairs.sort(), ['cn>kp', 'kp>cn']);

  // 被拒绝的单也在账本里，且写明拒绝原因；没走到「已接受」就没有义务，
  // 不能写成「待结算」让复盘看起来还有一笔没结。
  const rejected = view.rows[1];
  assert.equal(rejected.statusLabel, '已拒绝');
  assert.equal(rejected.rejectLabel, '被对方拒绝');
  assert.equal(rejected.different, false);
  assert.equal(rejected.results.proposer.result, 'none');
  assert.equal(rejected.results.proposer.label, '未产生义务');
  assert.equal(rejected.settlements.length, 0);
  assert.equal(rejected.trustPairs.length, 0);

  // 旧自由文本记录 / 缺 id 的条目不进复盘账本。
  const legacy = sideTalkDebriefView(state, seats, [
    { participants: ['cn', 'kp'], text: '旧暗线：中方答应投票' }
  ]);
  assert.equal(legacy.empty, true);
});

test('复盘三统计：只格式化服务端的四个数，0–1 比率与「无发起」各有说法', () => {
  const view = sideTalkStatsView({ initiated: 3, accepted: 1, conversion_rate: 1 / 3, broken: 1 });
  assert.equal(view.initiated, 3);
  assert.equal(view.accepted, 1);
  assert.equal(view.broken, 1);
  assert.equal(view.conversionLabel, '33%');
  assert.deepEqual(view.rows.map(row => row.key), ['initiated', 'conversion', 'broken']);
  assert.equal(view.rows[0].value, '3 次');
  assert.equal(view.rows[1].value, '33%');
  assert.equal(view.rows[1].note, '谈成 1 / 发起 3');
  assert.equal(view.rows[2].value, '1 项');

  // 没有发起：转化率显示「—」而不是「0%」；缺字段不炸。
  const empty = sideTalkStatsView({ initiated: 0, accepted: 0, conversion_rate: 0, broken: 0 });
  assert.equal(empty.conversionLabel, '—');
  assert.equal(empty.rows[1].value, '—');
  assert.equal(sideTalkStatsView(null).rows[0].value, '0 次');
  // 比率被夹在 0–1，不把百分数当比率再用一次。
  assert.equal(sideTalkStatsView({ initiated: 2, accepted: 2, conversion_rate: 150 }).conversionLabel, '100%');
});

test('场下关系图全貌：按无序对归并整局账本，不按当前轮裁剪', () => {
  const ledger = [
    ledgerSlipOf(),                                                     // cn↔kp 已结算
    ledgerSlipOf({ id: 'st-0002', status: 'rejected', reject_reason: 'timeout' }), // cn↔kp 超时
    ledgerSlipOf({
      id: 'st-0003', proposer: 'jp', counterparty: 'cn', initiated_by: 'ai',
      participants: ['cn', 'jp'], status: 'accepted',
      obligation_results: { proposer: 'pending', counterparty: 'pending' },
      settlements: []
    }),
    // 旧记录（没有状态机）不进图。
    { participants: ['us', 'ru'], text: '旧暗线' }
  ];
  const view = sideTalkDebriefPairs(ledger, seats);
  assert.equal(view.count, 2);
  assert.match(view.ariaLabel, /2 对席位有过场下接触/);
  const cnKp = view.rows.find(row => row.key === 'cn>kp');
  assert.equal(cnKp.total, 2);
  assert.equal(cnKp.accepted, 1);
  assert.equal(cnKp.rejected, 1);
  assert.equal(cnKp.text, '2 笔 · 谈成 1 · 未成 1');
  const cnJp = view.rows.find(row => row.key === 'cn>jp');
  assert.equal(cnJp.accepted, 1);
  // 「已接受」不再是「磋商中」：关系图全貌里它算谈成，不算未结。
  assert.equal(cnJp.live, 0);
  assert.equal(cnJp.text, '1 笔 · 谈成 1 · 未成 0');
  // 排序：笔数多的在前，同笔数按键稳定排序。
  assert.deepEqual(view.rows.map(row => row.key), ['cn>kp', 'cn>jp']);
  assert.equal(sideTalkDebriefPairs([], seats).empty, true);
});
