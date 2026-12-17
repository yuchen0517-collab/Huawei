/**
 * 多边桌 · 纯逻辑层（12/10 阶段四；12/13 阶段七 W6 补逐条款流程）
 * ============================================================
 * 这层不碰 DOM、不发请求，只做四件事：
 *   1. 把 /state 投影翻译成行动区、报价板、投票弹窗要显示的数据；
 *   2. 按服务端下发的卡牌规则组装合法 /action 请求；
 *   3. 判断「现在该不该让 AI 继续推进」；
 *   4. 把「逐条款流程」投影成导航、结束原因、当前表决与最终协议（W6）。
 *
 * 为什么单独拆出来：这些规则最容易写错（行动类型、角色条款、定向目标、
 * 投票提示、条款结束原因），拆成纯函数才能在 node --test 里逐条验证，
 * 而不用起浏览器。
 *
 * 口径约束（见 docs/planning_12-15/多边引擎与定向发言改造_1210.md，
 * 条款流程见 docs/planning_12-15/暗线_阶段划分_1211.md §3.1）：
 *   · 定向发言只改 target_party_id，不改报价、轮次、投票或结局；
 *   · 投票结论、阈值、结局一律以服务端响应为准，前端只做展示；
 *   · 条款结束原因只读服务端写进 clause.states[].history 的 clause_freeze，
 *     不在前端重算「收敛 / 动议 / 上限」；
 *   · 三计数（修改 / 维持 / 未采用）与签署门状态只读 clause.summary /
 *     clause.signing，前端不再自己从 states 数一遍（W5 移交第 1 条）；
 *   · 前端不复制席位数据，一律从 /state.seats 取名；
 *   · 不伪造任何服务端没给的数字。
 */

export const ALL_TARGET = 'all';
export const TARGET_KEY = 'target_party_id';

export const ACTION_TYPE_LABELS = {
  offer: '报价',
  counter_offer: '反报价',
  conditional_exchange: '条件交换',
  accept: '接受',
  reject: '拒绝',
  final_offer: '最终方案',
  walk_away: '退出谈判',
  probe: '试探',
  statement: '声明',
  silence: '战略沉默'
};

export const VOTE_LABELS = { yes: '赞成', no: '反对', abstain: '弃权' };

const OFFER_ACTIONS = new Set(['offer', 'counter_offer', 'conditional_exchange', 'final_offer']);

/** 服务端报价项可能是 {option, note}，也可能直接是值。 */
export function optionOf(entry) {
  if (entry && typeof entry === 'object') return entry.option;
  return entry;
}

export function isOfferAction(actionType) {
  return OFFER_ACTIONS.has(actionType);
}

function isBlank(value) {
  return value === undefined || value === null || value === '';
}

function clamp(value, min, max) {
  let next = value;
  if (Number.isFinite(Number(min))) next = Math.max(Number(min), next);
  if (Number.isFinite(Number(max))) next = Math.min(Number(max), next);
  return next;
}

/** seat.label 里带括号的限定语（中国（主席国））在窄处显示时去掉。 */
export function shortLabel(label = '') {
  return String(label).replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim() || String(label);
}

export function seatMap(seats = []) {
  const map = {};
  seats.forEach(seat => {
    if (seat && seat.party_id) map[seat.party_id] = seat;
  });
  return map;
}

export function seatLabel(seats, partyId) {
  if (!partyId) return '—';
  return seatMap(seats)[partyId]?.label || partyId;
}

/** 「全场」或某方：null / 'all' / '' 都当全场。 */
export function normalizeTarget(targetId) {
  if (!targetId || targetId === ALL_TARGET) return null;
  return String(targetId);
}

export function targetLabel(seats, targetId) {
  const target = normalizeTarget(targetId);
  return target ? seatLabel(seats, target) : '全场';
}

/** 输入框旁持续显示的那句话。 */
export function targetPhrase(seats, targetId) {
  const target = normalizeTarget(targetId);
  return target ? `对 ${seatLabel(seats, target)} 发言` : '对全场发言';
}

/**
 * 发言对象必须属于本局、且不能是自己。
 * 返回 null 表示合法；否则返回给玩家看的原因。
 */
export function targetProblem(seats = [], viewer = '', targetId = null) {
  const target = normalizeTarget(targetId);
  if (!target) return null;
  if (!seatMap(seats)[target]) return '发言对象不属于本局席位。';
  if (target === viewer) return '不能对自己发言。';
  return null;
}

// ---------------------------------------------------------------------------
// 报价：草稿 → offer_patch
// ---------------------------------------------------------------------------

export function clauseValueLabel(clause, raw) {
  const value = optionOf(raw);
  if (isBlank(value)) return '未报价';
  if (!clause) return String(value);
  if (clause.type === 'numeric') {
    return `${value}${clause.unit ? ` ${clause.unit}` : ''}`;
  }
  return clause.option_labels?.[value] || String(value);
}

/** 初始草稿 = 服务端 clauses[].initial（我方最新报价，未报价时是场景初始值）。 */
export function draftsFromClauses(clauses = []) {
  const drafts = {};
  clauses.forEach(clause => {
    if (!clause || !clause.name) return;
    drafts[clause.name] = isBlank(clause.initial) ? '' : clause.initial;
  });
  return drafts;
}

/**
 * 只提交玩家真正改过的条款（dirty），不把未改动的初始值一起塞进 patch。
 * 服务端对「报价类行动必须有至少一条改动」是硬校验，且条款控制卡要求写指定条款。
 */
export function buildOfferPatch(clauses = [], drafts = {}, dirty = new Set()) {
  const patch = {};
  clauses.forEach(clause => {
    if (!clause || !clause.name || !dirty.has(clause.name)) return;
    const raw = drafts[clause.name];
    if (raw === '' || raw === null || raw === undefined) return;
    if (clause.type === 'numeric') {
      const value = Number(raw);
      if (!Number.isFinite(value)) return;
      patch[clause.name] = {
        option: clamp(value, clause.range?.min, clause.range?.max),
        note: '报价板填写'
      };
      return;
    }
    const value = String(raw);
    if (Array.isArray(clause.options) && clause.options.length && !clause.options.includes(value)) return;
    patch[clause.name] = { option: value, note: '报价板填写' };
  });
  return patch;
}

/** 数值条款：取我方与最近对手报价的中点，并保证至少动一格。 */
export function proposeNumeric(clause, mine, theirs) {
  const low = Number(clause?.range?.min ?? 0);
  const high = Number(clause?.range?.max ?? 100);
  const step = Number(clause?.range?.step ?? 1) || 1;
  const current = Number.isFinite(Number(mine)) ? Number(mine) : low;
  const anchor = Number.isFinite(Number(theirs)) ? Number(theirs) : (low + high) / 2;
  let next = Math.round(((current + anchor) / 2) / step) * step;
  next = clamp(next, low, high);
  if (next === current) {
    next = clamp(current + (anchor >= current ? step : -step), low, high);
    if (next === current) next = clamp(current - step, low, high);
  }
  return next;
}

/** 枚举条款：先跟着对手最新选项走，没有对手值就顺移一档。 */
export function proposeEnum(clause, mine, theirs) {
  const options = Array.isArray(clause?.options) ? clause.options : [];
  if (!options.length) return null;
  const current = options.includes(mine) ? mine : options[0];
  if (theirs !== undefined && theirs !== null && options.includes(theirs) && theirs !== current) return theirs;
  const index = options.indexOf(current);
  return options[Math.min(options.length - 1, index + 1)] || options[0];
}

/** 选卡后自动补「角色条款」草稿：让玩家看到值，可继续改，不偷偷提交。 */
export function proposeRoleClause(clause, mine, theirs) {
  if (!clause) return null;
  return clause.type === 'numeric'
    ? proposeNumeric(clause, mine, theirs)
    : proposeEnum(clause, mine, theirs);
}

// ---------------------------------------------------------------------------
// 各方报价 / 共同文本
// ---------------------------------------------------------------------------

/**
 * 各方最新报价。多边会话用 state.offers；双边旧投影只有 my_offer /
 * opponent_offer，按 seats 补回同一形状，页面不用分两套读法。
 */
export function offerViews(state, seats = []) {
  if (state?.offers && typeof state.offers === 'object') return state.offers;
  const views = {};
  const viewer = state?.viewer || seats[0]?.party_id || '';
  if (viewer) views[viewer] = state?.my_offer || { version: 0, offers: {} };
  const other = seats.map(seat => seat.party_id).find(party => party !== viewer);
  if (other) views[other] = state?.opponent_offer || { version: 0, offers: {} };
  return views;
}

/** 版本最高的那份报价 = 当前共同文本的最新提案。 */
export function latestOffer(state, seats = []) {
  const views = offerViews(state, seats);
  let best = null;
  Object.keys(views).forEach(party => {
    const view = views[party] || {};
    const version = Number(view.version) || 0;
    if (version <= 0) return;
    if (!best || version > best.version) {
      best = { party, version, offers: view.offers || {} };
    }
  });
  return best;
}

/**
 * 共同文本：把所有报价按版本从旧到新依次叠加，得到服务端账本里的最新文本。
 * 只取「版本最高的那一份」会把其他方早先的改动丢掉，页面上就会把初始值
 * 冒充成共同文本；这里逐条合并，但仍然只是投影公开报价，不改任何规则。
 */
export function commonText(state, seats = []) {
  const views = offerViews(state, seats);
  const entries = Object.keys(views)
    .map(party => {
      const view = views[party] || {};
      return {
        party,
        version: Number(view.version) || 0,
        offers: view.offers || {}
      };
    })
    .filter(entry => entry.version > 0)
    .sort((left, right) => left.version - right.version);

  const values = {};
  (state?.clauses || []).forEach(clause => {
    if (clause && clause.name) values[clause.name] = clause.initial;
  });
  entries.forEach(entry => {
    (state?.clauses || []).forEach(clause => {
      if (!clause || !clause.name) return;
      const offered = optionOf(entry.offers[clause.name]);
      if (!isBlank(offered)) values[clause.name] = offered;
    });
  });

  const last = entries[entries.length - 1];
  return {
    version: last?.version || 0,
    party: last?.party || null,
    values,
    contributors: entries.map(entry => entry.party)
  };
}

/** 某条条款上其他各方的最新报价，用于报价板的「逐方报价」行。 */
export function clausePartyOffers(state, clauseName, seats = [], viewer = '') {
  const views = offerViews(state, seats);
  const rows = [];
  Object.keys(views).forEach(party => {
    if (party === viewer) return;
    const view = views[party] || {};
    const raw = optionOf((view.offers || {})[clauseName]);
    if (isBlank(raw)) return;
    rows.push({ party, version: Number(view.version) || 0, value: raw });
  });
  rows.sort((left, right) => {
    const order = seats.map(seat => seat.party_id);
    return order.indexOf(left.party) - order.indexOf(right.party);
  });
  return rows;
}

/** 其他各方里版本最高的那份报价；只用来决定「报价 / 反报价」，不改任何数值。 */
function latestOtherOffer(state, seats, viewer) {
  const views = offerViews(state, seats);
  let best = null;
  Object.keys(views).forEach(party => {
    if (party === viewer) return;
    const view = views[party] || {};
    const version = Number(view.version) || 0;
    if (!version || !Object.keys(view.offers || {}).length) return;
    if (!best || version > best.version) best = { version, offers: view.offers };
  });
  return best?.offers || null;
}

// ---------------------------------------------------------------------------
// /action 组装
// ---------------------------------------------------------------------------

const DEFAULT_VERBS = {
  offer: '提出报价',
  counter_offer: '提出反报价',
  conditional_exchange: '提出条件交换',
  final_offer: '提交最后报价',
  accept: '接受当前文本',
  reject: '拒绝当前文本',
  walk_away: '宣布退出本轮谈判',
  probe: '提出试探',
  statement: '作出公开声明'
};

function defaultMessage(seats, targetId, actionType) {
  const target = normalizeTarget(targetId);
  const verb = DEFAULT_VERBS[actionType] || '就当前文本表态';
  return target
    ? `我方${verb}，请${seatLabel(seats, target)}记录并回应。`
    : `我方${verb}，请各方记录并回应。`;
}

function cardPayload(card, { statement, targetId, seats, viewer, openIssues }) {
  const kind = card?.payload?.kind;
  if (kind === 'probe') {
    const target = normalizeTarget(targetId);
    // 全场试探：不指名任何席位，服务端按 target=null 记账。
    const payload = {};
    if (target) payload.target = target;
    const clause = (openIssues || [])[0];
    if (clause) payload.clause = clause;
    return payload;
  }
  if (kind === 'procedure') {
    return { option: `${card.name}：${statement || '程序性动议'}` };
  }
  if (kind === 'commitment') {
    return { text: statement || '我方愿在现有共同文本基础上继续磋商。' };
  }
  return { text: statement || '我方就当前文本作出说明。' };
}

/**
 * 把行动区当前的输入组装成一笔 /action 请求。
 *
 * @param {object} input
 * @param {object} input.state     最近一份 /state
 * @param {string} input.viewer    本人 party_id
 * @param {string|null} input.targetPartyId 定向对象；null = 全场
 * @param {object|null} input.card 选中的卡（/state.available_cards 的一项）
 * @param {'card'|'offer'|'accept'|'reject'|'walk_away'} input.kind
 * @param {object} input.drafts    条款草稿
 * @param {Set<string>} input.dirty 玩家真改过的条款名
 * @param {string} input.statement 公开声明
 */
export function buildActionBody({
  state,
  viewer,
  targetPartyId = null,
  card = null,
  kind = 'card',
  drafts = {},
  dirty = new Set(),
  statement = '',
  asks = []
}) {
  const seats = state?.seats || [];
  const clauses = state?.clauses || [];
  const text = String(statement || '').trim();
  const target = normalizeTarget(targetPartyId);
  const targetIssue = targetProblem(seats, viewer, target);
  if (targetIssue) return { ok: false, code: 'BAD_TARGET', detail: targetIssue };

  const patch = buildOfferPatch(clauses, drafts, dirty);

  const finish = (body) => ({
    ok: true,
    body: {
      action_type: body.action_type,
      card_id: body.card_id ?? null,
      card_payload: body.card_payload,
      offer_patch: body.offer_patch || {},
      conditions: [],
      expected_effect: '',
      public_message: text || defaultMessage(seats, target, body.action_type),
      target_party_id: target,
      ...body
    }
  });

  if (kind === 'accept' || kind === 'reject' || kind === 'walk_away') {
    return finish({ action_type: kind, offer_patch: {} });
  }

  if (kind === 'offer') {
    if (!Object.keys(patch).length) {
      return { ok: false, code: 'NEED_QUOTE', detail: '报价类行动至少要改一条条款：请在报价板填写我方报价。' };
    }
    return finish({ action_type: 'offer', offer_patch: patch });
  }

  if (!card) {
    if (Object.keys(patch).length) {
      return finish({ action_type: 'offer', offer_patch: patch });
    }
    return {
      ok: false,
      code: 'NEED_CARD',
      detail: '请先选一张行动卡，或在报价板填写至少一条我方报价。'
    };
  }
  if (card.available === false) {
    return { ok: false, code: 'CARD_LOCKED', detail: card.reason || '这张卡当前不可用。' };
  }

  const types = Array.isArray(card.action_types) ? card.action_types : [];
  const payloadKind = card.payload?.kind || (card.quote_board ? 'offer_patch' : 'statement');

  if (payloadKind === 'offer_patch' || payloadKind === 'quote_board' || payloadKind === 'offer_patch_asks') {
    if (!Object.keys(patch).length) {
      if (payloadKind === 'quote_board' && types.includes('statement')) {
        // 表明立场：无实际变化 → 合法公开声明，不产生新版本。
        return finish({ action_type: 'statement', card_id: card.id, offer_patch: {} });
      }
      return { ok: false, code: 'NEED_QUOTE', detail: '这张卡要求改条款：请在报价板填写我方报价。' };
    }
    if (card.target_clause && !patch[card.target_clause]) {
      return {
        ok: false,
        code: 'NEED_CLAUSE',
        clause: card.target_clause,
        detail: `「${card.name}」必须写入「${card.target_clause}」条款。`
      };
    }
    const hasCounterpart = Boolean(latestOtherOffer(state, seats, viewer));
    let actionType = 'offer';
    if (types.includes('final_offer')) actionType = 'final_offer';
    else if (types.includes('offer')) actionType = 'offer';
    else if (types.length) actionType = types[0];
    if (card.id === 'conditional_exchange' && actionType === 'conditional_exchange') {
      if (!Array.isArray(asks) || !asks.length) {
        return {
          ok: false,
          code: 'NEED_ASKS',
          detail: '条件交换至少需要一条让步和一条索取：请在报价板填写对其他席位的索取。'
        };
      }
      return finish({ action_type: 'conditional_exchange', card_id: card.id, offer_patch: patch, asks });
    }
    return finish({ action_type: actionType, card_id: card.id, offer_patch: patch });
  }

  const actionType = types.includes('probe') ? 'probe' : (types[0] || 'statement');
  if (card.id === 'strategic_silence' || actionType === 'silence') {
    return finish({
      action_type: 'silence',
      card_id: card.id,
      offer_patch: {},
      public_message: ''
    });
  }
  if (payloadKind === 'generated' || payloadKind === 'none') {
    return finish({
      action_type: actionType,
      card_id: card.id,
      offer_patch: {}
    });
  }
  return finish({
    action_type: actionType,
    card_id: card.id,
    card_payload: cardPayload(card, {
      statement: text,
      targetId: target,
      seats,
      viewer,
      openIssues: state?.open_issues || []
    })
  });
}

/** 本次提交意图的指纹：选卡 / 报价 / 声明 / 目标任一项变了就换幂等号。 */
export function actionSignature({ targetPartyId, cardId, drafts, dirty, statement, kind }) {
  const patch = Array.from(dirty || []).sort()
    .map(name => `${name}:${drafts?.[name]}`)
    .join(',');
  return [kind || 'card', cardId || '-', normalizeTarget(targetPartyId) || 'all', patch, (statement || '').trim()].join('#');
}

// ---------------------------------------------------------------------------
// 回合 / 历史 / 投票展示
// ---------------------------------------------------------------------------

export function turnStatus(state, seats = []) {
  if (!state) return { phase: 'idle', text: '正在读取局面…' };
  if (state.status !== 'active') {
    const ending = state.ending_id ? ` · ${state.ending_id}` : '';
    return { phase: 'ended', text: `终局${ending}` };
  }
  // 逐条款流程的两个「没有回合可推」的阶段：表决与最终协议。这两段不是谁
  // 的回合，前端不能再显示成「等待某席行动」（服务端的 turn.current 在这里
  // 为空，照旧读会得到「等待 其他席位」）。
  const clausePhase = state.clause?.clause_phase;
  if (clausePhase === 'voting') {
    return { phase: 'clause', text: `条款表决中 · 全局第 ${state.round} 轮` };
  }
  if (clausePhase === 'final_review' || clausePhase === 'signing') {
    return { phase: 'clause', text: `最终协议待表态 · 全局第 ${state.round} 轮` };
  }
  if (!state.turn) {
    return { phase: 'my-turn', text: `双边谈判 · 第 ${state.round} 轮` };
  }
  if (state.turn.is_my_turn) {
    return { phase: 'my-turn', text: `轮到你发言 · 第 ${state.round} 轮` };
  }
  const waiting = state.turn.waiting_for;
  const label = waiting ? seatLabel(seats, waiting) : '其他席位';
  const index = Number(state.turn.index);
  const total = (state.turn.order || seats.map(seat => seat.party_id)).length;
  return {
    phase: 'waiting',
    text: `等待 ${label} 行动 · 第 ${state.round} 轮`,
    waitingFor: waiting || null,
    step: Number.isFinite(index) && total ? `第 ${Math.min(index + 1, total)} / ${total} 席` : ''
  };
}

/**
 * 该不该继续调用 /auto_step：
 *   · join 局只替其他席位推进，玩家回合必须等 /action；
 *   · auto 局替全部席位推进，玩家点「接管」后停在本人回合；
 *   · 双边投影没有 turn，一手 /action 已含对手回应，不需要前端推进。
 *
 * playMode 来自起手式 URL（state.mode 是 AI 在线/离线，不是 join/auto）。
 */
export function driveDecision(state, playMode = 'join', takenOver = false) {
  if (!state || state.status !== 'active') return 'wait';
  if (!state.turn) {
    // 双边投影：auto 局由 /auto_step 推进双方，join 局一手 /action 已含对手回应。
    return playMode === 'auto' && !takenOver ? 'advance' : 'wait';
  }
  if (state.turn.is_my_turn) {
    if (playMode !== 'auto') return 'wait';
    return takenOver ? 'wait' : 'advance';
  }
  return 'advance';
}

export function actionHistoryRows(state, seats = [], viewer = '') {
  const byId = seatMap(seats);
  return (state?.action_history || []).map((item, index) => {
    const target = normalizeTarget(item.target_party_id);
    return {
      key: item.action_id || `row-${index}`,
      round: Number(item.round) || 1,
      actor: item.actor,
      actorShort: byId[item.actor]?.label || item.actor,
      self: item.actor === viewer,
      actionType: item.action_type,
      actionLabel: ACTION_TYPE_LABELS[item.action_type] || item.action_type || '行动',
      targetId: target,
      targetLabel: targetLabel(seats, target),
      targetText: target ? `→ ${seatLabel(seats, target)}` : '→ 全场',
      message: item.public_message || '',
      origin: item.origin || '',
      warnings: Array.isArray(item.warnings) ? item.warnings : []
    };
  });
}

export function voteLabel(vote) {
  return VOTE_LABELS[vote] || '未表决';
}

/** 服务端 vote_rule 的人话；阈值只用 vote_tally.threshold，不在前端算。 */
export function voteRuleText(voteRule = {}, tally = null) {
  const modeKey = voteRule?.mode;
  const mode = {
    two_thirds: '2/3 多数',
    '2/3': '2/3 多数',
    two_thirds_present_voting: '2/3（出席并投票）',
    unanimity: '一致同意',
    consensus_minus_one: '除一方外全体',
    majority: '简单多数'
  }[modeKey] || modeKey || '未提供';
  if (modeKey === 'two_thirds_present_voting') {
    if (tally && Number.isFinite(Number(tally.threshold))) {
      const present = Number(tally.yes || 0) + Number(tally.no || 0);
      return `表决规则：${mode} · 弃权不计入分母 · 当前通过线 ${tally.threshold} / ${present} 席`;
    }
    return `表决规则：${mode} · 弃权不计入分母`;
  }
  if (tally && Number.isFinite(Number(tally.threshold)) && Number.isFinite(Number(tally.total))) {
    return `表决规则：${mode} · ${tally.threshold} / ${tally.total} 票通过`;
  }
  return `表决规则：${mode} · 阈值以服务端判定为准`;
}

export function voteResultText(state) {
  if (!state) return '';
  const tally = state.vote_tally;
  if (state.status === 'ended') {
    return state.ending_id ? `表决已结算，结局 ${state.ending_id}。` : '表决已结算。';
  }
  if (!tally) return '';
  if (tally.remaining > 0) return `已投 ${tally.cast} / ${tally.total}，还有 ${tally.remaining} 席未表决。`;
  if (!tally.passed) return '未达通过阈值，服务端已退回谈判。';
  return '已达到通过阈值，等待服务端结算结局。';
}

export function signatureRows(state, seats = []) {
  const signatures = state?.signatures || {};
  const votes = state?.votes || {};
  return seats.map(seat => {
    const version = signatures[seat.party_id];
    const signed = version !== undefined && version !== null;
    return {
      party: seat.party_id,
      label: seat.label,
      signed,
      version: signed ? version : null,
      vote: votes[seat.party_id] || null,
      voteLabel: voteLabel(votes[seat.party_id])
    };
  });
}

export function signatureStats(state, seats = []) {
  const rows = signatureRows(state, seats);
  const signed = rows.filter(row => row.signed).length;
  const total = rows.length;
  return {
    signed,
    total,
    votes: rows.filter(row => row.vote).length,
    percent: total ? Math.round((signed / total) * 100) : 0,
    rows
  };
}

/** 逐席指数：只读 /state.indices，不在前端算关系值。 */
export function indexRows(state, seats = []) {
  return seats.map(seat => {
    const raw = state?.indices?.[seat.party_id] || {};
    return {
      party: seat.party_id,
      label: seat.label,
      interest: Number(raw.interest) || 0,
      image: Number(raw.image) || 0,
      trust: Number(raw.trust) || 0
    };
  });
}

/** 本人指数本轮变化：只取服务端 index_history，最后一条即最新一次变化。 */
export function myIndexDeltas(state) {
  const rows = state?.index_history || [];
  const latest = {};
  rows.forEach(row => {
    if (!row || !row.index) return;
    latest[row.index] = row;
  });
  return latest;
}

export function seatStateLabel(seat) {
  if (!seat) return '';
  const marks = [];
  if (seat.is_current) marks.push('当前');
  else if (seat.has_acted) marks.push('已行动');
  else marks.push('等待');
  if (seat.signed) marks.push('已签署');
  if (seat.vote) marks.push(voteLabel(seat.vote));
  return marks.join(' · ');
}

export function matchSeatOrder(seats = [], order = []) {
  const byId = seatMap(seats);
  const ordered = order.map(party => byId[party]).filter(Boolean);
  return ordered.length ? ordered : seats;
}

// ---------------------------------------------------------------------------
// 逐条款流程（阶段七 W6）：条款导航、结束原因、当前表决与最终协议
// ---------------------------------------------------------------------------
//
// 这一节只做投影，不做判定：
//   · 结束原因读服务端写进 clause.states[].history 的 clause_freeze.reason；
//   · 三计数与签署门读 clause.summary / clause.signing（W5 移交第 1 条：
//     前端不要再自己从 states 数一遍，否则两处口径早晚分叉）；
//   · 票数只读当前开着的表决（顶层 vote_tally 就是它的投影），没有开票就是空票；
//   · 结局、通过线、否决权一律以服务端响应为准，这里只把数字翻成人话。

export const CLAUSE_PHASE_LABELS = {
  negotiating: '谈判中',
  voting: '表决中',
  final_review: '最终确认',
  signing: '签署中',
  terminal: '已终局'
};

export const CLAUSE_STATUS_LABELS = {
  pending: '未开始',
  negotiating: '谈判中',
  voting: '表决中',
  passed: '已通过',
  not_passed: '未通过'
};

/** 条款结束原因（服务端 clause_freeze.reason，顺序即优先级）。 */
export const CLOSE_REASON_LABELS = {
  converged: '全员收敛',
  motion: '2/3 动议',
  cap: '第 5 轮上限'
};

const CLOSE_REASON_NOTES = {
  converged: '本轮全员立场一致 → 自动进入表决',
  motion: '达到 2/3 动议门槛 → 提前进入表决',
  cap: '已谈满轮次上限 → 强制进入表决'
};

/** 条款在最终协议里的三种归属（PRD §9.1）。 */
export const CLAUSE_RESULT_LABELS = {
  modified: '修改',
  maintained: '维持现状',
  rejected: '未采用'
};

const CLAUSE_RESULT_NOTES = {
  modified: '本次表决通过，采用新文本',
  maintained: '本次表决未通过，维持原条款',
  rejected: '无原条款或文本为空，不纳入协议'
};

function clauseDefOf(state, name) {
  return (state?.clauses || []).find(clause => clause && clause.name === name) || null;
}

function usableValue(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string' && !value.trim()) return false;
  return true;
}

function voteCountsOf(tally) {
  if (!tally || typeof tally !== 'object') return null;
  const yes = Number(tally.yes) || 0;
  const no = Number(tally.no) || 0;
  const abstain = Number(tally.abstain) || 0;
  const total = Number(tally.total) || 0;
  const cast = Number.isFinite(Number(tally.cast)) ? Number(tally.cast) : yes + no + abstain;
  return {
    yes,
    no,
    abstain,
    cast,
    total,
    threshold: Number(tally.threshold) || 0,
    passed: tally.passed === true,
    remaining: Number.isFinite(Number(tally.remaining)) ? Number(tally.remaining) : Math.max(0, total - cast),
    vetoed: Array.isArray(tally.vetoed) ? tally.vetoed.filter(party => typeof party === 'string') : [],
    unanimous: tally.unanimous === true
  };
}

function normalizeSigning(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const list = value => (Array.isArray(value) ? value.filter(item => typeof item === 'string') : []);
  const signed = list(raw.signed);
  const declined = list(raw.declined);
  const pending = list(raw.pending);
  return {
    signed,
    declined,
    pending,
    complete: raw.complete === true,
    ready: raw.ready === true,
    decided: signed.length + declined.length
  };
}

function normalizeSummary(raw, fallbackTotal = 0) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    modified: Number(raw.modified) || 0,
    maintained: Number(raw.maintained) || 0,
    rejected: Number(raw.rejected) || 0,
    total: Number(raw.total) || fallbackTotal,
    settled: Number(raw.settled) || 0,
    complete: raw.complete === true
  };
}

/**
 * 一条条款的结束原因：只读它自己的 history 里那条 `clause_freeze`。
 *
 * 为什么不在前端重算：收敛 / 动议 / 上限三种结束由服务端在轮末判定，
 * 前端拿不到「动议支持票」的完整口径（支持 = 最新正式报价等于桌面文本），
 * 自己算只会和服务端写出两个答案。
 */
export function freezeReason(clauseState) {
  const history = Array.isArray(clauseState?.history) ? clauseState.history : [];
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const event = history[index];
    if (!event || event.event !== 'clause_freeze') continue;
    return CLOSE_REASON_LABELS[event.reason] ? event.reason : null;
  }
  return null;
}

export function freezeReasonLabel(clauseState) {
  const reason = freezeReason(clauseState);
  return reason ? CLOSE_REASON_LABELS[reason] : '';
}

/** 结束原因的整句说明（导航条 / 表决弹窗用）。 */
export function closeReasonText(reason) {
  return CLOSE_REASON_NOTES[reason] || '';
}

/**
 * 条款在最终协议里的归属：与服务端 `clause_flow.clause_result` 同一口径
 * （空文本 / 无值 = 未采用；通过 = 修改；未通过但有原条款 = 维持现状）。
 *
 * 只用于逐行展示；三个计数一律读 `clause.summary`。
 */
export function clauseResultOf(clauseState) {
  if (!usableValue(clauseState?.final_value)) return 'rejected';
  return clauseState?.status === 'passed' ? 'modified' : 'maintained';
}

/**
 * 条款流程导航视图。
 *
 * @param {object} state 最近一份 /state
 * @param {object} [options]
 * @param {object|null} [options.motion] 前端缓存的待结算动议（服务端 /state 不投影它）
 *
 * 返回的 `headline` 就是谈判桌上那行字：`当前条款 2/5 · 第 3 轮（上限 5）`。
 */
export function clauseFlowView(state, options = {}) {
  const flow = state?.clause;
  const ended = Boolean(state && state.status === 'ended');
  const empty = {
    present: false,
    ended,
    total: 0,
    index: 0,
    ordinal: 0,
    round: 0,
    maxRounds: 5,
    phase: '',
    phaseLabel: '',
    headline: '未启用逐条款流程',
    roundText: '',
    reason: null,
    reasonLabel: '',
    reasonText: '',
    note: '',
    actedText: '',
    motionThreshold: 0,
    motionPending: false,
    motionText: '',
    canMotion: false,
    canVote: false,
    rows: [],
    current: null,
    summary: null,
    signing: null
  };
  if (!flow || !Array.isArray(flow.states) || !flow.states.length) return empty;

  const seats = state?.seats || [];
  const seatCount = seats.length || (state?.actors || []).length;
  const total = Number(flow.total) || flow.states.length;
  const maxRounds = Number(flow.max_rounds_per_clause) || 5;
  const rawIndex = Number(flow.current_clause_index);
  const index = Math.max(0, Math.min(Number.isFinite(rawIndex) ? rawIndex : 0, total - 1));
  const rawRound = Number(state?.clause_round);
  const round = Math.max(1, Math.min(Number.isFinite(rawRound) ? rawRound : 1, maxRounds));
  const phase = String(flow.clause_phase || '');
  const currentState = flow.states[index] || {};
  const reason = freezeReason(currentState);
  const summary = normalizeSummary(flow.summary, total);
  const signing = normalizeSigning(flow.signing);
  const motion = options.motion && typeof options.motion === 'object' ? options.motion : null;
  const motionPending = Boolean(
    motion
    && motion.global_round === state?.global_round
    && motion.clause_index === index
    && phase === 'negotiating'
  );
  // 与服务端 motion_tally 同一算式（ceil(2/3 × 席位数)）；只用于提前显示门槛。
  const motionThreshold = Math.floor((2 * seatCount + 2) / 3);

  const rows = flow.states.map((item, position) => {
    const status = String(item?.status || 'pending');
    const def = clauseDefOf(state, item?.name);
    const tally = voteCountsOf(item?.vote_result);
    const itemReason = freezeReason(item);
    const result = item?.locked === true ? clauseResultOf(item) : null;
    const hasFinal = usableValue(item?.final_value);
    const votes = item?.votes && typeof item.votes === 'object' ? item.votes : {};
    const voteCount = Object.keys(votes).length;
    return {
      key: item?.clause_id || `clause-${position}`,
      clauseId: item?.clause_id || '',
      index: position,
      ordinal: position + 1,
      name: item?.name || item?.clause_id || `条款 ${position + 1}`,
      status,
      statusLabel: CLAUSE_STATUS_LABELS[status] || status,
      locked: item?.locked === true,
      current: position === index,
      reason: itemReason,
      reasonLabel: itemReason ? CLOSE_REASON_LABELS[itemReason] : '',
      ballotId: item?.ballot_id || null,
      proposalVersion: Number(item?.proposal_version) || 0,
      votes,
      voteCount,
      tally,
      tallyText: tally ? `赞成 ${tally.yes} · 反对 ${tally.no} · 弃权 ${tally.abstain}` : '',
      result,
      resultLabel: result ? CLAUSE_RESULT_LABELS[result] : '',
      resultNote: result ? CLAUSE_RESULT_NOTES[result] : '',
      hasFinal,
      finalLabel: hasFinal ? clauseValueLabel(def, item.final_value) : '',
      draftLabel: usableValue(item?.draft_value) ? clauseValueLabel(def, item.draft_value) : '',
      baselineLabel: item?.has_baseline ? clauseValueLabel(def, item.baseline_value) : ''
    };
  });

  const roundText = `第 ${round} 轮（上限 ${maxRounds}）`;
  let note = '';
  if (ended) {
    note = '本场已终局：条款流程、表决与签署均已关闭。';
  } else if (phase === 'voting') {
    note = `表决不计入谈判轮次 · 一席一票，提交后不可修改${reason ? ` · 本条款结束原因：${CLOSE_REASON_LABELS[reason]}` : ''}`;
  } else if (phase === 'final_review') {
    note = '全部条款已结算：各席位对最终协议签署或拒签，全部表态后由服务端结算结局。';
  } else if (phase === 'signing') {
    note = `最终协议签署中：已表态 ${signing ? signing.decided : 0} / ${seatCount || total} 席。`;
  } else {
    const acted = Array.isArray(state?.turn?.acted) ? state.turn.acted.length : 0;
    note = `本轮 ${seatCount} 席已行动 ${Math.min(acted, seatCount)} 席 · 结束动议需 ≥${motionThreshold} 席支持，或谈满 ${maxRounds} 轮自动进入表决`;
  }

  return {
    present: true,
    ended,
    total,
    index,
    ordinal: index + 1,
    round,
    maxRounds,
    phase,
    phaseLabel: CLAUSE_PHASE_LABELS[phase] || phase || '—',
    headline: `当前条款 ${index + 1}/${total} · ${roundText}`,
    roundText,
    reason,
    reasonLabel: reason ? CLOSE_REASON_LABELS[reason] : '',
    reasonText: closeReasonText(reason),
    note,
    actedText: Array.isArray(state?.turn?.acted) ? `${state.turn.acted.length} / ${seatCount} 席已行动` : '',
    motionThreshold,
    motionPending,
    motionText: motionPending ? motionText(motion, seats) : '',
    canMotion: !ended && phase === 'negotiating' && !motionPending && seatCount > 0,
    canVote: !ended && phase === 'voting',
    rows,
    current: rows[index] || null,
    summary,
    signing
  };
}

/**
 * 当前开着的条款表决（投票弹窗的数据源）。
 *
 * 「有没有票可投」只认 `clause.states[].status === 'voting'`：没有就是没有，
 * 顶层 `vote_tally` 在没开票时只是一份全零的门槛投影，不能当票数用。
 */
export function ballotView(state) {
  const flow = state?.clause;
  const states = Array.isArray(flow?.states) ? flow.states : [];
  const seats = state?.seats || [];
  const actors = state?.actors || seats.map(seat => seat.party_id).filter(Boolean);
  const total = actors.length || seats.length;
  const ended = Boolean(state && state.status === 'ended');
  const myParty = state?.viewer || '';
  const position = states.findIndex(item => item && item.status === 'voting');
  const empty = {
    open: false,
    ended,
    index: -1,
    clauseId: '',
    clauseName: '',
    ballotId: null,
    proposalVersion: 0,
    draftLabel: '',
    votes: {},
    tally: null,
    myVote: null,
    myParty,
    total,
    cast: 0,
    remaining: total,
    threshold: 0,
    passed: false,
    canVote: false,
    reason: null,
    reasonLabel: '',
    note: ended
      ? '本场已终局：表决已关闭。'
      : '当前没有开着的条款表决：本轮谈完（收敛 / 2/3 动议 / 第 5 轮上限）才生成唯一一张表决。'
  };
  if (!flow || position < 0) return empty;

  const clause = states[position];
  const def = clauseDefOf(state, clause.name);
  const votes = clause.votes && typeof clause.votes === 'object' ? clause.votes : {};
  const tally = voteCountsOf(state?.vote_tally) || voteCountsOf(clause.vote_result);
  const myVote = votes[myParty] || null;
  const reason = freezeReason(clause);
  return {
    ...empty,
    open: true,
    index: position,
    clauseId: clause.clause_id || '',
    clauseName: clause.name || clause.clause_id || '',
    ballotId: clause.ballot_id || null,
    proposalVersion: Number(clause.proposal_version) || 0,
    draftLabel: usableValue(clause.draft_value) ? clauseValueLabel(def, clause.draft_value) : '（无新文本）',
    votes,
    tally,
    myVote,
    cast: tally ? tally.cast : Object.keys(votes).length,
    remaining: tally ? tally.remaining : Math.max(0, total - Object.keys(votes).length),
    threshold: tally ? tally.threshold : 0,
    passed: Boolean(tally && tally.passed),
    canVote: !ended && myVote === null,
    reason,
    reasonLabel: reason ? CLOSE_REASON_LABELS[reason] : '',
    note: myVote
      ? `你已投「${voteLabel(myVote)}」：本条款一席一票，提交后不可修改。`
      : '每位席位一票，全员投完由服务端结算；弃权算投过，但不算赞成、不减分母。'
  };
}

/**
 * 最终协议视图（最终确认页 / 签署门 / 复盘）。
 *
 * `rows` 逐条款给出「原条款 / 表决 / 归属 / 最终文本」，`summary` 与 `signing`
 * 直接取服务端下发的三计数与逐席表态，前端不再自己数。
 */
export function protocolView(state) {
  const flow = state?.clause;
  const seats = state?.seats || [];
  const actors = (state?.actors || seats.map(seat => seat.party_id)).filter(Boolean);
  const byId = seatMap(seats);
  const ended = Boolean(state && state.status === 'ended');
  const myParty = state?.viewer || '';
  const present = Boolean(flow && Array.isArray(flow.states) && flow.states.length);
  const summary = normalizeSummary(flow?.summary, present ? flow?.states?.length : 0);
  const signing = normalizeSigning(flow?.signing);
  const votes = state?.votes && typeof state.votes === 'object' ? state.votes : {};

  const rows = present ? flow.states.map((item, position) => {
    const def = clauseDefOf(state, item?.name);
    const tally = voteCountsOf(item?.vote_result);
    const reason = freezeReason(item);
    const result = item?.locked === true ? clauseResultOf(item) : null;
    return {
      key: item?.clause_id || `clause-${position}`,
      clauseId: item?.clause_id || '',
      index: position,
      ordinal: position + 1,
      name: item?.name || item?.clause_id || `条款 ${position + 1}`,
      status: String(item?.status || 'pending'),
      statusLabel: CLAUSE_STATUS_LABELS[String(item?.status || 'pending')] || String(item?.status || ''),
      locked: item?.locked === true,
      reason,
      reasonLabel: reason ? CLOSE_REASON_LABELS[reason] : '',
      result,
      resultLabel: result ? CLAUSE_RESULT_LABELS[result] : '待结算',
      resultNote: result ? CLAUSE_RESULT_NOTES[result] : '',
      baselineLabel: item?.has_baseline ? clauseValueLabel(def, item.baseline_value) : '（无原条款）',
      finalLabel: usableValue(item?.final_value) ? clauseValueLabel(def, item.final_value) : '—',
      hasFinal: usableValue(item?.final_value),
      tally,
      tallyText: tally ? `赞成 ${tally.yes} · 反对 ${tally.no} · 弃权 ${tally.abstain}` : '',
      passed: tally ? tally.passed : null
    };
  }) : [];

  const signingRows = actors.map(party => {
    const decision = signing
      ? (signing.signed.includes(party) ? 'signed' : signing.declined.includes(party) ? 'declined' : 'pending')
      : 'pending';
    return {
      party,
      label: byId[party]?.label || party,
      decision,
      decisionLabel: decision === 'signed' ? '已签署' : decision === 'declined' ? '拒签' : '待表态',
      clauseVote: votes[party] || null,
      clauseVoteLabel: votes[party] ? voteLabel(votes[party]) : '未投票'
    };
  });
  const myDecision = signing
    ? (signing.signed.includes(myParty) ? 'signed' : signing.declined.includes(myParty) ? 'declined' : 'pending')
    : 'pending';
  const ready = Boolean(signing && signing.ready);

  return {
    present,
    ended,
    ready,
    complete: Boolean(signing && signing.complete),
    phase: flow?.clause_phase || '',
    phaseLabel: CLAUSE_PHASE_LABELS[flow?.clause_phase] || '',
    summary,
    countsText: summary
      ? `修改 ${summary.modified} 项 · 维持现状 ${summary.maintained} 项 · 未采用 ${summary.rejected} 项`
      : '',
    progressText: summary ? `已结算 ${summary.settled} / ${summary.total} 条` : '',
    rows,
    signing,
    signingRows,
    myParty,
    myDecision,
    canSign: ready && !ended && myDecision === 'pending',
    signedCount: signing ? signing.signed.length : 0,
    declinedCount: signing ? signing.declined.length : 0,
    pendingCount: signing ? signing.pending.length : 0
  };
}

/**
 * 签署进度（侧栏「签署进度」模块）：条款没结算完时显示条款进度，
 * 全部结算后显示最终协议的逐席表态——两种口径都来自服务端，不在前端数票。
 */
export function signingProgress(state, seats = []) {
  const protocol = protocolView(state);
  const total = seats.length || protocol.signingRows.length;
  const signed = protocol.signedCount;
  const declined = protocol.declinedCount;
  const pending = protocol.pendingCount;
  const decided = signed + declined;
  const summary = protocol.summary;
  return {
    ready: protocol.ready,
    total,
    signed,
    declined,
    pending,
    decided,
    percent: protocol.ready && total ? Math.round((decided / total) * 100)
      : (summary && summary.total ? Math.round((summary.settled / summary.total) * 100) : 0),
    rows: protocol.signingRows,
    label: protocol.ready ? `已表态 ${decided} / ${total}` : '协议签署待全部条款结算',
    detail: protocol.ready
      ? `签署 ${signed} · 拒签 ${declined} · 待表态 ${pending}`
      : (summary ? `条款已结算 ${summary.settled} / ${summary.total}` : '本局没有条款流程')
  };
}

/** 待结算动议的人话；服务端只在响应里给一次，前端按「本轮 + 本条」缓存。 */
export function motionText(motion, seats = []) {
  if (!motion || typeof motion !== 'object') return '';
  const by = motion.by ? seatLabel(seats, motion.by) : '未知席位';
  const count = Number.isFinite(Number(motion.support_count))
    ? Number(motion.support_count)
    : (Array.isArray(motion.support) ? motion.support.length : 0);
  const threshold = Number(motion.threshold) || 0;
  const passed = motion.passed === true;
  return `结束动议：${by} 发起 · 支持 ${count} / ${threshold}${passed ? ' · 已达门槛，本轮末结束本条款' : ' · 未达 2/3，本轮末作废，可下一轮再提'}`;
}

/** 侧栏表决状态那一行：按条款阶段说人话，不复用整桌表决的旧口径。 */
export function clauseStatusText(state) {
  const flow = clauseFlowView(state);
  if (!flow.present) return voteResultText(state);
  if (flow.ended) {
    return state?.ending_id ? `已终局 · ${state.ending_id}。` : '已终局。';
  }
  const ballot = ballotView(state);
  if (flow.phase === 'voting') {
    if (!ballot.tally) return '条款表决中：等待服务端票数。';
    if (ballot.remaining > 0) {
      return `条款表决中：已投 ${ballot.cast} / ${ballot.total}，还有 ${ballot.remaining} 席未投。`;
    }
    return `已投满 ${ballot.total} 票，等待服务端结算本条款。`;
  }
  if (flow.phase === 'final_review') {
    return flow.signing
      ? `最终确认：待 ${flow.signing.pending.length} 席表态（签或拒签）。`
      : '最终确认：等待各席位表态。';
  }
  if (flow.phase === 'signing') {
    return `签署中：已表态 ${flow.signing ? flow.signing.decided : 0} / ${flow.total} 席。`;
  }
  return `谈判中：${flow.headline}${flow.motionPending ? ' · 本轮已有结束动议' : ''}`;
}

// ---------------------------------------------------------------------------
// 阶段十一 W14：暗线「场下接触」——关系图两档、对象难度、发起草案与待回应
// ---------------------------------------------------------------------------
//
// 这一层仍然只做「把服务端投影翻译成界面要显示的东西」，但暗线的红线比条款
// 流程更硬：`/state.side_talk_links` 是唯一的**公开**投影（只有 a / b / state），
// `/state.side_talks` 只发给参与者。所以这里没有任何「从前端推算交易内容」的
// 函数——图上能画的只有「谁和谁在接触」，正文只有参与双方拿得到。
//
// 口径（暗线阶段划分 §3.5 / PRD §9.1–9.3）：
//   · 两档：`negotiating`（磋商中，呼吸亮）/ `closed`（已结束，常亮到本轮结束）；
//   · 只在当前 `global_round` 亮：过滤在服务端做，前端不再算一份当前轮；
//   · aria-label 只写「某方与某方正在进行场下接触」，不写内容；
//   · `prefers-reduced-motion` 下不呼吸，改静态描边（CSS 负责，这里只给两档标记）；
//   · 「目标对我方」读 `relationships_incoming`（谁信任我方那一列），不取反。

/** 交易确认前必须原样展示的一句（PRD §9.3；e2e 与契约测试都按这句断言）。 */
export const SIDE_TALK_DISCLAIMER =
  '交易只约束双方行动，不保证目标条款通过，也不会使后续条款自动生效或失效。';

/** 三类币种（与服务端 `darkline_contract.CURRENCY_KINDS` 一一对应）。 */
export const SIDE_TALK_KIND_LABELS = { vote: '票', propose: '提案', inaction: '不作为' };

/**
 * 三种币种各自的「结算事件」文案（`{who}` = 我方 / 对方）。
 *
 * 发起弹窗按币种自动显示这一行，**不提供**手填 1–3 轮期限的输入框：判定时点
 * 全部挂在条款事件上（开票 / 冻结），不是墙钟。
 */
export const SIDE_TALK_KIND_NOTES = {
  vote: '结算事件：目标条款开票时按约定选项判定——表决稿含该选项且{who}投赞成 → 兑现；投反对 / 弃权 → 违约；表决稿不含该选项 → 解除且不扣分。',
  propose: '结算事件：{who}在目标条款冻结前正式提交该选项 → 即刻兑现；到冻结仍未提交 → 违约；条款终局前没开放 → 解除。',
  inaction: '结算事件：{who}在目标条款冻结前都没有提交该选项 → 冻结时兑现；一旦正式提交 → 即刻违约；条款终局前没开放 → 解除。'
};

/** 场下关系图的两档（与服务端 `side_talk_links.state` 一一对应，不新增第三档）。 */
export const SIDE_TALK_LINK_MODES = {
  negotiating: { key: 'negotiating', label: '磋商中', aria: '正在进行场下接触', animated: true },
  closed: { key: 'closed', label: '已结束', aria: '本轮的场下接触已结束', animated: false }
};

/** 等级文案与阈值（35 / 65 与 `api.relationship_level` 同一份）。 */
export const SIDE_TALK_LEVEL_LABELS = { cold: '冷淡', neutral: '中性', warm: '热络' };

/**
 * 难度定性：只给「容易接受 / 可能还价 / 倾向拒绝」这一句话，**不给任何概率数字**
 * （PRD §9.2 末条：不显示接受概率）。分档口径与 W11 的 AI 应答门槛一致：
 * 低于 35 直接拒绝、35–64 还价、65 起条件不差就接受。
 */
export const SIDE_TALK_DIFFICULTY = {
  cold: { label: '倾向拒绝', tone: 'is-cold', note: '低于 35：多数席位会直接拒绝，不进入还价' },
  neutral: { label: '可能还价', tone: 'is-neutral', note: '35–64：会还价争取更好的条件' },
  warm: { label: '容易接受', tone: 'is-warm', note: '65 以上：条件不差就接受' },
  unknown: { label: '未知', tone: 'is-unknown', note: '服务端没有下发该席位对我方的信任' }
};

/** 交易单状态与拒绝原因的人话（关系图与待回应列表共用）。 */
export const SIDE_TALK_STATUS_LABELS = {
  draft: '草稿',
  pending: '待对方回应',
  countered: '还价中',
  accepted: '已接受',
  partially_settled: '部分结算',
  settled: '已结算',
  rejected: '已拒绝',
  expired: '已谈崩'
};

export const SIDE_TALK_REJECT_LABELS = {
  timeout: '目标条款开票前没有回应，已自动作废',
  target_closed: '目标条款已冻结 / 已表决，不能再谈',
  declined: '被对方拒绝',
  hands_exceeded: '3 手仍未谈成，已谈崩'
};

/** 一张单最多 3 手（1 次提案 + 2 次还价）；手数由服务端记，前端只展示。 */
export const SIDE_TALK_MAX_HANDS = 3;

const SIDE_TALK_OPEN_STATUSES = new Set(['draft', 'pending', 'countered']);

function isSideTalkOpen(status) {
  return SIDE_TALK_OPEN_STATUSES.has(status);
}

function seatParties(state, seats = []) {
  const list = (Array.isArray(seats) && seats.length ? seats : state?.seats || [])
    .map(seat => (typeof seat === 'string' ? seat : seat?.party_id))
    .filter(Boolean);
  if (list.length) return list;
  return (state?.actors || []).filter(Boolean);
}

/** 信任分 → 三档等级；读不出数值时返回 null（不猜一个等级）。 */
export function sideTalkLevel(score) {
  // `Number(null)` / `Number('')` 都是 0：先挡掉缺值，否则「没有数据」会被读成「冷淡」。
  if (score === null || score === undefined || score === '') return null;
  const value = Number(score);
  if (!Number.isFinite(value)) return null;
  if (value < 35) return 'cold';
  if (value < 65) return 'neutral';
  return 'warm';
}

/** 「目标对我方」：数值 + 等级 + 定性难度。数值取自己那一列，不取反。 */
export function sideTalkTargetView(state, seats = [], party = '') {
  const label = seatLabel(seats, party);
  const incoming = state?.relationships_incoming || {};
  const raw = incoming[party];
  const score = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
  const level = sideTalkLevel(score);
  const difficulty = SIDE_TALK_DIFFICULTY[level || 'unknown'];
  return {
    party,
    label,
    score,
    level,
    levelLabel: level ? SIDE_TALK_LEVEL_LABELS[level] : '等级未知',
    difficulty: difficulty.label,
    difficultyTone: difficulty.tone,
    note: difficulty.note,
    text: score === null
      ? `${label}对我方：等级未知`
      : `${label}对我方：${score} · ${SIDE_TALK_LEVEL_LABELS[level]} · ${difficulty.label}`
  };
}

export function sideTalkTargetRows(state, seats = [], viewer = '') {
  return seatParties(state, seats)
    .filter(party => party !== viewer)
    .map(party => sideTalkTargetView(state, seats, party));
}

/**
 * 场下关系图上的一条线：两端都停在席位卡片的**边框外**，各画一个向外的箭头
 * （双向、不区分谁发起）。纯函数，坐标与卡片半宽/半高由调用方量好再传进来。
 *
 * 为什么不是「固定内缩 58px」：席位卡片是 142×78 的矩形，一条近水平 / 近垂直的
 * 连线如果只按固定距离内缩，端点会落在卡片**里面**，箭头被卡片盖住，图上就只剩
 * 一条没有头的线。这里按方向与卡片半宽、半高算出射线与矩形边框的交点，再加
 * `margin` 的余量，任何朝向下箭头都露在卡片外。
 */
export function sideTalkSegment(from, to, { margin = 4, size = 9, half = 4.6 } = {}) {
  const x1 = Number(from?.x);
  const y1 = Number(from?.y);
  const x2 = Number(to?.x);
  const y2 = Number(to?.y);
  if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (!length) return null;
  const ux = dx / length;
  const uy = dy / length;
  // 从席位中心沿连线方向走到卡片边框的距离（矩形取两个轴上的较小者）。
  const borderGap = point => {
    const halfWidth = Math.max(16, Number(point?.halfWidth) || 71);
    const halfHeight = Math.max(16, Number(point?.halfHeight) || 39);
    const alongX = Math.abs(ux) < 1e-6 ? Infinity : halfWidth / Math.abs(ux);
    const alongY = Math.abs(uy) < 1e-6 ? Infinity : halfHeight / Math.abs(uy);
    return Math.min(alongX, alongY) + margin;
  };
  const startGap = borderGap(from);
  const endGap = borderGap(to);
  // 两个席位离得太近（窄屏 / 席位重叠）时不画：箭头会叠在卡片上，看起来像脏数据。
  if (length <= startGap + endGap + size * 2) return null;
  const ax = x1 + ux * startGap;
  const ay = y1 + uy * startGap;
  const bx = x2 - ux * endGap;
  const by = y2 - uy * endGap;
  return {
    x1: ax,
    y1: ay,
    x2: bx,
    y2: by,
    line: `${sideTalkRound(ax)},${sideTalkRound(ay)} ${sideTalkRound(bx)},${sideTalkRound(by)}`,
    arrowA: sideTalkArrow(ax, ay, -ux, -uy, size, half),
    arrowB: sideTalkArrow(bx, by, ux, uy, size, half),
    midX: (ax + bx) / 2,
    midY: (ay + by) / 2
  };
}

function sideTalkRound(value) {
  return Math.round(value * 10) / 10;
}

function sideTalkArrow(x, y, ux, uy, size, half) {
  const baseX = x - ux * size;
  const baseY = y - uy * size;
  const px = -uy;
  const py = ux;
  return [
    `${sideTalkRound(x)},${sideTalkRound(y)}`,
    `${sideTalkRound(baseX + px * half)},${sideTalkRound(baseY + py * half)}`,
    `${sideTalkRound(baseX - px * half)},${sideTalkRound(baseY - py * half)}`
  ].join(' ');
}

/**
 * 场下关系图：只读 `side_talk_links`（六席完全相同的那份公开投影）。
 *
 * 条目里只有 `a` / `b` / `state`，所以这里也**只能**产出「谁和谁、哪一档」。
 * 图上不出现条款、选项、金额、义务方或违约方——那是 PRD §16 风险表第 4 条。
 */
export function sideTalkGraphView(state, geometry = {}) {
  const seats = state?.seats || [];
  const positions = geometry?.positions || {};
  const links = Array.isArray(state?.side_talk_links) ? state.side_talk_links : [];
  const rows = [];
  links.forEach(link => {
    if (!link || typeof link !== 'object') return;
    const mode = SIDE_TALK_LINK_MODES[link.state];
    if (!mode || !link.a || !link.b || link.a === link.b) return;
    const aLabel = seatLabel(seats, link.a);
    const bLabel = seatLabel(seats, link.b);
    rows.push({
      key: `${link.a}-${link.b}`,
      a: link.a,
      b: link.b,
      state: link.state,
      mode: mode.key,
      modeLabel: mode.label,
      animated: mode.animated,
      aLabel,
      bLabel,
      points: sideTalkSegment(positions[link.a], positions[link.b]),
      // 「中国与朝鲜正在进行场下接触」——只有两边和状态，没有一个字的交易内容。
      ariaLabel: `${aLabel}与${bLabel}${mode.aria}`
    });
  });
  const negotiating = rows.filter(row => row.mode === 'negotiating').length;
  return {
    rows,
    count: rows.length,
    empty: rows.length === 0,
    negotiating,
    closed: rows.filter(row => row.mode === 'closed').length,
    width: Number(geometry?.width) || 0,
    height: Number(geometry?.height) || 0,
    ariaLabel: rows.length
      ? `场下关系图：${rows.length} 条场下接触（磋商中 ${negotiating} 条）`
      : '场下关系图：当前轮没有场下接触'
  };
}

/**
 * 可谈的条款表：`clause_id`（I1…）与 `/state.clause.states[]` 同源。
 *
 * 已冻结 / 已表决 / 已锁定的条款不再作为目标（服务端会回 `SLIP_TARGET_CLOSED`），
 * 这里只是提前把它标灰，判定权仍归服务端。旧投影没有 `clause.states` 时退回
 * `state.clauses`，id 用条款名——与 `clause_flow.clause_ids` 的兜底同口径。
 */
export function sideTalkClauseChoices(state) {
  const states = Array.isArray(state?.clause?.states) ? state.clause.states : [];
  const defs = Array.isArray(state?.clauses) ? state.clauses : [];
  if (states.length) {
    return states.map((item, index) => {
      const def = clauseDefOf(state, item?.name) || {};
      const closed = item?.locked === true
        || ['voting', 'passed', 'not_passed'].includes(item?.status);
      return {
        clauseId: item?.clause_id || def.name || `#${index + 1}`,
        name: item?.name || def.name || item?.clause_id || `条款 ${index + 1}`,
        index,
        type: def.type === 'numeric' ? 'numeric' : 'enum',
        unit: def.unit || '',
        range: def.range || null,
        options: Array.isArray(def.options) ? def.options.slice() : [],
        optionLabels: def.option_labels && typeof def.option_labels === 'object' ? def.option_labels : {},
        initial: def.initial,
        status: item?.status || '',
        locked: item?.locked === true,
        closed,
        closedNote: closed ? '已冻结 / 已表决，不能再作为交易目标' : ''
      };
    });
  }
  return defs.map((def, index) => ({
    clauseId: def?.name || `#${index + 1}`,
    name: def?.name || `条款 ${index + 1}`,
    index,
    type: def?.type === 'numeric' ? 'numeric' : 'enum',
    unit: def?.unit || '',
    range: def?.range || null,
    options: Array.isArray(def?.options) ? def.options.slice() : [],
    optionLabels: def?.option_labels && typeof def.option_labels === 'object' ? def.option_labels : {},
    initial: def?.initial,
    status: '',
    locked: false,
    closed: false,
    closedNote: ''
  }));
}

/** 选项的显示文案：枚举带标签，数值带单位。 */
export function sideTalkOptionLabel(choice, value) {
  if (!choice || isBlank(value)) return '（未填）';
  if (choice.type === 'numeric') return `${value}${choice.unit ? ` ${choice.unit}` : ''}`;
  const label = choice.optionLabels?.[value];
  return label ? `${value} · ${label}` : String(value);
}

/** 某一侧（我方 / 对方）的结算事件文案；kind 不合法时返回空串。 */
export function sideTalkSettlementText(kind, who = '我方') {
  const template = SIDE_TALK_KIND_NOTES[kind];
  return template ? template.replace('{who}', who) : '';
}

/**
 * 发起草案 → 服务端 `terms`。
 *
 * 朝向**不换**（W7 冻结口径第 2 条）：还价沿用原单的 `proposer` / `counterparty`，
 * 所以「我方欠什么」落到哪一侧由 `draft.orientation` 决定，不能按当前发言席位重排。
 */
export function sideTalkTermsFromDraft(draft = {}) {
  const build = (kind, term) => {
    const out = {
      kind: kind || 'vote',
      clause: term?.clauseId || '',
      option: isBlank(term?.option) ? '' : String(term.option)
    };
    if (out.kind === 'vote') out.stance = 'yes'; // 票类只承诺投赞成（W1 契约）
    return out;
  };
  const mine = build(draft?.kinds?.mine, draft?.terms?.mine);
  const theirs = build(draft?.kinds?.theirs, draft?.terms?.theirs);
  return draft?.orientation === 'counterparty'
    ? { proposer_owes: theirs, counterparty_owes: mine }
    : { proposer_owes: mine, counterparty_owes: theirs };
}

/** 发起 / 还价前的前端自检；返回 null 表示可以提交，否则返回给玩家看的原因。 */
export function sideTalkDraftProblem(state, draft = {}) {
  if (!draft?.target) return '先在第一步选一个发起对象。';
  const clauses = sideTalkClauseChoices(state);
  if (!clauses.length) return '本局没有可谈的条款。';
  const ends = [
    { side: 'mine', label: '我方义务' },
    { side: 'theirs', label: '对方义务' }
  ];
  for (const end of ends) {
    const clauseId = draft?.terms?.[end.side]?.clauseId;
    const choice = clauses.find(item => item.clauseId === clauseId);
    if (!choice) return `${end.label}还没有选目标条款。`;
    if (choice.closed) return `「${choice.name}」${choice.closedNote}。`;
    const raw = draft?.terms?.[end.side]?.option;
    if (isBlank(raw)) return `${end.label}还没有填选项。`;
    if (choice.type === 'numeric') {
      if (!Number.isFinite(Number(raw))) {
        return `${end.label}的取值必须是数字（「${choice.name}」是数值条款）。`;
      }
    } else if (!choice.options.includes(String(raw))) {
      return `${end.label}的选项「${raw}」不在「${choice.name}」里。`;
    }
  }
  return null;
}

/** 结算锚点：两项义务里最早冻结的那条条款，由服务端按同一顺序算，不手填期限。 */
export function sideTalkAnchorText(state, draft = {}) {
  const clauses = sideTalkClauseChoices(state);
  const chosen = ['mine', 'theirs']
    .map(side => clauses.find(item => item.clauseId === draft?.terms?.[side]?.clauseId))
    .filter(Boolean);
  if (!chosen.length) return '结算锚点：选好双方义务的条款后自动确定，不需要手填期限。';
  const earliest = chosen.reduce((best, item) => (item.index < best.index ? item : best), chosen[0]);
  return `结算锚点：两项义务里最早冻结的「${earliest.name}」（${earliest.clauseId}）——开票 / 冻结时按币种自动结算，不需要手填期限。`;
}

/** 第三步的确认摘要：一行一句，双方义务各一句。 */
export function sideTalkDraftSummary(state, seats = [], draft = {}) {
  const clauses = sideTalkClauseChoices(state);
  const describe = (side, kind) => {
    const term = draft?.terms?.[side] || {};
    const choice = clauses.find(item => item.clauseId === term.clauseId);
    const who = side === 'mine' ? '我方' : '对方';
    const kindLabel = SIDE_TALK_KIND_LABELS[kind] || '票';
    const clauseName = choice?.name || '—';
    const optionLabel = sideTalkOptionLabel(choice, term.option);
    const text = kind === 'propose'
      ? `${who}（${kindLabel}）：「${clauseName}」正式提交 ${optionLabel}`
      : kind === 'inaction'
        ? `${who}（${kindLabel}）：「${clauseName}」不提交 ${optionLabel}`
        : `${who}（${kindLabel}）：「${clauseName}」表决时给 ${optionLabel} 投赞成`;
    return { side, who, kindLabel, clauseName, optionLabel, text };
  };
  const mine = describe('mine', draft?.kinds?.mine);
  const theirs = describe('theirs', draft?.kinds?.theirs);
  return {
    target: draft?.target || '',
    targetLabel: seatLabel(seats, draft?.target),
    mine,
    theirs,
    rows: [mine, theirs],
    headline: `${seatLabel(seats, draft?.target)} · 我方（${mine.kindLabel}）↔ 对方（${theirs.kindLabel}）`
  };
}

/** 一张交易单（参与者视角）→ 界面要展示的行；非参与者拿不到正文，也就走不到这里。 */
export function sideTalkSlipView(state, seats = [], slip = null, viewer = '') {
  if (!slip || typeof slip !== 'object') return null;
  // 12/11 之前的自由文本记录没有状态机：给不出义务、轮次与结果，不进界面账本。
  if (!slip.status || !slip.terms) return null;
  const me = viewer || state?.viewer || '';
  const clauses = sideTalkClauseChoices(state);
  const orientation = slip.proposer === me ? 'proposer' : 'counterparty';
  const mineKey = orientation === 'proposer' ? 'proposer_owes' : 'counterparty_owes';
  const otherKey = orientation === 'proposer' ? 'counterparty_owes' : 'proposer_owes';
  const other = orientation === 'proposer' ? slip.counterparty : slip.proposer;
  const term = raw => {
    if (!raw || typeof raw !== 'object') return { kindLabel: '—', clauseName: '—', optionLabel: '—', text: '—' };
    const choice = clauses.find(item => item.clauseId === raw.clause);
    const kindLabel = SIDE_TALK_KIND_LABELS[raw.kind] || raw.kind || '—';
    const optionLabel = sideTalkOptionLabel(choice, raw.option);
    return {
      kind: raw.kind,
      kindLabel,
      clauseId: raw.clause,
      clauseName: choice?.name || raw.clause || '—',
      option: raw.option,
      optionLabel,
      text: `${kindLabel} · 「${choice?.name || raw.clause || '—'}」${optionLabel}`
    };
  };
  const status = slip.status || '';
  const open = isSideTalkOpen(status);
  const waiting = open && (
    (slip.turn === 'proposer' && slip.proposer === me)
    || (slip.turn === 'counterparty' && slip.counterparty === me)
  );
  const results = slip.obligation_results && typeof slip.obligation_results === 'object'
    ? slip.obligation_results
    : {};
  return {
    id: slip.id || '',
    status,
    open,
    waiting,
    statusLabel: SIDE_TALK_STATUS_LABELS[status] || status || '—',
    rejectReason: slip.reject_reason || null,
    rejectLabel: SIDE_TALK_REJECT_LABELS[slip.reject_reason] || '',
    orientation,
    initiatedBy: slip.initiated_by || '',
    hands: Number(slip.hands) || 0,
    maxHands: SIDE_TALK_MAX_HANDS,
    other,
    otherLabel: seatLabel(seats, other),
    round: Number(slip.global_round_created) || null,
    terms: {
      mine: term(slip.terms?.[mineKey]),
      theirs: term(slip.terms?.[otherKey])
    },
    results: {
      mine: results[orientation] || 'pending',
      theirs: results[orientation === 'proposer' ? 'counterparty' : 'proposer'] || 'pending'
    },
    settlements: Array.isArray(slip.settlements) ? slip.settlements.slice() : [],
    turnLabel: waiting
      ? '轮到你回应'
      : open ? `等 ${seatLabel(seats, other)} 回应` : (SIDE_TALK_STATUS_LABELS[status] || '—')
  };
}

/** 我的账本分组：待我回应 / 等对方回应 / 本轮已结束。 */
export function sideTalkSlips(state, seats = [], viewer = '') {
  const list = (Array.isArray(state?.side_talks) ? state.side_talks : [])
    .map(slip => sideTalkSlipView(state, seats, slip, viewer))
    .filter(Boolean);
  return {
    all: list,
    waiting: list.filter(row => row.waiting),
    waitingOnOther: list.filter(row => row.open && !row.waiting),
    closed: list.filter(row => !row.open)
  };
}

/** 暗线开关：双边局没有「旁人」、纯自动推演局没有场下（D8，与服务端同一口径）。 */
export function sideTalkEnabled(state, runMode = 'join') {
  if (!state || state.status !== 'active') return false;
  if (runMode === 'auto') return false;
  return seatParties(state, state.seats).length >= 3;
}

/** 现在能不能发起新单：条款冻结 / 最终确认期只能回应已有交易单。 */
export function sideTalkCanPropose(state) {
  if (!state || state.status !== 'active') return false;
  const phase = state.clause?.clause_phase;
  return !phase || phase === 'negotiating';
}

/** 界面会发出的 `/side_talk` 请求体（与 `SideTalkRequest` 八个字段同形）。 */
export function buildSideTalkBody(draft = {}, {
  action = 'propose',
  slipId = null,
  clientActionId = null,
  baseVersion = null
} = {}) {
  const body = { action };
  if (action === 'propose') body.target = draft?.target || null;
  else body.slip_id = slipId || draft?.slipId || null;
  if (action === 'propose' || action === 'counter') body.terms = sideTalkTermsFromDraft(draft);
  if (clientActionId) body.client_action_id = clientActionId;
  // `base_version` 是乐观并发控制：没传就不带（`Number(null)` 是 0，不能当成版本 0）。
  const version = baseVersion === null || baseVersion === undefined || baseVersion === ''
    ? NaN
    : Number(baseVersion);
  if (Number.isFinite(version)) body.base_version = version;
  return body;
}

// ---------------------------------------------------------------------------
// 阶段十一 W15：密使卡片、复盘块与三统计 —— 全部只读服务端已下发的投影
// ---------------------------------------------------------------------------
//
// 这一层不新增任何「暗线真值」：
//   · 密使卡片 = AI 发起 + 此刻等玩家回应的那一张；`initiated_by` 是服务端
//     建单那一刻的事实，「不理」只在前端记一个忽略号，不发请求（服务端在目标
//     条款 `ballot_open` 时记 `rejected(timeout)`，不扣信任）。
//   · 复盘三统计只格式化 `/debrief.side_talk_stats` 的四个数，不另算一套。
//   · 复盘账本是终局后服务端给的**全量**账本（含被拒 / 谈崩 / 玩家没参加的单），
//     所以这里按 proposer / counterparty 客观列双方义务与结果，不按视角翻转成
//     「我方 / 对方」——玩家没参加的单也在这本账里。

/** 判定结果（PRD §3.2 九宫格）的界面文案与色调。 */
export const SIDE_TALK_RESULT_LABELS = {
  honored: { label: '兑现', tone: 'is-honored' },
  broken: { label: '违约', tone: 'is-broken' },
  released: { label: '解除', tone: 'is-released' },
  pending: { label: '待结算', tone: 'is-pending' }
};

/**
 * 判定事件的界面文案（与 W10 的 `JUDGMENT_TRIGGERS` 一一对应）。
 * `terminal` 不是条款事件，是「终局兜底」，所以单独一个取值。
 */
export const SIDE_TALK_TRIGGER_LABELS = {
  ballot_open: '目标条款开票',
  ballot_settle: '条款表决结算',
  clause_freeze: '条款冻结',
  obligor_action: '义务方正式提交',
  terminal: '终局兜底'
};

/**
 * 密使卡片：AI 发起、此刻等**本人**回应的交易单。
 *
 * 「回合边界出现」不另算时间轴：AI 的那一手落账后 `/state.side_talks` 里就有
 * 一张 `initiated_by=ai` 且 `turn` 指向本人的单，界面按状态出现。`dismissed`
 * 是本页记下的忽略号（只影响这张卡片的显示），**不发请求**——服务端会在目标
 * 条款 `ballot_open` 时记 `rejected(timeout)`，不记违约、不扣信任。
 *
 * 玩家自己发起的单不进密使卡片：它们只在「场下接触」面板的待回应里。
 */
export function sideTalkEnvoys(state, seats = [], viewer = '', dismissed = []) {
  const skip = new Set((Array.isArray(dismissed) ? dismissed : []).map(String));
  const rows = sideTalkSlips(state, seats, viewer).waiting
    .filter(row => row.initiatedBy === 'ai')
    .filter(row => !skip.has(String(row.id)))
    .map(row => ({
      ...row,
      // 卡片只写「谁发起、欠了什么、几手」；没有期限输入，也没有倒计时。
      headline: `${row.otherLabel}通过密使向你发起场下接触`,
      kicker: row.hands > 1 ? `第 ${row.hands} 手` : '首次接触',
      note: '不理 = 默认拒绝：目标条款开票前没有回应，服务端会自动作废，不记违约、不扣信任；卡片不阻塞回合推进。'
    }));
  return {
    rows,
    count: rows.length,
    empty: rows.length === 0,
    ids: rows.map(row => row.id)
  };
}

/** 账本里一张单的某侧义务 → 客观行（不按视角翻转）。 */
function sideTalkLedgerTerm(state, raw) {
  if (!raw || typeof raw !== 'object') {
    return { kind: '', kindLabel: '—', clauseId: '', clauseName: '—', option: '', optionLabel: '—', text: '—' };
  }
  const choice = sideTalkClauseChoices(state).find(item => item.clauseId === raw.clause);
  const kindLabel = SIDE_TALK_KIND_LABELS[raw.kind] || raw.kind || '—';
  const optionLabel = sideTalkOptionLabel(choice, raw.option);
  return {
    kind: raw.kind,
    kindLabel,
    clauseId: raw.clause,
    clauseName: choice?.name || raw.clause || '—',
    option: raw.option,
    optionLabel,
    text: `${kindLabel} · 「${choice?.name || raw.clause || '—'}」${optionLabel}`
  };
}

function sideTalkResultOf(value) {
  const hit = SIDE_TALK_RESULT_LABELS[value] || SIDE_TALK_RESULT_LABELS.pending;
  return { result: SIDE_TALK_RESULT_LABELS[value] ? value : 'pending', label: hit.label, tone: hit.tone };
}

/** 没走到「已接受」的单没有义务（被拒 / 谈崩 / 还在谈），别把它写成「待结算」。 */
const SIDE_TALK_JUDGED_STATUSES = new Set(['accepted', 'partially_settled', 'settled']);
const SIDE_TALK_NO_OBLIGATION = { result: 'none', label: '未产生义务', tone: 'is-none' };

/** 一条判定流水 → 界面行：双方谁欠、结果、判定事件、信任变化前后值。 */
function sideTalkSettlementRow(seats, entry) {
  const result = sideTalkResultOf(entry?.result);
  const trigger = SIDE_TALK_TRIGGER_LABELS[entry?.trigger] || entry?.trigger || '—';
  const before = Number.isFinite(Number(entry?.before)) ? Number(entry.before) : null;
  const after = Number.isFinite(Number(entry?.after)) ? Number(entry.after) : null;
  const delta = before !== null && after !== null ? after - before : null;
  const observer = entry?.observer || '';
  const target = entry?.target || '';
  const observerLabel = seatLabel(seats, observer);
  const targetLabelText = seatLabel(seats, target);
  return {
    side: entry?.side || '',
    obligor: entry?.obligor || '',
    obligorLabel: seatLabel(seats, entry?.obligor),
    other: entry?.other || '',
    otherLabel: seatLabel(seats, entry?.other),
    clauseId: entry?.clause_id || '',
    option: entry?.option,
    result: result.result,
    resultLabel: result.label,
    resultTone: result.tone,
    trigger: entry?.trigger || '',
    triggerLabel: trigger,
    round: Number.isFinite(Number(entry?.global_round)) ? Number(entry.global_round) : null,
    note: entry?.note || '',
    trust: {
      observer,
      observerLabel,
      target,
      targetLabel: targetLabelText,
      before,
      after,
      // `after - before` 才是真实变化：截断到 0 / 100 时会小于 ±2 / −20。
      delta,
      // 矩阵联动用的稳定键：observer 是加分方 / 受害方，target 是被加 / 被扣方。
      pairKey: observer && target ? `${observer}>${target}` : '',
      text: delta === null
        ? `${observerLabel} → ${targetLabelText} 无变化`
        : `${observerLabel} → ${targetLabelText} ${delta > 0 ? '+' : ''}${delta}（${before} → ${after}）`
    }
  };
}

/**
 * 复盘「场下接触」一节：全量账本 → 逐笔客观行。
 *
 * 每条已接受交易**分别**给出双方义务、各自结果、判定事件与信任变化——
 * 「一方兑现、另一方违约」是常态（PRD §13.1.6 / W10 双方独立结算），
 * 用一个「已兑现 / 已违约」盖住两边会让复盘读反。
 *
 * `state` 只用来取条款定义（条款名 / 选项标签），`ledger` 必须是
 * `/debrief.side_talk_ledger`（服务端已含被拒 / 谈崩 / 玩家没参加的单）。
 */
export function sideTalkDebriefView(state, seats = [], ledger = []) {
  const rows = (Array.isArray(ledger) ? ledger : [])
    .filter(slip => slip && typeof slip === 'object' && slip.id && slip.status)
    .map(slip => {
      const proposer = slip.proposer || '';
      const counterparty = slip.counterparty || '';
      const results = slip.obligation_results && typeof slip.obligation_results === 'object'
        ? slip.obligation_results
        : {};
      // 义务只在「已接受」之后才存在：被拒绝 / 谈崩 / 还在谈的单写「未产生义务」，
      // 不能显示成「待结算」——那会让复盘看起来还有一笔没结。
      const judged = SIDE_TALK_JUDGED_STATUSES.has(slip.status);
      const resultFor = value => (judged ? sideTalkResultOf(value) : { ...SIDE_TALK_NO_OBLIGATION });
      const mine = resultFor(results.proposer);
      const theirs = resultFor(results.counterparty);
      const proposerLabel = seatLabel(seats, proposer);
      const counterpartyLabel = seatLabel(seats, counterparty);
      const settlements = (Array.isArray(slip.settlements) ? slip.settlements : [])
        .map(entry => sideTalkSettlementRow(seats, entry));
      const status = slip.status || '';
      return {
        id: slip.id,
        status,
        statusLabel: SIDE_TALK_STATUS_LABELS[status] || status || '—',
        rejectReason: slip.reject_reason || null,
        rejectLabel: SIDE_TALK_REJECT_LABELS[slip.reject_reason] || '',
        round: Number.isFinite(Number(slip.global_round_created)) ? Number(slip.global_round_created) : null,
        clauseCreated: slip.clause_created || '',
        proposer,
        proposerLabel,
        counterparty,
        counterpartyLabel,
        pairKey: proposer && counterparty ? `${proposer}>${counterparty}` : slip.id,
        pairLabel: `${proposerLabel} ↔ ${counterpartyLabel}`,
        initiatedBy: slip.initiated_by || '',
        initiatorLabel: slip.initiated_by === 'ai'
          ? `${proposerLabel}发起（密使）`
          : slip.initiated_by === 'player' ? '玩家发起' : '—',
        hands: Number(slip.hands) || 0,
        maxHands: SIDE_TALK_MAX_HANDS,
        terms: {
          proposerOwes: sideTalkLedgerTerm(state, slip.terms?.proposer_owes),
          counterpartyOwes: sideTalkLedgerTerm(state, slip.terms?.counterparty_owes)
        },
        results: {
          proposer: { ...mine, who: proposerLabel },
          counterparty: { ...theirs, who: counterpartyLabel }
        },
        // true = 双方结果不同，界面必须分开写，不许合成一句。
        different: mine.result !== theirs.result,
        resultSummary: `${proposerLabel} ${mine.label} · ${counterpartyLabel} ${theirs.label}`,
        settlements,
        trustPairs: [...new Set(settlements.map(row => row.trust.pairKey).filter(Boolean))]
      };
    });
  return {
    rows,
    count: rows.length,
    empty: rows.length === 0,
    settledCount: rows.filter(row => row.settlements.length > 0).length,
    differentCount: rows.filter(row => row.different).length
  };
}

/**
 * 复盘三统计：只格式化服务端 `side_talk_stats` 现算的四个数。
 *
 * `conversion_rate` 是 0–1 的比率（W13 口径），格式化归界面；无发起时服务端给
 * 0.0，界面显示「—」而不是「0%」——没有发起就谈不上转化率。
 */
export function sideTalkStatsView(stats = null) {
  const source = stats && typeof stats === 'object' ? stats : {};
  const initiated = Math.max(0, Math.trunc(Number(source.initiated) || 0));
  const accepted = Math.max(0, Math.trunc(Number(source.accepted) || 0));
  const broken = Math.max(0, Math.trunc(Number(source.broken) || 0));
  const rawRate = Number(source.conversion_rate);
  const rate = Number.isFinite(rawRate) ? Math.min(1, Math.max(0, rawRate)) : 0;
  return {
    initiated,
    accepted,
    broken,
    conversionRate: rate,
    conversionLabel: initiated ? `${Math.round(rate * 100)}%` : '—',
    rows: [
      { key: 'initiated', label: '发起数', value: `${initiated} 次`, note: '含被拒 / 谈崩的单' },
      {
        key: 'conversion',
        label: '转化率',
        value: initiated ? `${Math.round(rate * 100)}%` : '—',
        note: `谈成 ${accepted} / 发起 ${initiated}`
      },
      { key: 'broken', label: '违约数', value: `${broken} 项`, note: '违约义务数，不是单数' }
    ]
  };
}

/**
 * 场下关系图全貌：从全量账本按「无序对」归并。
 *
 * 复盘不能复用 `/state.side_talk_links`（W12 第 3 条：它只亮最后一个
 * `global_round`，终局后不再推进），所以整局全貌必须用账本重画。这里只按对
 * 汇总笔数与结果，不画交易内容；逐笔正文由 `sideTalkDebriefView` 的行负责。
 */
export function sideTalkDebriefPairs(ledger = [], seats = []) {
  const pairs = new Map();
  const acceptedStates = new Set(['accepted', 'partially_settled', 'settled']);
  (Array.isArray(ledger) ? ledger : []).forEach(slip => {
    if (!slip || typeof slip !== 'object' || !slip.status) return;
    const proposer = slip.proposer;
    const counterparty = slip.counterparty;
    if (!proposer || !counterparty || proposer === counterparty) return;
    const key = [proposer, counterparty].sort().join('>');
    if (!pairs.has(key)) {
      pairs.set(key, {
        key,
        a: proposer,
        b: counterparty,
        aLabel: seatLabel(seats, proposer),
        bLabel: seatLabel(seats, counterparty),
        total: 0,
        accepted: 0,
        rejected: 0,
        live: 0
      });
    }
    const row = pairs.get(key);
    row.total += 1;
    if (acceptedStates.has(slip.status)) row.accepted += 1;
    if (slip.status === 'rejected' || slip.status === 'expired') row.rejected += 1;
    if (isSideTalkOpen(slip.status)) row.live += 1;
  });
  const rows = [...pairs.values()]
    .sort((left, right) => right.total - left.total || left.key.localeCompare(right.key))
    .map(row => ({
      ...row,
      // 「2 笔 · 谈成 1 · 被拒 / 谈崩 1」——一句话说清这一对整局走过的路。
      text: `${row.total} 笔 · 谈成 ${row.accepted} · 未成 ${row.rejected}${row.live ? ` · 未结 ${row.live}` : ''}`
    }));
  return {
    rows,
    count: rows.length,
    empty: rows.length === 0,
    ariaLabel: rows.length ? `场下关系图全貌：${rows.length} 对席位有过场下接触` : '场下关系图全貌：本局没有场下接触'
  };
}
