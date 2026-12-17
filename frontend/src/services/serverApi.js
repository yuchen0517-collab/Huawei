/**
 * 谈判页 ↔ api.py 的 HTTP 适配层（行动契约 v2）
 * ============================================================
 * 只做三件事：
 *   1. 建/读会话（GET /state）
 *   2. 提交一手（POST /action），带 client_action_id + base_version
 *   3. 自动推演（POST /auto_step）与复盘（POST /debrief）
 *
 * 行动体的字段约束来自 action_schema.json：conditions / expected_effect /
 * public_message 是必填，缺一个就是 400 INVALID_ACTION；报价类行动还必须给出
 * 至少一条 offer_patch，否则会被判「空转」。
 */
import { replayActive, replayInitialState, replayAdvance, replayDebrief } from './replay.js';

export const DEFAULT_BASE = 'http://127.0.0.1:8765';

const config = { base: DEFAULT_BASE, sessionId: null };

export function configure(next = {}) {
  Object.assign(config, next);
}

export function httpMode() {
  // 回放模式下 sessionId 是占位值 'demo-replay'：httpMode() 仍要为 true，
  // 谈判页才会走「服务端局面」那套渲染，而不是本地 mock 的写死脚本。
  return Boolean(config.sessionId);
}

export function currentSessionId() {
  return config.sessionId;
}

/**
 * 回放模式下「提交一手」的假延迟：界面上的转圈、按钮折叠动画都需要一个节拍，
 * 直接同步返回会让整手一闪而过，观感像界面抽了一下。
 */
const REPLAY_LATENCY = 900;

function replayAnswer(payload) {
  return new Promise(resolve => {
    setTimeout(() => resolve({ ok: true, status: 200, data: payload }), REPLAY_LATENCY);
  });
}

async function request(path, { method = 'GET', body, timeout = 20000, idempotencyKey } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    const res = await fetch(`${config.base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      data: {
        error: aborted ? 'TIMEOUT' : 'NETWORK_ERROR',
        detail: aborted ? '请求超时，服务端可能仍在处理。' : '连不上后端（http://127.0.0.1:8765），请确认 api.py 已启动。'
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

export function getState() {
  if (replayActive()) {
    const initial = replayInitialState();
    return Promise.resolve({ ok: true, status: 200, data: initial });
  }
  return request(`/session/${config.sessionId}/state`);
}

export function postAction(body, idempotencyKey) {
  if (replayActive()) {
    // 回放：不真的提交，只把「这一手结算后」的引擎局面交回去。
    // 请求体仍然由界面正常构造，所以报价板校验、角色条款提示这些前端规则照常生效。
    return replayAnswer(replayAdvance());
  }
  return request(`/session/${config.sessionId}/action`, {
    method: 'POST',
    body,
    idempotencyKey,
    timeout: 40000
  });
}

export function autoStep() {
  if (replayActive()) return replayAnswer(replayAdvance());
  return request(`/session/${config.sessionId}/auto_step`, { method: 'POST', timeout: 90000 });
}

export function getDebrief() {
  if (replayActive()) {
    const payload = replayDebrief();
    return Promise.resolve({ ok: Boolean(payload), status: payload ? 200 : 404, data: payload || {} });
  }
  return request(`/session/${config.sessionId}/debrief`, { method: 'POST', timeout: 60000 });
}

// ---------------------------------------------------------------------------
// 行动构造
// ---------------------------------------------------------------------------

function optionOf(entry) {
  if (entry && typeof entry === 'object') return entry.option;
  return entry;
}

function myActorOf(serverState) {
  const meta = serverState?.scenario || {};
  return (meta.parties || []).find(party => party.role === '我方')?.actor || 'cn';
}

function offerMap(serverState) {
  const map = {};
  (serverState?.offers && typeof serverState.offers === 'object' ? Object.entries(serverState.offers) : [])
    .forEach(([actor, offer]) => { map[actor] = offer?.offers || {}; });
  const mine = myActorOf(serverState);
  if (serverState?.my_offer) map[mine] = serverState.my_offer.offers || {};
  if (serverState?.opponent_offer) {
    const other = (serverState.scenario?.parties || []).find(party => party.actor !== mine)?.actor || 'us';
    map[other] = serverState.opponent_offer.offers || {};
  }
  return map;
}

function sameValue(a, b) {
  if (a === b) return true;
  if (a === undefined || a === null || b === undefined || b === null) return false;
  return String(a) === String(b);
}

function normalizedOption(clause, raw) {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (!clause) return raw;
  if (clause.type === 'numeric') {
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
  }
  return String(raw);
}

function clauseByName(serverState) {
  const map = {};
  (serverState?.clauses || []).forEach(clause => { map[clause.name] = clause; });
  return map;
}

/**
 * 报价板 → offer_patch。
 * 普通模式按四态：维持/接受/修改/拒绝；只有「提出修改」或接受后的实际变化进入 patch。
 * 交换模式只记录我方实际变化的条款（让步）。
 */
export function buildOfferPatch(serverState, offerDrafts, stanceDrafts, { mode = 'normal' } = {}) {
  const patch = {};
  const byName = clauseByName(serverState);
  const mine = myActorOf(serverState);
  const offers = offerMap(serverState);
  const myOffers = offers[mine] || {};
  const otherActors = Object.keys(offers).filter(actor => actor !== mine);
  const names = new Set([
    ...Object.keys(offerDrafts || {}),
    ...Object.keys(stanceDrafts || {})
  ]);
  names.forEach(name => {
    const clause = byName[name];
    const current = optionOf(myOffers[name]);
    const hasDraft = Object.prototype.hasOwnProperty.call(offerDrafts || {}, name);
    const stance = stanceDrafts?.[name] || (hasDraft ? 'modify' : 'hold');
    let desired;
    if (mode === 'exchange') {
      if (!hasDraft) return;
      desired = normalizedOption(clause, offerDrafts[name]);
      if (desired === undefined || sameValue(desired, current)) return;
      patch[name] = { option: desired, note: '条件交换：我方让步' };
      return;
    }
    if (stance === 'reject') return;
    if (stance === 'accept') {
      const otherValue = otherActors
        .map(actor => optionOf(offers[actor]?.[name]))
        .find(value => value !== undefined && value !== null);
      desired = hasDraft ? normalizedOption(clause, offerDrafts[name]) : normalizedOption(clause, otherValue);
    } else if (stance === 'modify') {
      if (!hasDraft) return;
      desired = normalizedOption(clause, offerDrafts[name]);
    } else {
      return;
    }
    if (desired === undefined || sameValue(desired, current)) return;
    patch[name] = { option: desired, note: stance === 'accept' ? '接受对方版本' : '报价板手填' };
  });
  return patch;
}

/** 条件交换的独立索取数组：只收实际变化、按 (席位, 条款) 去重。 */
export function buildAsks(serverState, exchangeDrafts = {}) {
  const byName = clauseByName(serverState);
  const offers = offerMap(serverState);
  const mine = myActorOf(serverState);
  const seen = new Set();
  const asks = [];
  Object.entries(exchangeDrafts || {}).forEach(([key, raw]) => {
    const [party, clauseName] = key.split('::');
    if (!party || party === mine || !clauseName || seen.has(key)) return;
    const clause = byName[clauseName];
    const option = normalizedOption(clause, raw);
    if (option === undefined) return;
    const current = optionOf(offers[party]?.[clauseName]);
    if (sameValue(current, option)) return;
    seen.add(key);
    asks.push({ party, clause: clauseName, option });
  });
  return asks;
}

const DEFAULT_MESSAGES = {
  declare_position: '我方就当前条款表明立场，请贵方记录并回应。',
  conditional_exchange: '我方提出条件交换：我方在相关条款上作出让步，并向贵方提出对应索取。',
  final_plan: '我方提出最终方案，请贵方考虑接受整份或拒绝整份。',
  probe: '我方就议题优先级、主张依据、履约能力三项提出试探，请贵方择项回应。',
  public_pledge: '我方就当前讨论条款作出公开承诺，以我方现有公开立场为准。',
  constructive_ambiguity: '我方认为现有方向上仍有建设性空间，愿继续保持灵活。',
  strategic_silence: ''
};

/**
 * 把界面上的行动卡翻译成一笔合法行动（行动卡 12·17）。
 * 一手一张卡；除「宣布退出」外不允许无卡提交。
 */
export function buildActionBody({
  serverState,
  baseKind = 'none',
  cardIds,
  text,
  cardRules,
  offerDrafts,
  stanceDrafts,
  exchangeDrafts,
  targetParty,
  finalChoice
}) {
  const registry = cardRules?.cards || [];
  const card = (cardIds || [])
    .slice(0, 1)
    .map(id => registry.find(item => item.id === id))
    .find(Boolean);
  const publicMessage = (text && String(text).trim()) || '';

  const finish = (body, fallbackMessage) => ({
    conditions: [],
    expected_effect: '',
    public_message: body.public_message !== undefined
      ? body.public_message
      : (publicMessage || fallbackMessage || ''),
    ...body
  });

  if (baseKind === 'exit') {
    return finish({
      action_type: 'walk_away',
      card_id: null,
      offer_patch: {},
      public_message: publicMessage || '我方宣布退出本轮谈判。'
    });
  }

  // 双边最终方案回应：整份接受/拒绝，不编辑条款。
  if (finalChoice === 'accept' || finalChoice === 'reject') {
    return finish({
      action_type: finalChoice,
      card_id: 'declare_position',
      offer_patch: {},
      public_message: finalChoice === 'accept'
        ? '我方接受对方整份最终方案。'
        : '我方拒绝对方整份最终方案。'
    });
  }

  if (!card) return { __error: 'CARD_REQUIRED' };

  const fallback = DEFAULT_MESSAGES[card.id] || '我方就当前议题作出行动。';
  const build = body => finish({ card_id: card.id, ...body }, fallback);

  if (card.id === 'declare_position') {
    const patch = buildOfferPatch(serverState, offerDrafts, stanceDrafts, { mode: 'normal' });
    if (Object.keys(patch).length) {
      return build({ action_type: 'offer', offer_patch: patch });
    }
    // 没有实际变化 → 公开声明；合法行动，不能按空转拒绝。
    return build({ action_type: 'statement', offer_patch: {} });
  }

  if (card.id === 'conditional_exchange') {
    const patch = buildOfferPatch(serverState, offerDrafts, stanceDrafts, { mode: 'exchange' });
    const asks = buildAsks(serverState, exchangeDrafts);
    if (!Object.keys(patch).length) return { __error: 'NEED_GIVE', cardName: card.name };
    if (!asks.length) return { __error: 'NEED_ASK', cardName: card.name };
    return build({ action_type: 'conditional_exchange', offer_patch: patch, asks });
  }

  if (card.id === 'final_plan') {
    const patch = buildOfferPatch(serverState, offerDrafts, stanceDrafts, { mode: 'normal' });
    if (!Object.keys(patch).length) return { __error: 'NEED_QUOTE', cardName: card.name };
    return build({ action_type: 'final_offer', offer_patch: patch });
  }

  if (card.id === 'probe') {
    const parties = serverState?.scenario?.parties || [];
    const mine = myActorOf(serverState);
    const others = parties.map(party => party.actor).filter(actor => actor && actor !== mine);
    const explicit = targetParty && targetParty !== 'all' && others.includes(targetParty)
      ? targetParty
      : '';
    // 双边没有对象选择器，默认对唯一对手；多边选「全场」则不写 target。
    const target = explicit || (others.length === 1 ? others[0] : '');
    return build({
      action_type: 'probe',
      offer_patch: {},
      ...(target ? { card_payload: { target } } : {})
    });
  }

  if (card.id === 'public_pledge' || card.id === 'constructive_ambiguity') {
    return build({ action_type: 'statement', offer_patch: {} });
  }

  if (card.id === 'strategic_silence') {
    return build({ action_type: 'silence', offer_patch: {}, public_message: '' }, '');
  }

  return { __error: 'UNKNOWN_CARD', cardName: card.name };
}
