/**
 * 多边桌 · 纯逻辑层（12/10 阶段四）
 * ============================================================
 * 这层不碰 DOM、不发请求，只做三件事：
 *   1. 把 /state 投影翻译成行动区、报价板、投票弹窗要显示的数据；
 *   2. 按服务端下发的卡牌规则组装合法 /action 请求；
 *   3. 判断「现在该不该让 AI 继续推进」。
 *
 * 为什么单独拆出来：这些规则最容易写错（行动类型、角色条款、定向目标、
 * 投票提示），拆成纯函数才能在 node --test 里逐条验证，而不用起浏览器。
 *
 * 口径约束（见 docs/planning_12-15/多边引擎与定向发言改造_1210.md）：
 *   · 定向发言只改 target_party_id，不改报价、轮次、投票或结局；
 *   · 投票结论、阈值、结局一律以服务端响应为准，前端只做展示；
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
  final_offer: '最后报价',
  walk_away: '退出谈判',
  probe: '试探',
  statement: '发言'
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
    const target = normalizeTarget(targetId)
      || (seats.map(seat => seat.party_id).find(party => party !== viewer) || '');
    const payload = { target };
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
  statement = ''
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
      detail: '请先选一张策略卡，或在报价板填写至少一条我方报价。'
    };
  }
  if (card.available === false) {
    return { ok: false, code: 'CARD_LOCKED', detail: card.reason || '这张卡当前不可用。' };
  }

  const types = Array.isArray(card.action_types) ? card.action_types : [];
  const payloadKind = card.payload?.kind || (card.quote_board ? 'offer_patch' : 'statement');

  if (payloadKind === 'offer_patch') {
    if (!Object.keys(patch).length) {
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
    else if (types.includes('counter_offer') && hasCounterpart) actionType = 'counter_offer';
    else if (types.includes('offer')) actionType = 'offer';
    else if (types.length) actionType = types[0];
    return finish({ action_type: actionType, card_id: card.id, offer_patch: patch });
  }

  const actionType = types.includes('probe') ? 'probe' : (types[0] || 'statement');
  if (payloadKind === 'probe' && !target) {
    return {
      ok: false,
      code: 'NEED_TARGET',
      detail: `「${card.name}」是试探卡，需要先在底部席位条选择一个发言对象。`
    };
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
  const mode = {
    two_thirds: '2/3 多数',
    '2/3': '2/3 多数',
    unanimity: '一致同意',
    consensus_minus_one: '除一方外全体',
    majority: '简单多数'
  }[voteRule?.mode] || voteRule?.mode || '未提供';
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
